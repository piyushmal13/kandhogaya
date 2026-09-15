/**
 * iFXTrades OS — Classification Subsystem Test Suite
 * Location: /ifx-os/engine/__tests__/classifier.test.ts
 */

import { describe, it, expect } from 'vitest';
import { deterministicClassifier } from '../classify/classifier';

describe('iFXTrades OS — Deterministic Classifier', () => {
  it('classifies Federal Reserve interest rate decision as interest_rate and central_bank', () => {
    const result = deterministicClassifier.classify({
      headline: 'Federal Reserve Holds Policy Rate at 5.25%-5.50%; Signals Data-Dependent Path Ahead',
      source_name: 'Federal Reserve Board of Governors',
      country_hints: ['US'],
      currency_hints: ['USD']
    });

    expect(result.event_type).toBe('interest_rate');
    expect(result.category).toBe('central_bank');
    expect(result.country).toBe('US');
    expect(result.currency).toBe('USD');
    expect(result.direct_currencies).toContain('USD');
    expect(result.assets).toContain('fixed_income');
    expect(result.assets).toContain('forex');
    expect(result.confidence).toBeGreaterThanOrEqual(0.85);
  });

  it('classifies ECB speech correctly and establishes EUR as direct currency', () => {
    const result = deterministicClassifier.classify({
      headline: 'ECB President Lagarde Highlights Disinflation Progress at Frankfurt Forum',
      source_name: 'European Central Bank',
      raw_excerpt: 'Christine Lagarde delivers remarks on monetary policy in Frankfurt.'
    });

    expect(result.event_type).toBe('central_bank_speech');
    expect(result.category).toBe('central_bank');
    expect(result.country).toBe('EU');
    expect(result.currency).toBe('EUR');
    expect(result.direct_currencies).toContain('EUR');
  });

  it('classifies US CPI print as cpi macro event', () => {
    const result = deterministicClassifier.classify({
      headline: 'US August CPI Rises 2.5% YoY vs 2.5% Expected; Core CPI Steady at 3.2%',
      source_name: 'ForexLive',
      country_hints: ['US']
    });

    expect(result.event_type).toBe('cpi');
    expect(result.category).toBe('macro');
    expect(result.currency).toBe('USD');
  });

  it('classifies Non-Farm Payrolls as nfp macro event', () => {
    const result = deterministicClassifier.classify({
      headline: 'US September Non-Farm Payrolls 254k vs 150k expected',
      source_name: 'ForexLive',
      country_hints: ['US']
    });

    expect(result.event_type).toBe('nfp');
    expect(result.category).toBe('macro');
    expect(result.currency).toBe('USD');
  });

  it('classifies Japan GDP accurately', () => {
    const result = deterministicClassifier.classify({
      headline: 'Japan Q2 GDP Revised Up to 0.7% QoQ, Beating Consensus Forecast',
      source_name: 'Cabinet Office of Japan',
      country_hints: ['JP']
    });

    expect(result.event_type).toBe('gdp');
    expect(result.category).toBe('macro');
    expect(result.country).toBe('JP');
    expect(result.currency).toBe('JPY');
  });

  it('strictly requires textual evidence before detecting trading instruments', () => {
    // Case 1: Explicit EURUSD pair mention
    const withPair = deterministicClassifier.classify({
      headline: 'EUR/USD breaks below 1.0850 as US yields surge',
      source_name: 'ForexLive'
    });
    expect(withPair.instruments).toContain('EURUSD');

    // Case 2: Mention of EUR and USD independently without pair relationship
    const independentMentions = deterministicClassifier.classify({
      headline: 'European export firms adjust to US dollar billing terms',
      raw_excerpt: 'European manufacturers that invoice in dollar denomination saw margins shift.'
    });
    // Should NOT manufacture a EURUSD trading relationship
    expect(independentMentions.instruments).not.toContain('EURUSD');
  });

  it('detects DXY dollar index and gold spot XAUUSD on explicit mention', () => {
    const goldResult = deterministicClassifier.classify({
      headline: 'Gold Spot surges above $2650 as DXY dollar index retreats',
      source_name: 'ForexLive'
    });

    expect(goldResult.instruments).toContain('XAUUSD');
    expect(goldResult.instruments).toContain('DXY');
    expect(goldResult.assets).toContain('commodities');
  });

  it('distinguishes direct currencies from related currencies', () => {
    const result = deterministicClassifier.classify({
      headline: 'Bank of England holds Bank Rate at 5.00%; Cable slips against dollar',
      source_name: 'Bank of England',
      country_hints: ['GB']
    });

    expect(result.direct_currencies).toContain('GBP');
    expect(result.related_currencies).toContain('USD');
    expect(result.currency).toBe('GBP');
  });
});
