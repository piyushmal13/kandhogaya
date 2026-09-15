/**
 * iFXTrades OS — Economic Data Extraction Types
 * Location: /ifx-os/engine/economics/types.ts
 */

import { VerifiedFact } from '../../contracts/events';

export interface ExtractedEconomicFact extends VerifiedFact {
  role?: 'actual' | 'forecast' | 'previous' | 'revised_previous';
  raw_snippet?: string;
  is_verified_print: boolean; // true only if explicitly formatted print, false if prose commentary
}

export interface EconomicExtractionResult {
  has_economic_data: boolean;
  facts: ExtractedEconomicFact[];
  primary_metric?: string;
  actual?: number | string;
  forecast?: number | string;
  previous?: number | string;
  revised_previous?: number | string;
  unit?: string;
  country?: string;
  currency?: string;
  status: 'released' | 'scheduled' | 'revised' | 'unresolved';
  extraction_notes: string[];
}

export interface EconomicExtractionInput {
  headline: string;
  raw_excerpt?: string;
  country?: string;
  currency?: string;
  published_at?: string;
}
