/**
 * iFXTrades OS — Canonical Pipeline Coordinator (Phase 4 Master Orchestrator)
 * Location: /ifx-os/engine/persistence/pipelineCoordinator.ts
 */

import { createHash } from 'node:crypto';
import { IfxEvent } from '../../contracts/events';
import { IfxEventSource } from '../../contracts/sources';
import { IfxEconomicCalendarItem } from '../../contracts/market';
import { NormalizedIntakeRecord } from '../ingest/types';
import { deterministicClassifier } from '../classify/classifier';
import { deterministicEconomicExtractor } from '../economics/extractor';
import { deterministicEventResolver } from '../resolve/resolver';
import { deterministicScoringEngine } from '../scoring/scoringEngine';
import { IfxEventRepository } from '../repository/types';
import { EnvironmentGuard } from './environmentGuard';

export interface PipelineExecutionOptions {
  dryRun?: boolean;
}

export interface PipelineExecutionResult {
  status: 'created' | 'updated' | 'duplicate_skipped' | 'dry_run' | 'failed';
  eventKey: string;
  eventId?: string;
  resolutionOutcome: string;
  classificationSummary: string;
  impactScore?: number;
  factsExtractedCount: number;
  sourcesAttachedCount: number;
  reasoning: string;
  error?: string;
}

export class CanonicalPipelineCoordinator {
  constructor(private readonly repository: IfxEventRepository) {}

