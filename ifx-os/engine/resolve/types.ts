/**
 * iFXTrades OS — Event Resolution Types
 * Location: /ifx-os/engine/resolve/types.ts
 */

import { IfxEvent } from '../../contracts/events';
import { NormalizedIntakeRecord } from '../ingest/types';
import { ClassificationResult } from '../classify/types';

export type ResolutionOutcome =
  | 'NEW_EVENT'
  | 'DUPLICATE_EVENT'
  | 'UPDATE_TO_EXISTING_EVENT'
  | 'RELATED_EVENT';

export interface ResolutionRuleMatch {
  priority: number;
  ruleName: string;
  matchedOn: string;
  targetEventId?: string;
  targetEventKey?: string;
  similarityScore?: number;
  contextualCorroboration: boolean;
  notes: string;
}

export interface ResolutionResult {
  outcome: ResolutionOutcome;
  targetEventId?: string;
  targetEventKey?: string;
  eventKey: string;
  confidence: number;
  matchedRule?: ResolutionRuleMatch;
  isDuplicateOfChecksum?: string;
  reasoning: string;
}

export interface CandidateEvent {
  id: string;
  event_key: string;
  headline: string;
  canonical_url?: string;
  event_type: string;
  category: string;
  country?: string;
  currency?: string;
  currencies: string[];
  published_at: string;
  detected_at: string;
  source_urls?: string[];
  external_ids?: string[];
  raw_checksums?: string[];
}
