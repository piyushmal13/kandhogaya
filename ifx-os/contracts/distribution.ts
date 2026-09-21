/**
 * iFXTrades OS — Distribution Data Contracts & Types
 * Location: /ifx-os/contracts/distribution.ts
 * 
 * Formal data models for the Telegram & WhatsApp distribution engine.
 * Mandatory shadow-mode constraints, lineage tracking, and delivery status models.
 */

import { z } from 'zod';
import { zChannelVariant, zEditorialChannel, zEditorialPriority } from './editorial';

// -----------------------------------------------------------------------------
// 1. Execution Modes & Lifecycle Status
// -----------------------------------------------------------------------------

export type ExecutionMode = 'PREVIEW' | 'SHADOW' | 'LIVE' | 'DISABLED';
export const zExecutionMode = z.enum(['PREVIEW', 'SHADOW', 'LIVE', 'DISABLED']);

export type DistributionChannel = 'TELEGRAM' | 'WHATSAPP';
export const zDistributionChannel = z.enum(['TELEGRAM', 'WHATSAPP']);

export type DistributionAudienceType =
  | 'TELEGRAM_CHANNEL'
  | 'TELEGRAM_GROUP'
  | 'WHATSAPP_COMMUNITY'
  | 'WHATSAPP_GROUP'
  | 'WHATSAPP_BROADCAST'
  | 'DIRECT_SUBSCRIBER';

export const zDistributionAudienceType = z.enum([
  'TELEGRAM_CHANNEL',
  'TELEGRAM_GROUP',
  'WHATSAPP_COMMUNITY',
  'WHATSAPP_GROUP',
  'WHATSAPP_BROADCAST',
  'DIRECT_SUBSCRIBER'
]);

export type ConsentState = 'OPTED_IN' | 'OPTED_OUT' | 'BLOCKED' | 'UNVERIFIED' | 'UNKNOWN';
export const zConsentState = z.enum(['OPTED_IN', 'OPTED_OUT', 'BLOCKED', 'UNVERIFIED', 'UNKNOWN']);

/**
 * Complete Distribution Lifecycle.
 * In Phase 8, the maximum externally meaningful terminal state is SHADOWED or SUPPRESSED. Never SENT.
 */
export type DistributionLifecycleStatus =
  | 'DISCOVERED'
  | 'ELIGIBLE'
  | 'RENDERED'
  | 'VALIDATING'
  | 'VALIDATED'
  | 'QUEUED'
  | 'SHADOWED'
  | 'APPROVAL_REQUIRED'
  | 'APPROVED'
  | 'DISPATCHING'
  | 'SENT'
  | 'DELIVERED'
  | 'READ'
  | 'FAILED'
  | 'RETRYING'
  | 'SUPPRESSED'
  | 'CANCELLED';

export const zDistributionLifecycleStatus = z.enum([
  'DISCOVERED',
  'ELIGIBLE',
  'RENDERED',
  'VALIDATING',
  'VALIDATED',
  'QUEUED',
  'SHADOWED',
  'APPROVAL_REQUIRED',
  'APPROVED',
  'DISPATCHING',
  'SENT',
  'DELIVERED',
  'READ',
  'FAILED',
  'RETRYING',
  'SUPPRESSED',
  'CANCELLED'
]);

export type SuppressionReason =
  | 'GLOBAL_KILL_SWITCH'
  | 'CHANNEL_DISABLED'
  | 'SHADOW_MODE'
  | 'OPT_OUT'
  | 'BLOCKED'
  | 'UNVERIFIED_CONSENT'
  | 'QUIET_HOURS'
  | 'FREQUENCY_CAP_EXCEEDED'
  | 'DUPLICATE_DISTRIBUTION_KEY'
  | 'DUPLICATE_MESSAGE_HASH'
  | 'CONTENT_NOT_APPROVED'
  | 'NUMERIC_MISMATCH'
  | 'MISSING_SOURCE'
  | 'PROHIBITED_CLAIM'
  | 'INVALID_PAYLOAD'
  | 'RATE_LIMITED'
  | 'EMERGENCY_STOP';

export const zSuppressionReason = z.enum([
  'GLOBAL_KILL_SWITCH',
  'CHANNEL_DISABLED',
  'SHADOW_MODE',
  'OPT_OUT',
  'BLOCKED',
  'UNVERIFIED_CONSENT',
  'QUIET_HOURS',
  'FREQUENCY_CAP_EXCEEDED',
  'DUPLICATE_DISTRIBUTION_KEY',
  'DUPLICATE_MESSAGE_HASH',
  'CONTENT_NOT_APPROVED',
  'NUMERIC_MISMATCH',
  'MISSING_SOURCE',
  'PROHIBITED_CLAIM',
  'INVALID_PAYLOAD',
  'RATE_LIMITED',
  'EMERGENCY_STOP'
]);

export type DistributionPriority = 'CRITICAL' | 'HIGH' | 'NORMAL' | 'LOW';
export const zDistributionPriority = z.enum(['CRITICAL', 'HIGH', 'NORMAL', 'LOW']);

