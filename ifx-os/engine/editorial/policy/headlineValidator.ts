/**
 * iFXTrades OS — Headline Safety & Quality Validator
 * Location: /ifx-os/engine/editorial/policy/headlineValidator.ts
 * 
 * Enforces editorial headline standards: bounds, clickbait question rejection,
 * ALL CAPS prohibition, sensational prefix bans, and descriptive informativeness.
 */

import { scanForProhibitedLanguage } from './prohibitedLanguage';

export interface HeadlineValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export function validateHeadline(headline: string): HeadlineValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!headline || typeof headline !== 'string') {
    return { valid: false, errors: ['Headline must be a non-empty string'], warnings: [] };
  }

  const trimmed = headline.trim();

  // 1. Length bounds
  if (trimmed.length < 15) {
    errors.push(`Headline too short (${trimmed.length} chars). Minimum is 15 chars.`);
  }
  if (trimmed.length > 160) {
    errors.push(`Headline too long (${trimmed.length} chars). Maximum is 160 chars.`);
  }

  // 2. Clickbait question checks
  if (trimmed.endsWith('?')) {
    errors.push('Clickbait speculative question headlines ending with "?" are prohibited in institutional copy');
  }

  // 3. Sensational prefixes
  const bannedPrefixes = /^(?:ALERT|URGENT|SHOCKING|MUST READ|WARNING|BREAKING NEWS!):?/i;
  if (bannedPrefixes.test(trimmed)) {
    errors.push('Sensationalist urgency prefix (e.g. ALERT, URGENT, SHOCKING) is prohibited in headline');
  }

  // 4. Exclamation points
  if (trimmed.includes('!')) {
    errors.push('Exclamation marks are prohibited in institutional headlines');
  }

  // 5. ALL CAPS check (if length >= 15 and all letters are uppercase)
  const letters = trimmed.replace(/[^a-zA-Z]/g, '');
  if (letters.length >= 10 && letters === letters.toUpperCase()) {
    errors.push('ALL CAPS headlines are prohibited. Use standard title case or sentence case.');
  }

  // 6. Prohibited terms scan
  const termScan = scanForProhibitedLanguage(trimmed);
  if (!termScan.passed) {
    for (const violation of termScan.violations) {
      errors.push(`Headline contains prohibited ${violation.category.toLowerCase()} phrase: "${violation.matched}"`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}
