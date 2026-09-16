/**
 * iFXTrades OS — Operations Command Center Contracts & Types
 * Location: /ifx-os/contracts/operations.ts
 * 
 * Formal data models for internal Operations Command Center,
 * observability telemetry, segregated fact inspector, and audit streams.
 */

import { z } from 'zod';
import { zApprovalRecord, zOperatorRole } from './approval';
import { zAudience, zDistributionChannel, zDistributionPriority, zSuppressionReason } from './distribution';
import { SourceTier } from './sources';

export const zSourceTier = z.union([z.literal(1), z.literal(2), z.literal(3)]);

// -----------------------------------------------------------------------------
// 1. Subsystems & Health Scorecard
// -----------------------------------------------------------------------------

export type SubsystemId =
  | 'INGESTION'
  | 'DATABASE'
  | 'REDIS'
  | 'AI'
  | 'EDITORIAL'
  | 'WEBSITE'
  | 'TELEGRAM'
  | 'WHATSAPP'
  | 'DISTRIBUTION';

export const zSubsystemId = z.enum([
  'INGESTION',
  'DATABASE',
  'REDIS',
  'AI',
  'EDITORIAL',
  'WEBSITE',
  'TELEGRAM',
  'WHATSAPP',
  'DISTRIBUTION'
]);

export type SubsystemHealthState = 'HEALTHY' | 'DEGRADED' | 'FAILING' | 'DISABLED' | 'UNKNOWN';
export const zSubsystemHealthState = z.enum(['HEALTHY', 'DEGRADED', 'FAILING', 'DISABLED', 'UNKNOWN']);

export const zSubsystemStatus = z.object({
  subsystem: zSubsystemId,
  status: zSubsystemHealthState,
  latency_ms: z.number().int().min(0).optional(),
  last_activity_at: z.string().nullable().default(null).optional(),
  message: z.string().optional(),
  details: z.record(z.string(), z.any()).optional()
});

export type SubsystemStatus = z.infer<typeof zSubsystemStatus>;

export const zSystemScorecard = z.object({
  data_health: zSubsystemHealthState,
  intelligence_health: zSubsystemHealthState,
  editorial_health: zSubsystemHealthState,
  website_health: zSubsystemHealthState,
  distribution_health: zSubsystemHealthState,
  security_health: zSubsystemHealthState,
  scorecard_generated_at: z.string()
});

export type SystemScorecard = z.infer<typeof zSystemScorecard>;

// -----------------------------------------------------------------------------
// 2. Alert Center Contracts
// -----------------------------------------------------------------------------

export type AlertSeverity = 'INFO' | 'WARNING' | 'HIGH' | 'CRITICAL';
export const zAlertSeverity = z.enum(['INFO', 'WARNING', 'HIGH', 'CRITICAL']);

export const zSystemAlert = z.object({
  alert_id: z.string().uuid(),
  severity: zAlertSeverity,
  subsystem: zSubsystemId,
  title: z.string().min(1),
  message: z.string().min(1),
  details: z.record(z.string(), z.any()).default({}),
  correlation_id: z.string().optional(),
  timestamp: z.string(),
  acknowledged: z.boolean().default(false)
});

export type SystemAlert = z.infer<typeof zSystemAlert>;

// -----------------------------------------------------------------------------
// 3. Operational Overview & Metrics
// -----------------------------------------------------------------------------

export const zOperationsOverview = z.object({
  sources_healthy: z.number().int().min(0),
  sources_degraded: z.number().int().min(0),
  events_today: z.number().int().min(0),
  high_impact_events: z.number().int().min(0),
  ai_analyses_generated: z.number().int().min(0),
  editorial_objects_ready: z.number().int().min(0),
  telegram_shadow_candidates: z.number().int().min(0),
  whatsapp_shadow_candidates: z.number().int().min(0),
  suppressed_messages: z.number().int().min(0),
  pending_approvals: z.number().int().min(0),
  failed_jobs: z.number().int().min(0),
  scorecard: zSystemScorecard,
  distribution_mode: z.enum(['SHADOW', 'LIVE', 'DISABLED']).default('SHADOW'),
  global_kill_switch_active: z.boolean().default(true),
  timestamp: z.string()
});

export type OperationsOverview = z.infer<typeof zOperationsOverview>;

// -----------------------------------------------------------------------------
// 4. Source Health Detail
// -----------------------------------------------------------------------------

export const zSourceHealthDetail = z.object({
  source_id: z.string(),
  name: z.string(),
  tier: zSourceTier,
  state: zSubsystemHealthState,
  last_successful_fetch: z.string().nullable(),
  last_failure: z.string().nullable(),
  latency_ms: z.number().int().min(0).nullable(),
  item_count: z.number().int().min(0),
  consecutive_failures: z.number().int().min(0),
  circuit_breaker: z.enum(['CLOSED', 'HALF_OPEN', 'OPEN']).default('CLOSED'),
  last_error_category: z.string().optional()
});

