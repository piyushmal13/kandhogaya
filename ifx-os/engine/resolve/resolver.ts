/**
 * iFXTrades OS — Deterministic Cross-Source Event Resolver
 * Location: /ifx-os/engine/resolve/resolver.ts
 */

import { NormalizedIntakeRecord } from '../ingest/types';
import { ClassificationResult } from '../classify/types';
import {
  CandidateEvent,
  ResolutionOutcome,
  ResolutionResult,
  ResolutionRuleMatch
} from './types';
import { deterministicEventKeyGenerator, normalizeUrlForKey } from './eventKey';

export class DeterministicEventResolver {
  /**
   * Resolve an incoming normalized intake item against existing canonical candidate events.
   */
  public resolve(
    intake: NormalizedIntakeRecord,
    classification: ClassificationResult,
    candidates: CandidateEvent[]
  ): ResolutionResult {
    const intakeUrlNorm = normalizeUrlForKey(intake.canonical_url);
    const intakeTime = intake.published_at ? new Date(intake.published_at).getTime() : NaN;

    // 1. Priority 1: Exact External ID Match within Source
    for (const cand of candidates) {
      if (cand.external_ids && cand.external_ids.includes(`${intake.source_id}:${intake.external_id}`)) {
        if (cand.raw_checksums && cand.raw_checksums.includes(intake.raw_checksum)) {
          return {
            outcome: 'DUPLICATE_EVENT',
            targetEventId: cand.id,
            targetEventKey: cand.event_key,
            eventKey: cand.event_key,
            confidence: 1.0,
            isDuplicateOfChecksum: intake.raw_checksum,
            matchedRule: {
              priority: 1,
              ruleName: 'exact_source_and_external_id_duplicate',
              matchedOn: `source_id: ${intake.source_id}, external_id: ${intake.external_id}`,
              targetEventId: cand.id,
              targetEventKey: cand.event_key,
              contextualCorroboration: true,
              notes: 'Exact identical external ID and checksum observed from the same source.'
            },
            reasoning: `Duplicate item already persisted for source ${intake.source_id} (ID: ${intake.external_id}).`
          };
        } else {
          return {
            outcome: 'UPDATE_TO_EXISTING_EVENT',
            targetEventId: cand.id,
            targetEventKey: cand.event_key,
            eventKey: cand.event_key,
            confidence: 0.95,
            matchedRule: {
              priority: 1,
              ruleName: 'source_external_id_content_update',
              matchedOn: `source_id: ${intake.source_id}, external_id: ${intake.external_id}`,
              targetEventId: cand.id,
              targetEventKey: cand.event_key,
              contextualCorroboration: true,
              notes: 'Same external ID re-observed with updated content or headline.'
            },
            reasoning: `Content update for existing event source ${intake.source_id}:${intake.external_id}.`
          };
        }
      }
    }

    // 2. Priority 2: Canonical URL Match
    for (const cand of candidates) {
      const candUrlNorm = cand.canonical_url ? normalizeUrlForKey(cand.canonical_url) : '';
      const hasUrlMatch = candUrlNorm === intakeUrlNorm || (cand.source_urls && cand.source_urls.some(u => normalizeUrlForKey(u) === intakeUrlNorm));

      if (hasUrlMatch && intakeUrlNorm.length > 10) {
        if (cand.raw_checksums && cand.raw_checksums.includes(intake.raw_checksum)) {
          return {
            outcome: 'DUPLICATE_EVENT',
            targetEventId: cand.id,
            targetEventKey: cand.event_key,
            eventKey: cand.event_key,
            confidence: 0.98,
            isDuplicateOfChecksum: intake.raw_checksum,
            matchedRule: {
              priority: 2,
              ruleName: 'canonical_url_duplicate',
              matchedOn: intake.canonical_url,
              targetEventId: cand.id,
              targetEventKey: cand.event_key,
              contextualCorroboration: true,
              notes: 'Canonical URL and payload checksum match existing registered event.'
            },
            reasoning: `Exact canonical URL and checksum match on ${intake.canonical_url}.`
          };
        } else {
          return {
            outcome: 'UPDATE_TO_EXISTING_EVENT',
            targetEventId: cand.id,
            targetEventKey: cand.event_key,
            eventKey: cand.event_key,
            confidence: 0.90,
            matchedRule: {
              priority: 2,
              ruleName: 'canonical_url_source_attach',
              matchedOn: intake.canonical_url,
              targetEventId: cand.id,
              targetEventKey: cand.event_key,
              contextualCorroboration: true,
              notes: 'Canonical URL matches existing event; attaching secondary source.'
            },
            reasoning: `Attaching secondary source observation pointing to identical canonical URL.`
          };
        }
      }
    }

    // 3. Priority 3: Exact Payload / Checksum Match
    for (const cand of candidates) {
      if (cand.raw_checksums && cand.raw_checksums.includes(intake.raw_checksum)) {
        return {
          outcome: 'DUPLICATE_EVENT',
          targetEventId: cand.id,
          targetEventKey: cand.event_key,
          eventKey: cand.event_key,
          confidence: 1.0,
          isDuplicateOfChecksum: intake.raw_checksum,
          matchedRule: {
            priority: 3,
            ruleName: 'exact_payload_checksum',
            matchedOn: intake.raw_checksum,
            targetEventId: cand.id,
            targetEventKey: cand.event_key,
            contextualCorroboration: true,
            notes: 'Exact raw checksum match across database.'
          },
          reasoning: `Payload SHA-256 ${intake.raw_checksum} already processed in event ${cand.event_key}.`
        };
      }
    }

    // 4. Priority 4: Structured Indicator, Country, Currency & Bounded Time Window
    // (e.g. Official US CPI released, and secondary financial news RSS reports US CPI 10 mins later)
    for (const cand of candidates) {
      const sameType = cand.event_type === classification.event_type && cand.event_type !== 'general_macro';
      const sameCountry = cand.country && classification.country && cand.country === classification.country;
      const sameCurrency = cand.currency && classification.currency && cand.currency === classification.currency;

      if (sameType && sameCountry && sameCurrency) {
        const candTime = new Date(cand.published_at).getTime();
        if (!isNaN(intakeTime) && !isNaN(candTime)) {
          const diffMinutes = Math.abs(intakeTime - candTime) / (1000 * 60);

          // If within 120 minutes of same macro release (e.g. both are US CPI on the same day)
          if (diffMinutes <= 120) {
            // Confirm contextual evidence overlap
            const tokenSim = computeTokenOverlap(intake.headline, cand.headline);
            if (tokenSim >= 0.40) {
              return {
                outcome: 'UPDATE_TO_EXISTING_EVENT',
                targetEventId: cand.id,
                targetEventKey: cand.event_key,
                eventKey: cand.event_key,
                confidence: 0.88,
                matchedRule: {
                  priority: 4,
                  ruleName: 'structured_macro_release_corroboration',
                  matchedOn: `Type: ${cand.event_type}, Country: ${cand.country}, Time diff: ${diffMinutes.toFixed(1)}m`,
                  targetEventId: cand.id,
                  targetEventKey: cand.event_key,
                  similarityScore: tokenSim,
                  contextualCorroboration: true,
                  notes: 'Same indicator type, country, currency released within 2 hours with contextual overlap.'
                },
                reasoning: `Cross-source corroboration: Item reports same ${cand.event_type} (${cand.country}) release within ${diffMinutes.toFixed(1)}m of event ${cand.event_key}.`
              };
            }
          }
        }
      }
    }

    // 5. Priority 5: Bounded Headline Similarity WITH Strict Contextual Corroboration
    // CRITICAL: Headline similarity ALONE is never sufficient to merge events.
    for (const cand of candidates) {
      const candTime = new Date(cand.published_at).getTime();
      const diffHours = (!isNaN(intakeTime) && !isNaN(candTime)) ? Math.abs(intakeTime - candTime) / (1000 * 3600) : 24;

      if (diffHours <= 6) {
        const sim = computeTokenOverlap(intake.headline, cand.headline);

        // Check if headlines are identical or very close (>85%)
        if (sim >= 0.85) {
          // Check contextual corroboration (must share at least currency or central bank entity)
          const shareCurrency = cand.currencies.some(c => classification.currencies.includes(c));
          const shareCategory = cand.category === classification.category;

          if (shareCurrency && shareCategory) {
            return {
              outcome: 'UPDATE_TO_EXISTING_EVENT',
              targetEventId: cand.id,
              targetEventKey: cand.event_key,
              eventKey: cand.event_key,
              confidence: 0.85,
              matchedRule: {
                priority: 5,
                ruleName: 'high_similarity_corroborated_match',
                matchedOn: `Token similarity: ${(sim * 100).toFixed(1)}%, Window: ${diffHours.toFixed(1)}h`,
                targetEventId: cand.id,
                targetEventKey: cand.event_key,
                similarityScore: sim,
                contextualCorroboration: true,
                notes: 'Headlines share >85% token overlap and identical currency/category within 6-hour window.'
              },
              reasoning: `Corroborated headline match (${(sim * 100).toFixed(0)}%) with matching currency and category.`
            };
          } else {
            // High similarity but different context/entities -> RELATED_EVENT, NOT SAME EVENT
            return {
              outcome: 'RELATED_EVENT',
              targetEventId: cand.id,
              targetEventKey: cand.event_key,
              eventKey: generateFreshKey(intake, classification),
              confidence: 0.70,
              matchedRule: {
                priority: 5,
                ruleName: 'headline_similarity_contextual_divergence',
                matchedOn: `Token similarity: ${(sim * 100).toFixed(1)}%, Divergent entities`,
                targetEventId: cand.id,
                targetEventKey: cand.event_key,
                similarityScore: sim,
                contextualCorroboration: false,
                notes: 'Headlines look similar but lack corroborating currencies/entities; keeping distinct as RELATED.'
              },
              reasoning: `Headlines similar but context diverges. Preserved as distinct related event in cluster.`
            };
          }
        } else if (sim >= 0.40 && cand.category === classification.category && cand.country === classification.country) {
          // Moderately related within the same day
          return {
            outcome: 'RELATED_EVENT',
            targetEventId: cand.id,
            targetEventKey: cand.event_key,
            eventKey: generateFreshKey(intake, classification),
            confidence: 0.65,
            matchedRule: {
              priority: 5,
              ruleName: 'thematic_macro_cluster_related',
              matchedOn: `Same topic (${cand.country} ${cand.category}), token overlap: ${(sim * 100).toFixed(1)}%`,
              targetEventId: cand.id,
              targetEventKey: cand.event_key,
              similarityScore: sim,
              contextualCorroboration: false,
              notes: 'Same macro actor/theme within 6 hours, but distinct sub-story.'
            },
            reasoning: `Preserved as distinct event in theme cluster (${cand.category}).`
          };
        }
      }
    }

    // 6. Priority 6: Structured Entity Overlap & Time-Window Rules
    // (e.g. Same central bank / country / category within 12 hours, but distinct sub-story/action)
    for (const cand of candidates) {
      const candTime = new Date(cand.published_at).getTime();
      const diffHours = (!isNaN(intakeTime) && !isNaN(candTime)) ? Math.abs(intakeTime - candTime) / (1000 * 3600) : 24;

      if (diffHours <= 12) {
        const sameCountry = cand.country && classification.country && cand.country === classification.country;
        const sameCategory = cand.category === classification.category;
        const currencyOverlap = cand.currencies.some(c => classification.currencies.includes(c));

        if (sameCountry && sameCategory && currencyOverlap) {
          return {
            outcome: 'RELATED_EVENT',
            targetEventId: cand.id,
            targetEventKey: cand.event_key,
            eventKey: generateFreshKey(intake, classification),
            confidence: 0.70,
            matchedRule: {
              priority: 6,
              ruleName: 'structured_entity_time_window_related',
              matchedOn: `Entity: ${cand.country} (${cand.category}), Currency: ${cand.currency}, Window: ${diffHours.toFixed(1)}h`,
              targetEventId: cand.id,
              targetEventKey: cand.event_key,
              contextualCorroboration: true,
              notes: 'Same structured entity and category within 12-hour window; preserved as distinct related event.'
            },
            reasoning: `Distinct related event in ${cand.country} ${cand.category} story cluster (Event ${cand.event_key}).`
          };
        }
      }
    }

    // 7. Priority 7: Default to Fresh Canonical Event
    const freshKey = generateFreshKey(intake, classification);
    return {
      outcome: 'NEW_EVENT',
      eventKey: freshKey,
      confidence: 1.0,
      reasoning: 'No existing candidates met deduplication or update criteria. Creating fresh canonical event.'
    };
  }
}

