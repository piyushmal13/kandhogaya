/**
 * iFXTrades OS — Canonical Event Data Contracts
 * Location: /ifx-os/contracts/events.ts
 */

export type EventType =
  | 'cpi'
  | 'ppi'
  | 'inflation'
  | 'gdp'
  | 'nfp'
  | 'employment'
  | 'unemployment'
  | 'pmi'
  | 'manufacturing'
  | 'services'
  | 'retail_sales'
  | 'interest_rate'
  | 'interest_rate_decision'
  | 'monetary_policy'
  | 'central_bank_statement'
  | 'central_bank_speech'
  | 'central_bank_minutes'
  | 'trade_balance'
  | 'consumer_confidence'
  | 'housing'
  | 'commodities'
  | 'geopolitical'
  | 'market_liquidity'
  | 'market_structure'
  | 'financial_system'
  | 'regulation'
  | 'general_macro'
  | 'other';

export type EventCategory =
  | 'macro'
  | 'central_bank'
  | 'central_banks'
  | 'forex'
  | 'commodities'
  | 'geopolitics'
  | 'liquidity'
  | 'regulation'
  | 'market_structure'
  | 'other';

export type ContentStatus = 'draft' | 'review' | 'ready' | 'archived';

export type ProcessingStatus =
  | 'discovered'
  | 'normalized'
  | 'verified'
  | 'deduplicated'
  | 'classified'
  | 'scored'
  | 'analyzed'
  | 'published'
  | 'rejected'
  | 'resolved'
  | 'failed';

export interface VerifiedFact {
  metric: string;
  actual?: number | string;
  forecast?: number | string;
  previous?: number | string;
  revised_previous?: number | string;
  unit?: string;
  deviation?: number;
  source_quote?: string;
  timestamp: string;
}

export interface ScenarioBreakdown {
  baseline: string;
  bullish_case: string;
  bearish_case: string;
  primary_driver: string;
}

export interface IfxEvent {
  id: string; // UUID
  event_key: string; // Deterministic SHA-256 fingerprint
  canonical_url?: string;
  headline: string;
  summary: string;
  event_type: EventType;
  category: EventCategory;

  country?: string; // ISO 3166-1 alpha-2 (e.g. "US", "EU", "GB", "JP")
  currency?: string; // ISO 4217 (e.g. "USD", "EUR", "GBP", "JPY")
  currencies: string[];
  asset?: string; // e.g. "forex", "commodities", "fixed_income"
  assets: string[];
  instrument?: string; // e.g. "EURUSD", "XAUUSD"
  instruments: string[];

  published_at: string; // ISO 8601 UTC
  detected_at: string; // ISO 8601 UTC

  facts: VerifiedFact[];
  interpretation?: string;
  market_context?: string;
  trader_focus?: string;
  scenarios?: ScenarioBreakdown;

  impact_score: number; // 1.0 to 10.0
  confidence_score: number; // 0.00 to 1.00

  content_status: ContentStatus;
  processing_status: ProcessingStatus;

  created_at: string;
  updated_at: string;
}

export type CanonicalEvent = IfxEvent;
