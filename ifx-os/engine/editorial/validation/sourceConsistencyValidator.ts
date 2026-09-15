/**
 * iFXTrades OS — Source Reference Consistency Validator
 * Location: /ifx-os/engine/editorial/validation/sourceConsistencyValidator.ts
 * 
 * Ensures all sources cited in channel variants are grounded in the Canonical
 * Editorial Object. Detects orphan sources, unverified URLs, or hallucinated citations.
 */

import { CanonicalEditorialObject, ChannelVariant } from '../../../contracts/editorial';

export interface SourceConsistencyResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export function validateSourceConsistency(
  canonical: CanonicalEditorialObject,
  variants: ChannelVariant[]
): SourceConsistencyResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Canonical sources registry
  const canonicalSourceIds = new Set(canonical.source_references.map(s => s.source_id));
  const canonicalUrls = new Set(canonical.source_references.map(s => s.url.toLowerCase().trim()));

  for (const variant of variants) {
    // 1. Check sources array in variant
    for (const vSource of variant.sources) {
      if (!canonicalSourceIds.has(vSource.source_id)) {
        errors.push(
          `Variant ${variant.channel} cites orphan source_id "${vSource.source_id}" not present in canonical source_references`
        );
      }
      if (!canonicalUrls.has(vSource.url.toLowerCase().trim())) {
        errors.push(
          `Variant ${variant.channel} cites unverified URL "${vSource.url}" not present in canonical source_references`
        );
      }
    }

    // 2. Scan variant body for explicit URLs to ensure none are hallucinated external links
    const urlMatches = variant.body.match(/https?:\/\/[^\s)>]+/gi) || [];
    for (const rawUrl of urlMatches) {
      const cleanUrl = rawUrl.toLowerCase().trim().replace(/[.,;]$/, '');
      // If it's a source URL, it must match one of the canonical URLs or be internal domain
      const isInternal = cleanUrl.includes('ifxtrades.com') || cleanUrl.includes('t.me/');
      const matchesCanonical = Array.from(canonicalUrls).some(u => cleanUrl.startsWith(u) || u.startsWith(cleanUrl));
      
      if (!isInternal && !matchesCanonical) {
        errors.push(
          `Variant ${variant.channel} body contains external URL "${rawUrl}" not grounded in canonical source references`
        );
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}
