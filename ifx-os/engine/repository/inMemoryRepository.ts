/**
 * iFXTrades OS — In-Memory Event Repository (Deterministic Offline & Test Harness)
 * Location: /ifx-os/engine/repository/inMemoryRepository.ts
 */

import { IfxEvent } from '../../contracts/events';
import { IfxEventSource } from '../../contracts/sources';
import { IfxEventScore } from '../../contracts/scores';
import { IfxEconomicCalendarItem } from '../../contracts/market';
import { IfxEventIntelligence } from '../../contracts/intelligence';
import { IfxEditorialContent, IfxContentVariantRecord } from '../../contracts/editorial';
import {
  CandidateEvent,
  FindCandidateOptions,
  IfxEventRepository,
  CanonicalPersistenceTransactionInput,
  CanonicalPersistenceTransactionResult
} from './types';

export class InMemoryEventRepository implements IfxEventRepository {
  private events: Map<string, IfxEvent> = new Map(); // key: id
  private eventKeyIndex: Map<string, string> = new Map(); // key: event_key -> id
  private sources: Map<string, IfxEventSource> = new Map(); // key: id
  private sourceUniqueIndex: Set<string> = new Set(); // "event_id:source_id:source_url"
  private payloadHashIndex: Map<string, string> = new Map(); // payload_hash -> event_id
  private scores: Map<string, IfxEventScore> = new Map(); // key: id
  private economicCalendar: Map<string, IfxEconomicCalendarItem> = new Map(); // key: id
  private intelligence: Map<string, IfxEventIntelligence> = new Map(); // key: id
  private researchKeyIndex: Map<string, string> = new Map(); // key: research_key -> id
  private eventIntelligenceIndex: Map<string, string> = new Map(); // key: event_id -> id
  private editorial: Map<string, IfxEditorialContent> = new Map(); // key: id
  private editorialKeyIndex: Map<string, string> = new Map(); // key: editorial_key -> id
  private eventEditorialIndex: Map<string, string> = new Map(); // key: event_id -> id
  private variants: Map<string, IfxContentVariantRecord> = new Map(); // key: id
  private variantKeyIndex: Map<string, string> = new Map(); // key: variant_key -> id
  private editorialVariantsIndex: Map<string, string[]> = new Map(); // key: editorial_id -> id[]

  // Active key locks for concurrency control simulation
  private activeLocks: Set<string> = new Set();

  /**
   * Reset the in-memory store.
   */
  public clear(): void {
    this.events.clear();
    this.eventKeyIndex.clear();
    this.sources.clear();
    this.sourceUniqueIndex.clear();
    this.payloadHashIndex.clear();
    this.scores.clear();
    this.economicCalendar.clear();
    this.intelligence.clear();
    this.researchKeyIndex.clear();
    this.eventIntelligenceIndex.clear();
    this.editorial.clear();
    this.editorialKeyIndex.clear();
    this.eventEditorialIndex.clear();
    this.variants.clear();
    this.variantKeyIndex.clear();
    this.editorialVariantsIndex.clear();
    this.activeLocks.clear();
  }

  public async createEvent(event: IfxEvent): Promise<IfxEvent> {
    if (this.eventKeyIndex.has(event.event_key)) {
      throw new Error(`Unique constraint violation: event_key '${event.event_key}' already exists.`);
    }

    const copy: IfxEvent = JSON.parse(JSON.stringify(event));
    this.events.set(copy.id, copy);
    this.eventKeyIndex.set(copy.event_key, copy.id);
    return copy;
  }

  public async getEventByKey(eventKey: string): Promise<IfxEvent | null> {
    const id = this.eventKeyIndex.get(eventKey);
    if (!id) return null;
    const evt = this.events.get(id);
    return evt ? JSON.parse(JSON.stringify(evt)) : null;
  }

  public async getEventById(id: string): Promise<IfxEvent | null> {
    const evt = this.events.get(id);
    return evt ? JSON.parse(JSON.stringify(evt)) : null;
  }

