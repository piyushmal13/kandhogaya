/**
 * iFXTrades OS — Deterministic Checksum Generator
 * Location: /ifx-os/engine/ingest/checksum.ts
 */

import { createHash } from 'node:crypto';

/**
 * Generates an SHA-256 hexadecimal checksum for arbitrary string or buffer content.
 */
export function generateChecksum(content: string | Buffer): string {
  return createHash('sha256').update(content).digest('hex');
}

/**
 * Generates a deterministic item fingerprint used for intake deduplication.
 */
export function generateItemChecksum(
  sourceId: string,
  externalId: string,
  headline: string,
  publishedAt?: string | null
): string {
  const normalizedHeadline = headline.trim().toLowerCase().replace(/\s+/g, ' ');
  const dateKey = publishedAt ? publishedAt.slice(0, 10) : 'no_date';
  const rawKey = `${sourceId}::${externalId}::${normalizedHeadline}::${dateKey}`;
  return createHash('sha256').update(rawKey).digest('hex');
}