// -----------------------------------------------------------------------------
// 2. Audience & Destination Model
// -----------------------------------------------------------------------------

export type DestinationVerificationState = 'UNKNOWN' | 'UNVERIFIED' | 'VERIFIED' | 'BLOCKED' | 'DISABLED';
export const zDestinationVerificationState = z.enum(['UNKNOWN', 'UNVERIFIED', 'VERIFIED', 'BLOCKED', 'DISABLED']);

export const zAudience = z.object({
  id: z.string().min(1, 'audience id is required'),
  type: zDistributionAudienceType,
  name: z.string().min(1, 'audience name is required'),
  target_identifier: z.string().min(1, 'target identifier (chatId or group phone) is required'),
  consent_state: zConsentState.default('OPTED_IN'),
  destination_verification: zDestinationVerificationState.default('UNVERIFIED'),
  is_active: z.boolean().default(true),
  quiet_hours_enabled: z.boolean().default(true),
  timezone: z.string().default('Asia/Kolkata')
});

export type Audience = z.infer<typeof zAudience>;

// -----------------------------------------------------------------------------
// 2.5 Phase 10 Live Authorization Token & States
// -----------------------------------------------------------------------------

export type Phase10DispatchState =
  | 'SHADOW'
  | 'DRY_RUN'
  | 'LIVE_DISABLED'
  | 'LIVE_READY'
  | 'LIVE_AUTHORIZED'
  | 'LIVE_AUTHORIZATION_ISSUED'
  | 'LIVE_DISPATCHING'
  | 'LIVE_SUCCESS'
  | 'LIVE_FAILED'
  | 'LIVE_BLOCKED'
  | 'RECONCILIATION_REQUIRED'
  | 'FROZEN';

export const zPhase10DispatchState = z.enum([
  'SHADOW',
  'DRY_RUN',
  'LIVE_DISABLED',
  'LIVE_READY',
  'LIVE_AUTHORIZED',
  'LIVE_AUTHORIZATION_ISSUED',
  'LIVE_DISPATCHING',
  'LIVE_SUCCESS',
  'LIVE_FAILED',
  'LIVE_BLOCKED',
  'RECONCILIATION_REQUIRED',
  'FROZEN'
]);

export const zDispatchAuthorizationToken = z.object({
  authorization_id: z.string().uuid(),
  approval_id: z.string().uuid(),
  event_id: z.string().uuid(),
  editorial_version_id: z.string().min(1),
  channel: zDistributionChannel,
  destination: z.string().min(1),
  operator_id: z.string().uuid(),
  issued_at: z.string(),
  expires_at: z.string(),
  is_consumed: z.boolean().default(false),
  consumed_at: z.string().nullable().optional(),
  consumed_by: z.string().nullable().optional()
});

export type DispatchAuthorizationToken = z.infer<typeof zDispatchAuthorizationToken>;

// -----------------------------------------------------------------------------
// 2.6 Dispatch Failure Categories
// -----------------------------------------------------------------------------

export type DispatchFailureCategory =
  | 'AUTHENTICATION'
  | 'AUTHORIZATION'
  | 'DESTINATION'
  | 'PAYLOAD_VALIDATION'
  | 'RATE_LIMIT'
  | 'NETWORK'
  | 'PROVIDER'
  | 'TIMEOUT'
  | 'UNKNOWN';

export const zDispatchFailureCategory = z.enum([
  'AUTHENTICATION',
  'AUTHORIZATION',
  'DESTINATION',
  'PAYLOAD_VALIDATION',
  'RATE_LIMIT',
  'NETWORK',
  'PROVIDER',
  'TIMEOUT',
  'UNKNOWN'
]);

// -----------------------------------------------------------------------------
// 3. Normalized Payloads
// -----------------------------------------------------------------------------

export const zNormalizedDistributionPayload = z.object({
  channel: zDistributionChannel,
  recipient_or_target: z.string().min(1, 'recipient target is required'),
  text: z.string().min(1, 'text is required'),
  formatted_text: z.string().min(1, 'formatted_text is required'),
  parse_mode: z.enum(['HTML', 'MarkdownV2', 'None']).default('HTML'),
  message_type: z.enum(['TEMPLATE', 'SESSIONAL', 'TEXT', 'MEDIA']).default('TEXT'),
  template_name: z.string().optional(),
  template_params: z.record(z.string(), z.string()).optional(),
  media_url: z.string().url().optional(),
  source_links: z.array(z.string().url()).default([]),
  disclaimer: z.string().min(1, 'disclaimer is required'),
  character_count: z.number().int().min(0),
  disable_notification: z.boolean().default(false)
});

export type NormalizedDistributionPayload = z.infer<typeof zNormalizedDistributionPayload>;

export const zMessagePreview = z.object({
  channel: zDistributionChannel,
  target_name: z.string(),
  preview_text: z.string(),
  character_count: z.number(),
  source_links: z.array(z.string()),
  disclaimer: z.string(),
  parse_mode: z.enum(['HTML', 'MarkdownV2', 'None']).default('HTML')
});

