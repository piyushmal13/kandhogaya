import { afterEach, describe, expect, it, vi } from 'vitest';
import { LiveMarketFeedProvider } from './liveMarketFeedProvider';

function response(payload: unknown): Response {
  return {
    ok: true,
    status: 200,
    json: async () => payload
  } as Response;
}

describe('LiveMarketFeedProvider — approved crypto-only fallback', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns only source-provided BTC values and the exchange close timestamp', async () => {
    const closeTime = Date.now() - 1_000;
    const fetchMock = vi.fn().mockResolvedValue(response({
      symbol: 'BTCUSDT',
      lastPrice: '64000.25',
      priceChangePercent: '0',
      bidPrice: '63999.95',
      askPrice: '64000.55',
      closeTime
    }));
    vi.stubGlobal('fetch', fetchMock);

    const provider = new LiveMarketFeedProvider();
    const quotes = await provider.getQuotes(['EUR/USD', 'BTC/USD', 'XAU/USD']);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain('api.binance.com/api/v3/ticker/24hr');
    expect(quotes).toHaveLength(1);
    expect(quotes[0]).toMatchObject({
      symbol: 'BTC/USD',
      price: 64000.25,
      change_24h_pct: 0,
      bid: 63999.95,
      ask: 64000.55,
      timestamp: new Date(closeTime).toISOString(),
      source: 'Binance Public Market Data'
    });
    expect(['live', 'delayed']).toContain(quotes[0].status);
  });

  it('does not request unsupported FX or metals instruments', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const provider = new LiveMarketFeedProvider();
    const quotes = await provider.getQuotes(['EUR/USD', 'GBP/USD', 'XAU/USD']);

    expect(quotes).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not invent prices, changes, spreads, or timestamps when the source fails', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('provider unavailable'));
    vi.stubGlobal('fetch', fetchMock);

    const provider = new LiveMarketFeedProvider();
    const quotes = await provider.getQuotes(['BTC/USD']);

    expect(quotes).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('rejects a source response without an exchange timestamp', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({
      symbol: 'BTCUSDT',
      lastPrice: '64000',
      priceChangePercent: '2.1',
      bidPrice: '63999',
      askPrice: '64001'
    })));

    const provider = new LiveMarketFeedProvider();
    await expect(provider.getQuotes(['BTC/USD'])).resolves.toEqual([]);
  });
});