  /**
   * Process a single normalized intake record into the canonical event intelligence dataset.
   */
  public async processIntakeRecord(
    intake: NormalizedIntakeRecord,
    options: PipelineExecutionOptions = {}
  ): Promise<PipelineExecutionResult> {
    try {
      // 1. Classification (Deterministic)
      const classification = deterministicClassifier.classify({
        headline: intake.headline,
        raw_excerpt: intake.raw_excerpt,
        source_name: intake.source_name,
        country_hints: intake.country_hints,
        currency_hints: intake.currency_hints,
        asset_hints: intake.asset_hints,
        event_type_hint: intake.event_type_hint
      });

      // 2. Economic Fact Extraction (Deterministic)
      const economics = deterministicEconomicExtractor.extract({
        headline: intake.headline,
        raw_excerpt: intake.raw_excerpt,
        country: classification.country,
        currency: classification.currency,
        published_at: intake.published_at || intake.discovered_at
      });

      // 3. Find Candidate Events for Resolution
      const candidates = await this.repository.findPotentialMatches({
        country: classification.country,
        currency: classification.currency,
        category: classification.category,
        limit: 50
      });

      // 4. Cross-Source Resolution
      const resolution = deterministicEventResolver.resolve(intake, classification, candidates);

      // Handle DUPLICATE_EVENT
      if (resolution.outcome === 'DUPLICATE_EVENT') {
        return {
          status: 'duplicate_skipped',
          eventKey: resolution.eventKey,
          eventId: resolution.targetEventId,
          resolutionOutcome: resolution.outcome,
          classificationSummary: `${classification.event_type} (${classification.category})`,
          factsExtractedCount: economics.facts.length,
          sourcesAttachedCount: 0,
          reasoning: resolution.reasoning
        };
      }

      // Handle UPDATE_TO_EXISTING_EVENT
      if (resolution.outcome === 'UPDATE_TO_EXISTING_EVENT' && resolution.targetEventId) {
        const existingEvent = await this.repository.getEventById(resolution.targetEventId);
        if (existingEvent) {
          if (options.dryRun) {
            return {
              status: 'dry_run',
              eventKey: existingEvent.event_key,
              eventId: existingEvent.id,
              resolutionOutcome: resolution.outcome,
              classificationSummary: `${classification.event_type} (${classification.category})`,
              factsExtractedCount: economics.facts.length,
              sourcesAttachedCount: 1,
              reasoning: `Dry-run: Would attach secondary source ${intake.source_name} to event ${existingEvent.id}.`
            };
          }

          const sourceRecord = buildSourceRecord(intake, existingEvent.id, false, classification.confidence);
          await this.repository.attachSourceToEvent(sourceRecord);

          return {
            status: 'updated',
            eventKey: existingEvent.event_key,
            eventId: existingEvent.id,
            resolutionOutcome: resolution.outcome,
            classificationSummary: `${classification.event_type} (${classification.category})`,
            impactScore: existingEvent.impact_score,
            factsExtractedCount: economics.facts.length,
            sourcesAttachedCount: 1,
            reasoning: resolution.reasoning
          };
        }
      }

      // 5. Handle NEW_EVENT or RELATED_EVENT
      const eventKey = resolution.eventKey;
      const eventId = generateDeterministicUuid(eventKey);

      // Deterministic Scoring
      const scoringResult = deterministicScoringEngine.calculateScore(eventId, {
        source_tier: intake.source_tier,
        primary_currency: classification.currency,
        currencies: classification.currencies,
        event_type: classification.event_type,
        category: classification.category,
        actual: economics.actual,
        forecast: economics.forecast,
        previous: economics.previous,
        assets: classification.assets,
        instruments: classification.instruments
      });

      // Construct Canonical Event
      const canonicalEvent: IfxEvent = {
        id: eventId,
        event_key: eventKey,
        canonical_url: intake.canonical_url,
        headline: intake.headline,
        summary: intake.raw_excerpt ? intake.raw_excerpt.slice(0, 300) : intake.headline,
        event_type: classification.event_type,
        category: classification.category,
        country: classification.country,
        currency: classification.currency,
        currencies: classification.currencies,
        asset: classification.asset,
        assets: classification.assets,
        instrument: classification.instrument,
        instruments: classification.instruments,
        published_at: intake.published_at || intake.discovered_at,
        detected_at: intake.discovered_at,
        facts: economics.facts,
        impact_score: scoringResult.impact_score,
        confidence_score: classification.confidence,
        content_status: 'draft',
        processing_status: 'scored',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      // Construct Source Record
      const sourceRecord = buildSourceRecord(intake, eventId, true, classification.confidence);

      // Construct Calendar Item if economic release data is present
      let economicItem: IfxEconomicCalendarItem | undefined;
      if (economics.has_economic_data && economics.primary_metric && classification.country && classification.currency) {
        economicItem = {
          id: generateDeterministicUuid(`${eventId}:calendar`),
          event_name: economics.primary_metric,
          country: classification.country,
          currency: classification.currency,
          scheduled_time: intake.published_at || intake.discovered_at,
          scheduled_at: intake.published_at || intake.discovered_at,
          actual: typeof economics.actual === 'number' ? economics.actual : undefined,
          forecast: typeof economics.forecast === 'number' ? economics.forecast : undefined,
          previous: typeof economics.previous === 'number' ? economics.previous : undefined,
          revised_previous: typeof economics.revised_previous === 'number' ? economics.revised_previous : undefined,
          unit: economics.unit,
          impact: mapImpactScoreToLabel(scoringResult.impact_score),
          source: intake.source_name,
          source_id: intake.source_id,
          source_url: intake.canonical_url,
          status: economics.status === 'unresolved' ? 'unknown' : economics.status,
          is_released: economics.status === 'released' || economics.status === 'revised',
          released_at: economics.status === 'released' ? (intake.published_at || intake.discovered_at) : undefined,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
      }

      if (options.dryRun) {
        return {
          status: 'dry_run',
          eventKey: canonicalEvent.event_key,
          eventId: canonicalEvent.id,
          resolutionOutcome: resolution.outcome,
          classificationSummary: `${classification.event_type} (${classification.category})`,
          impactScore: scoringResult.impact_score,
          factsExtractedCount: economics.facts.length,
          sourcesAttachedCount: 1,
          reasoning: `Dry-run: Would create event ${canonicalEvent.event_key} with impact score ${scoringResult.impact_score}.`
        };
      }

      // Persist Atomically in Repository
      await this.repository.persistCanonicalEventTransaction({
        event: canonicalEvent,
        source: sourceRecord,
        score: scoringResult,
        economicItem
      });

      return {
        status: 'created',
        eventKey: canonicalEvent.event_key,
        eventId: canonicalEvent.id,
        resolutionOutcome: resolution.outcome,
        classificationSummary: `${classification.event_type} (${classification.category})`,
        impactScore: scoringResult.impact_score,
        factsExtractedCount: economics.facts.length,
        sourcesAttachedCount: 1,
        reasoning: resolution.reasoning
      };
    } catch (err: any) {
      return {
        status: 'failed',
        eventKey: intake.headline,
        resolutionOutcome: 'FAILED',
        classificationSummary: 'ERROR',
        factsExtractedCount: 0,
        sourcesAttachedCount: 0,
        reasoning: 'Pipeline execution threw an unhandled exception.',
        error: err?.message || String(err)
      };
    }
  }
}

function buildSourceRecord(
  intake: NormalizedIntakeRecord,
  eventId: string,
  isPrimary: boolean,
  confidence: number
): IfxEventSource {
  return {
    id: generateDeterministicUuid(`${eventId}:${intake.source_id}:${intake.external_id}`),
    event_id: eventId,
    source_id: intake.source_id,
    source_name: intake.source_name,
    source_type: intake.source_type,
    source_tier: intake.source_tier,
    source_url: intake.canonical_url,
    external_id: intake.external_id,
    headline: intake.headline,
    raw_excerpt: intake.raw_excerpt,
    payload_hash: intake.raw_checksum,
    raw_checksum: intake.raw_checksum,
    published_at: intake.published_at || new Date().toISOString(),
    discovered_at: intake.discovered_at,
    is_primary: isPrimary,
    confidence,
    created_at: new Date().toISOString()
  };
}

/**
 * Generate a deterministic RFC 4122 v4-formatted UUID from a seed string.
 * Ensures identical inputs always produce identical UUIDs across test runs.
 */
export function generateDeterministicUuid(seed: string): string {
  const hash = createHash('sha256').update(seed).digest('hex');
  return [
    hash.substring(0, 8),
    hash.substring(8, 12),
    '4' + hash.substring(13, 16),
    ((parseInt(hash.substring(16, 18), 16) & 0x3f) | 0x80).toString(16) + hash.substring(18, 20),
    hash.substring(20, 32)
  ].join('-');
}

function mapImpactScoreToLabel(score: number): 'low' | 'medium' | 'high' | 'extreme' {
  if (score >= 9.0) return 'extreme';
  if (score >= 7.0) return 'high';
  if (score >= 4.0) return 'medium';
  return 'low';
}
