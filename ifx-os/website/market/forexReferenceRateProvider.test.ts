import { afterEach, describe, expect, it, vi } from 'vitest';
import { ForexReferenceRateProvider } from './forexReferenceRateProvider';

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const xml = "<Cube time='2026-12-11'><Cube currency='USD' rate='1.1'/><Cube currency='JPY' rate='165'/></Cube>";

describe('daily FX reference rates', () => {
  it('preserves the fixing date through weekend caching and coalesces requests', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-12T12:00:00Z'));
    const fetcher = vi.fn().mockResolvedValue({ ok: true, text: async () => xml });
    vi.stubGlobal('fetch', fetcher);
    const provider = new ForexReferenceRateProvider();
    const [eur, yen] = await Promise.all([provider.getQuote('EUR/USD'), provider.getQuote('USD/JPY')]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(eur).toMatchObject({ price: 1.1, status: 'reference_rate', timestamp: '2026-12-11T00:00:00.000Z', change_24h_pct: null });
    expect(yen?.price).toBe(150);
    fetcher.mockRejectedValue(new Error('offline'));
    vi.setSystemTime(new Date('2026-12-20T12:00:00Z'));
    expect(await provider.getQuote('EUR/USD')).toMatchObject({ price: null, status: 'unavailable' });
  });

  it('rejects undated and future data instead of assigning the current date', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T12:00:00Z'));
    for (const body of [xml, xml.replace(" time='2026-12-11'", '')]) {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, text: async () => body }));
      expect(await new ForexReferenceRateProvider().getQuote('EUR/USD')).toMatchObject({ price: null, status: 'unavailable' });
    }
  });
});
