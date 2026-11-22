/**
 * iFXTrades OS — Server-side market adapter.
 * Provider secrets stay in server environment variables only.
 * Missing or stale quotes remain null; no synthetic values are generated.
 *
 * Free-tier protection:
 * - One provider refresh per 15 minutes by default.
 * - At most 8 instruments per refresh (the repository's documented
 *   Twelve Data free-tier credit ceiling).
 * - Rotating batches ensure all requested symbols are refreshed over time.
 */
import { MarketDataProvider, WebsiteMarketQuote } from './types';
import { TwelveDataProvider } from './twelveDataProvider';

export interface MarketAdapterOptions {
  primaryProvider?: MarketDataProvider;
  maxStaleMs?: number;
  refreshIntervalMs?: number;
  maxSymbolsPerRefresh?: number;
}

interface CachedQuote {
  quote: WebsiteMarketQuote;
  fetchedAt: number;
}

export class MarketAdapter {
  private primaryProvider: MarketDataProvider;
  private readonly maxStaleMs: number;
  private readonly refreshIntervalMs: number;
  private readonly maxSymbolsPerRefresh: number;
  private readonly cache = new Map<string, CachedQuote>();
  private lastProviderRefreshAt = 0;
  private nextBatchOffset = 0;
  private providerConfigured = false;
  private publicDisplayAuthorized = false;
  private lastProviderRefreshFailed = false;

  constructor(options: MarketAdapterOptions = {}) {
    const env: Record<string, string | undefined> = typeof process !== 'undefined' && process.env ? process.env : {};
    this.publicDisplayAuthorized = env.TWELVEDATA_PUBLIC_REDISTRIBUTION_AUTHORIZED === 'true' || Boolean(options.primaryProvider);
    // Only a server-side key may be used. VITE_ variables can be exposed to the browser bundle.
    const apiKey = this.publicDisplayAuthorized ? (env.TWELVEDATA_API_KEY || '') : '';
    const configuredDelay = Number(env.TWELVEDATA_DELAY_SECONDS ?? 900);
    const configuredRefresh = Number(env.TWELVEDATA_REFRESH_INTERVAL_SECONDS ?? 900);
    const configuredBatchSize = Number(env.TWELVEDATA_MAX_SYMBOLS_PER_REFRESH ?? 8);
    const refreshInterval = options.refreshIntervalMs ??
      (Number.isFinite(configuredRefresh) ? configuredRefresh * 1000 : 15 * 60 * 1000);
    const batchSize = options.maxSymbolsPerRefresh ??
      (Number.isFinite(configuredBatchSize) ? Math.floor(configuredBatchSize) : 8);

    this.providerConfigured = Boolean(apiKey) || Boolean(options.primaryProvider);
    this.primaryProvider = options.primaryProvider || new TwelveDataProvider({
      apiKey,
      delaySeconds: Number.isFinite(configuredDelay) ? configuredDelay : 900
    });
    this.maxStaleMs = options.maxStaleMs ?? 60 * 60 * 1000;
    this.refreshIntervalMs = Math.max(15 * 60 * 1000, refreshInterval);
    this.maxSymbolsPerRefresh = Math.min(8, Math.max(1, Math.floor(batchSize)));
  }

  setProvider(provider: MarketDataProvider): void {
    this.primaryProvider = provider;
    this.providerConfigured = true;
    // Explicit provider injection is used by isolated tests and trusted server composition.
    this.publicDisplayAuthorized = true;
    this.lastProviderRefreshAt = 0;
    this.nextBatchOffset = 0;
    this.lastProviderRefreshFailed = false;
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
      this.cache.set(symbol, { quote: { ...quote, symbol }, fetchedAt: 0 });
    }
  }

  async getQuotes(symbols: string[]): Promise<WebsiteMarketQuote[]> {
    const normalized = [...new Set(symbols.map((symbol) => this.normalizeSymbol(symbol)))];
    if (normalized.length === 0) return [];

    if (!this.publicDisplayAuthorized || !this.providerConfigured) {
      return normalized.map(symbol => ({
        symbol, price: null, change_24h_pct: null, bid: null, ask: null,
        status: 'unconfigured' as const, timestamp: '', delay_seconds: 0,
        source: !this.publicDisplayAuthorized
          ? 'Public redistribution authorization required'
          : 'Provider key not configured'
      }));
    }

    const now = Date.now();
    const refreshDue = now - this.lastProviderRefreshAt >= this.refreshIntervalMs;

    if (refreshDue) {
      // Set before awaiting so concurrent requests in one function instance
      // cannot independently spend the provider quota.
      this.lastProviderRefreshAt = now;
      const batchSize = Math.min(this.maxSymbolsPerRefresh, normalized.length);
      const start = this.nextBatchOffset % normalized.length;
      const providerSymbols = Array.from({ length: batchSize }, (_, index) =>
        normalized[(start + index) % normalized.length]
      );
      this.nextBatchOffset = (start + batchSize) % normalized.length;

      try {
        const providerQuotes = await this.primaryProvider.getQuotes(providerSymbols);
        this.lastProviderRefreshFailed = providerQuotes.length === 0;
        for (const quote of providerQuotes) {
          const symbol = this.normalizeSymbol(quote.symbol);
          const timestamp = new Date(quote.timestamp).getTime();
          if (
            !providerSymbols.includes(symbol) ||
            quote.price === null ||
            !Number.isFinite(quote.price) ||
            quote.price <= 0 ||
            !Number.isFinite(timestamp) ||
            timestamp > Date.now() + 60_000
          ) continue;

          const ageSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
          const valid = {
            ...quote,
            symbol,
            status: quote.delay_seconds + ageSeconds > 0 ? 'delayed' : 'live',
            delay_seconds: Math.max(quote.delay_seconds, ageSeconds)
          } as WebsiteMarketQuote;
          this.cache.set(symbol, { quote: valid, fetchedAt: now });
        }
      } catch {
        // Provider outage: only authentic cached quotes may be returned as stale.
        this.lastProviderRefreshFailed = true;
      }
    }

    const checkedAt = Date.now();
    return normalized.map((symbol) => {
      const cached = this.cache.get(symbol);
      const timestamp = cached ? new Date(cached.quote.timestamp).getTime() : NaN;
      const sourceAge = checkedAt - timestamp;
      if (
        cached &&
        cached.quote.price !== null &&
        Number.isFinite(cached.quote.price) &&
        Number.isFinite(timestamp) &&
        sourceAge >= 0 &&
        sourceAge <= this.maxStaleMs
      ) {
        const cacheAge = checkedAt - cached.fetchedAt;
        return !this.lastProviderRefreshFailed && cacheAge <= this.refreshIntervalMs && sourceAge <= this.refreshIntervalMs
          ? cached.quote
          : { ...cached.quote, status: 'stale_cache' as const };
      }

      return {
        symbol,
        price: null,
        change_24h_pct: null,
        bid: null,
        ask: null,
        status: 'stale_cache' as const,
        timestamp: '',
        delay_seconds: 0,
        source: !this.publicDisplayAuthorized ? "Public redistribution authorization required" : this.providerConfigured ? this.primaryProvider.displayName : "Provider key not configured"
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
