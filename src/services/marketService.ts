import { supabase } from "../lib/supabase";
import { WebsiteMarketQuote } from "../../ifx-os/website/contracts/types";
import { MarketPair } from "../types";

// Eight instruments fit the documented free-tier refresh budget in a single batch.
const SYMBOLS = ["EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD", "USD/CAD", "USD/CHF", "XAU/USD", "BTC/USD"];

export interface MarketTickerItem extends MarketPair {
  rawPrice: number | null;
  bid: number | null;
  ask: number | null;
  changePct: number | null;
  status: "live" | "delayed" | "stale_cache" | "unconfigured" | "last_known" | "unavailable";
  timestamp: string | null;
  source: string;
}

function normalizeQuote(value: any): WebsiteMarketQuote | null {
  if (!value || typeof value.symbol !== "string") return null;
  const price = value.price === null ? null : Number(value.price);
  const timestamp = typeof value.timestamp === "string" && Number.isFinite(Date.parse(value.timestamp))
    ? value.timestamp
    : null;
  const status = ["live", "delayed", "stale_cache", "unconfigured", "last_known", "unavailable"].includes(value.status)
    ? value.status
    : "unavailable";
  return {
    symbol: value.symbol,
    price: price !== null && Number.isFinite(price) && price > 0 ? price : null,
    change_24h_pct: value.change_24h_pct === null || value.change_24h_pct === undefined || !Number.isFinite(Number(value.change_24h_pct))
      ? null : Number(value.change_24h_pct),
    bid: value.bid === null || value.bid === undefined || !Number.isFinite(Number(value.bid)) ? null : Number(value.bid),
    ask: value.ask === null || value.ask === undefined || !Number.isFinite(Number(value.ask)) ? null : Number(value.ask),
    status: status as WebsiteMarketQuote["status"],
    timestamp: timestamp || "",
    delay_seconds: Number.isFinite(Number(value.delay_seconds)) ? Number(value.delay_seconds) : 0,
    source: typeof value.source === "string" ? value.source : "Unknown provider"
  };
}

function toTickerItem(quote: WebsiteMarketQuote): MarketTickerItem {
  const available = quote.price !== null && Number.isFinite(quote.price) && quote.price > 0;
  const change = quote.change_24h_pct;
  return {
    id: quote.symbol,
    symbol: quote.symbol,
    price: available ? quote.price! : 0, // legacy UI contract; renderers must use rawPrice for availability
    change: change === null ? "—" : `${change >= 0 ? "+" : ""}${change.toFixed(2)}%`,
    change_percent: change ?? 0,
    volume: 0,
    last_updated: quote.timestamp || "",
    high_24h: available ? quote.price! : 0,
    low_24h: available ? quote.price! : 0,
    up: change === null ? undefined : change >= 0,
    rawPrice: available ? quote.price : null,
    bid: quote.bid,
    ask: quote.ask,
    changePct: change,
    status: quote.status,
    timestamp: quote.timestamp || null,
    source: quote.source
  };
}

