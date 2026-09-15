/**
 * iFXTrades OS — Real-Source Smoke Records Pipeline Test
 * Location: /ifx-os/engine/__tests__/realSourcePipeline.test.ts
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { InMemoryEventRepository } from '../repository/inMemoryRepository';
import { CanonicalPipelineCoordinator } from '../persistence/pipelineCoordinator';
import { NormalizedIntakeRecord } from '../ingest/types';

describe('iFXTrades OS — Real-Source Smoke Records Pipeline Processing', () => {
  let repository: InMemoryEventRepository;
  let coordinator: CanonicalPipelineCoordinator;

  beforeEach(() => {
    repository = new InMemoryEventRepository();
    coordinator = new CanonicalPipelineCoordinator(repository);
  });

  // Real items observed from live smoke test run
  const ecbSmokeItem: NormalizedIntakeRecord = {
    source_id: 'SRC-T1-ECB-PRESS',
    source_tier: 1,
    source_type: 'central_bank',
    source_name: 'European Central Bank',
    external_id: 'ECB-SP-260911',
    canonical_url: 'https://www.ecb.europa.eu/press/key/date/2026/html/ecb.sp260911~a4d6526f00.en.pdf',
    headline: 'Philip R. Lane: Outlook for the euro area economy',
    raw_excerpt: 'Speech by Philip R. Lane, Member of the Executive Board of the ECB, at the European Economics Summit.',
    published_at: '2026-09-11T10:00:00Z',
    discovered_at: '2026-09-12T05:38:40.756Z',
    raw_checksum: 'ecb_smoke_hash_1111111111111111111111111111111111111111111111111111111111',
    currency_hints: ['EUR'],
    country_hints: [],
    asset_hints: []
  };

  const fedSmokeItem: NormalizedIntakeRecord = {
    source_id: 'SRC-T1-FED-PRESS',
    source_tier: 1,
    source_type: 'central_bank',
    source_name: 'Federal Reserve Board',
    external_id: 'FED-BCREG-20260911A',
    canonical_url: 'https://www.federalreserve.gov/newsevents/pressreleases/bcreg20260911a.htm',
    headline: 'Agencies seek comment on proposed third-party risk management guidance for banking organizations',
    raw_excerpt: 'The Federal Reserve Board, FDIC, and OCC today issued a joint release on regulatory supervision.',
    published_at: '2026-09-11T14:30:00Z',
    discovered_at: '2026-09-12T05:38:40.787Z',
    raw_checksum: 'fed_smoke_hash_2222222222222222222222222222222222222222222222222222222222',
    currency_hints: [],
    country_hints: [],
    asset_hints: []
  };

  const forexLiveSmokeItem: NormalizedIntakeRecord = {
    source_id: 'SRC-T2-FOREXLIVE',
    source_tier: 2,
    source_type: 'news_rss',
    source_name: 'ForexLive',
    external_id: 'FL-NEWS-100234',
    canonical_url: 'https://investinglive.com/news/investinglive-americas-fx-news-wrap-11-sept-us-cpi-keeps-fed-raises-odds-for-fed-rate-hike',
    headline: 'Americas FX news wrap 11 Sept: US CPI raises odds for Fed rate decision',
    raw_excerpt: 'US dollar advances across major currency pairs following release of core inflation statistics.',
    published_at: '2026-09-11T21:00:00Z',
    discovered_at: '2026-09-12T05:38:42.448Z',
    raw_checksum: 'fl_smoke_hash_3333333333333333333333333333333333333333333333333333333333',
    currency_hints: ['USD'],
    country_hints: ['US'],
    asset_hints: ['forex']
  };

  it('successfully processes real smoke feed items into canonical intelligence events', async () => {
    // 1. Process ECB Speech
    const ecbRes = await coordinator.processIntakeRecord(ecbSmokeItem);
    expect(ecbRes.status).toBe('created');
    expect(ecbRes.resolutionOutcome).toBe('NEW_EVENT');
    expect(ecbRes.classificationSummary).toContain('central_bank');

    // 2. Process Fed Regulatory Release
    const fedRes = await coordinator.processIntakeRecord(fedSmokeItem);
    expect(fedRes.status).toBe('created');
    expect(fedRes.resolutionOutcome).toBe('NEW_EVENT');
    expect(fedRes.classificationSummary).toContain('regulation');

    // 3. Process ForexLive Macro Wrap
    const flRes = await coordinator.processIntakeRecord(forexLiveSmokeItem);
    expect(flRes.status).toBe('created');
    expect(flRes.resolutionOutcome).toBe('NEW_EVENT');

    // Verify all 3 events exist distinct in repository
    const events = await repository.listEvents();
    expect(events).toHaveLength(3);

    // Verify source provenance attached to each
    const candidates = await repository.findPotentialMatches();
    expect(candidates).toHaveLength(3);
    expect(candidates.map(c => c.id)).toContain(ecbRes.eventId);
    expect(candidates.map(c => c.id)).toContain(fedRes.eventId);
    expect(candidates.map(c => c.id)).toContain(flRes.eventId);
  });
});
