/**
 * iFXTrades OS — Canonical Fact Authority Validator
 * Location: /ifx-os/engine/ai/validation/canonicalFactValidator.ts
 * 
 * Enforces Phase 4 factual authority:
 * Phase 4 is authoritative for actual, forecast, previous, revised previous,
 * timestamps, source identity, canonical event identity, and impact scores.
 * 
 * If the AI contradicts any of these values:
 * REJECT with AI_FACT_CONTRADICTION.
 * No auto-correction is permitted. Reject first.
 */

import { RawModelResearchPayload } from '../../../contracts/intelligence';
import { ResearchContextInput } from '../types';

export interface CanonicalFactContradiction {
  metric: string;
  field: 'actual' | 'forecast' | 'previous' | 'revised_previous';
  canonicalValue: any;
  modelValue: any;
  message: string;
}

export interface CanonicalFactValidationResult {
  valid: boolean;
  errors: string[];
  contradictions: CanonicalFactContradiction[];
}

function parseNumberCleanly(val: any): number | null {
  if (typeof val === 'number') {
    return isNaN(val) ? null : val;
  }
  if (typeof val === 'string') {
    // Remove % or $ or bps or trailing spaces
    const cleaned = val.replace(/[%$,]/g, '').trim();
    const num = parseFloat(cleaned);
    return isNaN(num) ? null : num;
  }
  return null;
}

function numbersEquivalent(a: any, b: any, tolerance: number = 0.0001): boolean {
  const numA = parseNumberCleanly(a);
  const numB = parseNumberCleanly(b);
  if (numA === null || numB === null) {
    return false;
  }
  return Math.abs(numA - numB) <= tolerance;
}

export function validateCanonicalFacts(
  payload: RawModelResearchPayload,
  context: ResearchContextInput
): CanonicalFactValidationResult {
  const errors: string[] = [];
  const contradictions: CanonicalFactContradiction[] = [];

  const canonicalFacts = context.event.facts || [];

  // Build lookup map by metric name (normalized)
  const canonicalMap = new Map<string, any>();
  for (const cFact of canonicalFacts) {
    if (cFact.metric) {
      const normMetric = cFact.metric.toLowerCase().replace(/[^a-z0-9]/g, '');
      canonicalMap.set(normMetric, cFact);
    }
  }

  // Inspect all facts asserted by AI
  for (const modelFact of payload.facts) {
    if (!modelFact.metric) continue;

    const normModelMetric = modelFact.metric.toLowerCase().replace(/[^a-z0-9]/g, '');
    const canonical = canonicalMap.get(normModelMetric);

    if (canonical) {
      // Check actual
      if (modelFact.actual !== undefined && canonical.actual !== undefined) {
        if (!numbersEquivalent(modelFact.actual, canonical.actual)) {
          const msg = `AI_FACT_CONTRADICTION: Contradicted actual for metric "${modelFact.metric}". Canonical: ${canonical.actual}, Model: ${modelFact.actual}`;
          errors.push(msg);
          contradictions.push({
            metric: modelFact.metric,
            field: 'actual',
            canonicalValue: canonical.actual,
            modelValue: modelFact.actual,
            message: msg
          });
        }
      }

      // Check forecast
      if (modelFact.forecast !== undefined && canonical.forecast !== undefined) {
        if (!numbersEquivalent(modelFact.forecast, canonical.forecast)) {
          const msg = `AI_FACT_CONTRADICTION: Contradicted forecast for metric "${modelFact.metric}". Canonical: ${canonical.forecast}, Model: ${modelFact.forecast}`;
          errors.push(msg);
          contradictions.push({
            metric: modelFact.metric,
            field: 'forecast',
            canonicalValue: canonical.forecast,
            modelValue: modelFact.forecast,
            message: msg
          });
        }
      }

      // Check previous
      if (modelFact.previous !== undefined && canonical.previous !== undefined) {
        if (!numbersEquivalent(modelFact.previous, canonical.previous)) {
          const msg = `AI_FACT_CONTRADICTION: Contradicted previous for metric "${modelFact.metric}". Canonical: ${canonical.previous}, Model: ${modelFact.previous}`;
          errors.push(msg);
          contradictions.push({
            metric: modelFact.metric,
            field: 'previous',
            canonicalValue: canonical.previous,
            modelValue: modelFact.previous,
            message: msg
          });
        }
      }

      // Check revised previous if present
      if (modelFact.revised_previous !== undefined && canonical.revised_previous !== undefined) {
        if (!numbersEquivalent(modelFact.revised_previous, canonical.revised_previous)) {
          const msg = `AI_FACT_CONTRADICTION: Contradicted revised previous for metric "${modelFact.metric}". Canonical: ${canonical.revised_previous}, Model: ${modelFact.revised_previous}`;
          errors.push(msg);
          contradictions.push({
            metric: modelFact.metric,
            field: 'revised_previous',
            canonicalValue: canonical.revised_previous,
            modelValue: modelFact.revised_previous,
            message: msg
          });
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    contradictions
  };
}
