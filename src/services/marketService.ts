import { supabase } from "../lib/supabase";
import { WebsiteMarketQuote } from "../../ifx-os/website/contracts/types";
import { MarketPair } from "../types";

// The homepage feed includes continuously quoted crypto alongside the major
// FX/metals instruments. The server-side live provider batches these safely;
// reference/cache providers still fail closed for unsupported instruments.
const SYMBOLS = ["EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD", "USD/CAD", "USD/CHF", "XAU/USD", "BTC/USD", "ETH/USD"];

interface MarketCacheRow {
  symbol?: unknown;
  price?: unknown;
  created_at?: unknown;
  last_updated?: unknown;
  change?: unknown;
  change_24h?: unknown;
}

export interface MarketTickerItem extends MarketPair {
  rawPrice: number | null;
  bid: number | null;
  ask: number | null;
  changePct: number | null;
  status: "live" | "delayed" | "stale_cache" | "unconfigured" | "last_known" | "unavailable" | "reference_rate";
  timestamp: string | null;
  source: string;
}

const MARKET_STATUSES = new Set<WebsiteMarketQuote["status"]>([
  "live", "delayed", "stale_cache", "unconfigured", "last_known", "unavailable", "reference_rate"
]);

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function finiteNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string" || !value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function normalizeMarketQuote(value: unknown): WebsiteMarketQuote | null {
  const record = asRecord(value);
  if (!record || typeof record.symbol !== "string" || !record.symbol.trim()) return null;

  const price = finiteNumber(record.price);
  const timestamp = typeof record.timestamp === "string" && Number.isFinite(Date.parse(record.timestamp))
    ? record.timestamp
    : "";
  const status = typeof record.status === "string" && MARKET_STATUSES.has(record.status as WebsiteMarketQuote["status"])
    ? record.status as WebsiteMarketQuote["status"]
    : "unavailable";
  const delay = finiteNumber(record.delay_seconds);

  const positiveOrNull = (input: unknown): number | null => {
    const parsed = finiteNumber(input);
    return parsed !== null && parsed > 0 ? parsed : null;
  };

  return {
    symbol: record.symbol.trim(),
    price: price !== null && price > 0 ? price : null,
    change_24h_pct: finiteNumber(record.change_24h_pct),
    bid: positiveOrNull(record.bid),
    ask: positiveOrNull(record.ask),
    status,
    timestamp,
    delay_seconds: delay === null ? 0 : Math.max(0, Math.floor(delay)),
    source: typeof record.source === "string" && record.source.trim() ? record.source.trim() : "Unknown provider"
  };
}

function toTickerItem(quote: WebsiteMarketQuote): MarketTickerItem {
  const available = quote.price !== null && Number.isFinite(quote.price) && quote.price > 0;
  const change = quote.change_24h_pct;
  return {
    id: quote.symbol,
    symbol: quote.symbol,
    price: available ? quote.price! : 0, // legacy UI contract; renderers must use rawPrice for availability
    change: change === null ? " - " : `${change >= 0 ? "+" : ""}${change.toFixed(2)}%`,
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
        if (Array.isArray(payload)) quotes = payload.map(normalizeMarketQuote).filter((quote): quote is WebsiteMarketQuote => quote !== null);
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
        let rows: MarketCacheRow[] = [];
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
          rows = Array.isArray(alternateCacheResult.data) ? alternateCacheResult.data as MarketCacheRow[] : [];
          timestampColumn = "last_updated";
          changeColumn = "change_24h";
        } else {
          rows = Array.isArray(liveCacheResult.data) ? liveCacheResult.data as MarketCacheRow[] : [];
        }
        for (const row of rows) {
          const cacheRow = row;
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
