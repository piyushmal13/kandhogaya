/**
 * iFXTrades OS — Economic Fact Extraction Test Suite
 * Location: /ifx-os/engine/__tests__/economics.test.ts
 */

import { describe, it, expect } from 'vitest';
import { deterministicEconomicExtractor } from '../economics/extractor';

describe('iFXTrades OS — Deterministic Economic Fact Extractor', () => {
  it('extracts explicit Actual vs Forecast vs Previous from wire headline', () => {
    const result = deterministicEconomicExtractor.extract({
      headline: 'US August CPI Rises 2.5% YoY vs 2.5% Expected; prior 2.9%',
      country: 'US',
      currency: 'USD'
    });

    expect(result.has_economic_data).toBe(true);
    expect(result.actual).toBe(2.5);
    expect(result.forecast).toBe(2.5);
    expect(result.previous).toBe(2.9);
    expect(result.unit).toBe('%');
    expect(result.status).toBe('released');
    expect(result.primary_metric).toBe('Consumer Price Index (CPI)');
  });

  it('extracts parenthetical release formats accurately', () => {
    const result = deterministicEconomicExtractor.extract({
      headline: 'UK CPI came in at 2.2% (expected 2.1%, prior 2.0%)',
      country: 'GB',
      currency: 'GBP'
    });

    expect(result.has_economic_data).toBe(true);
    expect(result.actual).toBe(2.2);
    expect(result.forecast).toBe(2.1);
    expect(result.previous).toBe(2.0);
    expect(result.unit).toBe('%');
    expect(result.status).toBe('released');
  });

  it('extracts non-farm payroll numbers and historical revisions', () => {
    const result = deterministicEconomicExtractor.extract({
      headline: 'US September Non-Farm Payrolls 254k vs 150k expected; August revised to 159k from 142k',
      raw_excerpt: 'Total payrolls rose by 254k in September. August revised up to 159k from 142k.',
      country: 'US',
      currency: 'USD'
    });

    expect(result.has_economic_data).toBe(true);
    expect(result.actual).toBe(254);
    expect(result.forecast).toBe(150);
    expect(result.revised_previous).toBe(159);
    expect(result.previous).toBe(142);
    expect(result.unit).toBe('k');
    expect(result.status).toBe('revised');
  });

  it('extracts central bank interest rate ceiling range correctly', () => {
    const result = deterministicEconomicExtractor.extract({
      headline: 'Federal Reserve holds policy rate at 5.25%-5.50%',
      country: 'US',
      currency: 'USD'
    });

    expect(result.has_economic_data).toBe(true);
    expect(result.actual).toBe(5.50);
    expect(result.unit).toBe('%');
    expect(result.primary_metric).toContain('Policy Rate');
  });

  it('SAFETY GUARD: Rejects speculative commentary numbers from being labeled as actual prints', () => {
    const result = deterministicEconomicExtractor.extract({
      headline: 'Markets expect inflation to rise to 3.1% in fourth quarter as energy costs rebound',
      raw_excerpt: 'Several analysts speculate CPI could climb towards 3.1% by year-end before cooling.',
      country: 'US',
      currency: 'USD'
    });

    // CRITICAL: Must not treat "3.1%" in speculative prose as an official released actual
    expect(result.actual).toBeUndefined();
    expect(result.status).not.toBe('released');
  });
});
