/**
 * iFXTrades OS — Website Market Data Adapter
 * Location: /ifx-os/website/market/marketAdapter.ts
 * 
 * Orchestrates real market providers with truthful degradation and cache management.
 * Enforces absolute zero-tolerance for synthetic jitter, Math.random(), or fabricated prices.
 */

import { MarketDataProvider, WebsiteMarketQuote, MarketDataStatus } from './types';
import { TwelveDataProvider } from './twelveDataProvider';

export interface MarketAdapterOptions {
  primaryProvider?: MarketDataProvider;
  maxStaleMs?: number; // Maximum age in ms to treat as 'last_known' before marking 'unavailable'
}

export class MarketAdapter {
  private primaryProvider: MarketDataProvider;
  private readonly maxStaleMs: number;
  private readonly cache = new Map<string, WebsiteMarketQuote>();

  constructor(options: MarketAdapterOptions = {}) {
    const apiKey = typeof process !== 'undefined' && process.env?.VITE_TWELVEDATA_API_KEY
      ? process.env.VITE_TWELVEDATA_API_KEY
      : '';

    this.primaryProvider = options.primaryProvider || new TwelveDataProvider({ apiKey });
    this.maxStaleMs = options.maxStaleMs || 60 * 60 * 1000; // 60 minutes
  }

  setProvider(provider: MarketDataProvider): void {
    this.primaryProvider = provider;
  }

  /**
   * Normalize symbol representation across providers (e.g. "EURUSD" -> "EUR/USD").
   */
  normalizeSymbol(symbol: string): string {
    const clean = symbol.trim().toUpperCase();
    if (clean.includes('/')) return clean;
    if (clean.endsWith('USDT')) {
      return `${clean.slice(0, -4)}/USD`;
    }
    if (clean.length === 6) {
      return `${clean.slice(0, 3)}/${clean.slice(3)}`;
    }
    return clean;
  }

  /**
   * Seed cache with authoritative last-known quotes (e.g. from database snapshots).
   */
  seedCache(quotes: WebsiteMarketQuote[]): void {
    for (const q of quotes) {
      const norm = this.normalizeSymbol(q.symbol);
      this.cache.set(norm, { ...q, symbol: norm });
    }
  }

  /**
   * Fetch quotes for requested symbols, adhering strictly to truthful status rules.
   */
  async getQuotes(symbols: string[]): Promise<WebsiteMarketQuote[]> {
    const normalizedSymbols = symbols.map(s => this.normalizeSymbol(s));
    
    // 1. Attempt Primary Provider
    let liveQuotes: WebsiteMarketQuote[] = [];
    try {
      liveQuotes = await this.primaryProvider.getQuotes(normalizedSymbols);
    } catch {
      liveQuotes = [];
    }

    const resultMap = new Map<string, WebsiteMarketQuote>();

    // Process provider responses
    for (const quote of liveQuotes) {
      const norm = this.normalizeSymbol(quote.symbol);
      const normalizedQuote: WebsiteMarketQuote = {
        ...quote,
        symbol: norm
      };
      resultMap.set(norm, normalizedQuote);
      // Cache valid quotes
      this.cache.set(norm, normalizedQuote);
    }

    // 2. For missing symbols, fall back truthfully to cache or mark 'unavailable'
    const now = Date.now();
    for (const sym of normalizedSymbols) {
      if (resultMap.has(sym)) {
        continue;
      }

      const cached = this.cache.get(sym);
      if (cached) {
        const cachedTime = new Date(cached.timestamp).getTime();
        const ageMs = now - cachedTime;

        if (ageMs <= this.maxStaleMs && cached.price !== null) {
          // Truthful cached state
          resultMap.set(sym, {
            ...cached,
            status: 'last_known'
          });
          continue;
        }
      }

      // Truthful degraded state — ZERO SYNTHETIC FALLBACK
      resultMap.set(sym, {
        symbol: sym,
        price: null,
        change_24h_pct: null,
        bid: null,
        ask: null,
        status: 'unavailable',
        timestamp: new Date().toISOString(),
        delay_seconds: 0,
        source: this.primaryProvider.displayName
      });
    }

    return normalizedSymbols.map(sym => resultMap.get(sym)!);
  }

  /**
   * Get single symbol quote.
   */
  async getQuote(symbol: string): Promise<WebsiteMarketQuote> {
    const quotes = await this.getQuotes([symbol]);
    return quotes[0];
  }

  /**
   * Health check for diagnostics.
   */
  async healthCheck() {
    return this.primaryProvider.healthCheck();
  }
}

// Global singleton instance
export const websiteMarketAdapter = new MarketAdapter();
