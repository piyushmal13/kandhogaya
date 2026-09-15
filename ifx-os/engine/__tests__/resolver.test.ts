/**
 * iFXTrades OS — Cross-Source Event Resolver Test Suite
 * Location: /ifx-os/engine/__tests__/resolver.test.ts
 */

import { describe, it, expect } from 'vitest';
import { deterministicEventResolver } from '../resolve/resolver';
import { NormalizedIntakeRecord } from '../ingest/types';
import { ClassificationResult } from '../classify/types';
import { CandidateEvent } from '../resolve/types';

describe('iFXTrades OS — Deterministic Cross-Source Event Resolver', () => {
  const dummyClassification: ClassificationResult = {
    event_type: 'interest_rate',
    category: 'central_bank',
    country: 'US',
    currency: 'USD',
    currencies: ['USD'],
    direct_currencies: ['USD'],
    related_currencies: [],
    assets: ['forex', 'fixed_income'],
    instruments: ['EURUSD'],
    confidence: 0.95,
    evidence: [],
    explanation: 'Test classification'
  };

  it('detects DUPLICATE_EVENT when source_id, external_id, and checksum match exactly', () => {
    const intake: NormalizedIntakeRecord = {
      source_id: 'SRC-T1-FED-PRESS',
      source_tier: 1,
      source_type: 'central_bank',
      source_name: 'Federal Reserve Board',
      external_id: 'FOMC-20260916',
      canonical_url: 'https://www.federalreserve.gov/press/monetary20260916a.htm',
      headline: 'Federal Reserve holds rates at 5.25%-5.50%',
      raw_excerpt: 'FOMC leaves benchmark rate target unchanged.',
      published_at: '2026-09-16T18:00:00Z',
      discovered_at: '2026-09-16T18:00:02Z',
      raw_checksum: 'checksum_1111111111111111111111111111111111111111111111111111111111111111',
      currency_hints: ['USD'],
      country_hints: ['US'],
      asset_hints: ['forex']
    };

    const candidates: CandidateEvent[] = [
      {
        id: 'c1111111-1111-4111-8111-111111111111',
        event_key: 'evt_src_t1_fed_press_fomc_20260916',
        headline: 'Federal Reserve holds rates at 5.25%-5.50%',
        event_type: 'interest_rate',
        category: 'central_bank',
        country: 'US',
        currency: 'USD',
        currencies: ['USD'],
        published_at: '2026-09-16T18:00:00Z',
        detected_at: '2026-09-16T18:00:02Z',
        external_ids: ['SRC-T1-FED-PRESS:FOMC-20260916'],
        raw_checksums: ['checksum_1111111111111111111111111111111111111111111111111111111111111111']
      }
    ];

    const result = deterministicEventResolver.resolve(intake, dummyClassification, candidates);
    expect(result.outcome).toBe('DUPLICATE_EVENT');
    expect(result.targetEventKey).toBe('evt_src_t1_fed_press_fomc_20260916');
  });

  it('detects UPDATE_TO_EXISTING_EVENT when secondary source corroborates same event within 2 hours', () => {
    const intakeFromForexLive: NormalizedIntakeRecord = {
      source_id: 'SRC-T2-FOREXLIVE',
      source_tier: 2,
      source_type: 'news_rss',
      source_name: 'ForexLive',
      external_id: 'FL-992211',
      canonical_url: 'https://www.forexlive.com/centralbank/fed-holds-interest-rates-at-550-20260916/',
      headline: 'Federal Reserve leaves interest rates unchanged at 5.25%-5.50%',
      raw_excerpt: 'FOMC statement confirms rates held steady.',
      published_at: '2026-09-16T18:01:30Z',
      discovered_at: '2026-09-16T18:01:35Z',
      raw_checksum: 'checksum_2222222222222222222222222222222222222222222222222222222222222222',
      currency_hints: ['USD'],
      country_hints: ['US'],
      asset_hints: ['forex']
    };

    const candidates: CandidateEvent[] = [
      {
        id: 'c1111111-1111-4111-8111-111111111111',
        event_key: 'evt_fed_holds_rates_2026_09_16',
        headline: 'Federal Reserve holds rates at 5.25%-5.50%',
        event_type: 'interest_rate',
        category: 'central_bank',
        country: 'US',
        currency: 'USD',
        currencies: ['USD'],
        published_at: '2026-09-16T18:00:00Z',
        detected_at: '2026-09-16T18:00:02Z',
        source_urls: ['https://www.federalreserve.gov/press/monetary20260916a.htm'],
        raw_checksums: ['checksum_1111111111111111111111111111111111111111111111111111111111111111']
      }
    ];

    const result = deterministicEventResolver.resolve(intakeFromForexLive, dummyClassification, candidates);
    expect(result.outcome).toBe('UPDATE_TO_EXISTING_EVENT');
    expect(result.targetEventKey).toBe('evt_fed_holds_rates_2026_09_16');
  });

  it('keeps distinct related events distinct (RELATED_EVENT, never automatically merged)', () => {
    // Example from Master Prompt:
    // “Fed holds rates” and “Fed officials signal future cuts” are related, but NOT the same event
    const intakeSpeech: NormalizedIntakeRecord = {
      source_id: 'SRC-T2-FOREXLIVE',
      source_tier: 2,
      source_type: 'news_rss',
      source_name: 'ForexLive',
      external_id: 'FL-SPEECH-8812',
      canonical_url: 'https://www.forexlive.com/centralbank/fed-officials-signal-future-cuts-20260916/',
      headline: 'Fed officials signal future cuts if labor market shows signs of cooling',
      raw_excerpt: 'Speaking after the meeting, several Fed officials signaled openness to easing.',
      published_at: '2026-09-16T21:00:00Z',
      discovered_at: '2026-09-16T21:00:05Z',
      raw_checksum: 'checksum_3333333333333333333333333333333333333333333333333333333333333333',
      currency_hints: ['USD'],
      country_hints: ['US'],
      asset_hints: ['forex']
    };

    const speechClassification: ClassificationResult = {
      ...dummyClassification,
      event_type: 'central_bank_speech'
    };

    const candidates: CandidateEvent[] = [
      {
        id: 'c1111111-1111-4111-8111-111111111111',
        event_key: 'evt_fed_holds_rates_2026_09_16',
        headline: 'Federal Reserve holds rates at 5.25%-5.50%',
        event_type: 'interest_rate',
        category: 'central_bank',
        country: 'US',
        currency: 'USD',
        currencies: ['USD'],
        published_at: '2026-09-16T18:00:00Z',
        detected_at: '2026-09-16T18:00:02Z'
      }
    ];

    const result = deterministicEventResolver.resolve(intakeSpeech, speechClassification, candidates);
    expect(result.outcome).toBe('RELATED_EVENT');
    expect(result.targetEventKey).toBe('evt_fed_holds_rates_2026_09_16');
  });

  it('creates NEW_EVENT when no matching candidate exists', () => {
    const freshIntake: NormalizedIntakeRecord = {
      source_id: 'SRC-T1-FED-PRESS',
      source_tier: 1,
      source_type: 'central_bank',
      source_name: 'Federal Reserve',
      external_id: 'NEW-RELEASE-001',
      canonical_url: 'https://federalreserve.gov/new-release',
      headline: 'Federal Reserve issues joint statement on bank capital requirements',
      raw_excerpt: 'Agencies release revised capital adequacy proposal.',
      published_at: '2026-10-01T14:00:00Z',
      discovered_at: '2026-10-01T14:00:04Z',
      raw_checksum: 'checksum_fresh_99999999999999999999999999999999999999999999999999999999999',
      currency_hints: ['USD'],
      country_hints: ['US'],
      asset_hints: ['forex']
    };

    const result = deterministicEventResolver.resolve(freshIntake, dummyClassification, []);
    expect(result.outcome).toBe('NEW_EVENT');
    expect(result.eventKey).toBeDefined();
  });
});
