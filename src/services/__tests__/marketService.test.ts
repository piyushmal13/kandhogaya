import { afterEach, describe, expect, it, vi } from 'vitest';
import { marketService } from '../marketService';

function response(payload: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: async () => payload
  } as Response;
}

describe('marketService — server-only market data boundary', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('uses only the same-origin market API and preserves null versus real values', async () => {
    const timestamp = new Date().toISOString();
    const fetchMock = vi.fn().mockResolvedValue(response([
      {
        symbol: 'BTC/USD',
        price: 64000.25,
        change_24h_pct: 0,
        bid: 63999.95,
        ask: 64000.55,
        status: 'live',
        timestamp,
        delay_seconds: 0,
        source: 'Binance Public Market Data'
      },
      {
        symbol: 'EUR/USD',
        price: null,
        change_24h_pct: null,
        bid: null,
        ask: null,
        status: 'unconfigured',
        timestamp: '',
        delay_seconds: 0,
        source: 'Commercial redistribution authorization required'
      }
    ]));
    vi.stubGlobal('fetch', fetchMock);

    const pairs = await marketService.getMarketPairs();
    const btc = pairs.find((pair) => pair.symbol === 'BTC/USD');
    const eur = pairs.find((pair) => pair.symbol === 'EUR/USD');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/^\/api\/intelligence\/market\?/);
    expect(btc).toMatchObject({
      rawPrice: 64000.25,
      changePct: 0,
      bid: 63999.95,
      ask: 64000.55,
      status: 'live',
      source: 'Binance Public Market Data'
    });
    expect(eur).toMatchObject({
      rawPrice: null,
      changePct: null,
      status: 'unconfigured'
    });
  });

  it('never falls back to direct vendor calls when the market API fails', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response({}, false, 503));
    vi.stubGlobal('fetch', fetchMock);

    const pairs = await marketService.getMarketPairs();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(pairs).toHaveLength(8);
    expect(pairs.every((pair) => pair.rawPrice === null && pair.status === 'unavailable')).toBe(true);
  });
});
