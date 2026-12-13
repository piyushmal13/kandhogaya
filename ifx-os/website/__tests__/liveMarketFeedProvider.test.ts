import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LiveMarketFeedProvider } from '../market/liveMarketFeedProvider';

const BINANCE_TICKER_URL = 'https://api.binance.com/api/v3/ticker/24hr?symbols=%5B%22BTCUSDT%22,%22ETHUSDT%22%5D';

const response = (payload: unknown, ok = true) => ({
  ok,
  json: async () => payload,
});

describe('LiveMarketFeedProvider', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('batches Binance BTC and ETH quotes and preserves exchange timestamps', async () => {
    const closeTime = Date.now() - 30_000;
    const fetchMock = vi.fn().mockResolvedValue(response([
      { symbol: 'BTCUSDT', lastPrice: '65234.12', bidPrice: '65234.10', askPrice: '65234.14', priceChangePercent: '-1.25', closeTime },
      { symbol: 'ETHUSDT', lastPrice: '3520.12', bidPrice: '3520.10', askPrice: '3520.14', priceChangePercent: '0.75', closeTime },
    ]));
    vi.stubGlobal('fetch', fetchMock);

    const quotes = await new LiveMarketFeedProvider().getQuotes(['EUR/USD', 'BTC/USD', 'ETH/USD']);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(BINANCE_TICKER_URL, expect.objectContaining({
      headers: { Accept: 'application/json' },
      signal: expect.anything(),
    }));
    expect(quotes).toHaveLength(2);
    expect(quotes).toEqual(expect.arrayContaining([
      expect.objectContaining({ symbol: 'BTC/USD', price: 65234.12, status: 'live', delay_seconds: 30, change_24h_pct: -1.25 }),
      expect.objectContaining({ symbol: 'ETH/USD', price: 3520.12, status: 'live', delay_seconds: 30, change_24h_pct: 0.75 }),
    ]));
  });

  it('uses Gold API for a live XAU quote and keeps the provider source explicit', async () => {
    const updatedAt = new Date(Date.now() - 8_000).toISOString();
    const fetchMock = vi.fn().mockResolvedValue(response({ symbol: 'XAU', price: 3731.42, updatedAt }));
    vi.stubGlobal('fetch', fetchMock);

    const [quote] = await new LiveMarketFeedProvider().getQuotes(['XAU/USD']);

    expect(fetchMock).toHaveBeenCalledWith('https://api.gold-api.com/price/XAU', expect.anything());
    expect(quote).toMatchObject({ symbol: 'XAU/USD', price: 3731.42, status: 'live', source: 'Gold API spot XAU/USD' });
  });

  it('does not call public live feeds for FX symbols', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(new LiveMarketFeedProvider().getQuotes(['EUR/USD', 'GBP/USD'])).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('marks old exchange timestamps as delayed instead of live', async () => {
    const closeTime = Date.now() - 120_000;
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response([
      { symbol: 'BTCUSDT', lastPrice: '65234.12', closeTime },
    ])));

    const [quote] = await new LiveMarketFeedProvider().getQuotes(['BTC/USD']);

    expect(quote.status).toBe('delayed');
    expect(quote.delay_seconds).toBeGreaterThan(60);
  });

  it('drops malformed or future-dated provider responses', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response([
      { symbol: 'BTCUSDT', lastPrice: '0', closeTime: Date.now() },
      { symbol: 'ETHUSDT', lastPrice: '2000', closeTime: Date.now() + 120_000 },
    ]));
    vi.stubGlobal('fetch', fetchMock);

    await expect(new LiveMarketFeedProvider().getQuotes(['BTC/USD', 'ETH/USD'])).resolves.toEqual([]);
  });
});
