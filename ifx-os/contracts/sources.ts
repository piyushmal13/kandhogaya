/**
 * iFXTrades OS — Source Provenance Data Contracts
 * Location: /ifx-os/contracts/sources.ts
 */

export type SourceTier = 1 | 2 | 3;

export type SourceType =
  | 'central_bank'
  | 'government_agency'
  | 'news_rss'
  | 'market_data_api'
  | 'calendar_api'
  | 'manual_analyst';

export interface IfxEventSource {
  id: string; // UUID
  event_id: string; // Foreign key linking to IfxEvent
  source_id: string; // Unique registry identifier, e.g. "src-fed"
  source_name: string; // e.g. "Federal Reserve", "BLS", "ForexLive"
  source_type: SourceType;
  source_tier: SourceTier;
  source_url: string;
  external_id?: string;

  headline: string;
  raw_excerpt?: string;
  raw_payload?: Record<string, any>;
  payload_hash: string; // SHA-256
  raw_checksum: string; // SHA-256 of raw document

  published_at: string; // ISO 8601 UTC
  discovered_at: string; // ISO 8601 UTC

  is_primary: boolean;
  confidence: number; // 0.00 to 1.00

  created_at: string;
}

export interface SourceRegistryEntry {
  source_id: string;
  name: string;
  type: SourceType;
  tier: SourceTier;
  feed_url: string;
  enabled: boolean;
  polling_interval_seconds: number;
  rate_limit_per_minute: number;
  allowed_use: string;
  usage_notes?: string;
  parser: string;
  priority: number; // 1 to 10
  failure_threshold: number;
}
