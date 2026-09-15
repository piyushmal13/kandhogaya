/**
 * iFXTrades OS — Deterministic Classification Types
 * Location: /ifx-os/engine/classify/types.ts
 */

import { EventType, EventCategory } from '../../contracts/events';

export interface ClassificationEvidence {
  rule: string;
  matchedTerm: string;
  field: 'headline' | 'raw_excerpt' | 'source_name' | 'hints';
  weight: number;
}

export interface ClassificationResult {
  event_type: EventType;
  category: EventCategory;
  country?: string; // ISO 3166-1 alpha-2
  currency?: string; // ISO 4217 primary currency
  currencies: string[]; // Deduplicated list of all detected currencies
  direct_currencies: string[]; // Currencies directly subject of the event/release
  related_currencies: string[]; // Currencies affected by cross-correlation or second-order impact
  asset?: string; // Primary asset class (e.g. "forex", "commodities", "fixed_income")
  assets: string[]; // All detected asset classes
  instrument?: string; // Primary instrument (e.g. "EURUSD", "XAUUSD")
  instruments: string[]; // All detected instruments with explicit textual evidence
  confidence: number; // 0.00 to 1.00
  evidence: ClassificationEvidence[];
  explanation: string;
}

export interface ClassificationInput {
  headline: string;
  raw_excerpt?: string;
  source_name?: string;
  country_hints?: string[];
  currency_hints?: string[];
  asset_hints?: string[];
  event_type_hint?: string;
}
