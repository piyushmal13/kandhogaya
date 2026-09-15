/**
 * iFXTrades OS — Research Coordinator Master Pipeline Test Suite
 * Location: /ifx-os/engine/ai/__tests__/researchCoordinator.test.ts
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { ResearchCoordinator } from '../researchCoordinator';
import { ModelRouter } from '../modelRouter';
import { MockValidResearchProvider, MockContradictoryResearchProvider } from '../providers/mockProvider';
import { InMemoryEventRepository } from '../../repository/inMemoryRepository';
import { InMemoryResearchCache } from '../cache/researchCache';
import { BudgetGuard } from '../cache/budgetGuard';
import { ResearchContextInput } from '../types';
import { IfxEvent } from '../../../contracts/events';

describe('Research Coordinator Master Pipeline Suite', () => {
  let repository: InMemoryEventRepository;
  let cache: InMemoryResearchCache;
  let budgetGuard: BudgetGuard;

  const sampleEvent: IfxEvent = {
    id: 'evt-test-12345',
    event_key: 'fed-rates-2026-q2',
    headline: 'Federal Reserve Holds Rates at 5.50%',
    summary: 'FOMC maintains target range at 5.25-5.50%.',
    event_type: 'interest_rate_decision',
    category: 'central_banks',
    country: 'US',
    currency: 'USD',
    currencies: ['USD'],
    asset: 'RATES',
    assets: ['USD'],
    instrument: 'US10Y',
    instruments: ['EURUSD'],
    published_at: '2026-05-01T18:00:00.000Z',
    detected_at: '2026-05-01T18:00:01.000Z',
    facts: [
      {
        metric: 'federal_funds_rate',
        actual: 5.50,
        forecast: 5.50,
        previous: 5.50,
        unit: 'percent',
        timestamp: '2026-05-01T18:00:00.000Z'
      }
    ],
    impact_score: 85,
    confidence_score: 95,
    processing_status: 'resolved',
    content_status: 'draft',
    created_at: '2026-05-01T18:00:00.000Z',
    updated_at: '2026-05-01T18:00:00.000Z'
  };

  const sampleContext: ResearchContextInput = {
    event: {
      id: sampleEvent.id,
      event_key: sampleEvent.event_key,
      headline: sampleEvent.headline,
      summary: sampleEvent.summary,
      event_type: sampleEvent.event_type,
      category: sampleEvent.category,
      country: sampleEvent.country,
      currency: sampleEvent.currency,
      currencies: sampleEvent.currencies,
      asset: sampleEvent.asset,
      assets: sampleEvent.assets,
      instrument: sampleEvent.instrument,
      instruments: sampleEvent.instruments,
      published_at: sampleEvent.published_at,
      facts: sampleEvent.facts,
      impact_score: sampleEvent.impact_score,
      confidence_score: sampleEvent.confidence_score
    },
    sources: [
      {
        id: 'ev-fed-001',
        source_id: 'src-fed',
        source_name: 'Federal Reserve Board of Governors',
        source_tier: 1,
        source_url: 'https://www.federalreserve.gov/newsevents/pressreleases/monetary20260101a.htm',
        headline: 'FOMC Statement',
        raw_excerpt: 'The FOMC decided today to maintain the target range for the federal funds rate at 5-1/4 to 5-1/2 percent.'
      }
    ]
  };

  beforeEach(async () => {
    repository = new InMemoryEventRepository();
    await repository.createEvent(sampleEvent);
    cache = new InMemoryResearchCache();
    budgetGuard = new BudgetGuard({ hourlyBudgetTokens: 100000, dailyBudgetTokens: 1000000 });
  });

  it('runs complete research pipeline and persists valid intelligence into repository', async () => {
    const validProvider = new MockValidResearchProvider();
    const router = new ModelRouter({ primaryProvider: validProvider });

    const coordinator = new ResearchCoordinator({
      modelRouter: router,
      repository,
      cache,
      budgetGuard
    });

    const result = await coordinator.conductResearch(sampleContext);

    expect(result.success).toBe(true);
    expect(result.cached).toBe(false);
    expect(result.gateResult.status).toBe('PASS');
    expect(result.intelligence.research_key).toBeDefined();

    // Verify persisted in repository
    const stored = await repository.getIntelligenceByEventId(sampleEvent.id);
    expect(stored).toBeDefined();
    expect(stored?.research_key).toBe(result.intelligence.research_key);
    expect(stored?.quality_status).toBe('PASS');
  });

  it('serves subsequent identical research calls from deterministic cache', async () => {
    let callCount = 0;
    const trackingProvider = new MockValidResearchProvider(() => {
      callCount++;
      return createValidPayload();
    });
    function createValidPayload() {
      const p = (new MockValidResearchProvider() as any).payloadGenerator();
      return p;
    }

    const router = new ModelRouter({ primaryProvider: trackingProvider });
    const coordinator = new ResearchCoordinator({
      modelRouter: router,
      repository,
      cache,
      budgetGuard
    });

    // First call: fresh generation
    const res1 = await coordinator.conductResearch(sampleContext);
    expect(res1.cached).toBe(false);
    expect(callCount).toBe(1);

    // Second call: cached
    const res2 = await coordinator.conductResearch(sampleContext);
    expect(res2.cached).toBe(true);
    expect(callCount).toBe(1); // Provider NOT called again
    expect(res2.intelligence.research_key).toBe(res1.intelligence.research_key);
  });

  it('does NOT persist intelligence to repository when quality gate fails', async () => {
    const contradictoryProvider = new MockContradictoryResearchProvider();
    const router = new ModelRouter({ primaryProvider: contradictoryProvider });

    const coordinator = new ResearchCoordinator({
      modelRouter: router,
      repository,
      cache,
      budgetGuard
    });

    const result = await coordinator.conductResearch(sampleContext);

    expect(result.success).toBe(false);
    expect(result.gateResult.status).toBe('FAIL');
    expect(result.gateResult.hasCanonicalContradiction).toBe(true);

    // Verify NOT persisted
    const stored = await repository.getIntelligenceByEventId(sampleEvent.id);
    expect(stored).toBeNull();
  });

  it('enforces token budget limits and throws when budget exceeded', async () => {
    const smallBudgetGuard = new BudgetGuard({ hourlyBudgetTokens: 500, dailyBudgetTokens: 1000 });
    const validProvider = new MockValidResearchProvider();
    const router = new ModelRouter({ primaryProvider: validProvider });

    const coordinator = new ResearchCoordinator({
      modelRouter: router,
      repository,
      cache,
      budgetGuard: smallBudgetGuard
    });

    // Consume budget
    smallBudgetGuard.recordUsage(600);

    await expect(coordinator.conductResearch(sampleContext)).rejects.toThrow('AI_BUDGET_EXCEEDED');
  });
});
