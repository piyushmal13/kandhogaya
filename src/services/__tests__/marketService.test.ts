import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockSupabase } = vi.hoisted(() => ({
  mockSupabase: { from: vi.fn() }
}));

vi.mock('../../lib/supabase', () => ({ supabase: mockSupabase }));

import { marketService } from '../marketService';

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
