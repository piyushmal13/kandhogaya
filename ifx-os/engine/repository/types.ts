/**
 * iFXTrades OS — Repository Interfaces & Contracts
 * Location: /ifx-os/engine/repository/types.ts
 */

import { IfxEvent } from '../../contracts/events';
import { IfxEventSource } from '../../contracts/sources';
import { IfxEventScore } from '../../contracts/scores';
import { IfxEconomicCalendarItem } from '../../contracts/market';
import { IfxEventIntelligence } from '../../contracts/intelligence';
import { IfxEditorialContent, IfxContentVariantRecord } from '../../contracts/editorial';
import { CandidateEvent } from '../resolve/types';

export type { CandidateEvent };

export interface CanonicalPersistenceTransactionInput {
  event: IfxEvent;
  source: IfxEventSource;
  score: IfxEventScore;
  economicItem?: IfxEconomicCalendarItem;
}

export interface CanonicalPersistenceTransactionResult {
  event: IfxEvent;
  source: IfxEventSource;
  score: IfxEventScore;
  economicItem?: IfxEconomicCalendarItem;
}

export interface FindCandidateOptions {
  publishedAfter?: string;
  publishedBefore?: string;
  country?: string;
  currency?: string;
  category?: string;
  limit?: number;
}

export interface IfxEventRepository {
  /**
   * Create a single canonical event.
   */
  createEvent(event: IfxEvent): Promise<IfxEvent>;

  /**
   * Find an event by its deterministic unique event key.
   */
  getEventByKey(eventKey: string): Promise<IfxEvent | null>;

  /**
   * Find an event by its primary UUID.
   */
  getEventById(id: string): Promise<IfxEvent | null>;

  /**
   * Find an event by source identity (source_id + external_id).
   */
  findEventBySource(sourceId: string, externalId: string): Promise<IfxEvent | null>;

  /**
   * Attach a source provenance record to an existing canonical event.
   */
  attachSourceToEvent(source: IfxEventSource): Promise<IfxEventSource>;

  /**
   * Persist or update an event score.
   */
  saveScore(score: IfxEventScore): Promise<IfxEventScore>;

  /**
   * Get scores for an event.
   */
  getScoreByEventId(eventId: string, version?: string): Promise<IfxEventScore | null>;

  /**
   * Insert or update macroeconomic calendar indicator.
   */
  upsertEconomicEvent(item: IfxEconomicCalendarItem): Promise<IfxEconomicCalendarItem>;

  /** List persisted, source-backed economic calendar releases. */
  listEconomicEvents(options?: { limit?: number }): Promise<IfxEconomicCalendarItem[]>;

  /**
   * Query candidate events for cross-source resolution.
   */
  findPotentialMatches(options?: FindCandidateOptions): Promise<CandidateEvent[]>;

  /**
   * List canonical events with pagination.
   */
  listEvents(options?: { limit?: number; offset?: number; status?: string }): Promise<IfxEvent[]>;

  /**
   * Persist canonical event, source provenance, score, and optional calendar item atomically.
   * If any step fails, entire transaction must rollback.
   */
  persistCanonicalEventTransaction(
    input: CanonicalPersistenceTransactionInput
  ): Promise<CanonicalPersistenceTransactionResult>;

  /**
   * Persist or update validated event intelligence.
   */
  saveIntelligence(intelligence: IfxEventIntelligence): Promise<IfxEventIntelligence>;

  /**
   * Retrieve intelligence for a canonical event by event_id.
   */
  getIntelligenceByEventId(eventId: string): Promise<IfxEventIntelligence | null>;

  /**
   * Retrieve intelligence by deterministic research key.
   */
  getIntelligenceByResearchKey(researchKey: string): Promise<IfxEventIntelligence | null>;

  /**
   * Persist or update canonical editorial content.
   */
  saveEditorial(editorial: IfxEditorialContent): Promise<IfxEditorialContent>;

  /**
   * Retrieve editorial content by event_id.
   */
  getEditorialByEventId(eventId: string): Promise<IfxEditorialContent | null>;

  /**
   * Retrieve editorial content by deterministic editorial_key.
   */
  getEditorialByKey(editorialKey: string): Promise<IfxEditorialContent | null>;

  /**
   * Persist or update a channel content variant.
   */
  saveVariant(variant: IfxContentVariantRecord): Promise<IfxContentVariantRecord>;

  /**
   * Retrieve all channel variants for an editorial record.
   */
  getVariantsByEditorialId(editorialId: string): Promise<IfxContentVariantRecord[]>;

  /**
   * Retrieve a specific channel variant by deterministic variant_key.
   */
  getVariantByKey(variantKey: string): Promise<IfxContentVariantRecord | null>;
}
