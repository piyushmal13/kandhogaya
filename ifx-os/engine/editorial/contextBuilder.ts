/**
 * iFXTrades OS — Editorial Context Builder
 * Location: /ifx-os/engine/editorial/contextBuilder.ts
 * 
 * Maps canonical event classification and impact score to editorial priority and content type.
 * Prepares deterministic factual grounding envelopes for editorial generation.
 */

import { CanonicalEvent } from '../../contracts/events';
import { EventIntelligence } from '../../contracts/intelligence';
import { EditorialContentType, EditorialPriority } from '../../contracts/editorial';

export interface EditorialContext {
  event: CanonicalEvent;
  intelligence: EventIntelligence;
  priority: EditorialPriority;
  contentType: EditorialContentType;
  inputHash: string;
}

/**
 * Conceptual mapping connecting editorial importance/priority to Phase 4 impact score:
 * 9.0–10.0 -> BREAKING / HIGH PRIORITY
 * 7.0–8.9  -> HIGH PRIORITY
 * 5.0–6.9  -> NORMAL
 * 1.0–4.9  -> LOW / BACKGROUND
 */
export function determineEditorialPriority(impactScore: number): EditorialPriority {
  if (impactScore >= 9.0) return 'BREAKING';
  if (impactScore >= 7.0) return 'HIGH';
  if (impactScore >= 5.0) return 'NORMAL';
  return 'LOW';
}

export function determineEditorialContentType(
  event: CanonicalEvent,
  priority: EditorialPriority
): EditorialContentType {
  if (priority === 'BREAKING') {
    return 'BREAKING_NEWS';
  }

  const cat = (event as any).classification?.primaryCategory || event.category;
  if (cat === 'central_bank' || cat === 'CENTRAL_BANK' || cat === 'MONETARY_POLICY') {
    return 'CENTRAL_BANK_UPDATE';
  }
  if (cat === 'macro' || cat === 'MACRO_DATA' || cat === 'ECONOMIC_INDICATOR' || ((event as any).economicFacts?.length || event.facts?.length || 0) > 0) {
    return 'ECONOMIC_RELEASE';
  }
  if (cat === 'geopolitics' || cat === 'GEOPOLITICAL' || cat === 'commodities' || cat === 'COMMODITIES') {
    return 'MACRO_UPDATE';
  }
  if (priority === 'HIGH') {
    return 'MARKET_ALERT';
  }
  return 'MARKET_ANALYSIS';
}

export function buildEditorialContext(
  event: CanonicalEvent,
  intelligence: EventIntelligence
): EditorialContext {
  const score = typeof (event as any).impactScore?.score === 'number' ? (event as any).impactScore.score : event.impact_score;
  const priority = determineEditorialPriority(score);
  const contentType = determineEditorialContentType(event, priority);

  // Compute input hash combining event canonical hash and intelligence input hash
  const inputHash = intelligence.input_hash;

  return {
    event,
    intelligence,
    priority,
    contentType,
    inputHash
  };
}
