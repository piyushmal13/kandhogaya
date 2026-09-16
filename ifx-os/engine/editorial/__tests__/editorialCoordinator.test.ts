/**
 * iFXTrades OS — Master Editorial Coordinator End-to-End Tests
 * Location: /ifx-os/engine/editorial/__tests__/editorialCoordinator.test.ts
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { randomUUID } from 'crypto';
import { EditorialCoordinator } from '../editorialCoordinator';
import { InMemoryEventRepository } from '../../repository/inMemoryRepository';
import { InMemoryEditorialCache } from '../cache/editorialCache';
import { MockEditorialProvider } from './providers/mockEditorialProvider';
import { CanonicalEvent } from '../../../contracts/events';
import { EventIntelligence } from '../../../contracts/intelligence';

function buildMockEvent(): CanonicalEvent {
  return {
    id: randomUUID(),
    event_key: 'event:ecb-rate-jan-2026',
    headline: 'European Central Bank Keeps Policy Rates Unchanged at 4.00%',
    summary: 'The ECB Governing Council decided to keep the three key ECB interest rates unchanged.',
    canonical_url: 'https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.mp260122.en.html',
    event_type: 'interest_rate_decision',
    category: 'central_bank',
    country: 'EU',
    currency: 'EUR',
    currencies: ['EUR', 'USD'],
    assets: ['EUR', 'Bonds'],
    instruments: ['EURUSD'],
    published_at: new Date().toISOString(),
    detected_at: new Date().toISOString(),
    facts: [
      {
        metric: 'ECB Deposit Rate',
        actual: 4.0,
        forecast: 4.0,
        previous: 4.0,
        unit: 'percent',
        timestamp: new Date().toISOString()
      }
    ],
    economicFacts: [],
    classification: {
      primaryCategory: 'CENTRAL_BANK',
      secondaryCategories: ['MONETARY_POLICY'],
      tags: ['ecb', 'rates', 'monetary-policy'],
      confidence: 0.98,
      sourceCount: 1,
      ruleMatches: ['central_bank_rule']
    },
    provenance: [
      {
        sourceId: 'src-ecb',
        sourceName: 'European Central Bank',
        sourceTier: 1,
        sourceUrl: 'https://www.ecb.europa.eu',
        discoveredAt: new Date().toISOString(),
        publishedAt: new Date().toISOString(),
        rawChecksum: 'abcdef1234567890',
        isPrimary: true,
        confidence: 1.0
      }
    ],
    impact_score: 8.5,
    impactScore: {
      score: 8.5,
      version: 'v1.0.0',
      calculatedAt: new Date().toISOString(),
      factors: {
        source_confidence: 1.0,
        market_relevance: 0.9,
        currency_relevance: 0.9,
        surprise_factor: 0.0,
        central_bank_factor: 1.0,
        cross_market_factor: 0.8
      }
    },
    lifecycle_status: 'PERSISTED',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
}

function buildMockIntelligence(eventId: string): EventIntelligence {
  return {
    id: randomUUID(),
    event_id: eventId,
    research_key: `research:${eventId}:test`,
    model: 'mock-model',
    model_version: 'v1',
    prompt_version: 'v1.0.0',
    schema_version: 'v1.0.0',
    input_hash: '1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
    quality_status: 'PASS',
    confidence: 'HIGH',
    generated_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
    intelligence: {
      research_id: randomUUID(),
      event_id: eventId,
      event_key: `evt_${eventId.slice(0, 8)}`,
      model: 'mock-model',
      model_version: 'v1',
      prompt_version: 'v1.0.0',
      schema_version: 'v1.0.0',
      input_hash: '1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
      generated_at: new Date().toISOString(),
      validation_status: 'VALID',
      quality_status: 'PASS',
      summary: 'ECB Governing Council decided to keep key rates unchanged.',
      why_it_matters: 'Monetary policy stability influences European yield curves.',
      confidence: 'HIGH',
      source_references: [
        {
          evidence_id: 'ev-1',
          source_id: 'src-ecb',
          source_name: 'European Central Bank',
          canonical_url: 'https://www.ecb.europa.eu',
          source_tier: 1
        }
      ],
      core_finding: 'European Central Bank Holds Key Rates Unchanged at 4.00% Across Eurozone',
      executive_takeaway: 'Governing Council maintains steady policy posture as disinflation progresses slowly.',
      mechanism_of_transmission: 'Restrictive monetary conditions continue to dampen demand and help anchor inflation expectations.',
      facts: [
        {
          id: 'fact-1',
          text: 'Deposit facility rate was held at 4.00%.',
          type: 'FACT',
          confidence: 'HIGH',
          fact: 'Deposit facility rate was held at 4.00%.',
          metric: 'Deposit Rate',
          actual: '4.00%',
          forecast: '4.00%',
          previous: '4.00%',
          unit: 'percent',
          evidence_refs: ['ev-1']
        }
      ],
      historical_precedents: [
        { period: '2023-Q4', similarity: 'Extended rate pause following rapid hiking cycle' }
      ] as any,
      market_implications: [
        'EUR: NEUTRAL - Rate decision met unanimous expectations'
      ],
      cross_market_effects: ['Sovereign bond spreads remain stable while equity markets consolidate.'],
      scenarios: [
        {
          scenario_id: 'scen-ecb-1',
          condition: 'If negotiated wage growth moderates faster than anticipated in Q1',
          expected_direction: 'BEARISH',
          affected_assets: ['EUR'],
          affected_instruments: ['EURUSD'],
          rationale: 'Faster labor cost easing could bring forward initial rate reduction.',
          confidence: 'HIGH',
          invalidation_condition: 'Energy price spikes reinflate headline index.'
        }
      ],
      risk_factors: ['Persistent services inflation.'],
      blind_spots: ['Geopolitical trade shifts.'],
      sources_used: [
        {
          source_id: 'src-ecb',
          source_name: 'European Central Bank',
          url: 'https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.mp260122.en.html',
          title: 'Monetary Policy Decisions',
          tier: 1
        }
      ]
    }
  };
}

describe('Editorial Coordinator End-to-End Orchestration', () => {
  let repository: InMemoryEventRepository;
  let cache: InMemoryEditorialCache;
  let coordinator: EditorialCoordinator;

  beforeEach(() => {
    repository = new InMemoryEventRepository();
    cache = new InMemoryEditorialCache();
    coordinator = new EditorialCoordinator({ repository, cache });
  });

  it('orchestrates canonical editorial generation and derives all 6 variants', async () => {
    const event = buildMockEvent();
    const intelligence = buildMockIntelligence(event.id);

    // Seed event in repository for foreign key satisfaction
    await repository.createEvent({
      id: event.id,
      event_key: event.event_key,
      canonical_url: event.canonical_url,
      headline: event.headline,
      summary: event.summary,
      event_type: event.event_type,
      category: event.category,
      country: event.country,
      currency: event.currency,
      currencies: event.currencies,
      asset: 'EUR',
      assets: event.assets,
      instrument: 'EURUSD',
      instruments: event.instruments,
      published_at: event.published_at,
      detected_at: event.detected_at,
      facts: event.facts,
      impact_score: event.impactScore.score,
      confidence_score: 0.95,
      processing_status: 'verified',
      content_status: 'ready',
      created_at: event.created_at,
      updated_at: event.updated_at
    });

    const result = await coordinator.coordinateEditorial(event, intelligence);

    expect(result.success).toBe(true);
    expect(result.editorial.editorial_status).toBe('APPROVED');
    expect(result.editorial.priority).toBe('HIGH');
    expect(result.variants.length).toBe(6);
    expect(result.quality_report.status).toBe('PASS');
    expect(result.cached).toBe(false);

    // Verify persistence in repository
    const storedEditorial = await repository.getEditorialByKey(result.editorial_key);
    expect(storedEditorial).toBeDefined();
    expect(storedEditorial?.headline).toBe(result.editorial.headline);

    const storedVariants = await repository.getVariantsByEditorialId(result.editorial.editorial_id);
    expect(storedVariants.length).toBe(6);

    // Second call hits cache
    const secondCall = await coordinator.coordinateEditorial(event, intelligence);
    expect(secondCall.cached).toBe(true);
    expect(secondCall.editorial.editorial_id).toBe(result.editorial.editorial_id);
  });

  it('rejects unvalidated intelligence (quality_status: FAIL)', async () => {
    const event = buildMockEvent();
    const intelligence = buildMockIntelligence(event.id);
    intelligence.quality_status = 'FAIL';

    await expect(coordinator.coordinateEditorial(event, intelligence)).rejects.toThrow(
      /Cannot generate editorial from unvalidated intelligence/
    );
  });

  it('supports dry-run mode without persisting to repository', async () => {
    const event = buildMockEvent();
    const intelligence = buildMockIntelligence(event.id);

    const result = await coordinator.coordinateEditorial(event, intelligence, { dryRun: true });

    expect(result.success).toBe(true);
    expect(result.variants.length).toBe(6);

    // Repository must remain empty
    const stored = await repository.getEditorialByKey(result.editorial_key);
    expect(stored).toBeNull();
  });

  it('supports pluggable MockEditorialProvider', async () => {
    const event = buildMockEvent();
    const intelligence = buildMockIntelligence(event.id);

    const mockProvider = new MockEditorialProvider(() => ({
      headline: 'Custom Provider Headline That Meets Requirements Perfectly'
    }));

    const customCoordinator = new EditorialCoordinator({ provider: mockProvider });
    const result = await customCoordinator.coordinateEditorial(event, intelligence, { dryRun: true });

    expect(result.success).toBe(true);
    expect(result.editorial.headline).toBe('Custom Provider Headline That Meets Requirements Perfectly');
  });
});
