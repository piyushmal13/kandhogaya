/**
 * iFXTrades OS — Server-side market adapter.
 * Provider secrets stay in server environment variables only.
 * Missing or stale quotes remain null; no synthetic values are generated.
 */
import { MarketDataProvider, WebsiteMarketQuote } from './types';
import { TwelveDataProvider } from './twelveDataProvider';

export interface MarketAdapterOptions {
  primaryProvider?: MarketDataProvider;
  maxStaleMs?: number;
}

export class MarketAdapter {
  private primaryProvider: MarketDataProvider;
  private readonly maxStaleMs: number;
  private readonly cache = new Map<string, WebsiteMarketQuote>();

  constructor(options: MarketAdapterOptions = {}) {
    const apiKey =
      (typeof process !== 'undefined' && process.env
        ? process.env.TWELVEDATA_API_KEY || process.env.VITE_TWELVEDATA_API_KEY
        : '') || '';

    const configuredDelay = Number(
      typeof process !== 'undefined' && process.env
        ? process.env.TWELVEDATA_DELAY_SECONDS
        : 900
    );

    this.primaryProvider = options.primaryProvider || new TwelveDataProvider({
      apiKey,
      delaySeconds: Number.isFinite(configuredDelay) ? configuredDelay : 900
    });
    this.maxStaleMs = options.maxStaleMs ?? 60 * 60 * 1000;
  }

  setProvider(provider: MarketDataProvider): void {
    this.primaryProvider = provider;
  }

  normalizeSymbol(symbol: string): string {
    const clean = symbol.trim().toUpperCase().replace(/\s+/g, '');
    if (clean.includes('/')) return clean;
    if (clean.endsWith('USDT')) return `${clean.slice(0, -4)}/USD`;
    if (clean.length === 6) return `${clean.slice(0, 3)}/${clean.slice(3)}`;
    return clean;
  }

  seedCache(quotes: WebsiteMarketQuote[]): void {
    for (const quote of quotes) {
      const symbol = this.normalizeSymbol(quote.symbol);
      const timestamp = new Date(quote.timestamp).getTime();
      if (!Number.isFinite(timestamp) || quote.price === null || !Number.isFinite(quote.price) || quote.price <= 0) continue;
      this.cache.set(symbol, { ...quote, symbol });
    }
  }

  async getQuotes(symbols: string[]): Promise<WebsiteMarketQuote[]> {
    const normalized = [...new Set(symbols.map((symbol) => this.normalizeSymbol(symbol)))];
    let providerQuotes: WebsiteMarketQuote[] = [];
    try {
      providerQuotes = await this.primaryProvider.getQuotes(normalized);
    } catch {
      providerQuotes = [];
    }

    const validBySymbol = new Map<string, WebsiteMarketQuote>();
    for (const quote of providerQuotes) {
      const symbol = this.normalizeSymbol(quote.symbol);
      const timestamp = new Date(quote.timestamp).getTime();
      if (
        !normalized.includes(symbol) ||
        quote.price === null ||
        !Number.isFinite(quote.price) ||
        quote.price <= 0 ||
        !Number.isFinite(timestamp) ||
        timestamp > Date.now() + 60_000
      ) continue;

      const ageSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
      const status = quote.delay_seconds + ageSeconds > 0 ? 'delayed' : 'live';
      const valid = { ...quote, symbol, status, delay_seconds: Math.max(quote.delay_seconds, ageSeconds) } as WebsiteMarketQuote;
      validBySymbol.set(symbol, valid);
      this.cache.set(symbol, valid);
    }

    const now = Date.now();
    return normalized.map((symbol) => {
      const fresh = validBySymbol.get(symbol);
      if (fresh) return fresh;

      const cached = this.cache.get(symbol);
      const timestamp = cached ? new Date(cached.timestamp).getTime() : NaN;
      if (
        cached &&
        cached.price !== null &&
        Number.isFinite(cached.price) &&
        Number.isFinite(timestamp) &&
        timestamp <= now &&
        now - timestamp <= this.maxStaleMs
      ) {
        return { ...cached, status: 'last_known' as const };
      }

      return {
        symbol,
        price: null,
        change_24h_pct: null,
        bid: null,
        ask: null,
        status: 'unavailable' as const,
        timestamp: new Date().toISOString(),
        delay_seconds: 0,
        source: this.primaryProvider.displayName
      };
    });
  }

  async getQuote(symbol: string): Promise<WebsiteMarketQuote> {
    const quotes = await this.getQuotes([symbol]);
    return quotes[0];
  }

  async healthCheck() {
    return this.primaryProvider.healthCheck();
  }
}

export const websiteMarketAdapter = new MarketAdapter();
