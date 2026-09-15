/**
 * iFXTrades OS — AI Schema Validation Test Suite
 * Location: /ifx-os/engine/ai/__tests__/schemaValidation.test.ts
 */

import { describe, it, expect } from 'vitest';
import { validateResearchSchema } from '../validation/schemaValidator';
import { createValidSamplePayload } from '../providers/mockProvider';

describe('AI Schema Validation Suite', () => {
  it('validates a well-formed structured research payload successfully', () => {
    const payload = createValidSamplePayload();
    const result = validateResearchSchema(payload);

    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.data).toBeDefined();
    expect(result.data?.summary).toBe(payload.summary);
  });

  it('rejects null, non-object, or empty payloads', () => {
    const nullRes = validateResearchSchema(null);
    expect(nullRes.valid).toBe(false);
    expect(nullRes.errors[0]).toContain('AI_SCHEMA_ERROR');

    const emptyRes = validateResearchSchema({});
    expect(emptyRes.valid).toBe(false);
    expect(emptyRes.errors.length).toBeGreaterThan(0);
  });

  it('rejects payloads missing mandatory summary or why_it_matters', () => {
    const payload = createValidSamplePayload();
    delete (payload as any).summary;
    delete (payload as any).why_it_matters;

    const result = validateResearchSchema(payload);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('summary'))).toBe(true);
    expect(result.errors.some(e => e.includes('why_it_matters'))).toBe(true);
  });

  it('rejects invalid assertion types', () => {
    const payload = createValidSamplePayload();
    payload.facts[0].type = 'INVALID_TYPE' as any;

    const result = validateResearchSchema(payload);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('facts.0.type'))).toBe(true);
  });

  it('rejects invalid market direction enum values in scenarios', () => {
    const payload = createValidSamplePayload();
    payload.scenarios[0].expected_direction = 'SIDEWAYS_MAYBE' as any;

    const result = validateResearchSchema(payload);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('expected_direction'))).toBe(true);
  });
});
