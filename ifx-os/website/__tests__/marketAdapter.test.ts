/**
 * iFXTrades OS — Market Adapter Unit Tests
 * Location: /ifx-os/website/__tests__/marketAdapter.test.ts
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MarketAdapter } from '../market/marketAdapter';
import { MarketDataProvider, ProviderHealth, WebsiteMarketQuote } from '../market/types';

class MockLiveProvider implements MarketDataProvider {
  readonly providerId = 'mock_live';
  readonly displayName = 'Mock Live Provider';
  readonly delaySeconds = 0;

  async getQuotes(symbols: string[]): Promise<WebsiteMarketQuote[]> {
    return symbols.map(s => ({
      symbol: s,
      price: s.includes('JPY') ? 151.24 : 1.0942,
      change_24h_pct: 0.25,
      bid: 1.0941,
      ask: 1.0943,
      status: 'live' as const,
      timestamp: new Date().toISOString(),
      delay_seconds: 0,
      source: this.displayName
    }));
  }

  async getQuote(symbol: string): Promise<WebsiteMarketQuote | null> {
    const quotes = await this.getQuotes([symbol]);
    return quotes[0] || null;
  }

  async healthCheck(): Promise<ProviderHealth> {
    return {
      healthy: true,
      latencyMs: 15,
      lastChecked: new Date().toISOString()
    };
  }
}

class MockDelayedProvider implements MarketDataProvider {
  readonly providerId = 'mock_delayed';
  readonly displayName = 'Mock Delayed Provider';
  readonly delaySeconds = 900;

  async getQuotes(symbols: string[]): Promise<WebsiteMarketQuote[]> {
    return symbols.map(s => ({
      symbol: s,
      price: 1.2651,
      change_24h_pct: -0.15,
      bid: null,
      ask: null,
      status: 'delayed' as const,
      timestamp: new Date(Date.now() - 900000).toISOString(),
      delay_seconds: 900,
      source: this.displayName
    }));
  }

  async getQuote(symbol: string): Promise<WebsiteMarketQuote | null> {
    const quotes = await this.getQuotes([symbol]);
    return quotes[0] || null;
  }

  async healthCheck(): Promise<ProviderHealth> {
    return {
      healthy: true,
      latencyMs: 25,
      lastChecked: new Date().toISOString()
    };
  }
}

class MockFailingProvider implements MarketDataProvider {
  readonly providerId = 'mock_failing';
  readonly displayName = 'Mock Failing Provider';
  readonly delaySeconds = 0;

  async getQuotes(): Promise<WebsiteMarketQuote[]> {
    throw new Error('Provider connection timeout 504');
  }

  async getQuote(): Promise<WebsiteMarketQuote | null> {
    throw new Error('Provider connection timeout 504');
  }

  async healthCheck(): Promise<ProviderHealth> {
    return {
      healthy: false,
      latencyMs: 5000,
      message: 'Provider timeout',
      lastChecked: new Date().toISOString()
    };
  }
}

function createIsolatedAdapter(options: ConstructorParameters<typeof MarketAdapter>[0] = {}): MarketAdapter {
  // Unit tests must not depend on CI Supabase credentials or shared cache contents.
  return new MarketAdapter({
    ...options,
    sharedStore: options.sharedStore || {
      loadQuotes: async () => [],
      claimRefresh: async () => true,
      saveQuotes: async () => undefined
    }
  });
}

describe('MarketAdapter (Phase 7 Compliant)', () => {
  let adapter: MarketAdapter;

  beforeEach(() => {
    vi.stubEnv('TWELVEDATA_PUBLIC_REDISTRIBUTION_AUTHORIZED', 'true');
    vi.stubEnv('TWELVEDATA_API_KEY', 'test-provider-key');
    adapter = createIsolatedAdapter();
  });

  afterEach(() => vi.unstubAllEnvs());

  it('limits each provider refresh to eight symbols and reuses cached quotes', async () => {
    class CountingProvider extends MockLiveProvider {
      calls: string[][] = [];
      async getQuotes(symbols: string[]): Promise<WebsiteMarketQuote[]> {
        this.calls.push([...symbols]);
        return super.getQuotes(symbols);
      }
    }
    const provider = new CountingProvider();
    let lastClaimAt = 0;
    const quotaAdapter = createIsolatedAdapter({
      refreshIntervalMs: 15 * 60 * 1000,
      maxSymbolsPerRefresh: 10,
      sharedStore: {
        loadQuotes: async () => [],
        claimRefresh: async (refreshIntervalMs: number) => {
          const now = Date.now();
          if (now - lastClaimAt < refreshIntervalMs) return false;
          lastClaimAt = now;
          return true;
        },
        saveQuotes: async () => undefined
      }
    });
    quotaAdapter.setProvider(provider);

    const symbols = ['EUR/USD', 'GBP/USD', 'USD/JPY', 'AUD/USD', 'USD/CAD', 'USD/CHF', 'XAU/USD', 'XAG/USD', 'BTC/USD', 'ETH/USD'];
    const first = await quotaAdapter.getQuotes(symbols);
    const second = await quotaAdapter.getQuotes(symbols);

    expect(provider.calls).toHaveLength(1);
    expect(provider.calls[0]).toHaveLength(8);
    expect(first).toHaveLength(10);
    expect(second).toHaveLength(10);
    expect(second.filter(q => q.price !== null)).toHaveLength(8);
    expect(second.filter(q => q.status === 'unavailable')).toHaveLength(2);
  });

  it('returns UNCONFIGURED with null prices when the key or redistribution authorization is absent', async () => {
    vi.stubEnv('TWELVEDATA_PUBLIC_REDISTRIBUTION_AUTHORIZED', 'false');
    const unconfigured = createIsolatedAdapter();
    const quote = await unconfigured.getQuote('EUR/USD');
    expect(quote.status).toBe('unconfigured');
    expect(quote.price).toBeNull();
    expect(quote.source).toMatch(/authorization|required|not configured/i);
  });

  it('transitions unconfigured to live to stale_cache without changing quote values', async () => {
    vi.stubEnv('TWELVEDATA_PUBLIC_REDISTRIBUTION_AUTHORIZED', 'false');
    const stateful = createIsolatedAdapter();
    const before = await stateful.getQuote('EUR/USD');
    expect(before.status).toBe('unconfigured');
    expect(before.price).toBeNull();

    vi.stubEnv('TWELVEDATA_PUBLIC_REDISTRIBUTION_AUTHORIZED', 'true');
    const configured = createIsolatedAdapter({ primaryProvider: new MockLiveProvider() });
    const live = await configured.getQuote('EUR/USD');
    expect(live.status).toBe('live');
    expect(live.price).toBe(1.0942);

    configured.setProvider(new MockFailingProvider());
    const stale = await configured.getQuote('EUR/USD');
    expect(stale.status).toBe('stale_cache');
    expect(stale.price).toBe(1.0942);
  });

  it('normalizes currency pair symbols accurately', () => {
    expect(adapter.normalizeSymbol('eurusd')).toBe('EUR/USD');
    expect(adapter.normalizeSymbol('GBP/USD')).toBe('GBP/USD');
    expect(adapter.normalizeSymbol('BTCUSDT')).toBe('BTC/USD');
    expect(adapter.normalizeSymbol('XAUUSD')).toBe('XAU/USD');
  });

  it('returns valid quotes with status LIVE from a real-time provider', async () => {
    adapter.setProvider(new MockLiveProvider());
    const quotes = await adapter.getQuotes(['EUR/USD', 'USD/JPY']);

    expect(quotes).toHaveLength(2);
    expect(quotes[0].symbol).toBe('EUR/USD');
    expect(quotes[0].price).toBe(1.0942);
    expect(quotes[0].status).toBe('live');
    expect(quotes[0].delay_seconds).toBe(0);
    expect(typeof quotes[0].timestamp).toBe('string');
  });

  it('returns valid quotes with status DELAYED from a delayed provider', async () => {
    adapter.setProvider(new MockDelayedProvider());
    const quote = await adapter.getQuote('GBP/USD');

    expect(quote.symbol).toBe('GBP/USD');
    expect(quote.status).toBe('delayed');
    expect(quote.delay_seconds).toBe(900);
  });

  it('falls back to status STALE_CACHE with accurate timestamp if provider fails but cache exists', async () => {
    const cachedTime = new Date(Date.now() - 1000 * 60 * 15).toISOString(); // 15 mins old
    adapter.seedCache([
      {
        symbol: 'EUR/USD',
        price: 1.0915,
        change_24h_pct: 0.1,
        bid: null,
        ask: null,
        status: 'live',
        timestamp: cachedTime,
        delay_seconds: 0,
        source: 'Twelve Data'
      }
    ]);

    adapter.setProvider(new MockFailingProvider());
    const quote = await adapter.getQuote('EUR/USD');

    expect(quote.symbol).toBe('EUR/USD');
    expect(quote.price).toBe(1.0915);
    expect(quote.status).toBe('stale_cache');
    expect(quote.timestamp).toBe(cachedTime);
  });

  it('degrades truthfully to UNAVAILABLE with null price when provider fails and no cache exists', async () => {
    adapter.setProvider(new MockFailingProvider());
    const quote = await adapter.getQuote('BTC/USD');

    expect(quote.symbol).toBe('BTC/USD');
    expect(quote.price).toBeNull();
    expect(quote.change_24h_pct).toBeNull();
    expect(quote.status).toBe('unavailable');
  });

  it('handles provider rate limit (HTTP 429) truthfully without fabricating prices', async () => {
    class MockRateLimitedProvider implements MarketDataProvider {
      readonly providerId = 'mock_429';
      readonly displayName = 'Mock 429 Provider';
      readonly delaySeconds = 0;
      async getQuotes(): Promise<WebsiteMarketQuote[]> {
        // Simulates 429 rate limit payload
        return [];
      }
      async getQuote(): Promise<WebsiteMarketQuote | null> {
        return null;
      }
      async healthCheck(): Promise<ProviderHealth> {
        return { healthy: false, latencyMs: 120, message: 'Rate limited (429)', lastChecked: new Date().toISOString() };
      }
    }

    adapter.setProvider(new MockRateLimitedProvider());
    const quote = await adapter.getQuote('EUR/USD');
    expect(quote.status).toBe('unavailable');
    expect(quote.price).toBeNull();
  });

  it('marks cached data as UNAVAILABLE once it exceeds maxStaleMs', async () => {
    const expiredTime = new Date(Date.now() - 1000 * 60 * 120).toISOString(); // 2 hours old
    const tightAdapter = createIsolatedAdapter({ maxStaleMs: 1000 * 60 * 60 }); // 1 hour max stale
    tightAdapter.seedCache([
      {
        symbol: 'EUR/USD',
        price: 1.0915,
        change_24h_pct: 0.1,
        bid: null,
        ask: null,
        status: 'live',
        timestamp: expiredTime,
        delay_seconds: 0,
        source: 'Twelve Data'
      }
    ]);

    tightAdapter.setProvider(new MockFailingProvider());
    const quote = await tightAdapter.getQuote('EUR/USD');
    // Stale data past 60 min must NOT remain 'last_known'
    expect(quote.status).toBe('unavailable');
    expect(quote.price).toBeNull();
  });

  it('truthfully handles no-value or corrupt numeric responses without synthesis', async () => {
    class MockCorruptProvider implements MarketDataProvider {
      readonly providerId = 'mock_corrupt';
      readonly displayName = 'Mock Corrupt Provider';
      readonly delaySeconds = 0;
      async getQuotes(symbols: string[]): Promise<WebsiteMarketQuote[]> {
        return symbols.map(s => ({
          symbol: s,
          price: null,
          change_24h_pct: null,
          bid: null,
          ask: null,
          status: 'unavailable' as const,
          timestamp: new Date().toISOString(),
          delay_seconds: 0,
          source: this.displayName
        }));
      }
      async getQuote(symbol: string): Promise<WebsiteMarketQuote | null> {
        const quotes = await this.getQuotes([symbol]);
        return quotes[0] || null;
      }
      async healthCheck(): Promise<ProviderHealth> {
        return { healthy: true, latencyMs: 10, lastChecked: new Date().toISOString() };
      }
    }

    adapter.setProvider(new MockCorruptProvider());
    const quote = await adapter.getQuote('XAU/USD');
    expect(quote.status).toBe('unavailable');
    expect(quote.price).toBeNull();
    expect(quote.change_24h_pct).toBeNull();
  });

  it('never outputs synthetic jitter, NaN, or Math.random() values', async () => {
    adapter.setProvider(new MockLiveProvider());
    const quotes = await adapter.getQuotes(['EUR/USD', 'USD/JPY']);

    for (const q of quotes) {
      if (q.price !== null) {
        expect(Number.isNaN(q.price)).toBe(false);
        expect(Number.isFinite(q.price)).toBe(true);
      }
    }
  });
});
