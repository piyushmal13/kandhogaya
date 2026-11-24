import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockSupabase } = vi.hoisted(() => ({
  mockSupabase: { from: vi.fn() }
}));

vi.mock('../../lib/supabase', () => ({ supabase: mockSupabase }));

import { marketService, normalizeMarketQuote } from '../marketService';

describe('marketService browser boundary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    mockSupabase.from.mockImplementation(() => ({
      select: vi.fn().mockReturnValue({
        in: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({
            data: [],
            error: { message: 'Market cache unavailable in this test' }
          })
        })
      })
    }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('uses only the same-origin market API and never calls provider hosts from the browser', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 503 });
    vi.stubGlobal('fetch', fetchMock);

    const items = await marketService.getMarketPairs();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toMatch(/^\/api\/intelligence\/market\?/);
    expect(items).toHaveLength(8);
    expect(items.every(item => item.rawPrice === null && item.status === 'unavailable')).toBe(true);
    expect(mockSupabase.from).toHaveBeenCalledWith('market_data');
  });
});


describe('market quote boundary normalization', () => {
  it('rejects malformed provider payloads', () => {
    expect(normalizeMarketQuote(null)).toBeNull();
    expect(normalizeMarketQuote([])).toBeNull();
    expect(normalizeMarketQuote({ price: 100 })).toBeNull();
    expect(normalizeMarketQuote({ symbol: '   ', price: 100 })).toBeNull();
  });

  it('normalizes numeric strings and preserves verified quote metadata', () => {
    expect(normalizeMarketQuote({
      symbol: ' EUR/USD ',
      price: '1.0842',
      change_24h_pct: '-0.35',
      bid: '1.0841',
      ask: '1.0843',
      status: 'live',
      timestamp: '2026-11-24T03:00:00.000Z',
      delay_seconds: '12.9',
      source: ' Provider A '
    })).toEqual({
      symbol: 'EUR/USD',
      price: 1.0842,
      change_24h_pct: -0.35,
      bid: 1.0841,
      ask: 1.0843,
      status: 'live',
      timestamp: '2026-11-24T03:00:00.000Z',
      delay_seconds: 12,
      source: 'Provider A'
    });
  });

  it('fails closed on invalid price, side quotes, status, timestamp, and delay', () => {
    expect(normalizeMarketQuote({
      symbol: 'XAU/USD',
      price: '-1',
      change_24h_pct: '',
      bid: true,
      ask: '0',
      status: 'streaming',
      timestamp: 'not-a-date',
      delay_seconds: '-4',
      source: ''
    })).toEqual({
      symbol: 'XAU/USD',
      price: null,
      change_24h_pct: null,
      bid: null,
      ask: null,
      status: 'unavailable',
      timestamp: '',
      delay_seconds: 0,
      source: 'Unknown provider'
    });
  });
});
