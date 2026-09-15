/**
 * iFXTrades OS — Scenario Discipline Validation Test Suite
 * Location: /ifx-os/engine/ai/__tests__/scenarioValidation.test.ts
 */

import { describe, it, expect } from 'vitest';
import { validateResearchScenarios } from '../validation/scenarioValidator';
import { createValidSamplePayload } from '../providers/mockProvider';
import certaintyFixture from '../../../test-fixtures/adversarial/adversarial-certainty-scenario.json';

describe('Scenario Discipline & Probabilistic Validation Suite', () => {
  it('passes a well-formed conditional scenario with falsifiable invalidation', () => {
    const payload = createValidSamplePayload();
    const result = validateResearchScenarios(payload);

    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('rejects adversarial certainty claims and trivial invalidation (adversarial-certainty-scenario)', () => {
    const result = validateResearchScenarios(certaintyFixture as any);

    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThanOrEqual(2);

    // Certainty violation
    expect(result.errors.some(e => e.includes('asserts unconditional certainty'))).toBe(true);

    // Trivial invalidation condition
    expect(result.errors.some(e => e.includes('invalidation_condition'))).toBe(true);
  });

  it('rejects scenarios without affected assets', () => {
    const payload = createValidSamplePayload();
    payload.scenarios[0].affected_assets = [];

    const result = validateResearchScenarios(payload);
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toContain('must specify at least one affected asset');
  });

  it('rejects empty scenario arrays', () => {
    const payload = createValidSamplePayload();
    payload.scenarios = [];

    const result = validateResearchScenarios(payload);
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toContain('At least one conditional scenario is required');
  });
});