function generateFreshKey(intake: NormalizedIntakeRecord, classification: ClassificationResult): string {
  const result = deterministicEventKeyGenerator.generateEventKey({
    source_id: intake.source_id,
    external_id: intake.external_id,
    canonical_url: intake.canonical_url,
    headline: intake.headline,
    published_at: intake.published_at,
    event_type: classification.event_type,
    country: classification.country
  });
  return result.event_key;
}

/**
 * Token overlap calculation (Jaccard similarity of normalized words).
 */
export function computeTokenOverlap(str1: string, str2: string): number {
  const tokenize = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter(t => t.length > 2 && !STOP_WORDS.has(t))
    );

  const tokens1 = tokenize(str1);
  const tokens2 = tokenize(str2);

  if (tokens1.size === 0 || tokens2.size === 0) return 0.0;

  let intersection = 0;
  for (const t of tokens1) {
    if (tokens2.has(t)) intersection++;
  }

  const union = new Set([...tokens1, ...tokens2]).size;
  return union === 0 ? 0.0 : Number((intersection / union).toFixed(4));
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'from', 'have', 'were',
  'will', 'would', 'there', 'their', 'what', 'about', 'which', 'when',
  'more', 'some', 'than', 'into', 'them', 'also', 'after', 'before'
]);

export const deterministicEventResolver = new DeterministicEventResolver();
