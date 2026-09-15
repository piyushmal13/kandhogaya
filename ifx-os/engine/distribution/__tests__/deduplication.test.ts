/**
 * iFXTrades OS — Deduplication & Key Generation Test Suite
 * Location: /ifx-os/engine/distribution/__tests__/deduplication.test.ts
 */

import { describe, expect, it } from 'vitest';
import { generateDistributionKey, generateMessageHash } from '../policy/deduplication';

describe('Distribution Deduplication & Hashing', () => {
  it('generates identical distribution keys for identical lineage parameters', () => {
    const params1 = {
      eventId: 'evt_123',
      editorialVersion: 'v1.0.0',
      variantVersion: 'v1.0.0',
      channel: 'TELEGRAM' as const,
      audienceId: 'AUD_TG_1',
      policyVersion: 'v1.0.0'
    };

    const params2 = {
      eventId: 'evt_123',
      editorialVersion: 'v1.0.0',
      variantVersion: 'v1.0.0',
      channel: 'TELEGRAM' as const,
      audienceId: 'AUD_TG_1',
      policyVersion: 'v1.0.0'
    };

    const key1 = generateDistributionKey(params1);
    const key2 = generateDistributionKey(params2);

    expect(key1).toBe(key2);
    expect(key1).toHaveLength(64); // SHA-256 hex
  });

  it('generates different distribution keys when channel or audience changes', () => {
    const tgKey = generateDistributionKey({
      eventId: 'evt_123',
      channel: 'TELEGRAM',
      audienceId: 'AUD_1'
    });

    const waKey = generateDistributionKey({
      eventId: 'evt_123',
      channel: 'WHATSAPP',
      audienceId: 'AUD_1'
    });

    const diffAudienceKey = generateDistributionKey({
      eventId: 'evt_123',
      channel: 'TELEGRAM',
      audienceId: 'AUD_2'
    });

    expect(tgKey).not.toBe(waKey);
    expect(tgKey).not.toBe(diffAudienceKey);
  });

  it('generates new distribution key when editorial version is bumped', () => {
    const v1Key = generateDistributionKey({
      eventId: 'evt_123',
      editorialVersion: 'edt_v1',
      channel: 'TELEGRAM',
      audienceId: 'AUD_1'
    });

    const v2Key = generateDistributionKey({
      eventId: 'evt_123',
      editorialVersion: 'edt_v2',
      channel: 'TELEGRAM',
      audienceId: 'AUD_1'
    });

    expect(v1Key).not.toBe(v2Key);
  });

  it('generates deterministic message hash invariant to trivial cosmetic whitespace', () => {
    const hash1 = generateMessageHash({
      channel: 'TELEGRAM',
      recipientOrTarget: '@ifxtrades_desk',
      text: 'Headline\n\nBody message text with   extra   spaces.',
      sourceLinks: ['https://example.com/b', 'https://example.com/a']
    });

    const hash2 = generateMessageHash({
      channel: 'TELEGRAM',
      recipientOrTarget: '@ifxtrades_desk',
      text: 'Headline Body message text with extra spaces.',
      sourceLinks: ['https://example.com/a', 'https://example.com/b'] // Notice sorted sources
    });

    expect(hash1).toBe(hash2);
  });

  it('generates different message hash when content differs', () => {
    const hash1 = generateMessageHash({
      channel: 'TELEGRAM',
      recipientOrTarget: '@ifxtrades_desk',
      text: 'Headline A'
    });

    const hash2 = generateMessageHash({
      channel: 'TELEGRAM',
      recipientOrTarget: '@ifxtrades_desk',
      text: 'Headline B'
    });

    expect(hash1).not.toBe(hash2);
  });
});