export type SourceHealthDetail = z.infer<typeof zSourceHealthDetail>;

// -----------------------------------------------------------------------------
// 5. Segregated Event Lineage Detail (Fact Inspector)
// -----------------------------------------------------------------------------

export const zCanonicalFact = z.object({
  metric: z.string(),
  actual: z.number().nullable().optional(),
  forecast: z.number().nullable().optional(),
  previous: z.number().nullable().optional(),
  unit: z.string().optional(),
  period: z.string().optional(),
  source_reference: z.string().optional()
});

export type CanonicalFact = z.infer<typeof zCanonicalFact>;

export const zEventLineageDetail = z.object({
  event_id: z.string().uuid(),
  event_key: z.string(),
  correlation_id: z.string(),
  headline: z.string(),
  event_type: z.string(),
  category: z.string(),
  country: z.string().nullable(),
  currency: z.string().nullable(),
  currencies: z.array(z.string()),
  assets: z.array(z.string()),
  instruments: z.array(z.string()),
  impact_score: z.number(),
  confidence_score: z.number(),
  status: z.string(),
  detected_at: z.string(),
  published_at: z.string(),

  // Segregated Fact Inspector
  canonical_facts: z.array(zCanonicalFact),

  // Source Provenance
  sources: z.array(z.object({
    source_id: z.string(),
    source_name: z.string(),
    tier: zSourceTier,
    url: z.string(),
    published_at: z.string(),
    excerpt: z.string().optional(),
    checksum: z.string()
  })),

  // AI Intelligence
  intelligence: z.object({
    intelligence_id: z.string().uuid(),
    thesis: z.string(),
    why_it_matters: z.string(),
    market_context: z.string(),
    interpretations: z.array(z.string()),
    scenarios: z.array(z.object({
      name: z.string(),
      probability: z.number(),
      market_bias: z.string(),
      invalidation: z.string().optional()
    })),
    confidence: z.number(),
    quality_gate_passed: z.boolean(),
    model_metadata: z.record(z.string(), z.any()).optional()
  }).nullable(),

  // Editorial
  editorial: z.object({
    editorial_id: z.string().uuid(),
    editorial_key: z.string(),
    headline: z.string(),
    subheadline: z.string().optional(),
    body: z.string(),
    takeaways: z.array(z.string()),
    disclaimer: z.string(),
    editorial_status: z.string(),
    diff_from_ai: z.string().optional()
  }).nullable(),

  // Variants & Shadow Distribution
  shadow_candidates: z.array(z.object({
    distribution_id: z.string().uuid(),
    variant_id: z.string().uuid(),
    channel: zDistributionChannel,
    audience: zAudience,
    priority: zDistributionPriority,
    status: z.string(),
    would_send: z.boolean(),
    formatted_message: z.string(),
    character_count: z.number(),
    source_links: z.array(z.string()),
    message_hash: z.string(),
    suppression_reason: zSuppressionReason.nullable(),
    simulated_latency_ms: z.number().int().min(0).optional()
  })),

  // Approval
  approvals: z.array(zApprovalRecord)
});

export type EventLineageDetail = z.infer<typeof zEventLineageDetail>;

// -----------------------------------------------------------------------------
// 6. Cost & Usage Accounting
// -----------------------------------------------------------------------------

export const zCostUsageAccounting = z.object({
  ai_usage: z.object({
    total_requests: z.number().int().min(0),
    estimated_cost_usd: z.number().min(0),
    cache_hit_rate: z.number().min(0).max(1),
    fallback_invocations: z.number().int().min(0)
  }),
  distribution_usage: z.object({
    shadow_messages_total: z.number().int().min(0),
    telegram_shadow_count: z.number().int().min(0),
    whatsapp_shadow_count: z.number().int().min(0),
    estimated_provider_cost_usd: z.number().min(0), // Meta simulated accounting
    actual_real_spend_usd: z.literal(0.0), // Strictly $0.00
    suppressed_messages_count: z.number().int().min(0),
    label: z.literal('ACCOUNTING ONLY')
  }),
  market_usage: z.object({
    provider_requests_count: z.number().int().min(0),
    rate_limit_events_count: z.number().int().min(0)
  }),
  timestamp: z.string()
});

export type CostUsageAccounting = z.infer<typeof zCostUsageAccounting>;

// -----------------------------------------------------------------------------
// 7. Audit Log Entry
// -----------------------------------------------------------------------------

export const zAuditLogEntry = z.object({
  audit_id: z.string().uuid(),
  actor_id: z.string(),
  actor_role: zOperatorRole,
  action: z.string(),
  object_type: z.string(),
  object_id: z.string(),
  before_state: z.record(z.string(), z.any()).nullable().default(null),
  after_state: z.record(z.string(), z.any()).nullable().default(null),
  reason: z.string(),
  correlation_id: z.string(),
  timestamp: z.string()
});

export type AuditLogEntry = z.infer<typeof zAuditLogEntry>;
