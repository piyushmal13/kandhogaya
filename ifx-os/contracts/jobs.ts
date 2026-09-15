/**
 * iFXTrades OS — Automation Job Queue Data Contracts
 * Location: /ifx-os/contracts/jobs.ts
 */

export type JobType =
  | 'ingest_feed'
  | 'deduplicate_event'
  | 'score_event'
  | 'analyze_event'
  | 'generate_variant'
  | 'publish_channel'
  | 'generate_morning_brief'
  | 'generate_evening_wrap'
  | 'ping_search_indexing'
  | 'system_health_audit';

export type JobStatus =
  | 'pending'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'retrying';

export interface IfxJob {
  id: string; // UUID
  job_type: JobType;
  entity_id?: string; // e.g. event_id, source_id, variant_id

  status: JobStatus;
  payload: Record<string, any>;
  result?: Record<string, any>;

  attempt_count: number;
  max_attempts: number;

  started_at?: string;
  finished_at?: string;
  duration_ms?: number;

  error_message?: string;
  error_stack?: string;

  created_at: string;
  updated_at: string;
}
