/**
 * iFXTrades OS — Full Offline Pipeline Integration Test
 * Location: /ifx-os/engine/__tests__/pipeline.integration.test.ts
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { InMemoryEventRepository } from '../repository/inMemoryRepository';
import { CanonicalPipelineCoordinator } from '../persistence/pipelineCoordinator';
import { NormalizedIntakeRecord } from '../ingest/types';

describe('iFXTrades OS — Full End-to-End Pipeline Integration', () => {
  let repository: InMemoryEventRepository;
  let coordinator: CanonicalPipelineCoordinator;

  beforeEach(() => {
    repository = new InMemoryEventRepository();
    coordinator = new CanonicalPipelineCoordinator(repository);
  });

  const fedIntakeRecord: NormalizedIntakeRecord = {
    source_id: 'SRC-T1-FED-PRESS',
    source_tier: 1,
    source_type: 'central_bank',
    source_name: 'Federal Reserve Board',
    external_id: 'FOMC-20261104-DECISION',
    canonical_url: 'https://www.federalreserve.gov/newsevents/pressreleases/monetary20261104a.htm',
    headline: 'Federal Reserve holds target rate at 5.25%-5.50%',
    raw_excerpt: 'The FOMC decided unanimously to leave the federal funds target range at 5.25% to 5.50%.',
    published_at: '2026-11-04T18:00:00Z',
    discovered_at: '2026-11-04T18:00:04Z',
    raw_checksum: 'fed_checksum_sha256_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    currency_hints: ['USD', 'EUR', 'GBP', 'JPY'],
    country_hints: ['US'],
    asset_hints: ['forex', 'fixed_income'],
    event_type_hint: 'interest_rate'
  };

  const forexLiveIntakeRecord: NormalizedIntakeRecord = {
    source_id: 'SRC-T2-FOREXLIVE',
    source_tier: 2,
    source_type: 'news_rss',
    source_name: 'ForexLive',
    external_id: 'FL-20261104-FED-HOLD',
    canonical_url: 'https://www.forexlive.com/centralbank/fed-holds-rates-at-550-20261104/',
    headline: 'Federal Reserve holds interest rates at 5.25%-5.50%',
    raw_excerpt: 'Breaking: FOMC keeps rates on hold at 5.25-5.50% in unanimous vote.',
    published_at: '2026-11-04T18:01:20Z',
    discovered_at: '2026-11-04T18:01:25Z',
    raw_checksum: 'forexlive_checksum_sha256_bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    currency_hints: ['USD'],
    country_hints: ['US'],
    asset_hints: ['forex'],
    event_type_hint: 'interest_rate'
  };

  it('Pipeline Flow: Intake -> Resolution -> Canonical Event + Provenance + Scoring + Calendar', async () => {
    // Execute Primary Intake Record
    const result = await coordinator.processIntakeRecord(fedIntakeRecord);

    expect(result.status).toBe('created');
    expect(result.resolutionOutcome).toBe('NEW_EVENT');
    expect(result.impactScore).toBeGreaterThanOrEqual(8.0);
    expect(result.eventId).toBeDefined();

    // Verify Repository State
    const allEvents = await repository.listEvents();
    expect(allEvents).toHaveLength(1);
    const event = allEvents[0];
    expect(event.event_key).toBe(result.eventKey);
    expect(event.event_type).toBe('interest_rate');
    expect(event.category).toBe('central_bank');
    expect(event.currency).toBe('USD');
    expect(event.facts).toHaveLength(1);
    expect(event.facts[0].actual).toBe(5.50);

    // Verify Score State
    const score = await repository.getScoreByEventId(event.id);
    expect(score).not.toBeNull();
    expect(score?.scoring_version).toBe('v1.0.0');
    expect(score?.impact_score).toBe(result.impactScore);
  });

  it('Idempotency: Reprocessing identical record produces duplicate_skipped without duplicating rows', async () => {
    // First run creates
    const run1 = await coordinator.processIntakeRecord(fedIntakeRecord);
    expect(run1.status).toBe('created');

    // Second run must skip
    const run2 = await coordinator.processIntakeRecord(fedIntakeRecord);
    expect(run2.status).toBe('duplicate_skipped');
    expect(run2.resolutionOutcome).toBe('DUPLICATE_EVENT');

    // Exactly 1 event exists
    const allEvents = await repository.listEvents();
    expect(allEvents).toHaveLength(1);
  });

  it('Multi-Source Cross-Resolution: Attaches secondary source to existing canonical event', async () => {
    // 1. Process primary Fed release
    const run1 = await coordinator.processIntakeRecord(fedIntakeRecord);
    expect(run1.status).toBe('created');

    // 2. Process secondary ForexLive report covering the same event
    const run2 = await coordinator.processIntakeRecord(forexLiveIntakeRecord);
    expect(run2.status).toBe('updated');
    expect(run2.resolutionOutcome).toBe('UPDATE_TO_EXISTING_EVENT');
    expect(run2.eventKey).toBe(run1.eventKey);

    // Event count remains 1 (no duplicate event created!)
    const allEvents = await repository.listEvents();
    expect(allEvents).toHaveLength(1);

    // Both sources are associated with the canonical event
    const candidates = await repository.findPotentialMatches();
    expect(candidates[0].external_ids).toHaveLength(2);
    expect(candidates[0].external_ids).toContain('SRC-T1-FED-PRESS:FOMC-20261104-DECISION');
    expect(candidates[0].external_ids).toContain('SRC-T2-FOREXLIVE:FL-20261104-FED-HOLD');
  });

  it('Deterministic Replay Invariant: Same normalized input produces identical event key and classification', async () => {
    // Run A in repository A
    const repoA = new InMemoryEventRepository();
    const coordA = new CanonicalPipelineCoordinator(repoA);
    const resultA = await coordA.processIntakeRecord(fedIntakeRecord);

    // Run B in fresh repository B
    const repoB = new InMemoryEventRepository();
    const coordB = new CanonicalPipelineCoordinator(repoB);
    const resultB = await coordB.processIntakeRecord(fedIntakeRecord);

    expect(resultA.eventKey).toBe(resultB.eventKey);
    expect(resultA.eventId).toBe(resultB.eventId);
    expect(resultA.classificationSummary).toBe(resultB.classificationSummary);
    expect(resultA.impactScore).toBe(resultB.impactScore);
  });
});
