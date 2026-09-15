/**
 * iFXTrades OS — Editorial Policy & Prohibited Language Tests
 * Location: /ifx-os/engine/editorial/__tests__/editorialPolicy.test.ts
 */

import { describe, it, expect } from 'vitest';
import { scanForProhibitedLanguage } from '../policy/prohibitedLanguage';

describe('Editorial Policy Prohibited Language Scanner', () => {
  it('passes on clean institutional macroeconomic language', () => {
    const text =
      'The Federal Reserve maintained the target range at 5.25%-5.50%. Economic activity has continued to expand at a solid pace, though job gains have moderated.';
    const result = scanForProhibitedLanguage(text);
    expect(result.passed).toBe(true);
    expect(result.violations.length).toBe(0);
  });

  it('detects and rejects sensationalist hype words', () => {
    const text = 'The US Dollar skyrockets after the FOMC meeting in an insane rally!';
    const result = scanForProhibitedLanguage(text);
    expect(result.passed).toBe(false);
    expect(result.violations.some(v => v.category === 'HYPE')).toBe(true);
  });

  it('detects and rejects guaranteed certainty and risk-free claims', () => {
    const text = 'This setup is 100% guaranteed with certain profit and zero risk for traders.';
    const result = scanForProhibitedLanguage(text);
    expect(result.passed).toBe(false);
    expect(result.violations.some(v => v.category === 'GUARANTEE')).toBe(true);
  });

  it('detects and rejects fake win-rates and get-rich phrasing', () => {
    const text = 'Join our channel for an 85% win rate and free money on every trade.';
    const result = scanForProhibitedLanguage(text);
    expect(result.passed).toBe(false);
    expect(result.violations.some(v => v.category === 'FAKE_CLAIMS')).toBe(true);
  });

  it('detects and rejects direct financial advice and trading directives', () => {
    const text = 'Strong buy signal triggered on EUR/USD: you must buy now and hold.';
    const result = scanForProhibitedLanguage(text);
    expect(result.passed).toBe(false);
    expect(result.violations.some(v => v.category === 'FINANCIAL_ADVICE')).toBe(true);
  });

  it('detects and rejects speculative certainty disguised as fact', () => {
    const text = 'The British Pound will definitely crash following the Bank of England decision.';
    const result = scanForProhibitedLanguage(text);
    expect(result.passed).toBe(false);
    expect(result.violations.some(v => v.category === 'SPECULATIVE_CERTAINTY')).toBe(true);
  });
});
