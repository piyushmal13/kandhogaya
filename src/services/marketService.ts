import { supabase, safeQuery } from "../lib/supabase";
import { websiteMarketAdapter } from "../../ifx-os/website/market/marketAdapter";
import { WebsiteMarketQuote } from "../../ifx-os/website/contracts/types";
import { MarketPair } from "../types";

const SYMBOLS = ["EUR/USD", "GBP/USD", "USD/JPY", "XAU/USD", "XAG/USD", "BTC/USD", "ETH/USD"];

export interface MarketTickerItem extends MarketPair {
  rawPrice: number | null;
  changePct: number | null;
  status: 'live' | 'delayed' | 'last_known' | 'unavailable';
  timestamp: string;
  source: string;
}

/**
 * Institutional Market Service — Truthful Data Layer (Phase 7 Compliant)
 * Strict Zero-Tolerance for Math.random(), synthetic jitter, or fake prices.
 */
export const marketService = {
  /**
   * Fetch all market data with direct provider integration and truthful status.
   */
  getMarketPairs: async (): Promise<MarketTickerItem[]> => {
    try {
      // 1. Primary: Website Market Adapter (Twelve Data with Truthful Degradation)
      const quotes = await websiteMarketAdapter.getQuotes(SYMBOLS);

      return quotes.map((q: WebsiteMarketQuote) => {
        const isUnavailable = q.status === 'unavailable' || q.price === null;
        const decimals = q.symbol.includes("JPY") ? 3 : q.symbol.includes("BTC") || q.symbol.includes("ETH") ? 2 : 4;

        const priceNum = q.price ?? 0;
        const changeNum = q.change_24h_pct ?? 0;

        const changeStr = q.change_24h_pct !== null
          ? `${q.change_24h_pct >= 0 ? "+" : ""}${q.change_24h_pct.toFixed(2)}%`
          : "—";

        const isUp = q.change_24h_pct !== null ? q.change_24h_pct >= 0 : undefined;

        return {
          id: q.symbol,
          symbol: q.symbol,
          price: priceNum,
          change: changeStr,
          change_percent: changeNum,
          changePct: q.change_24h_pct,
          volume: 0,
          high_24h: priceNum,
          low_24h: priceNum,
          last_updated: q.timestamp,
          up: isUp,
          rawPrice: q.price,
          status: q.status,
          timestamp: q.timestamp,
          source: q.source
        };
      });
    } catch {
      // 2. Secondary fallback: Supabase market_data cache (without any synthetic jitter)
      try {
        const query = supabase
          .from("market_data")
          .select("id, symbol, price, change, created_at")
          .order("symbol", { ascending: true });

        const rawData = await safeQuery<any[]>(query);
        if (Array.isArray(rawData) && rawData.length > 0) {
          return rawData.map(item => {
            const numPrice = Number.parseFloat((item.price || "0").toString()) || 0;
            const changeStr = item.change?.toString() || "—";
            const isUp = changeStr.startsWith("+");
            return {
              id: item.symbol || item.id,
              symbol: item.symbol || "UNKNOWN",
              price: numPrice,
              change: changeStr,
              change_percent: 0,
              changePct: null,
              volume: 0,
              high_24h: numPrice,
              low_24h: numPrice,
              last_updated: item.created_at || new Date().toISOString(),
              up: isUp,
              rawPrice: numPrice > 0 ? numPrice : null,
              status: 'last_known' as const,
              timestamp: item.created_at || new Date().toISOString(),
              source: "Database Cache"
            };
          });
        }
      } catch {
        // Fall through to truthful unavailable state
      }

      // 3. Last Resort: Truthful Unavailable State (ZERO SYNTHETIC DATA)
      return SYMBOLS.map(symbol => ({
        id: symbol,
        symbol,
        price: 0,
        change: "—",
        change_percent: 0,
        changePct: null,
        volume: 0,
        high_24h: 0,
        low_24h: 0,
        last_updated: new Date().toISOString(),
        up: undefined,
        rawPrice: null,
        status: 'unavailable' as const,
        timestamp: new Date().toISOString(),
        source: "Market Provider"
      }));
    }
  },

  /**
   * Subscribe to real-time updates using polling interval.
   */
  subscribe: (callback: () => void): { unsubscribe: () => void } => {
    const interval = setInterval(callback, 30000); // 30s polling
    return {
      unsubscribe: () => clearInterval(interval)
    };
  }
};
