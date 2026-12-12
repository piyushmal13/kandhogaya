import { afterEach, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
vi.mock('../../ifx-os/website/adapters/websiteAdapter', () => ({ websiteIntelligenceAdapter: {} }));
vi.mock('../../ifx-os/website/market/marketAdapter', () => ({ websiteMarketAdapter: { getQuotes: vi.fn() } }));
vi.mock('../../ifx-os/website/market/liveMarketFeedProvider', () => ({
  LiveMarketFeedProvider: vi.fn(function LiveMarketFeedProviderMock() {
    return { getQuotes: vi.fn().mockResolvedValue([]) };
  })
}));
vi.mock('../../ifx-os/website/market/forexReferenceRateProvider', () => ({ defaultForexReferenceRateProvider: { getQuotes: vi.fn() } }));
vi.mock('../services/freeNewsWireService', () => ({}));
vi.mock('./BroadcastController', () => ({}));
vi.mock('./SeoController', () => ({}));
vi.mock('../services/liveCalendarService', () => ({}));
vi.mock('../services/liveOhlcvService', () => ({ getLiveMultiAssetBoard: vi.fn() }));
vi.mock('../services/eventExplainerService', () => ({}));
import { IntelligenceController } from './IntelligenceController';
import { websiteMarketAdapter } from '../../ifx-os/website/market/marketAdapter';
import { defaultForexReferenceRateProvider } from '../../ifx-os/website/market/forexReferenceRateProvider';
import { getLiveMultiAssetBoard } from '../services/liveOhlcvService';
afterEach(() => vi.clearAllMocks());
it('retains dated ECB reference rates and never mixes another feed percentage into the price', async () => {
  vi.mocked(websiteMarketAdapter.getQuotes).mockResolvedValue([]);
  const reference = { symbol: 'EUR/USD', price: 1.1, timestamp: '2026-12-11T00:00:00Z', status: 'reference_rate' as const, change_24h_pct: null, bid: null, ask: null, source: 'ECB', delay_seconds: 86400 };
  vi.mocked(defaultForexReferenceRateProvider.getQuotes).mockResolvedValue([reference]);
  const json = vi.fn();
  const res = { setHeader: vi.fn(), status: vi.fn().mockReturnValue({ json }) } as unknown as Response;
  await IntelligenceController.getMarketQuotes({ query: { symbols: 'EUR/USD' } } as unknown as Request, res);
  expect(json).toHaveBeenCalledWith([reference]);
  expect(getLiveMultiAssetBoard).not.toHaveBeenCalled();
});
