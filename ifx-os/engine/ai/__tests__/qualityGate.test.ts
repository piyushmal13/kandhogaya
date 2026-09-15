/**
 * iFXTrades OS — Quality Gate Master Test Suite
 * Location: /ifx-os/engine/ai/__tests__/qualityGate.test.ts
 * 
 * Verifies the Testing Invariant (Correction #9):
 * AI generation -> schema -> evidence -> canonical fact -> numeric -> entity -> scenario -> quality gate.
 */

import { describe, it, expect } from 'vitest';
import { evaluateResearchQualityGate } from '../validation/qualityGate';
import { createValidSamplePayload } from '../providers/mockProvider';
import contradictoryFixture from '../../../test-fixtures/adversarial/adversarial-contradictory-actual.json';
import certaintyFixture from '../../../test-fixtures/adversarial/adversarial-certainty-scenario.json';
import orphanFixture from '../../../test-fixtures/adversarial/adversarial-orphan-evidence-fact.json';
import unsupportedFixture from '../../../test-fixtures/adversarial/adversarial-unsupported-instrument.json';
import { ResearchContextInput } from '../types';

describe('Quality Gate Master Invariant Suite', () => {
  const sampleContext: ResearchContextInput = {
    event: {
      id: 'evt-fed-001',
      event_key: 'fed-funds-2026-05',
      headline: 'Federal Reserve Holds Rates at 5.50%',
      summary: 'FOMC leaves target range unchanged.',
      event_type: 'interest_rate_decision',
      category: 'central_banks',
      country: 'US',
      currency: 'USD',
      currencies: ['USD'],
      asset: 'RATES',
      assets: ['USD', 'RATES'],
      instrument: 'US10Y',
      instruments: ['EURUSD', 'USDJPY'],
      published_at: '2026-05-01T18:00:00.000Z',
      facts: [
        {
          metric: 'federal_funds_rate',
          actual: 5.50,
          forecast: 5.50,
          previous: 5.50,
          unit: 'percent'
        }
      ],
      impact_score: 88,
      confidence_score: 95
    },
    sources: [
      {
        id: 'ev-fed-001',
        source_id: 'src-fed',
        source_name: 'Federal Reserve Board',
        source_tier: 1,
        source_url: 'https://www.federalreserve.gov/newsevents/pressreleases/monetary20260101a.htm',
        headline: 'Federal Reserve issues FOMC statement',
        raw_excerpt: 'The FOMC decided today to maintain the target range for the federal funds rate at 5-1/4 to 5-1/2 percent.'
      }
    ]
  };

  it('awards PASS to clean, verified intelligence adhering to all constraints', () => {
    const payload = createValidSamplePayload();
    const result = evaluateResearchQualityGate(payload, sampleContext);

    expect(result.valid).toBe(true);
    expect(result.status).toBe('PASS');
    expect(result.allErrors).toHaveLength(0);
    expect(result.hasCanonicalContradiction).toBe(false);
    expect(result.stages).toHaveLength(6);
    expect(result.stages.every(s => s.passed)).toBe(true);
  });

  it('awards PASS_WITH_WARNINGS when non-critical warnings are detected', () => {
    const payload = createValidSamplePayload();
    // Add an unmapped evidence ref to context assertion (non-critical)
    payload.context[0].evidence_refs = ['unmapped-ctx-ref'];

    const result = evaluateResearchQualityGate(payload, sampleContext);
    expect(result.valid).toBe(true);
    expect(result.status).toBe('PASS_WITH_WARNINGS');
    expect(result.allWarnings.length).toBeGreaterThan(0);
  });

  it('rejects adversarial contradictory actual rate fixture with FAIL and hasCanonicalContradiction = true', () => {
    const result = evaluateResearchQualityGate(contradictoryFixture, sampleContext);

    expect(result.valid).toBe(false);
    expect(result.status).toBe('FAIL');
    expect(result.hasCanonicalContradiction).toBe(true);
    expect(result.allErrors.some(e => e.includes('AI_FACT_CONTRADICTION'))).toBe(true);
  });

  it('rejects adversarial certainty fixture with FAIL', () => {
    const result = evaluateResearchQualityGate(certaintyFixture, sampleContext);

    expect(result.valid).toBe(false);
    expect(result.status).toBe('FAIL');
    expect(result.allErrors.some(e => e.includes('asserts unconditional certainty'))).toBe(true);
  });

  it('rejects adversarial orphan evidence fixture with FAIL', () => {
    const result = evaluateResearchQualityGate(orphanFixture, sampleContext);

    expect(result.valid).toBe(false);
    expect(result.status).toBe('FAIL');
    expect(result.allErrors.some(e => e.includes('orphan evidence reference'))).toBe(true);
  });

  it('rejects adversarial unsupported instrument fixture with FAIL', () => {
    const result = evaluateResearchQualityGate(unsupportedFixture, sampleContext);

    expect(result.valid).toBe(false);
    expect(result.status).toBe('FAIL');
    expect(result.allErrors.some(e => e.includes('AI_ENTITY_ERROR'))).toBe(true);
  });

  it('rejects corrupted non-schema payloads at Stage 1 and halts further evaluation', () => {
    const malformed = { broken: true };
    const result = evaluateResearchQualityGate(malformed, sampleContext);

    expect(result.valid).toBe(false);
    expect(result.status).toBe('FAIL');
    expect(result.stages).toHaveLength(1);
    expect(result.stages[0].stage).toBe('schema_validation');
    expect(result.stages[0].passed).toBe(false);
  });
});
