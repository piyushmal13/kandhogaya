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
import { FreeForexProvider } from './freeForexProvider';

export interface SharedMarketStore {
  loadQuotes(symbols: string[]): Promise<WebsiteMarketQuote[]>;
  claimRefresh(refreshIntervalMs: number): Promise<boolean>;
  saveQuotes(quotes: WebsiteMarketQuote[]): Promise<void>;
}

function createSupabaseMarketStore(): SharedMarketStore | undefined {
  const env: Record<string, string | undefined> = typeof process !== 'undefined' && process.env ? process.env : {};
  const url = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SERVICE_KEY || '';
  if (!url || !serviceKey) return undefined;

  const request = async (path: string, init: RequestInit = {}) => {
    const response = await fetch(`${url}/rest/v1/${path}`, {
      ...init,
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
        ...(init.headers || {})
      }
    });
    if (!response.ok) throw new Error(`Shared market store request failed (${response.status})`);
    return response.status === 204 ? null : response.json();
  };

  return {
    async loadQuotes(symbols) {
      if (!symbols.length) return [];
      const filter = symbols.map(symbol => encodeURIComponent(symbol)).join(',');
      const rows = await request(`market_quote_cache?symbol=in.(${filter})&select=symbol,price,change_24h_pct,quote_timestamp,delay_seconds,source`);
      return (Array.isArray(rows) ? rows : []).flatMap((row: any) => {
        const price = Number(row.price);
        const timestamp = String(row.quote_timestamp || '');
        if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(Date.parse(timestamp))) return [];
        return [{
          symbol: String(row.symbol),
          price,
          change_24h_pct: row.change_24h_pct === null ? null : Number(row.change_24h_pct),
          bid: null,
          ask: null,
          status: 'stale_cache' as const,
          timestamp,
          delay_seconds: Math.max(0, Number(row.delay_seconds) || 0),
          source: String(row.source || 'Supabase shared market cache')
        }];
      });
    },
    async claimRefresh(refreshIntervalMs) {
      const result = await request('rpc/ifx_claim_market_quote_refresh', {
        method: 'POST',
        body: JSON.stringify({ p_interval_seconds: Math.ceil(refreshIntervalMs / 1000) })
      });
      return result === true || (Array.isArray(result) && result[0] === true);
    },
    async saveQuotes(quotes) {
      const rows = quotes.filter(quote =>
        quote.price !== null && Number.isFinite(quote.price) && quote.price > 0 &&
        Number.isFinite(Date.parse(quote.timestamp))
      ).map(quote => ({
        symbol: quote.symbol,
        price: quote.price,
        change_24h_pct: quote.change_24h_pct,
        quote_timestamp: quote.timestamp,
        delay_seconds: quote.delay_seconds,
        source: quote.source
      }));
      if (!rows.length) return;
      await request('market_quote_cache?on_conflict=symbol', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(rows)
      });
    }
  };
}

export interface MarketAdapterOptions {
  primaryProvider?: MarketDataProvider;
  maxStaleMs?: number;
  refreshIntervalMs?: number;
  maxSymbolsPerRefresh?: number;
  sharedStore?: SharedMarketStore;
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
  private readonly sharedStore?: SharedMarketStore;

  constructor(options: MarketAdapterOptions = {}) {
    const env: Record<string, string | undefined> = typeof process !== 'undefined' && process.env ? process.env : {};
    this.publicDisplayAuthorized = env.TWELVEDATA_PUBLIC_REDISTRIBUTION_AUTHORIZED === 'true';
    // Only a server-side key may be used. VITE_ variables can be exposed to the browser bundle.
    const apiKey = this.publicDisplayAuthorized ? (env.TWELVEDATA_API_KEY || '') : '';
    const configuredDelay = Number(env.TWELVEDATA_DELAY_SECONDS ?? 900);
    const configuredRefresh = Number(env.TWELVEDATA_REFRESH_INTERVAL_SECONDS ?? 900);
    const configuredBatchSize = Number(env.TWELVEDATA_MAX_SYMBOLS_PER_REFRESH ?? 8);
    const refreshInterval = options.refreshIntervalMs ??
      (Number.isFinite(configuredRefresh) ? configuredRefresh * 1000 : 15 * 60 * 1000);
    const batchSize = options.maxSymbolsPerRefresh ??
      (Number.isFinite(configuredBatchSize) ? Math.floor(configuredBatchSize) : 8);

    this.sharedStore = options.sharedStore || createSupabaseMarketStore();
    if (options.primaryProvider) {
      this.primaryProvider = options.primaryProvider;
      this.providerConfigured = true;
    } else if (this.publicDisplayAuthorized && apiKey) {
      this.primaryProvider = new TwelveDataProvider({
        apiKey,
        delaySeconds: Number.isFinite(configuredDelay) ? configuredDelay : 900
      });
      this.providerConfigured = true;
    } else if (this.publicDisplayAuthorized) {
      // Public display authorized but no Twelve Data key: fall back to the ECB daily reference provider
      this.primaryProvider = new FreeForexProvider();
      this.providerConfigured = true;
    } else {
      this.primaryProvider = new FreeForexProvider();
      this.providerConfigured = false;
    }
    this.maxStaleMs = options.maxStaleMs ?? 60 * 60 * 1000;
    this.refreshIntervalMs = Math.max(15 * 60 * 1000, refreshInterval);
    this.maxSymbolsPerRefresh = Math.min(8, Math.max(1, Math.floor(batchSize)));
  }

  setProvider(provider: MarketDataProvider): void {
    this.primaryProvider = provider;
    this.providerConfigured = true;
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

    if (this.sharedStore) {
      // Shared quotes are read before deciding whether this instance may spend
      // provider credits. Database failures never open a per-instance bypass.
      try {
        this.seedCache(await this.sharedStore.loadQuotes(normalized));
      } catch {
        // Keep authentic in-memory snapshots; the shared claim below remains fail-closed.
      }
    }

    const now = Date.now();
    let refreshDue = now - this.lastProviderRefreshAt >= this.refreshIntervalMs;
    if (this.sharedStore) {
      try {
        refreshDue = await this.sharedStore.claimRefresh(this.refreshIntervalMs);
      } catch {
        refreshDue = false;
      }
    }

    if (refreshDue) {
      // The database claim is atomic across instances. Without shared storage,
      // this timestamp protects concurrent requests in this runtime.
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
        const acceptedQuotes: WebsiteMarketQuote[] = [];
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
            status: quote.status === 'reference_rate' ? 'reference_rate' : quote.delay_seconds + ageSeconds > 0 ? 'delayed' : 'live',
            delay_seconds: Math.max(quote.delay_seconds, ageSeconds)
          } as WebsiteMarketQuote;
          this.cache.set(symbol, { quote: valid, fetchedAt: now });
          acceptedQuotes.push(valid);
        }
        if (this.sharedStore && acceptedQuotes.length) {
          try { await this.sharedStore.saveQuotes(acceptedQuotes); } catch {
            // Keep the valid response and local cache; the next refresh claim remains DB-controlled.
          }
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
        return !this.lastProviderRefreshFailed && cacheAge <= this.refreshIntervalMs
          ? cached.quote
          : { ...cached.quote, status: 'stale_cache' as const };
      }

      return {
        symbol,
        price: null,
        change_24h_pct: null,
        bid: null,
        ask: null,
        status: 'unavailable' as const,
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
