/**
 * iFXTrades OS — Versioned Scoring Types
 * Location: /ifx-os/engine/scoring/types.ts
 */

import { IfxEventScore } from '../../contracts/scores';

export interface ScoringWeights {
  Ws: number; // Source confidence weight
  Wm: number; // Market relevance weight
  Wc: number; // Currency relevance weight
  Wu: number; // Surprise factor weight
  Wb: number; // Central bank factor weight
  Wx: number; // Cross-market factor weight
}

export interface ScoringInput {
  source_tier?: number; // 1, 2, 3
  source_confidence?: number; // 0.00 to 1.00
  primary_currency?: string;
  currencies?: string[];
  event_type?: string;
  category?: string;
  actual?: number | string;
  forecast?: number | string;
  previous?: number | string;
  assets?: string[];
  instruments?: string[];
}

export interface ScoringResult extends IfxEventScore {
  bracket: 'LOW' | 'MODERATE' | 'HIGH' | 'VERY_HIGH' | 'EXCEPTIONAL';
  weights_used: ScoringWeights;
}
