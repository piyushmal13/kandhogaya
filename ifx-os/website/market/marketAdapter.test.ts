import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MarketAdapter, type SharedMarketStore } from './marketAdapter';
import type { MarketDataProvider, WebsiteMarketQuote } from './types';

const quote: WebsiteMarketQuote = {
  symbol: 'EUR/USD', price: 1.08, change_24h_pct: 0.2, bid: null, ask: null,
  status: 'delayed', timestamp: new Date(Date.now() - 1000).toISOString(), delay_seconds: 900, source: 'fixture'
};

const provider = (): MarketDataProvider => ({
  providerId: 'fixture', displayName: 'Fixture', delaySeconds: 0,
  getQuotes: vi.fn(async (symbols: string[]) => symbols.includes('EUR/USD') ? [quote] : []),
  getQuote: vi.fn(async (symbol: string) => symbol === 'EUR/USD' ? quote : null),
  healthCheck: vi.fn(async () => ({ healthy: true, latencyMs: 1, message: 'fixture', lastChecked: quote.timestamp }))
});

const store = (claim: boolean, cached: WebsiteMarketQuote[] = []): SharedMarketStore => ({
  loadQuotes: vi.fn(async () => cached),
  claimRefresh: vi.fn(async () => claim),
  saveQuotes: vi.fn(async () => undefined)
});

describe('MarketAdapter shared refresh quota', () => {
  beforeEach(() => {
    process.env.TWELVEDATA_PUBLIC_REDISTRIBUTION_AUTHORIZED = 'true';
  });

  it('uses the shared atomic claim before spending provider quota and persists accepted quotes', async () => {
    const source = provider();
    const shared = store(true);
    const adapter = new MarketAdapter({ primaryProvider: source, sharedStore: shared });
    const result = await adapter.getQuotes(['EUR/USD']);
    expect(shared.loadQuotes).toHaveBeenCalledWith(['EUR/USD']);
    expect(shared.claimRefresh).toHaveBeenCalled();
    expect(source.getQuotes).toHaveBeenCalledWith(['EUR/USD']);
    expect(shared.saveQuotes).toHaveBeenCalled();
    expect(result[0].price).toBe(1.08);
  });

  it('does not call the provider when another instance owns the shared refresh window', async () => {
    const source = provider();
    const shared = store(false, [{ ...quote, status: 'stale_cache' }]);
    const adapter = new MarketAdapter({ primaryProvider: source, sharedStore: shared });
    const result = await adapter.getQuotes(['EUR/USD']);
    expect(source.getQuotes).not.toHaveBeenCalled();
    expect(result[0].price).toBe(1.08);
    expect(result[0].status).toBe('stale_cache');
  });

  it('fails closed when the shared quota service is unavailable', async () => {
    const source = provider();
    const shared = store(false);
    vi.mocked(shared.claimRefresh).mockRejectedValue(new Error('database unavailable'));
    const adapter = new MarketAdapter({ primaryProvider: source, sharedStore: shared });
    const result = await adapter.getQuotes(['EUR/USD']);
    expect(source.getQuotes).not.toHaveBeenCalled();
    expect(result[0].price).toBeNull();
  });
});
