/**
 * iFXTrades OS — Intake-Level Deduplication Engine
 * Location: /ifx-os/engine/ingest/dedupe.ts
 */

import { NormalizedIntakeRecord } from './types';

export interface DedupeResult {
  isDuplicate: boolean;
  matchReason?: 'exact_external_id' | 'canonical_url' | 'exact_checksum' | 'headline_time_window';
  matchedKey?: string;
}

export class IntakeDeduplicator {
  private readonly seenExternalIds = new Set<string>();
  private readonly seenUrls = new Set<string>();
  private readonly seenChecksums = new Set<string>();
  private readonly seenHeadlines = new Map<string, number>(); // headline_key -> epoch_ms

  /**
   * Evaluates whether an intake record is a duplicate of a previously observed record.
   */
  check(record: NormalizedIntakeRecord): DedupeResult {
    const externalKey = `${record.source_id}::${record.external_id}`;

    // 1. Match on Source + External ID
    if (this.seenExternalIds.has(externalKey)) {
      return { isDuplicate: true, matchReason: 'exact_external_id', matchedKey: externalKey };
    }

    // 2. Match on Exact Checksum
    if (this.seenChecksums.has(record.raw_checksum)) {
      return { isDuplicate: true, matchReason: 'exact_checksum', matchedKey: record.raw_checksum };
    }

    // 3. Match on Canonical URL (if present)
    if (record.canonical_url && this.seenUrls.has(record.canonical_url)) {
      return { isDuplicate: true, matchReason: 'canonical_url', matchedKey: record.canonical_url };
    }

    // 4. Match on Normalized Headline + Timestamp window (within 60 minutes)
    const normalizedHeadline = record.headline.toLowerCase().replace(/[^a-z0-9]/g, '');
    const recordTimestamp = record.published_at ? new Date(record.published_at).getTime() : Date.now();

    const existingTime = this.seenHeadlines.get(normalizedHeadline);
    if (existingTime && Math.abs(existingTime - recordTimestamp) < 3600000) {
      return { isDuplicate: true, matchReason: 'headline_time_window', matchedKey: normalizedHeadline };
    }

    return { isDuplicate: false };
  }

  /**
   * Registers a verified intake record into the seen indexes.
   */
  register(record: NormalizedIntakeRecord): void {
    const externalKey = `${record.source_id}::${record.external_id}`;
    this.seenExternalIds.add(externalKey);
    this.seenChecksums.add(record.raw_checksum);

    if (record.canonical_url) {
      this.seenUrls.add(record.canonical_url);
    }

    const normalizedHeadline = record.headline.toLowerCase().replace(/[^a-z0-9]/g, '');
    const recordTimestamp = record.published_at ? new Date(record.published_at).getTime() : Date.now();
    this.seenHeadlines.set(normalizedHeadline, recordTimestamp);
  }

  /**
   * Clears the in-memory indexes (useful for test isolation).
   */
  clear(): void {
    this.seenExternalIds.clear();
    this.seenUrls.clear();
    this.seenChecksums.clear();
    this.seenHeadlines.clear();
  }

  size(): { externalIds: number; urls: number; checksums: number } {
    return {
      externalIds: this.seenExternalIds.size,
      urls: this.seenUrls.size,
      checksums: this.seenChecksums.size
    };
  }
}

export const defaultDeduplicator = new IntakeDeduplicator();
