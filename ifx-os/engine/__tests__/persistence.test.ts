/**
 * iFXTrades OS — Persistence Subsystem & Transaction Integrity Test Suite
 * Location: /ifx-os/engine/__tests__/persistence.test.ts
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { InMemoryEventRepository } from '../repository/inMemoryRepository';
import { EnvironmentGuard } from '../persistence/environmentGuard';
import { IfxEvent } from '../../contracts/events';
import { IfxEventSource } from '../../contracts/sources';
import { IfxEventScore } from '../../contracts/scores';
import { IfxEconomicCalendarItem } from '../../contracts/market';

describe('iFXTrades OS — Persistence Repository & Transaction Safety', () => {
  let repository: InMemoryEventRepository;

  beforeEach(() => {
    repository = new InMemoryEventRepository();
  });

  const sampleEvent: IfxEvent = {
    id: 'e1111111-1111-4111-8111-111111111111',
    event_key: 'evt_fed_holds_rates_2026_09_16',
    canonical_url: 'https://federalreserve.gov/press',
    headline: 'Federal Reserve Holds Rates at 5.50%',
    summary: 'The FOMC held rates steady.',
    event_type: 'interest_rate',
    category: 'central_bank',
    country: 'US',
    currency: 'USD',
    currencies: ['USD', 'EUR'],
    asset: 'forex',
    assets: ['forex', 'fixed_income'],
    instrument: 'EURUSD',
    instruments: ['EURUSD'],
    published_at: '2026-09-16T18:00:00Z',
    detected_at: '2026-09-16T18:00:02Z',
    facts: [],
    impact_score: 9.0,
    confidence_score: 1.0,
    content_status: 'ready',
    processing_status: 'scored',
    created_at: '2026-09-16T18:00:02Z',
    updated_at: '2026-09-16T18:00:02Z'
  };

  const sampleSource: IfxEventSource = {
    id: 's1111111-1111-4111-8111-111111111111',
    event_id: sampleEvent.id,
    source_id: 'SRC-T1-FED-PRESS',
    source_name: 'Federal Reserve',
    source_type: 'central_bank',
    source_tier: 1,
    source_url: 'https://federalreserve.gov/press',
    external_id: 'FOMC-20260916',
    headline: sampleEvent.headline,
    payload_hash: 'hash_payload_11111111111111111111111111111111111111111111111111111111',
    raw_checksum: 'hash_checksum_11111111111111111111111111111111111111111111111111111111',
    published_at: sampleEvent.published_at,
    discovered_at: sampleEvent.detected_at,
    is_primary: true,
    confidence: 1.0,
    created_at: sampleEvent.created_at
  };

  const sampleScore: IfxEventScore = {
    id: 'sc111111-1111-4111-8111-111111111111',
    event_id: sampleEvent.id,
    impact_score: 9.0,
    source_confidence: 1.0,
    market_relevance: 1.0,
    currency_relevance: 0.85,
    surprise_factor: 0.10,
    central_bank_factor: 1.0,
    cross_market_factor: 0.85,
    scoring_version: 'v1.0.0',
    created_at: sampleEvent.created_at
  };

  it('persists event, source, and score atomically in a single transaction', async () => {
    const result = await repository.persistCanonicalEventTransaction({
      event: sampleEvent,
      source: sampleSource,
      score: sampleScore
    });

    expect(result.event.id).toBe(sampleEvent.id);
    expect(result.source.event_id).toBe(sampleEvent.id);
    expect(result.score.event_id).toBe(sampleEvent.id);

    // Verify retrieval by event key
    const retrieved = await repository.getEventByKey(sampleEvent.event_key);
    expect(retrieved).not.toBeNull();
    expect(retrieved?.headline).toBe(sampleEvent.headline);
  });

  it('enforces UNIQUE constraint on event_key', async () => {
    await repository.createEvent(sampleEvent);

    // Attempting to create event with same event_key must throw
    await expect(repository.createEvent(sampleEvent)).rejects.toThrow(/already exists/);
  });

  it('enforces FOREIGN KEY constraint when attaching source to non-existent event', async () => {
    const orphanSource: IfxEventSource = {
      ...sampleSource,
      event_id: 'non-existent-uuid'
    };

    await expect(repository.attachSourceToEvent(orphanSource)).rejects.toThrow(/Foreign key violation/);
  });

  it('rolls back completely when a step within the transaction fails', async () => {
    const invalidScore: IfxEventScore = {
      ...sampleScore,
      impact_score: 99.0 // Violates check constraint [1.0, 10.0]
    };

    // The transaction should fail on saveScore after creating event
    await expect(
      repository.persistCanonicalEventTransaction({
        event: sampleEvent,
        source: sampleSource,
        score: invalidScore
      })
    ).rejects.toThrow(/Check constraint violation/);

    // Verify rollback: Event must NOT remain in the repository!
    const lingeringEvent = await repository.getEventByKey(sampleEvent.event_key);
    expect(lingeringEvent).toBeNull();
  });

  it('EnvironmentGuard: Blocks mutative execution against production DB when in test mode', () => {
    process.env.IFX_TEST_MODE = 'true';
    const prodConn = 'postgresql://postgres:pass@db.aws.supabase.co:5432/postgres';

    expect(() => {
      EnvironmentGuard.assertSafeDatabaseMutation(prodConn);
    }).toThrow(/FATAL SECURITY VIOLATION/);
  });
});
