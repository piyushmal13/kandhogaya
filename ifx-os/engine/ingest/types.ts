/**
 * iFXTrades OS — Ingestion Subsystem Type Definitions
 * Location: /ifx-os/engine/ingest/types.ts
 */

export type SourceTier = 1 | 2 | 3;

export type SourceType =
  | 'central_bank'
  | 'government_agency'
  | 'news_rss'
  | 'market_data_api'
  | 'calendar_api'
  | 'manual_analyst';

export interface SourceRegistryConfig {
  id: string; // e.g. "SRC-T1-FED-PRESS"
  name: string;
  tier: SourceTier;
  type: SourceType;
  feedUrl: string;
  parser: string;
  enabled: boolean;
  pollingIntervalSeconds: number;
  timeoutMs: number;
  rateLimitPerMinute: number;
  supportsConditionalRequests: boolean;
  priority: number; // 1 to 10
  allowedUsage: string;
  maxPayloadBytes?: number;
}

export interface FetchOptions {
  timeoutMs?: number;
  maxPayloadBytes?: number;
  etag?: string;
  lastModified?: string;
  customHeaders?: Record<string, string>;
  maxRetries?: number;
  baseBackoffMs?: number;
}

export interface FetchResult {
  sourceId: string;
  url: string;
  statusCode: number;
  notModified: boolean;
  contentType: string | null;
  etag?: string | null;
  lastModified?: string | null;
  rawText: string;
  checksum: string; // SHA-256
  durationMs: number;
  discoveredAt: string; // ISO 8601 UTC
}

export interface FetchCacheEntry {
  sourceId: string;
  etag?: string | null;
  lastModified?: string | null;
  lastSuccessAt: string;
  lastCheckedAt: string;
  contentChecksum: string;
}

export interface FetchCache {
  get(sourceId: string): Promise<FetchCacheEntry | null>;
  set(sourceId: string, entry: FetchCacheEntry): Promise<void>;
  clear(sourceId?: string): Promise<void>;
}

export interface RawSourcePayload {
  sourceId: string;
  sourceTier: SourceTier;
  sourceType: SourceType;
  sourceUrl: string;
  rawText: string;
  checksum: string;
  discoveredAt: string;
}

export interface ParsedSourceItem {
  guid?: string;
  title: string;
  link: string;
  pubDate?: string;
  description?: string;
  content?: string;
  categories?: string[];
  author?: string;
  rawItemXml?: string;
  imageUrl?: string;
  imageCaption?: string;
}

export interface SourceParser {
  readonly parserId: string;
  canParse(payload: RawSourcePayload): boolean;
  parse(payload: RawSourcePayload): Promise<ParsedSourceItem[]>;
}

export interface NormalizedIntakeRecord {
  source_id: string;
  source_tier: SourceTier;
  source_type: SourceType;
  source_name: string;
  external_id: string;
  canonical_url: string;
  headline: string;
  raw_excerpt: string;
  published_at: string | null; // ISO 8601 UTC or null if unknown
  discovered_at: string; // ISO 8601 UTC
  raw_checksum: string; // SHA-256 of item
  currency_hints: string[];
  country_hints: string[];
  asset_hints: string[];
  event_type_hint?: string;
  category_hint?: string;
  image_candidate_url?: string;
  image_provenance?: string;
}

export interface IngestionResult {
  sourceId: string;
  checkedAt: string;
  status: 'success' | 'not_modified' | 'rate_limited' | 'failed';
  httpStatus?: number;
  notModified: boolean;
  fetchedCount: number;
  parsedCount: number;
  acceptedCount: number;
  duplicateCount: number;
  rejectedCount: number;
  checksum: string;
  durationMs: number;
  items: NormalizedIntakeRecord[];
  warnings: string[];
  errors: string[];
}

export type HealthState = 'HEALTHY' | 'DEGRADED' | 'FAILING' | 'DISABLED' | 'UNKNOWN';

export interface SourceHealthRecord {
  sourceId: string;
  enabled: boolean;
  lastCheckedAt: string | null;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
  consecutiveFailures: number;
  lastHttpStatus?: number;
  latencyMs?: number;
  itemsLastRun: number;
  healthState: HealthState;
  lastErrorMessage?: string;
}
