/**
 * iFXTrades OS — Numeric Fidelity Validation Test Suite
 * Location: /ifx-os/engine/ai/__tests__/numericValidation.test.ts
 */

import { describe, it, expect } from 'vitest';
import { validateResearchNumerics } from '../validation/numericValidator';
import { createValidSamplePayload } from '../providers/mockProvider';

describe('Numeric Fidelity Validation Suite', () => {
  it('passes valid numeric metrics within normal economic bounds', () => {
    const payload = createValidSamplePayload();
    const result = validateResearchNumerics(payload);

    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('rejects NaN or unparseable numeric strings in facts', () => {
    const payload = createValidSamplePayload();
    payload.facts[0].actual = NaN;

    const result = validateResearchNumerics(payload);
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toContain('NaN or Infinity');
  });

  it('rejects physiologically impossible negative numbers for unemployment rate', () => {
    const payload = createValidSamplePayload();
    payload.facts[0].metric = 'unemployment_rate';
    payload.facts[0].actual = -2.5;

    const result = validateResearchNumerics(payload);
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toContain('Unemployment rate cannot be negative');
  });

  it('emits warnings for extreme interest rate bounds (>500%)', () => {
    const payload = createValidSamplePayload();
    payload.facts[0].metric = 'policy_rate';
    payload.facts[0].actual = 650;

    const result = validateResearchNumerics(payload);
    expect(result.valid).toBe(true);
    expect(result.warnings.length).toBeGreaterThan(0);
    expect(result.warnings[0]).toContain('outside normal institutional bounds');
  });
});
