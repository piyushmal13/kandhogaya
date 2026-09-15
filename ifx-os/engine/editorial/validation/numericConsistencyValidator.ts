/**
 * iFXTrades OS — Cross-Variant Numeric Consistency Validator
 * Location: /ifx-os/engine/editorial/validation/numericConsistencyValidator.ts
 * 
 * Verifies that all numeric facts (actual, forecast, previous, basis points, percentages)
 * referenced across all channel variants match EXACTLY the canonical facts from
 * the Canonical Editorial Object.
 * 
 * Zero tolerance for numeric drift between channels.
 */

import { CanonicalEditorialObject, ChannelVariant, EditorialFact } from '../../../contracts/editorial';

export interface NumericCheckResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * Extracts numeric string values (e.g. "3.1", "25", "100.5") from a string or number
 */
function normalizeNumericValue(val: number | string | undefined): string | null {
  if (val === undefined || val === null) return null;
  const str = String(val).replace(/[%bpst, ]/gi, '').trim();
  const match = str.match(/-?\d+(?:\.\d+)?/);
  return match ? match[0] : null;
}

/**
 * Extracts percentage patterns like "3.1%" or "25 bps" or decimal figures associated with key metrics
 */
function extractPercentagesAndMetrics(text: string): string[] {
  const matches: string[] = [];
  // match patterns like 3.1%, 25 bps, 50 basis points, 150k
  const regex = /\b\d+(?:\.\d+)?\s*(?:%|bps|basis points|k|m|b)\b/gi;
  let match;
  while ((match = regex.exec(text)) !== null) {
    matches.push(match[0].toLowerCase().trim());
  }
  return matches;
}

export function validateNumericConsistency(
  canonical: CanonicalEditorialObject,
  variants: ChannelVariant[]
): NumericCheckResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // 1. Gather all authorized numbers from canonical facts
  const authorizedNumbers = new Set<string>();
  const factMap = new Map<string, { actual?: string; forecast?: string; previous?: string }>();

  for (const fact of canonical.key_facts) {
    const act = normalizeNumericValue(fact.actual);
    const fc = normalizeNumericValue(fact.forecast);
    const prev = normalizeNumericValue(fact.previous);
    const rev = normalizeNumericValue(fact.revised_previous);

    if (act) authorizedNumbers.add(act);
    if (fc) authorizedNumbers.add(fc);
    if (prev) authorizedNumbers.add(prev);
    if (rev) authorizedNumbers.add(rev);

    // Also extract any numbers directly from fact.text
    const textNums = fact.text.match(/-?\d+(?:\.\d+)?/g);
    if (textNums) {
      for (const n of textNums) {
        authorizedNumbers.add(n);
      }
    }

    if (fact.metric) {
      factMap.set(fact.metric.toLowerCase(), {
        actual: act || undefined,
        forecast: fc || undefined,
        previous: prev || undefined
      });
    }
  }

  // Also extract authorized numbers from canonical scenarios and context
  for (const s of canonical.scenarios) {
    const sNums = `${s.condition} ${s.invalidation_condition} ${s.rationale}`.match(/-?\d+(?:\.\d+)?/g);
    if (sNums) {
      for (const n of sNums) authorizedNumbers.add(n);
    }
  }
  const otherNums = `${canonical.headline} ${canonical.summary} ${canonical.why_it_matters} ${canonical.market_context.join(' ')}`.match(/-?\d+(?:\.\d+)?/g);
  if (otherNums) {
    for (const n of otherNums) authorizedNumbers.add(n);
  }

  // 2. Validate facts array inside each variant directly matches canonical facts
  for (const variant of variants) {
    for (const vFact of variant.key_facts) {
      const canonicalMatchingFact = canonical.key_facts.find(cf => cf.id === vFact.id);
      if (canonicalMatchingFact) {
        // Compare actual
        const vAct = normalizeNumericValue(vFact.actual);
        const cAct = normalizeNumericValue(canonicalMatchingFact.actual);
        if (vAct !== cAct) {
          errors.push(
            `Numeric mismatch in ${variant.channel} fact [${vFact.id}]: actual was "${vFact.actual}" but canonical is "${canonicalMatchingFact.actual}"`
          );
        }

        // Compare forecast
        const vFc = normalizeNumericValue(vFact.forecast);
        const cFc = normalizeNumericValue(canonicalMatchingFact.forecast);
        if (vFc !== cFc) {
          errors.push(
            `Numeric mismatch in ${variant.channel} fact [${vFact.id}]: forecast was "${vFact.forecast}" but canonical is "${canonicalMatchingFact.forecast}"`
          );
        }

        // Compare previous
        const vPrev = normalizeNumericValue(vFact.previous);
        const cPrev = normalizeNumericValue(canonicalMatchingFact.previous);
        if (vPrev !== cPrev) {
          errors.push(
            `Numeric mismatch in ${variant.channel} fact [${vFact.id}]: previous was "${vFact.previous}" but canonical is "${canonicalMatchingFact.previous}"`
          );
        }
      }
    }
  }

  // 3. Cross-variant comparison: Check that if multiple variants mention specific percentage / metric numbers,
  // none contradict the canonical fact actuals.
  // E.g., if canonical actual is 3.1%, but a variant text mentions 3.5% alongside the same metric or headline.
  for (const fact of canonical.key_facts) {
    if (fact.actual !== undefined && fact.metric) {
      const canonicalActStr = normalizeNumericValue(fact.actual);
      if (canonicalActStr) {
        for (const variant of variants) {
          // Check if variant headline or body mentions this metric and a different number in a "%" pattern
          const text = `${variant.headline} ${variant.body}`.toLowerCase();
          if (text.includes(fact.metric.toLowerCase())) {
            const percentages = text.match(/\b\d+(?:\.\d+)?%/g);
            if (percentages) {
              for (const p of percentages) {
                const pNum = normalizeNumericValue(p);
                // If it's a percentage close to the metric mention but not equal to actual, forecast, or previous
                if (pNum && !authorizedNumbers.has(pNum)) {
                  errors.push(
                    `Unauthorized number "${p}" found in ${variant.channel} near metric "${fact.metric}". Canonical values: actual=${fact.actual}, forecast=${fact.forecast}, previous=${fact.previous}`
                  );
                }
              }
            }
          }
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
