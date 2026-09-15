/**
 * iFXTrades OS — Intelligence Quality Gate
 * Location: /ifx-os/engine/ai/validation/qualityGate.ts
 * 
 * Enforces the strict sequential verification invariant:
 * AI generation -> schema -> evidence -> canonical fact -> numeric -> entity -> scenario -> quality gate.
 * 
 * Only artifacts passing the quality gate can be persisted into `ifx_event_intelligence`.
 */

import { QualityGateStatus, RawModelResearchPayload } from '../../../contracts/intelligence';
import { ResearchContextInput } from '../types';
import { validateResearchSchema } from './schemaValidator';
import { validateResearchEvidence } from './evidenceValidator';
import { validateCanonicalFacts } from './canonicalFactValidator';
import { validateResearchNumerics } from './numericValidator';
import { validateResearchEntities } from './entityValidator';
import { validateResearchScenarios } from './scenarioValidator';

export interface QualityGateAuditStage {
  stage: string;
  passed: boolean;
  errors: string[];
  warnings: string[];
  metadata?: Record<string, any>;
}

export interface QualityGateResult {
  valid: boolean;
  status: QualityGateStatus;
  hasCanonicalContradiction: boolean;
  validatedPayload?: RawModelResearchPayload;
  stages: QualityGateAuditStage[];
  allErrors: string[];
  allWarnings: string[];
  evaluatedAt: string;
}

export function evaluateResearchQualityGate(
  rawPayload: unknown,
  context: ResearchContextInput
): QualityGateResult {
  const evaluatedAt = new Date().toISOString();
  const stages: QualityGateAuditStage[] = [];
  const allErrors: string[] = [];
  const allWarnings: string[] = [];
  let hasCanonicalContradiction = false;

  // STAGE 1: Schema Validation
  const schemaRes = validateResearchSchema(rawPayload);
  stages.push({
    stage: 'schema_validation',
    passed: schemaRes.valid,
    errors: schemaRes.errors,
    warnings: []
  });
  allErrors.push(...schemaRes.errors);

  // If schema fails fundamentally, we cannot proceed safely to content validation
  if (!schemaRes.valid || !schemaRes.data) {
    return {
      valid: false,
      status: 'FAIL',
      hasCanonicalContradiction: false,
      stages,
      allErrors,
      allWarnings,
      evaluatedAt
    };
  }

  const payload = schemaRes.data;

  // STAGE 2: Evidence Grounding Validation
  const evidenceRes = validateResearchEvidence(payload, context);
  stages.push({
    stage: 'evidence_validation',
    passed: evidenceRes.valid,
    errors: evidenceRes.errors,
    warnings: evidenceRes.warnings
  });
  allErrors.push(...evidenceRes.errors);
  allWarnings.push(...evidenceRes.warnings);

  // STAGE 3: Canonical Fact Authority Validation
  const factRes = validateCanonicalFacts(payload, context);
  if (factRes.contradictions.length > 0) {
    hasCanonicalContradiction = true;
  }
  stages.push({
    stage: 'canonical_fact_validation',
    passed: factRes.valid,
    errors: factRes.errors,
    warnings: [],
    metadata: { contradictions: factRes.contradictions }
  });
  allErrors.push(...factRes.errors);

  // STAGE 4: Numeric Sanity Validation
  const numericRes = validateResearchNumerics(payload);
  stages.push({
    stage: 'numeric_validation',
    passed: numericRes.valid,
    errors: numericRes.errors,
    warnings: numericRes.warnings
  });
  allErrors.push(...numericRes.errors);
  allWarnings.push(...numericRes.warnings);

  // STAGE 5: Entity & Scope Validation
  const entityRes = validateResearchEntities(payload, context);
  stages.push({
    stage: 'entity_validation',
    passed: entityRes.valid,
    errors: entityRes.errors,
    warnings: entityRes.warnings
  });
  allErrors.push(...entityRes.errors);
  allWarnings.push(...entityRes.warnings);

  // STAGE 6: Scenario Discipline Validation
  const scenarioRes = validateResearchScenarios(payload);
  stages.push({
    stage: 'scenario_validation',
    passed: scenarioRes.valid,
    errors: scenarioRes.errors,
    warnings: scenarioRes.warnings
  });
  allErrors.push(...scenarioRes.errors);
  allWarnings.push(...scenarioRes.warnings);

  // Quality Gate Determination
  let status: QualityGateStatus = 'PASS';
  const valid = allErrors.length === 0;

  if (!valid) {
    status = 'FAIL';
  } else if (allWarnings.length > 0) {
    status = 'PASS_WITH_WARNINGS';
  }

  return {
    valid,
    status,
    hasCanonicalContradiction,
    validatedPayload: valid ? payload : undefined,
    stages,
    allErrors,
    allWarnings,
    evaluatedAt
  };
}