  public async findEventBySource(sourceId: string, externalId: string): Promise<IfxEvent | null> {
    for (const src of this.sources.values()) {
      if (src.source_id === sourceId && src.external_id === externalId) {
        return this.getEventById(src.event_id);
      }
    }
    return null;
  }

  public async attachSourceToEvent(source: IfxEventSource): Promise<IfxEventSource> {
    // Foreign key check
    if (!this.events.has(source.event_id)) {
      throw new Error(`Foreign key violation: event_id '${source.event_id}' does not exist.`);
    }

    if (![1, 2, 3].includes(source.source_tier)) {
      throw new Error(`Check constraint violation: source_tier must be 1, 2, or 3.`);
    }

    const uniqueKey = `${source.event_id}:${source.source_id}:${source.source_url}`;
    if (this.sourceUniqueIndex.has(uniqueKey)) {
      throw new Error(`Unique constraint violation: source '${uniqueKey}' already attached to event.`);
    }

    const copy: IfxEventSource = JSON.parse(JSON.stringify(source));
    this.sources.set(copy.id, copy);
    this.sourceUniqueIndex.add(uniqueKey);
    this.payloadHashIndex.set(copy.payload_hash, copy.event_id);
    return copy;
  }

  public async saveScore(score: IfxEventScore): Promise<IfxEventScore> {
    if (!this.events.has(score.event_id)) {
      throw new Error(`Foreign key violation: event_id '${score.event_id}' does not exist.`);
    }

    if (score.impact_score < 1.0 || score.impact_score > 10.0) {
      throw new Error(`Check constraint violation: impact_score must be between 1.0 and 10.0.`);
    }

    const copy: IfxEventScore = JSON.parse(JSON.stringify(score));
    this.scores.set(copy.id, copy);
    return copy;
  }

  public async getScoreByEventId(eventId: string, version?: string): Promise<IfxEventScore | null> {
    for (const s of this.scores.values()) {
      if (s.event_id === eventId) {
        if (!version || s.scoring_version === version) {
          return JSON.parse(JSON.stringify(s));
        }
      }
    }
    return null;
  }

  public async upsertEconomicEvent(item: IfxEconomicCalendarItem): Promise<IfxEconomicCalendarItem> {
    const copy: IfxEconomicCalendarItem = JSON.parse(JSON.stringify(item));
    this.economicCalendar.set(copy.id, copy);
    return copy;
  }

  public async listEconomicEvents(options?: { limit?: number }): Promise<IfxEconomicCalendarItem[]> {
    const items = Array.from(this.economicCalendar.values())
      .sort((a, b) => Date.parse(a.scheduled_time || a.scheduled_at || '') - Date.parse(b.scheduled_time || b.scheduled_at || ''));
    return items.slice(0, options?.limit ?? items.length).map(item => JSON.parse(JSON.stringify(item)));
  }

  public async findPotentialMatches(options?: FindCandidateOptions): Promise<CandidateEvent[]> {
    const candidates: CandidateEvent[] = [];

    for (const evt of this.events.values()) {
      if (options?.country && evt.country && evt.country !== options.country) continue;
      if (options?.currency && evt.currency && evt.currency !== options.currency) continue;
      if (options?.category && evt.category !== options.category) continue;

      if (options?.publishedAfter) {
        const t1 = new Date(evt.published_at).getTime();
        const t2 = new Date(options.publishedAfter).getTime();
        if (t1 < t2) continue;
      }

      // Collect associated source URLs, external IDs, and checksums
      const sourceUrls: string[] = [];
      const externalIds: string[] = [];
      const rawChecksums: string[] = [];

      for (const src of this.sources.values()) {
        if (src.event_id === evt.id) {
          if (src.source_url) sourceUrls.push(src.source_url);
          if (src.external_id) externalIds.push(`${src.source_id}:${src.external_id}`);
          if (src.raw_checksum) rawChecksums.push(src.raw_checksum);
        }
      }

      candidates.push({
        id: evt.id,
        event_key: evt.event_key,
        headline: evt.headline,
        canonical_url: evt.canonical_url,
        event_type: evt.event_type,
        category: evt.category,
        country: evt.country,
        currency: evt.currency,
        currencies: evt.currencies || [],
        published_at: evt.published_at,
        detected_at: evt.detected_at,
        source_urls: sourceUrls,
        external_ids: externalIds,
        raw_checksums: rawChecksums
      });

      if (options?.limit && candidates.length >= options.limit) break;
    }

    return candidates;
  }

