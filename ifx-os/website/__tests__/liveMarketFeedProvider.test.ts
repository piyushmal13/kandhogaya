import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LiveMarketFeedProvider } from '../market/liveMarketFeedProvider';

const BINANCE_BTC_TICKER_URL = 'https://api.binance.com/api/v3/ticker/24hr?symbol=BTCUSDT';

describe('LiveMarketFeedProvider', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('uses the approved Binance BTC ticker and preserves provider values', async () => {
    const closeTime = Date.now() - 30_000;
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        lastPrice: '65234.12',
        bidPrice: '65234.10',
        askPrice: '65234.14',
        priceChangePercent: '-1.25',
        closeTime
      })
    });
    vi.stubGlobal('fetch', fetchMock);

    const quotes = await new LiveMarketFeedProvider().getQuotes(['EUR/USD', 'XAU/USD', 'BTC/USD']);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(BINANCE_BTC_TICKER_URL, expect.objectContaining({
      headers: { Accept: 'application/json' },
      signal: expect.anything()
    }));
    expect(quotes).toHaveLength(1);
    expect(quotes[0]).toMatchObject({
      symbol: 'BTC/USD',
      price: 65234.12,
      change_24h_pct: -1.25,
      bid: 65234.1,
      ask: 65234.14,
      status: 'live',
      timestamp: new Date(closeTime).toISOString(),
      delay_seconds: 30,
      source: 'Binance Spot 24h ticker (BTCUSDT)'
    });
  });

  it('does not call a public provider for FX, metals, or unsupported crypto symbols', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const quotes = await new LiveMarketFeedProvider().getQuotes(['EUR/USD', 'XAU/USD', 'ETH/USD']);

    expect(quotes).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns no quote for an invalid or unavailable Binance response', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ lastPrice: '0', bidPrice: '0', askPrice: '0', closeTime: 'invalid' })
    });
    vi.stubGlobal('fetch', fetchMock);

    const quotes = await new LiveMarketFeedProvider().getQuotes(['BTC/USD']);

    expect(quotes).toEqual([]);
  });

  it('marks an old exchange timestamp as delayed instead of live', async () => {
    const closeTime = Date.now() - 120_000;
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        lastPrice: '65234.12',
        bidPrice: '65234.10',
        askPrice: '65234.14',
        priceChangePercent: '0.5',
        closeTime
      })
    }));

    const [quote] = await new LiveMarketFeedProvider().getQuotes(['BTC/USD']);

    expect(quote.status).toBe('delayed');
    expect(quote.delay_seconds).toBeGreaterThan(60);
  });
});
