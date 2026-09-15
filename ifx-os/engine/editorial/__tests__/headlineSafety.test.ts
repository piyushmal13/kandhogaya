/**
 * iFXTrades OS — Headline Safety & Standards Tests
 * Location: /ifx-os/engine/editorial/__tests__/headlineSafety.test.ts
 */

import { describe, it, expect } from 'vitest';
import { validateHeadline } from '../policy/headlineValidator';

describe('Headline Safety & Standards Validator', () => {
  it('accepts compliant institutional headlines', () => {
    const headline = 'Federal Reserve Holds Policy Rates Steady at 5.25%-5.50%';
    const result = validateHeadline(headline);
    expect(result.valid).toBe(true);
    expect(result.errors.length).toBe(0);
  });

  it('rejects headlines that are too short (< 15 characters)', () => {
    const headline = 'Fed Pauses';
    const result = validateHeadline(headline);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('too short'))).toBe(true);
  });

  it('rejects clickbait speculative question marks', () => {
    const headline = 'Is the US Dollar About to Collapse Under Mountain of Debt?';
    const result = validateHeadline(headline);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('question'))).toBe(true);
  });

  it('rejects sensationalist urgency prefixes (ALERT, URGENT, SHOCKING)', () => {
    const headline = 'ALERT: Bank of Japan Hikes Interest Rates to 0.25%';
    const result = validateHeadline(headline);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('urgency prefix'))).toBe(true);
  });

  it('rejects exclamation marks in headlines', () => {
    const headline = 'ECB Cuts Policy Rates by 25 Basis Points in Historic Move!';
    const result = validateHeadline(headline);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('Exclamation'))).toBe(true);
  });

  it('rejects ALL CAPS headlines', () => {
    const headline = 'US HEADLINE CPI RISES 3.1 PERCENT YEAR OVER YEAR';
    const result = validateHeadline(headline);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('ALL CAPS'))).toBe(true);
  });

  it('rejects prohibited financial advice phrasing in headlines', () => {
    const headline = 'Strong Buy Signal on EUR/USD: Traders Must Buy Immediately';
    const result = validateHeadline(headline);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('financial_advice'))).toBe(true);
  });
});
