/**
 * iFXTrades OS — Versioned Scoring Engine Test Suite
 * Location: /ifx-os/engine/__tests__/scoring.test.ts
 */

import { describe, it, expect } from 'vitest';
import {
  deterministicScoringEngine,
  WEIGHTS_V1,
  SCORING_VERSION_V1
} from '../scoring/scoringEngine';

describe('iFXTrades OS — Deterministic Impact Scoring Engine v1.0.0', () => {
  it('enforces immutable weights that sum exactly to 1.00', () => {
    const sum =
      WEIGHTS_V1.Ws +
      WEIGHTS_V1.Wm +
      WEIGHTS_V1.Wc +
      WEIGHTS_V1.Wu +
      WEIGHTS_V1.Wb +
      WEIGHTS_V1.Wx;

    expect(Number(sum.toFixed(6))).toBe(1.00);
    expect(WEIGHTS_V1.Ws).toBe(0.20);
    expect(WEIGHTS_V1.Wm).toBe(0.20);
    expect(WEIGHTS_V1.Wc).toBe(0.15);
    expect(WEIGHTS_V1.Wu).toBe(0.15);
    expect(WEIGHTS_V1.Wb).toBe(0.15);
    expect(WEIGHTS_V1.Wx).toBe(0.15);
  });

  it('computes high score for major central bank interest rate decision', () => {
    const result = deterministicScoringEngine.calculateScore('evt-123', {
      source_tier: 1,
      primary_currency: 'USD',
      currencies: ['USD', 'EUR', 'GBP', 'JPY'],
      event_type: 'interest_rate',
      category: 'central_bank',
      actual: 5.50,
      forecast: 5.50,
      previous: 5.25,
      assets: ['forex', 'fixed_income', 'equities'],
      instruments: ['EURUSD', 'USDJPY']
    });

    expect(result.scoring_version).toBe(SCORING_VERSION_V1);
    expect(result.impact_score).toBeGreaterThanOrEqual(8.0);
    expect(result.impact_score).toBeLessThanOrEqual(10.0);
    expect(result.bracket).toBeOneOf(['VERY_HIGH', 'EXCEPTIONAL']);
    expect(result.source_confidence).toBe(1.00);
    expect(result.central_bank_factor).toBe(1.00);
  });

  it('computes moderate score for routine commentary', () => {
    const result = deterministicScoringEngine.calculateScore('evt-commentary', {
      source_tier: 2,
      primary_currency: 'USD',
      currencies: ['USD'],
      event_type: 'general_macro',
      category: 'forex',
      assets: ['forex']
    });

    expect(result.impact_score).toBeLessThan(6.0);
    expect(result.bracket).toBeOneOf(['LOW', 'MODERATE']);
  });

  it('strictly clamps scores between 1.0 and 10.0', () => {
    // Ultra minimal inputs
    const minResult = deterministicScoringEngine.calculateScore('evt-min', {
      source_confidence: 0.0,
      source_tier: 3,
      primary_currency: 'INR',
      currencies: ['INR'],
      event_type: 'other',
      category: 'other'
    });
    expect(minResult.impact_score).toBeGreaterThanOrEqual(1.0);

    // Ultra maximal inputs
    const maxResult = deterministicScoringEngine.calculateScore('evt-max', {
      source_confidence: 1.0,
      primary_currency: 'USD',
      currencies: ['USD', 'EUR', 'GBP', 'JPY'],
      event_type: 'interest_rate',
      category: 'central_bank',
      actual: 6.0,
      forecast: 5.0, // Large surprise
      assets: ['forex', 'fixed_income', 'equities', 'commodities']
    });
    expect(maxResult.impact_score).toBeLessThanOrEqual(10.0);
  });

  it('produces 100% deterministic results across multiple evaluations', () => {
    const input = {
      source_tier: 1,
      primary_currency: 'EUR',
      currencies: ['EUR', 'USD'],
      event_type: 'cpi',
      category: 'macro',
      actual: 2.2,
      forecast: 2.1,
      previous: 2.0,
      assets: ['forex', 'fixed_income']
    };

    const first = deterministicScoringEngine.calculateScore('evt-determ', input);
    for (let i = 0; i < 20; i++) {
      const subsequent = deterministicScoringEngine.calculateScore('evt-determ', input);
      expect(subsequent.impact_score).toBe(first.impact_score);
      expect(subsequent.bracket).toBe(first.bracket);
      expect(subsequent.calculation_notes).toBe(first.calculation_notes);
    }
  });
});
