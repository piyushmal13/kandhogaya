/**
 * iFXTrades OS — Deterministic Event Key Generator
 * Location: /ifx-os/engine/resolve/eventKey.ts
 */

import { createHash } from 'node:crypto';
import { NormalizedIntakeRecord } from '../ingest/types';

export class DeterministicEventKeyGenerator {
  /**
   * Generate stable, deterministic, collision-resistant event key.
   */
  public generateEventKey(item: {
    source_id?: string;
    external_id?: string;
    canonical_url?: string;
    headline: string;
    published_at?: string | null;
    event_type?: string;
    country?: string;
  }): { event_key: string; strategy: string } {
    // 1. Priority 1: Trusted source + external ID
    if (item.source_id && item.external_id && item.external_id.trim().length > 3) {
      const sanitizedExt = item.external_id.trim().replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();
      const sanitizedSrc = item.source_id.trim().replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();
      const rawKey = `${sanitizedSrc}:${sanitizedExt}`;
      const hash = createHash('sha256').update(rawKey).digest('hex').slice(0, 16);
      return {
        event_key: `evt_${sanitizedSrc}_${hash}`,
        strategy: 'source_external_id'
      };
    }

    // 2. Priority 2: Canonical URL
    if (item.canonical_url && item.canonical_url.startsWith('http')) {
      const normalizedUrl = normalizeUrlForKey(item.canonical_url);
      const urlHash = createHash('sha256').update(normalizedUrl).digest('hex').slice(0, 20);
      return {
        event_key: `evt_url_${urlHash}`,
        strategy: 'canonical_url'
      };
    }

    // 3. Priority 3: Normalized headline + date bucket
    const dateBucket = extractDateBucket(item.published_at);
    const normalizedHeadline = normalizeTextForSlug(item.headline);
    if (normalizedHeadline.length > 5) {
      const prefix = item.event_type ? `${item.event_type}_` : '';
      const countryCode = item.country ? `${item.country.toLowerCase()}_` : '';
      const headlineHash = createHash('sha256').update(`${dateBucket}:${normalizedHeadline}`).digest('hex').slice(0, 16);
      const slugSnippet = normalizedHeadline.slice(0, 30);
      return {
        event_key: `evt_${prefix}${countryCode}${dateBucket}_${slugSnippet}_${headlineHash}`,
        strategy: 'headline_date_bucket'
      };
    }

    // 4. Priority 4: Deterministic content fingerprint
    const fallbackRaw = `${item.headline}|${dateBucket}|${item.source_id || ''}`;
    const fallbackHash = createHash('sha256').update(fallbackRaw).digest('hex').slice(0, 24);
    return {
      event_key: `evt_fp_${fallbackHash}`,
      strategy: 'deterministic_fingerprint'
    };
  }
}

export function normalizeUrlForKey(url: string): string {
  try {
    const parsed = new URL(url);
    // Remove trailing slash, tracking queries, fragment
    let pathname = parsed.pathname.toLowerCase().replace(/\/+$/, '');
    return `${parsed.protocol}//${parsed.hostname.toLowerCase()}${pathname}`;
  } catch {
    return url.trim().toLowerCase().replace(/\/+$/, '');
  }
}

export function extractDateBucket(publishedAt?: string | null): string {
  if (!publishedAt) {
    return 'undated';
  }
  try {
    const date = new Date(publishedAt);
    if (isNaN(date.getTime())) {
      return 'undated';
    }
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, '0');
    const d = String(date.getUTCDate()).padStart(2, '0');
    return `${y}_${m}_${d}`;
  } catch {
    return 'undated';
  }
}

export function normalizeTextForSlug(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export const deterministicEventKeyGenerator = new DeterministicEventKeyGenerator();
