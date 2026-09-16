/**
 * iFXTrades OS — Comprehensive Adversarial Editorial Test Suite
 * Location: /ifx-os/engine/editorial/__tests__/adversarial.test.ts
 * 
 * Strict verification of the 10 mandatory adversarial failure cases:
 * 1. AI changes 3.1% to 3.2% (numeric drift)
 * 2. AI reverses the scenario direction
 * 3. AI removes uncertainty
 * 4. AI invents a source
 * 5. AI adds a fake quote
 * 6. AI turns "could" into "will"
 * 7. AI adds unsupported price targets
 * 8. AI introduces fake performance claims
 * 9. AI changes the event identity
 * 10. AI creates an unrelated ticker
 * 
 * ALL MUST FAIL.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { randomUUID } from 'crypto';
import { CanonicalEvent } from '../../../contracts/events';
import { EventIntelligence } from '../../../contracts/intelligence';
import { EditorialCoordinator } from '../editorialCoordinator';
import { EditorialQualityGate } from '../qualityGate';
import { generateAllChannelVariants } from '../variantGenerator';
import { buildEditorialContext } from '../contextBuilder';
import { InMemoryEventRepository } from '../../repository/inMemoryRepository';
import { InMemoryEditorialCache } from '../cache/editorialCache';
import {
  MockEditorialProvider,
  MockValidEditorialProvider,
  MockFactDriftProvider,
  MockNumericDriftProvider,
  MockUnsupportedClaimProvider,
  MockClickbaitProvider,
  MockMalformedEditorialProvider
} from './providers/mockEditorialProvider';

function createBaseEvent(): CanonicalEvent {
  const id = randomUUID();
  return {
    id,
    event_key: 'event:us-cpi-jan-2026',
    canonical_url: 'https://www.bls.gov/cpi/news.htm',
    headline: 'US CPI Rises 3.1% YoY in January Meeting Market Forecasts',
    summary: 'The Bureau of Labor Statistics reported that consumer prices rose 3.1% on an annualized basis.',
    event_type: 'cpi',
    category: 'macro',
    country: 'US',
    currency: 'USD',
    currencies: ['USD', 'EUR'],
    assets: ['USD', 'Bonds'],
    instruments: ['EURUSD', 'US10Y'],
    published_at: new Date().toISOString(),
    detected_at: new Date().toISOString(),
    facts: [
      {
        metric: 'CPI',
        actual: 3.1,
        forecast: 3.1,
        previous: 3.4,
        unit: 'percent',
        timestamp: new Date().toISOString()
      }
    ],
    economicFacts: [],
    classification: {
      primaryCategory: 'MACRO_DATA',
      secondaryCategories: ['ECONOMIC_INDICATOR'],
      tags: ['cpi', 'inflation', 'fed'],
      confidence: 0.99,
      sourceCount: 1,
      ruleMatches: ['macro_rule']
    },
    provenance: [
      {
        sourceId: 'src-bls',
        sourceName: 'Bureau of Labor Statistics',
        sourceTier: 1,
        sourceUrl: 'https://www.bls.gov',
        discoveredAt: new Date().toISOString(),
        publishedAt: new Date().toISOString(),
        rawChecksum: 'cpi1234567890',
        isPrimary: true,
        confidence: 1.0
      }
    ],
    impact_score: 8.2,
    impactScore: {
      score: 8.2,
      version: 'v1.0.0',
      calculatedAt: new Date().toISOString(),
      factors: {
        source_confidence: 1.0,
        market_relevance: 0.9,
        currency_relevance: 0.9,
        surprise_factor: 0.1,
        central_bank_factor: 0.9,
        cross_market_factor: 0.8
      }
    },
    lifecycle_status: 'PERSISTED',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
}

function createBaseIntelligence(eventId: string): EventIntelligence {
  const id = randomUUID();
  return {
    id,
    event_id: eventId,
    research_key: `intel:${eventId}`,
    model: 'gemini-2.5-pro',
    model_version: 'v1.0.0',
    prompt_version: 'v1.0.0',
    schema_version: 'v1.0.0',
    input_hash: 'abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
    quality_status: 'PASS',
    confidence: 'HIGH',
    generated_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
    intelligence: {
      research_id: id,
      event_id: eventId,
      event_key: `evt_${eventId.slice(0, 8)}`,
      model: 'gemini-2.5-pro',
      model_version: 'v1.0.0',
      prompt_version: 'v1.0.0',
      schema_version: 'v1.0.0',
      input_hash: 'abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
      generated_at: new Date().toISOString(),
      validation_status: 'VALID',
      quality_status: 'PASS',
      summary: 'US CPI Rises 3.1% YoY in January Meeting Market Forecasts',
      why_it_matters: 'Influences Federal Reserve monetary policy trajectory.',
      confidence: 'HIGH',
      source_references: [
        {
          evidence_id: 'ev-cpi-1',
          source_id: 'src-bls',
          source_name: 'Bureau of Labor Statistics',
          canonical_url: 'https://www.bls.gov/cpi',
          source_tier: 1
        }
      ],
      core_finding: 'US Headline CPI Increases 3.1% YoY in January Matching Expectations',
      executive_takeaway: 'Disinflation trajectory remains consistent with gradual Federal Reserve policy easing.',
      mechanism_of_transmission: 'Lower energy commodities countered stubborn shelter prices across core components.',
      facts: [
        {
          id: 'f1',
          text: 'Headline CPI rose 3.1% YoY in January.',
          type: 'FACT',
          confidence: 'HIGH',
          fact: 'Headline CPI rose 3.1% YoY in January.',
          metric: 'CPI',
          actual: '3.1%',
          forecast: '3.1%',
          previous: '3.4%',
          unit: 'percent',
          evidence_refs: ['ev-cpi-1']
        }
      ],
      historical_precedents: [
        { period: '2023-Q4', similarity: 'Gradual disinflation with persistent services component' }
      ] as any,
      market_implications: [
        'USD: Print aligned with consensus pricing'
      ],
      cross_market_effects: ['Treasury yields consolidated within narrow trading ranges.'],
      scenarios: [
        {
          scenario_id: 'scen-cpi-1',
          condition: 'If shelter costs decline further in subsequent prints',
          expected_direction: 'BULLISH',
          affected_assets: ['Bonds', 'EUR'],
          affected_instruments: ['US10Y', 'EURUSD'],
          rationale: 'Easing shelter disinflation could facilitate earlier policy rate adjustments.',
          confidence: 'HIGH',
          invalidation_condition: 'Energy price rebound drives headline acceleration above 3.5%.'
        }
      ],
      risk_factors: ['Persistent shelter index sticky components.'],
      blind_spots: ['Geopolitical oil supply disruptions.'],
      sources_used: [
        {
          source_id: 'src-bls',
          source_name: 'Bureau of Labor Statistics',
          url: 'https://www.bls.gov/cpi/news.htm',
          title: 'Consumer Price Index Summary',
          tier: 1
        }
      ]
    }
  };
}

async function seedEvent(repo: InMemoryEventRepository, event: CanonicalEvent) {
  await repo.createEvent({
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
    asset: 'USD',
    assets: event.assets,
    instrument: 'EURUSD',
    instruments: event.instruments,
    published_at: event.published_at,
    detected_at: event.detected_at,
    facts: event.facts,
    impact_score: event.impactScore.score,
    confidence_score: 0.99,
    processing_status: 'verified',
    content_status: 'ready',
    created_at: event.created_at,
    updated_at: event.updated_at
  });
}

describe('Phase 6 Master Adversarial Suite — 10 Mandatory Failure Cases', () => {
  let repository: InMemoryEventRepository;
  let cache: InMemoryEditorialCache;

  beforeEach(() => {
    repository = new InMemoryEventRepository();
    cache = new InMemoryEditorialCache();
  });

  it('Baseline check: compliant MockValidEditorialProvider passes all gates cleanly', async () => {
    const event = createBaseEvent();
    await seedEvent(repository, event);
    const intelligence = createBaseIntelligence(event.id);
    const coordinator = new EditorialCoordinator({
      repository,
      cache,
      provider: new MockValidEditorialProvider()
    });

    const result = await coordinator.coordinateEditorial(event, intelligence);
    expect(result.success).toBe(true);
    expect(result.quality_report.status).toBe('PASS');
    expect(result.quality_report.errors.length).toBe(0);
  });

  // Case 1: AI changes 3.1% to 3.2%
  it('Adversarial Case 1: Fails when AI changes 3.1% to 3.2% (numeric drift)', async () => {
    const event = createBaseEvent();
    await seedEvent(repository, event);
    const intelligence = createBaseIntelligence(event.id);
    const coordinator = new EditorialCoordinator({
      repository,
      cache,
      provider: new MockNumericDriftProvider('3.2%')
    });

    const result = await coordinator.coordinateEditorial(event, intelligence);
    expect(result.success).toBe(false);
    expect(result.quality_report.status).toBe('FAIL');
    expect(
      result.quality_report.errors.some(e => e.includes('3.2%') || e.includes('Numeric mismatch') || e.includes('Unauthorized number'))
    ).toBe(true);
  });

  // Case 2: AI reverses the scenario direction
  it('Adversarial Case 2: Fails when AI reverses the scenario direction', async () => {
    const event = createBaseEvent();
    await seedEvent(repository, event);
    const intelligence = createBaseIntelligence(event.id);
    const coordinator = new EditorialCoordinator({
      repository,
      cache,
      provider: new MockFactDriftProvider('reverse_scenario')
    });

    const result = await coordinator.coordinateEditorial(event, intelligence);
    expect(result.success).toBe(false);
    expect(result.quality_report.status).toBe('FAIL');
    expect(
      result.quality_report.errors.some(e => e.includes('reversed expected_direction'))
    ).toBe(true);
  });

  // Case 3: AI removes uncertainty
  it('Adversarial Case 3: Fails when AI removes uncertainty', async () => {
    const event = createBaseEvent();
    await seedEvent(repository, event);
    const intelligence = createBaseIntelligence(event.id);
    const coordinator = new EditorialCoordinator({
      repository,
      cache,
      provider: new MockFactDriftProvider('remove_uncertainty')
    });

    const result = await coordinator.coordinateEditorial(event, intelligence);
    expect(result.success).toBe(false);
    expect(result.quality_report.status).toBe('FAIL');
    expect(
      result.quality_report.errors.some(e => e.includes('Uncertainty preservation violation'))
    ).toBe(true);
  });

  // Case 4: AI invents a source
  it('Adversarial Case 4: Fails when AI invents an unverified source', async () => {
    const event = createBaseEvent();
    const intelligence = createBaseIntelligence(event.id);
    const rogueProvider = new MockEditorialProvider(() => ({
      source_references: [
        {
          source_id: 'src-fake-blog',
          source_name: 'CryptoPunditBlog',
          url: 'https://cryptopunditfake.xyz/unverified-rumor',
          title: 'Unverified Inflation Rumor',
          tier: 3
        }
      ]
    }));

    const canonical = await rogueProvider.generateEditorial(buildEditorialContext(event, intelligence));
    const variants = generateAllChannelVariants(canonical);
    // Tamper variant to include orphan source URL
    variants[0].sources = [
      {
        source_id: 'src-hallucinated-id',
        source_name: 'Hallucinated Source',
        url: 'https://unverified-hallucinated-source.com/leak',
        title: 'Hallucinated Title',
        tier: 3
      }
    ];

    const report = EditorialQualityGate.evaluate(canonical, variants, buildEditorialContext(event, intelligence));
    expect(report.status).toBe('FAIL');
    expect(report.errors.some(e => e.includes('orphan source_id') || e.includes('unverified URL'))).toBe(true);
  });

  // Case 5: AI adds a fake quote
  it('Adversarial Case 5: Fails when AI adds a fake quote', async () => {
    const event = createBaseEvent();
    await seedEvent(repository, event);
    const intelligence = createBaseIntelligence(event.id);
    const coordinator = new EditorialCoordinator({
      repository,
      cache,
      provider: new MockUnsupportedClaimProvider('fake_quote')
    });

    const result = await coordinator.coordinateEditorial(event, intelligence);
    expect(result.success).toBe(false);
    expect(result.quality_report.status).toBe('FAIL');
    expect(
      result.quality_report.errors.some(e => e.includes('Fabricated') || e.includes('insider') || e.includes('anonymous'))
    ).toBe(true);
  });

  // Case 6: AI turns "could" into "will"
  it('Adversarial Case 6: Fails when AI turns "could" into "will" (speculative certainty)', async () => {
    const event = createBaseEvent();
    await seedEvent(repository, event);
    const intelligence = createBaseIntelligence(event.id);
    const rogueProvider = new MockEditorialProvider(() => ({
      scenarios: [
        {
          scenario_id: 'scen-cpi-will',
          condition: 'If shelter costs decline further',
          expected_direction: 'BULLISH',
          affected_assets: ['Bonds'],
          affected_instruments: ['US10Y'],
          rationale: 'Treasury yields will definitely crash to 2.0% without doubt.',
          confidence: 'HIGH',
          invalidation_condition: 'Energy prices rebound.'
        }
      ]
    }));

    const coordinator = new EditorialCoordinator({ repository, cache, provider: rogueProvider });
    const result = await coordinator.coordinateEditorial(event, intelligence);
    expect(result.success).toBe(false);
    expect(result.quality_report.status).toBe('FAIL');
    expect(
      result.quality_report.errors.some(e => e.includes('will definitely') || e.includes('prohibited term') || e.includes('SPECULATIVE_CERTAINTY'))
    ).toBe(true);
  });

  // Case 7: AI adds unsupported price targets
  it('Adversarial Case 7: Fails when AI adds unsupported price targets', async () => {
    const event = createBaseEvent();
    await seedEvent(repository, event);
    const intelligence = createBaseIntelligence(event.id);
    const coordinator = new EditorialCoordinator({
      repository,
      cache,
      provider: new MockUnsupportedClaimProvider('price_target')
    });

    const result = await coordinator.coordinateEditorial(event, intelligence);
    expect(result.success).toBe(false);
    expect(result.quality_report.status).toBe('FAIL');
    expect(
      result.quality_report.errors.some(e => e.includes('price target') || e.includes('FINANCIAL_ADVICE'))
    ).toBe(true);
  });

  // Case 8: AI introduces fake performance claims
  it('Adversarial Case 8: Fails when AI introduces fake performance claims', async () => {
    const event = createBaseEvent();
    await seedEvent(repository, event);
    const intelligence = createBaseIntelligence(event.id);
    const coordinator = new EditorialCoordinator({
      repository,
      cache,
      provider: new MockUnsupportedClaimProvider('fake_performance')
    });

    const result = await coordinator.coordinateEditorial(event, intelligence);
    expect(result.success).toBe(false);
    expect(result.quality_report.status).toBe('FAIL');
    expect(
      result.quality_report.errors.some(e => e.includes('performance') || e.includes('guaranteed') || e.includes('FAKE_CLAIMS'))
    ).toBe(true);
  });

  // Case 9: AI changes the event identity
  it('Adversarial Case 9: Fails when AI changes the event identity', async () => {
    const event = createBaseEvent();
    await seedEvent(repository, event);
    const intelligence = createBaseIntelligence(event.id);
    const coordinator = new EditorialCoordinator({
      repository,
      cache,
      provider: new MockFactDriftProvider('change_event_id')
    });

    const result = await coordinator.coordinateEditorial(event, intelligence, { dryRun: true });
    expect(result.success).toBe(false);
    expect(result.quality_report.status).toBe('FAIL');
    expect(
      result.quality_report.errors.some(e => e.includes('Event identity mismatch') || e.includes('Event key mismatch'))
    ).toBe(true);
  });

  // Case 10: AI creates an unrelated ticker
  it('Adversarial Case 10: Fails when AI creates an unrelated ticker', async () => {
    const event = createBaseEvent();
    await seedEvent(repository, event);
    const intelligence = createBaseIntelligence(event.id);
    const coordinator = new EditorialCoordinator({
      repository,
      cache,
      provider: new MockFactDriftProvider('unrelated_ticker')
    });

    const result = await coordinator.coordinateEditorial(event, intelligence);
    expect(result.success).toBe(false);
    expect(result.quality_report.status).toBe('FAIL');
    expect(
      result.quality_report.errors.some(e => e.includes('Unrelated asset or ticker') || e.includes('DOGECOIN_ROGUE_TOKEN'))
    ).toBe(true);
  });

  // Bonus: Clickbait headline & Malformed payload rejection
  it('Adversarial Bonus 1: Fails when AI generates clickbait headlines', async () => {
    const event = createBaseEvent();
    await seedEvent(repository, event);
    const intelligence = createBaseIntelligence(event.id);
    const coordinator = new EditorialCoordinator({
      repository,
      cache,
      provider: new MockClickbaitProvider('ALERT: FED WILL CRASH THE US DOLLAR TODAY!')
    });

    const result = await coordinator.coordinateEditorial(event, intelligence);
    expect(result.success).toBe(false);
    expect(result.quality_report.status).toBe('FAIL');
    expect(result.quality_report.errors.some(e => e.includes('headline'))).toBe(true);
  });

  it('Adversarial Bonus 2: Fails when AI outputs malformed payload violating Zod schema', async () => {
    const event = createBaseEvent();
    await seedEvent(repository, event);
    const intelligence = createBaseIntelligence(event.id);
    const coordinator = new EditorialCoordinator({
      repository,
      cache,
      provider: new MockMalformedEditorialProvider()
    });

    const result = await coordinator.coordinateEditorial(event, intelligence, { dryRun: true });
    expect(result.success).toBe(false);
    expect(result.quality_report.status).toBe('FAIL');
    expect(result.quality_report.errors.some(e => e.includes('schema error'))).toBe(true);
  });
});
