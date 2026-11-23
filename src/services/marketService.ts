import { WebsiteMarketQuote } from "../../ifx-os/website/contracts/types";
import { MarketPair } from "../types";

const SYMBOLS = [
  "EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD",
  "USD/CAD", "USD/CHF", "XAU/USD", "BTC/USD"
] as const;

const MARKET_API_URL = `/api/intelligence/market?symbols=${encodeURIComponent(SYMBOLS.join(","))}`;

export interface MarketTickerItem extends MarketPair {
  rawPrice: number | null;
  bid: number | null;
  ask: number | null;
  changePct: number | null;
  status: WebsiteMarketQuote["status"];
  timestamp: string | null;
  source: string;
}

function finiteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeQuote(value: unknown): WebsiteMarketQuote | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (typeof record.symbol !== "string") return null;

  const statusValues: WebsiteMarketQuote["status"][] = [
    "live", "delayed", "stale_cache", "unconfigured", "last_known", "unavailable"
  ];
  const requestedStatus = statusValues.includes(record.status as WebsiteMarketQuote["status"])
    ? record.status as WebsiteMarketQuote["status"]
    : "unavailable";

  const rawPrice = finiteNumber(record.price);
  const rawTimestamp = typeof record.timestamp === "string" ? record.timestamp : "";
  const timestamp = Number.isFinite(Date.parse(rawTimestamp)) ? rawTimestamp : "";
  const validQuote = rawPrice !== null && rawPrice > 0 && Boolean(timestamp);
  const rawChange = finiteNumber(record.change_24h_pct);
  const rawBid = finiteNumber(record.bid);
  const rawAsk = finiteNumber(record.ask);
  const rawDelay = finiteNumber(record.delay_seconds);

  return {
    symbol: record.symbol.trim().toUpperCase(),
    price: validQuote ? rawPrice : null,
    change_24h_pct: validQuote ? rawChange : null,
    bid: validQuote && rawBid !== null && rawBid > 0 ? rawBid : null,
    ask: validQuote && rawAsk !== null && rawAsk > 0 ? rawAsk : null,
    status: validQuote ? requestedStatus : (requestedStatus === "unconfigured" ? "unconfigured" : "unavailable"),
    timestamp: validQuote ? timestamp : "",
    delay_seconds: validQuote && rawDelay !== null ? Math.max(0, Math.floor(rawDelay)) : 0,
    source: typeof record.source === "string" && record.source.trim()
      ? record.source
      : "Unknown provider"
  };
}

function toTickerItem(quote: WebsiteMarketQuote): MarketTickerItem {
  const available = quote.price !== null && Number.isFinite(quote.price) && quote.price > 0;
  const change = quote.change_24h_pct;
  return {
    id: quote.symbol,
    symbol: quote.symbol,
    // Legacy fields remain numeric for existing consumers; rawPrice is authoritative.
    price: available ? quote.price! : 0,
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

function unavailableQuote(symbol: string, reason: string): WebsiteMarketQuote {
  return {
    symbol,
    price: null,
    change_24h_pct: null,
    bid: null,
    ask: null,
    status: "unavailable",
    timestamp: "",
    delay_seconds: 0,
    source: reason
  };
}

export const marketService = {
  getMarketPairs: async (): Promise<MarketTickerItem[]> => {
    let bySymbol = new Map<string, WebsiteMarketQuote>();
    let failureReason = "Verified market data temporarily unavailable";

    try {
      const response = await fetch(MARKET_API_URL, {
        headers: { Accept: "application/json" },
        cache: "no-store"
      });
      if (!response.ok) {
        failureReason = `Market API unavailable (HTTP ${response.status})`;
      } else {
        const payload: unknown = await response.json();
        if (Array.isArray(payload)) {
          const normalized = payload
            .map(normalizeQuote)
            .filter((quote): quote is WebsiteMarketQuote => quote !== null);
          bySymbol = new Map(normalized.map((quote) => [
            quote.symbol.replace(/\//g, "").toUpperCase(),
            quote
          ]));
          failureReason = "No verified quote returned by the market provider";
        } else {
          failureReason = "Market API returned an invalid response";
        }
      }
    } catch {
      failureReason = "Market API connection unavailable";
    }

    return SYMBOLS.map((symbol) => {
      const quote = bySymbol.get(symbol.replace(/\//g, "").toUpperCase())
        || unavailableQuote(symbol, failureReason);
      return toTickerItem(quote);
    });
  },

  subscribe: (callback: () => void): { unsubscribe: () => void } => {
    const interval = setInterval(callback, 60_000);
    return { unsubscribe: () => clearInterval(interval) };
  }
};
