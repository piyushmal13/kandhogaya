/**
 * iFXTrades OS — Distribution Deduplication & Key Hashing
 * Location: /ifx-os/engine/distribution/policy/deduplication.ts
 * 
 * Generates deterministic distribution keys and message hashes to guarantee
 * complete idempotency and prevent duplicate transmissions across all channels.
 */

import crypto from 'crypto';
import { DistributionChannel } from '../../../contracts/distribution';

export interface DistributionKeyParams {
  eventId: string;
  editorialVersion?: string;
  variantVersion?: string;
  channel: DistributionChannel;
  audienceId: string;
  policyVersion?: string;
}

/**
 * Generates a deterministic, collision-resistant distribution key based on lineage.
 * Repeated processing of the same event/version/channel/audience combination yields the identical key.
 */
export function generateDistributionKey(params: DistributionKeyParams): string {
  const parts = [
    params.eventId.toLowerCase().trim(),
    (params.editorialVersion ?? 'v1.0.0').trim(),
    (params.variantVersion ?? 'v1.0.0').trim(),
    params.channel.toUpperCase().trim(),
    params.audienceId.trim(),
    (params.policyVersion ?? 'v1.0.0').trim()
  ];

  return crypto
    .createHash('sha256')
    .update(parts.join(':'), 'utf8')
    .digest('hex');
}

export interface MessageHashParams {
  channel: DistributionChannel;
  recipientOrTarget: string;
  text: string;
  sourceLinks?: string[];
}

/**
 * Generates a deterministic message hash identifying materially identical payloads.
 * Strips cosmetic whitespace to prevent false negatives from minor formatting differences.
 */
export function generateMessageHash(params: MessageHashParams): string {
  // Normalize whitespace: collapse multiple spaces/newlines to single space
  const normalizedText = params.text.replace(/\s+/g, ' ').trim();
  const sortedSources = [...(params.sourceLinks ?? [])].sort().join('|');

  const payload = [
    params.channel.toUpperCase().trim(),
    params.recipientOrTarget.trim(),
    normalizedText,
    sortedSources
  ].join(':::');

  return crypto
    .createHash('sha256')
    .update(payload, 'utf8')
    .digest('hex');
}