  public async listEvents(options?: { limit?: number; offset?: number; status?: string }): Promise<IfxEvent[]> {
    let all = Array.from(this.events.values());
    if (options?.status) {
      all = all.filter(e => e.processing_status === options.status || e.content_status === options.status);
    }
    const offset = options?.offset || 0;
    const limit = options?.limit || all.length;
    return all.slice(offset, offset + limit).map(e => JSON.parse(JSON.stringify(e)));
  }

  /**
   * Atomic Transaction Implementation with Rollback Guarantee.
   */
  public async persistCanonicalEventTransaction(
    input: CanonicalPersistenceTransactionInput
  ): Promise<CanonicalPersistenceTransactionResult> {
    const lockKey = input.event.event_key;
    if (this.activeLocks.has(lockKey)) {
      throw new Error(`LockConflict: Event key '${lockKey}' is currently being written by another worker.`);
    }

    // Acquire simulated lock
    this.activeLocks.add(lockKey);

    // Snapshot state for atomic rollback
    const rollbackSnapshot = {
      eventExists: this.events.has(input.event.id),
      eventKeyExists: this.eventKeyIndex.has(input.event.event_key),
      sourceExists: this.sources.has(input.source.id),
      scoreExists: this.scores.has(input.score.id),
      economicExists: input.economicItem ? this.economicCalendar.has(input.economicItem.id) : false
    };

    try {
      // 1. Create or verify canonical event
      let savedEvent: IfxEvent;
      const existing = await this.getEventByKey(input.event.event_key);
      if (existing) {
        savedEvent = existing;
      } else {
        savedEvent = await this.createEvent(input.event);
      }

      // Ensure source points to canonical event ID
      const sourceToSave = { ...input.source, event_id: savedEvent.id };
      const savedSource = await this.attachSourceToEvent(sourceToSave);

      // Save versioned score
      const scoreToSave = { ...input.score, event_id: savedEvent.id };
      const savedScore = await this.saveScore(scoreToSave);

      // Save economic calendar item if present
      let savedEconomic: IfxEconomicCalendarItem | undefined;
      if (input.economicItem) {
        savedEconomic = await this.upsertEconomicEvent(input.economicItem);
      }

      return {
        event: savedEvent,
        source: savedSource,
        score: savedScore,
        economicItem: savedEconomic
      };
    } catch (err) {
      // ROLLBACK: Remove any partially committed entities
      if (!rollbackSnapshot.eventExists) {
        this.events.delete(input.event.id);
        this.eventKeyIndex.delete(input.event.event_key);
      }
      if (!rollbackSnapshot.sourceExists) {
        this.sources.delete(input.source.id);
        const uniqueKey = `${input.source.event_id}:${input.source.source_id}:${input.source.source_url}`;
        this.sourceUniqueIndex.delete(uniqueKey);
        this.payloadHashIndex.delete(input.source.payload_hash);
      }
      if (!rollbackSnapshot.scoreExists) {
        this.scores.delete(input.score.id);
      }
      if (input.economicItem && !rollbackSnapshot.economicExists) {
        this.economicCalendar.delete(input.economicItem.id);
      }
      throw err;
    } finally {
      // Release lock
      this.activeLocks.delete(lockKey);
    }
  }

