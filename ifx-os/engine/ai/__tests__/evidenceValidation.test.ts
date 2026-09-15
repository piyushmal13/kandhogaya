/**
 * iFXTrades OS — AI Evidence Grounding Validation Test Suite
 * Location: /ifx-os/engine/ai/__tests__/evidenceValidation.test.ts
 */

import { describe, it, expect } from 'vitest';
import { validateResearchEvidence } from '../validation/evidenceValidator';
import { createValidSamplePayload } from '../providers/mockProvider';
import orphanFixture from '../../../test-fixtures/adversarial/adversarial-orphan-evidence-fact.json';

describe('AI Evidence Grounding Validation Suite', () => {
  it('passes when all FACT assertions cite valid declared source references', () => {
    const payload = createValidSamplePayload();
    const result = validateResearchEvidence(payload);

    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('rejects FACT assertions with empty evidence_refs', () => {
    const payload = createValidSamplePayload();
    payload.facts[0].evidence_refs = [];

    const result = validateResearchEvidence(payload);
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toContain('does not cite any evidence_refs');
  });

  it('rejects adversarial orphan evidence citations (adversarial-orphan-evidence-fact)', () => {
    const result = validateResearchEvidence(orphanFixture as any);

    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0]).toContain('cites orphan evidence reference');
    expect(result.errors[0]).toContain('ev-ghost-citation-nonexistent-999');
  });

  it('verifies declared source references match verified input sources when context is provided', () => {
    const payload = createValidSamplePayload();
    const context = {
      event: { id: 'evt-1', event_key: 'key-1' } as any,
      sources: [
        { id: 'ev-fed-001', source_id: 'src-federal-reserve' } as any
      ]
    };

    // Valid context match
    const validRes = validateResearchEvidence(payload, context);
    expect(validRes.valid).toBe(true);

    // Mismatched context
    const mismatchedContext = {
      event: { id: 'evt-1', event_key: 'key-1' } as any,
      sources: [
        { id: 'ev-different-source-999', source_id: 'src-other' } as any
      ]
    };
    const invalidRes = validateResearchEvidence(payload, mismatchedContext);
    expect(invalidRes.valid).toBe(false);
    expect(invalidRes.errors[0]).toContain('does not exist in verified input sources');
  });
});
