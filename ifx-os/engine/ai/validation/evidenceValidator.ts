/**
 * iFXTrades OS — Evidence Validation Layer
 * Location: /ifx-os/engine/ai/validation/evidenceValidator.ts
 * 
 * Enforces strict grounding: factual claims must cite verified source evidence IDs.
 * Orphan citations or unreferenced facts are strictly rejected.
 */

import { RawModelResearchPayload, ResearchSourceReference } from '../../../contracts/intelligence';
import { ResearchContextInput } from '../types';

export interface EvidenceValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export function validateResearchEvidence(
  payload: RawModelResearchPayload,
  context?: ResearchContextInput
): EvidenceValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const declaredEvidenceIds = new Set<string>(
    payload.source_references.map((src: ResearchSourceReference) => src.evidence_id)
  );

  // If context is provided, verify declared evidence IDs match verified input sources
  const verifiedSourceIds = context
    ? new Set<string>(context.sources.map(src => src.id))
    : null;

  for (const srcRef of payload.source_references) {
    if (verifiedSourceIds && !verifiedSourceIds.has(srcRef.evidence_id)) {
      errors.push(
        `AI_EVIDENCE_ERROR: Declared source reference "${srcRef.evidence_id}" does not exist in verified input sources.`
      );
    }
  }

  // Check all FACT assertions
  for (const fact of payload.facts) {
    if (fact.type === 'FACT') {
      if (!fact.evidence_refs || fact.evidence_refs.length === 0) {
        errors.push(
          `AI_EVIDENCE_ERROR: Factual assertion "${fact.id}" (${fact.text.substring(0, 40)}...) does not cite any evidence_refs.`
        );
        continue;
      }

      for (const ref of fact.evidence_refs) {
        if (!declaredEvidenceIds.has(ref)) {
          errors.push(
            `AI_EVIDENCE_ERROR: Factual assertion "${fact.id}" cites orphan evidence reference "${ref}" which is not in source_references.`
          );
        }
      }
    }
  }

  // Check CONTEXT and INTERPRETATION citations (soft check: warn if orphan)
  const nonFactAssertions = [...(payload.context || []), ...payload.interpretations];
  for (const assertion of nonFactAssertions) {
    if (assertion.evidence_refs && assertion.evidence_refs.length > 0) {
      for (const ref of assertion.evidence_refs) {
        if (!declaredEvidenceIds.has(ref)) {
          warnings.push(
            `AI_EVIDENCE_WARNING: Assertion "${assertion.id}" cites unmapped evidence ref "${ref}".`
          );
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}