  public async saveIntelligence(intelligence: IfxEventIntelligence): Promise<IfxEventIntelligence> {
    if (!this.events.has(intelligence.event_id)) {
      throw new Error(`Foreign key violation: event_id '${intelligence.event_id}' does not exist.`);
    }

    if (!['PASS', 'PASS_WITH_WARNINGS', 'FAIL'].includes(intelligence.quality_status)) {
      throw new Error(`Check constraint violation: invalid quality_status '${intelligence.quality_status}'.`);
    }

    const copy: IfxEventIntelligence = JSON.parse(JSON.stringify(intelligence));
    this.intelligence.set(copy.id, copy);
    this.researchKeyIndex.set(copy.research_key, copy.id);
    this.eventIntelligenceIndex.set(copy.event_id, copy.id);
    return copy;
  }

  public async getIntelligenceByEventId(eventId: string): Promise<IfxEventIntelligence | null> {
    const id = this.eventIntelligenceIndex.get(eventId);
    if (!id) return null;
    const item = this.intelligence.get(id);
    return item ? JSON.parse(JSON.stringify(item)) : null;
  }

  public async getIntelligenceByResearchKey(researchKey: string): Promise<IfxEventIntelligence | null> {
    const id = this.researchKeyIndex.get(researchKey);
    if (!id) return null;
    const item = this.intelligence.get(id);
    return item ? JSON.parse(JSON.stringify(item)) : null;
  }

  public async saveEditorial(editorial: IfxEditorialContent): Promise<IfxEditorialContent> {
    if (!this.events.has(editorial.event_id)) {
      throw new Error(`Foreign key violation: event_id '${editorial.event_id}' does not exist.`);
    }

    if (!['PASS', 'PASS_WITH_WARNINGS', 'FAIL'].includes(editorial.quality_status)) {
      throw new Error(`Check constraint violation: invalid quality_status '${editorial.quality_status}'.`);
    }

    const copy: IfxEditorialContent = JSON.parse(JSON.stringify(editorial));
    this.editorial.set(copy.id, copy);
    this.editorialKeyIndex.set(copy.editorial_key, copy.id);
    this.eventEditorialIndex.set(copy.event_id, copy.id);
    return copy;
  }

  public async getEditorialByEventId(eventId: string): Promise<IfxEditorialContent | null> {
    const id = this.eventEditorialIndex.get(eventId);
    if (!id) return null;
    const item = this.editorial.get(id);
    return item ? JSON.parse(JSON.stringify(item)) : null;
  }

  public async getEditorialByKey(editorialKey: string): Promise<IfxEditorialContent | null> {
    const id = this.editorialKeyIndex.get(editorialKey);
    if (!id) return null;
    const item = this.editorial.get(id);
    return item ? JSON.parse(JSON.stringify(item)) : null;
  }

  public async saveVariant(variant: IfxContentVariantRecord): Promise<IfxContentVariantRecord> {
    if (!this.editorial.has(variant.editorial_id)) {
      throw new Error(`Foreign key violation: editorial_id '${variant.editorial_id}' does not exist.`);
    }

    const copy: IfxContentVariantRecord = JSON.parse(JSON.stringify(variant));
    this.variants.set(copy.id, copy);
    this.variantKeyIndex.set(copy.variant_key, copy.id);

    const existingList = this.editorialVariantsIndex.get(copy.editorial_id) || [];
    if (!existingList.includes(copy.id)) {
      existingList.push(copy.id);
      this.editorialVariantsIndex.set(copy.editorial_id, existingList);
    }

    return copy;
  }

  public async getVariantsByEditorialId(editorialId: string): Promise<IfxContentVariantRecord[]> {
    const ids = this.editorialVariantsIndex.get(editorialId) || [];
    const results: IfxContentVariantRecord[] = [];
    for (const id of ids) {
      const v = this.variants.get(id);
      if (v) results.push(JSON.parse(JSON.stringify(v)));
    }
    return results;
  }

  public async getVariantByKey(variantKey: string): Promise<IfxContentVariantRecord | null> {
    const id = this.variantKeyIndex.get(variantKey);
    if (!id) return null;
    const item = this.variants.get(id);
    return item ? JSON.parse(JSON.stringify(item)) : null;
  }
}
