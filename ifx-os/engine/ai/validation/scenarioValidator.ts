/**
 * iFXTrades OS — Scenario Discipline Validator
 * Location: /ifx-os/engine/ai/validation/scenarioValidator.ts
 * 
 * Verifies that market scenarios maintain institutional probabilistic discipline:
 * - Must be strictly conditional ("if-then")
 * - Must NOT assert unconditional certainty ("100%", "guaranteed", "will definitely")
 * - Must define explicit, non-trivial invalidation conditions
 */

import { RawModelResearchPayload, ResearchScenario } from '../../../contracts/intelligence';

export interface ScenarioValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

const FORBIDDEN_CERTAINTY_PATTERNS = [
  /\bguaranteed\b/i,
  /\b100%\b/i,
  /\bwill\s+definitely\b/i,
  /\bcertain\s+to\s+occur\b/i,
  /\binevitable\b/i,
  /\bzero\s+risk\b/i,
  /\bcannot\s+fail\b/i
];

const TRIVIAL_INVALIDATION_PATTERNS = [
  /^(none|n\/a|nil|nothing|no\s+invalidation)$/i
];

export function validateResearchScenarios(payload: RawModelResearchPayload): ScenarioValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!payload.scenarios || payload.scenarios.length === 0) {
    errors.push('AI_SCENARIO_ERROR: At least one conditional scenario is required.');
    return { valid: false, errors, warnings };
  }

  for (const scenario of payload.scenarios) {
    // 1. Invalidation condition check
    if (!scenario.invalidation_condition || scenario.invalidation_condition.trim().length < 8) {
      errors.push(
        `AI_SCENARIO_ERROR: Scenario "${scenario.scenario_id}" lacks a rigorous invalidation_condition.`
      );
    } else {
      for (const pattern of TRIVIAL_INVALIDATION_PATTERNS) {
        if (pattern.test(scenario.invalidation_condition.trim())) {
          errors.push(
            `AI_SCENARIO_ERROR: Scenario "${scenario.scenario_id}" has a trivial/invalid invalidation_condition.`
          );
        }
      }
    }

    // 2. Certainty check in rationale and condition
    const textToInspect = `${scenario.condition} ${scenario.rationale}`;
    for (const pattern of FORBIDDEN_CERTAINTY_PATTERNS) {
      if (pattern.test(textToInspect)) {
        errors.push(
          `AI_SCENARIO_ERROR: Scenario "${scenario.scenario_id}" asserts unconditional certainty ("${pattern.source}"), violating probabilistic market discipline.`
        );
      }
    }

    // 3. Minimum affected assets
    if (!scenario.affected_assets || scenario.affected_assets.length === 0) {
      errors.push(`AI_SCENARIO_ERROR: Scenario "${scenario.scenario_id}" must specify at least one affected asset.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}