export type MessagePreview = z.infer<typeof zMessagePreview>;

// -----------------------------------------------------------------------------
// 4. Dispatch Decision & Simulation Attempts
// -----------------------------------------------------------------------------

export const zDispatchDecision = z.object({
  decision: z.enum(['SHOULD_QUEUE', 'SHOULD_SUPPRESS', 'SHOULD_GENERATE']),
  priority: zDistributionPriority,
  is_eligible: z.boolean(),
  suppression_reason: zSuppressionReason.nullable(),
  notes: z.string()
});

export type DispatchDecision = z.infer<typeof zDispatchDecision>;

export type ProviderAttemptStatus =
  | 'SENT'
  | 'FAILED'
  | 'RECONCILIATION_REQUIRED'
  | 'SHADOW_ACCEPTED'
  | 'SHADOW_SUPPRESSED'
  | 'SHADOW_RATE_LIMITED'
  | 'SHADOW_PROVIDER_ERROR'
  | 'REJECTED_BY_GUARD';

export const zProviderAttemptStatus = z.enum([
  'SENT',
  'FAILED',
  'RECONCILIATION_REQUIRED',
  'SHADOW_ACCEPTED',
  'SHADOW_SUPPRESSED',
  'SHADOW_RATE_LIMITED',
  'SHADOW_PROVIDER_ERROR',
  'REJECTED_BY_GUARD'
]);

export type ProviderSimulationStatus = ProviderAttemptStatus;
export const zProviderSimulationStatus = zProviderAttemptStatus;

export const zDispatchAttempt = z.object({
  attempt_id: z.string().uuid(),
  distribution_id: z.string().uuid(),
  channel: zDistributionChannel,
  mode: zExecutionMode,
  timestamp: z.string(),
  provider_status: zProviderAttemptStatus,
  provider_request_id: z.string(),
  simulated_latency_ms: z.number().int().min(0),
  error_message: z.string().nullable(),
  error_category: zDispatchFailureCategory.optional(),
  payload_snapshot: z.record(z.string(), z.any())
});

export type DispatchAttempt = z.infer<typeof zDispatchAttempt>;

// -----------------------------------------------------------------------------
// 5. Distribution Job Contract (One Event -> One Distribution Lineage)
// -----------------------------------------------------------------------------

export const zDistributionJob = z.object({
  distribution_id: z.string().uuid(),
  distribution_key: z.string().min(1, 'distribution_key is required'),
  event_id: z.string().uuid(),
  event_key: z.string().min(1),
  intelligence_id: z.string().uuid(),
  editorial_id: z.string().uuid(),
  variant_id: z.string().uuid(),
  channel: zDistributionChannel,
  audience: zAudience,
  priority: zDistributionPriority,
  status: zDistributionLifecycleStatus,
  eligibility: z.object({
    is_eligible: z.boolean(),
    reasons: z.array(z.string())
  }),
  suppression_reason: zSuppressionReason.nullable(),
  message_hash: z.string().min(1, 'message_hash is required'),
  rendered_payload: zNormalizedDistributionPayload,
  provider_simulation: zDispatchAttempt.nullable(),
  policy_version: z.string().default('v1.0.0'),
  created_at: z.string(),
  shadowed_at: z.string().nullable(),
  updated_at: z.string()
});

export type DistributionJob = z.infer<typeof zDistributionJob>;

// -----------------------------------------------------------------------------
// 6. Audit Trail Contract
// -----------------------------------------------------------------------------

export const zDistributionAuditRecord = z.object({
  audit_id: z.string().uuid(),
  distribution_id: z.string().uuid(),
  event_id: z.string().uuid(),
  editorial_id: z.string().uuid(),
  channel: zDistributionChannel,
  audience_id: z.string(),
  decision: z.string(),
  reason: z.string(),
  policy_version: z.string(),
  message_hash: z.string(),
  timestamp: z.string(),
  shadow_status: z.string(),
  metadata: z.record(z.string(), z.any()).default({})
});

export type DistributionAuditRecord = z.infer<typeof zDistributionAuditRecord>;

// -----------------------------------------------------------------------------
// 7. Policy Configuration Types
// -----------------------------------------------------------------------------

export interface DistributionPolicyConfig {
  policy_version: string;
  telegram: {
    enabled: boolean;
    dailyHighImpactLimit: number;
    maxCharacters: number;
    rateLimitPerSec: number;
    allowedAudienceTypes: DistributionAudienceType[];
  };
  whatsapp: {
    enabled: boolean;
    dailyBroadcastLimit: number;
    maxCharacters: number;
    rateLimitPerSec: number;
    allowedAudienceTypes: DistributionAudienceType[];
  };
  quiet_hours: {
    enabled: boolean;
    start_hour_utc: number; // e.g. 17 UTC (22:30 IST)
    end_hour_utc: number;   // e.g. 1 UTC (06:30 IST)
    allow_critical_override: boolean;
  };
  thresholds: {
    critical_min_impact: number;
    high_min_impact: number;
    normal_min_impact: number;
  };
}
