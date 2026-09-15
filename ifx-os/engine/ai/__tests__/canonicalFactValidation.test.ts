/**
 * iFXTrades OS — Canonical Fact Authority Validation Test Suite
 * Location: /ifx-os/engine/ai/__tests__/canonicalFactValidation.test.ts
 */

import { describe, it, expect } from 'vitest';
import { validateCanonicalFacts } from '../validation/canonicalFactValidator';
import { createValidSamplePayload } from '../providers/mockProvider';
import contradictoryFixture from '../../../test-fixtures/adversarial/adversarial-contradictory-actual.json';
import { ResearchContextInput } from '../types';

describe('Canonical Fact Authority Validation Suite (Correction #5)', () => {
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

  it('passes when AI facts strictly align with Phase 4 canonical numbers', () => {
    const payload = createValidSamplePayload();
    const result = validateCanonicalFacts(payload, sampleContext);

    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.contradictions).toHaveLength(0);
  });

  it('rejects adversarial contradictory actual rate with AI_FACT_CONTRADICTION', () => {
    const result = validateCanonicalFacts(contradictoryFixture as any, sampleContext);

    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0]).toContain('AI_FACT_CONTRADICTION');
    expect(result.errors[0]).toContain('Contradicted actual for metric "federal_funds_rate"');
    expect(result.contradictions).toHaveLength(1);
    expect(result.contradictions[0].canonicalValue).toBe(5.5);
    expect(result.contradictions[0].modelValue).toBe(4.5);
  });

  it('rejects contradictory forecast or previous values', () => {
    const payload = createValidSamplePayload();
    payload.facts[0].forecast = 4.75; // Canonical forecast was 5.50

    const result = validateCanonicalFacts(payload, sampleContext);
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toContain('AI_FACT_CONTRADICTION');
    expect(result.errors[0]).toContain('Contradicted forecast');
  });

  it('tolerates minor formatting string variations if mathematically equivalent', () => {
    const payload = createValidSamplePayload();
    payload.facts[0].actual = '5.50%'; // String with percentage sign

    const result = validateCanonicalFacts(payload, sampleContext);
    expect(result.valid).toBe(true);
    expect(result.contradictions).toHaveLength(0);
  });
});
