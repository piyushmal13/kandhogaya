/**
 * iFXTrades OS — Versioned Scoring Data Contracts
 * Location: /ifx-os/contracts/scores.ts
 */

export interface IfxEventScore {
  id: string; // UUID
  event_id: string; // Foreign key linking to IfxEvent

  impact_score: number; // 1.0 to 10.0
  source_confidence: number; // 0.00 to 1.00
  market_relevance: number; // 0.00 to 1.00
  currency_relevance: number; // 0.00 to 1.00
  surprise_factor: number; // Normalized deviation
  central_bank_factor: number; // Policy importance multiplier
  cross_market_factor: number; // Multi-asset correlation factor

  scoring_version: string; // e.g. "v1.0.0"
  calculation_notes?: string;

  created_at: string;
}

export interface ImpactScaleBracket {
  range: [number, number];
  label: 'LOW' | 'MODERATE' | 'HIGH' | 'VERY_HIGH' | 'EXCEPTIONAL';
  description: string;
  channels_enabled: string[];
}
