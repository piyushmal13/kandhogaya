/**
 * iFXTrades OS — Numeric Fidelity Validator
 * Location: /ifx-os/engine/ai/validation/numericValidator.ts
 * 
 * Verifies numeric sanity, preventing NaN, Infinity, inverted signs,
 * and physiologically impossible economic metric bounds.
 */

import { RawModelResearchPayload } from '../../../contracts/intelligence';

export interface NumericValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export function validateResearchNumerics(payload: RawModelResearchPayload): NumericValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  for (const fact of payload.facts) {
    const numFields: Array<{ name: string; val: any }> = [
      { name: 'actual', val: fact.actual },
      { name: 'forecast', val: fact.forecast },
      { name: 'previous', val: fact.previous },
      { name: 'revised_previous', val: fact.revised_previous }
    ];

    for (const field of numFields) {
      if (field.val !== undefined) {
        if (typeof field.val === 'number') {
          if (isNaN(field.val) || !isFinite(field.val)) {
            errors.push(`AI_NUMERIC_ERROR: Fact "${fact.id}" has invalid ${field.name} value: NaN or Infinity.`);
          }
        } else if (typeof field.val === 'string') {
          const parsed = parseFloat(field.val.replace(/[%$,]/g, ''));
          if (isNaN(parsed) || !isFinite(parsed)) {
            errors.push(`AI_NUMERIC_ERROR: Fact "${fact.id}" has unparseable ${field.name} string: "${field.val}".`);
          }
        }
      }
    }

    // Specific metric bound sanity checks
    if (fact.metric) {
      const normMetric = fact.metric.toLowerCase();
      const actualNum = typeof fact.actual === 'number' ? fact.actual : parseFloat(String(fact.actual || ''));

      if (!isNaN(actualNum)) {
        if (normMetric.includes('unemployment') && actualNum < 0) {
          errors.push(`AI_NUMERIC_ERROR: Unemployment rate cannot be negative: ${actualNum}%.`);
        }
        if (normMetric.includes('rate') && (actualNum < -20 || actualNum > 500)) {
          warnings.push(`AI_NUMERIC_WARNING: Interest rate ${actualNum}% appears outside normal institutional bounds.`);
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