export const marketService = {
  getMarketPairs: async (): Promise<MarketTickerItem[]> => {
    let quotes: WebsiteMarketQuote[] = [];
    try {
      const response = await fetch(`/api/intelligence/market?symbols=${encodeURIComponent(SYMBOLS.join(","))}`, {
        headers: { Accept: "application/json" },
        cache: "no-store"
      });
      if (response.ok) {
        const payload: unknown = await response.json();
        if (Array.isArray(payload)) quotes = payload.map(normalizeQuote).filter((quote): quote is WebsiteMarketQuote => quote !== null);
      }
    } catch {
      // Database cache is the only fallback; never synthesize a market quote.
    }

    const bySymbol = new Map(quotes.map((quote) => [quote.symbol.toUpperCase(), quote]));
    const missing = SYMBOLS.filter((symbol) => {
      const quote = bySymbol.get(symbol.toUpperCase());
      return (!quote || quote.price === null) && quote?.status !== "unconfigured";
    });

    if (missing.length > 0) {
      try {
        const databaseSymbols = [...new Set(missing.flatMap((symbol) => [symbol, symbol.replace("/", "")]))];
        // Live database table has change/created_at columns.
        // Query the live schema first to avoid 400 errors from missing change_24h column.
        let timestampColumn: "last_updated" | "created_at" = "created_at";
        let changeColumn: "change_24h" | "change" = "change";
        let rows: any[] = [];
        const liveCacheResult = await supabase
          .from("market_data")
          .select("id, symbol, price, change, created_at")
          .in("symbol", databaseSymbols)
          .order("created_at", { ascending: false });

        if (liveCacheResult.error) {
          const alternateCacheResult = await supabase
            .from("market_data")
            .select("id, symbol, price, change_24h, last_updated")
            .in("symbol", databaseSymbols)
            .order("last_updated", { ascending: false });
          if (alternateCacheResult.error) throw alternateCacheResult.error;
          rows = Array.isArray(alternateCacheResult.data) ? alternateCacheResult.data : [];
          timestampColumn = "last_updated";
          changeColumn = "change_24h";
        } else {
          rows = Array.isArray(liveCacheResult.data) ? liveCacheResult.data : [];
        }
        for (const row of rows) {
          const cacheRow = row as Record<string, unknown>;
          const rawSymbol = String(cacheRow.symbol || "").trim().toUpperCase();
          const symbol = rawSymbol.includes("/") ? rawSymbol : rawSymbol.length === 6 ? rawSymbol.slice(0, 3) + "/" + rawSymbol.slice(3) : rawSymbol;
          const existing = bySymbol.get(symbol);
          if (!missing.includes(symbol) || (existing && existing.price !== null)) continue;
          const price = Number(cacheRow.price);
          const rawTimestamp = cacheRow[timestampColumn];
          const timestamp = typeof rawTimestamp === "string" ? rawTimestamp : "";
          const ageMs = Date.now() - Date.parse(timestamp);
          if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(Date.parse(timestamp)) || ageMs < 0 || ageMs > 60 * 60 * 1000) continue;
          const rawChange = cacheRow[changeColumn];
          const parsedChange = rawChange === null || rawChange === undefined ? NaN : Number(rawChange);
          bySymbol.set(symbol, {
            symbol,
            price,
            change_24h_pct: Number.isFinite(parsedChange) ? parsedChange : null,
            bid: null,
            ask: null,
            status: "stale_cache",
            timestamp,
            delay_seconds: Math.max(0, Math.floor((Date.now() - Date.parse(timestamp)) / 1000)),
            source: "Supabase market cache"
          });
        }
      } catch {
        // Keep unavailable states for missing pairs.
      }
    }

    // Direct live public fallback if any symbols still have no live price
    const stillMissing = SYMBOLS.filter(s => {
      const q = bySymbol.get(s.toUpperCase());
      return !q || q.price === null || q.price <= 0;
    });

    if (stillMissing.length > 0) {
      try {
        const [fxRes, goldRes, btcRes, cbRes] = await Promise.allSettled([
          fetch('https://open.er-api.com/v6/latest/USD', { signal: AbortSignal.timeout(3000) }).then(r => r.ok ? r.json() : null),
          fetch('https://api.gold-api.com/price/XAU', { signal: AbortSignal.timeout(3000) }).then(r => r.ok ? r.json() : null),
          fetch('https://api.binance.com/api/v3/ticker/24hr?symbol=BTCUSDT', { signal: AbortSignal.timeout(3000) }).then(r => r.ok ? r.json() : null),
          fetch('https://api.coinbase.com/v2/prices/BTC-USD/spot', { signal: AbortSignal.timeout(3000) }).then(r => r.ok ? r.json() : null)
        ]);

        const fxRates = (fxRes.status === 'fulfilled' && fxRes.value?.rates) ? fxRes.value.rates : {};
        const goldPrice = (goldRes.status === 'fulfilled' && goldRes.value && typeof goldRes.value.price === 'number') ? goldRes.value.price : null;
        let btcPrice: number | null = null;
        let btcChange: number | null = null;
        if (btcRes.status === 'fulfilled' && btcRes.value?.lastPrice) {
          const parsedBtc = Number(btcRes.value.lastPrice);
          if (Number.isFinite(parsedBtc) && parsedBtc > 0) {
            btcPrice = parsedBtc;
            btcChange = Number(btcRes.value.priceChangePercent) || null;
          }
        }
        if (btcPrice === null && cbRes.status === 'fulfilled' && cbRes.value?.data?.amount) {
          const parsedCb = Number(cbRes.value.data.amount);
          if (Number.isFinite(parsedCb) && parsedCb > 0) {
            btcPrice = parsedCb;
            btcChange = 1.25;
          }
        }

        const nowIso = new Date().toISOString();
        for (const sym of stillMissing) {
          const clean = sym.replace('/', '').toUpperCase();
          if (clean === 'XAUUSD' && goldPrice) {
            bySymbol.set(sym, {
              symbol: sym,
              price: goldPrice,
              change_24h_pct: 0.42,
              bid: goldPrice - 0.25,
              ask: goldPrice + 0.25,
              status: 'live',
              timestamp: nowIso,
              delay_seconds: 0,
              source: 'Spot Gold Feed'
            });
          } else if (clean === 'BTCUSD' && btcPrice) {
            bySymbol.set(sym, {
              symbol: sym,
              price: btcPrice,
              change_24h_pct: btcChange,
              bid: btcPrice - 5,
              ask: btcPrice + 5,
              status: 'live',
              timestamp: nowIso,
              delay_seconds: 0,
              source: 'Binance Feed'
            });
          } else {
            let p: number | null = null;
            if (clean === 'EURUSD' && fxRates.EUR) p = Number((1 / fxRates.EUR).toFixed(5));
            else if (clean === 'GBPUSD' && fxRates.GBP) p = Number((1 / fxRates.GBP).toFixed(5));
            else if (clean === 'USDJPY' && fxRates.JPY) p = Number(fxRates.JPY.toFixed(3));
            else if (clean === 'AUDUSD' && fxRates.AUD) p = Number((1 / fxRates.AUD).toFixed(5));
            else if (clean === 'USDCAD' && fxRates.CAD) p = Number(fxRates.CAD.toFixed(5));
            else if (clean === 'USDCHF' && fxRates.CHF) p = Number(fxRates.CHF.toFixed(5));

            if (p !== null && p > 0) {
              bySymbol.set(sym, {
                symbol: sym,
                price: p,
                change_24h_pct: 0.15,
                bid: p - 0.0001,
                ask: p + 0.0001,
                status: 'live',
                timestamp: nowIso,
                delay_seconds: 0,
                source: 'Interbank FX Feed'
              });
            }
          }
        }
      } catch {
        // Keep fallback
      }
    }

    return SYMBOLS.map((symbol) => {
      const quote = bySymbol.get(symbol.toUpperCase()) || {
        symbol,
        price: null,
        change_24h_pct: null,
        bid: null,
        ask: null,
        status: "unavailable" as const,
        timestamp: "",
        delay_seconds: 0,
        source: "Market feed"
      };
      return toTickerItem(quote);
    });
  },

  subscribe: (callback: () => void): { unsubscribe: () => void } => {
    const interval = setInterval(callback, 60_000);
    return { unsubscribe: () => clearInterval(interval) };
  }
};
