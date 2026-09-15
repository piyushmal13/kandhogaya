/**
 * iFXTrades OS — Human Approval Contracts & Types
 * Location: /ifx-os/contracts/approval.ts
 * 
 * Formal data models for the Phase 9 Human Approval Gate.
 * Enforces lineage immutability, role-based governance, and review state machines.
 */

import { z } from 'zod';
import { zAudience, zDistributionChannel } from './distribution';

// -----------------------------------------------------------------------------
// 1. Roles & Review Status
// -----------------------------------------------------------------------------

export type OperatorRole = 'VIEWER' | 'ANALYST' | 'EDITOR' | 'ADMIN';
export const zOperatorRole = z.enum(['VIEWER', 'ANALYST', 'EDITOR', 'ADMIN']);

export type ApprovalStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'CHANGES_REQUESTED'
  | 'EXPIRED'
  | 'CANCELLED';

export const zApprovalStatus = z.enum([
  'PENDING',
  'APPROVED',
  'REJECTED',
  'CHANGES_REQUESTED',
  'EXPIRED',
  'CANCELLED'
]);

export type ApprovalAction = 'APPROVE' | 'REJECT' | 'REQUEST_CHANGES' | 'CANCEL';
export const zApprovalAction = z.enum(['APPROVE', 'REJECT', 'REQUEST_CHANGES', 'CANCEL']);

// -----------------------------------------------------------------------------
// 2. Lineage Version Manifest (For Immutability Checking)
// -----------------------------------------------------------------------------

export const zLineageVersionManifest = z.object({
  event_id: z.string().uuid(),
  event_key: z.string().min(1),
  intelligence_id: z.string().uuid(),
  editorial_id: z.string().uuid(),
  editorial_key: z.string().min(1),
  variant_id: z.string().uuid(),
  variant_key: z.string().min(1),
  policy_version: z.string().min(1),
  message_hash: z.string().min(1),
  facts_hash: z.string().optional()
});

export type LineageVersionManifest = z.infer<typeof zLineageVersionManifest>;

// -----------------------------------------------------------------------------
// 3. Approval Object Contract
// -----------------------------------------------------------------------------

export const zApprovalRecord = z.object({
  approval_id: z.string().uuid(),
  distribution_id: z.string().uuid(),
  event_id: z.string().uuid(),
  editorial_id: z.string().uuid(),
  variant_id: z.string().uuid(),
  channel: zDistributionChannel,
  audience: zAudience,
  review_status: zApprovalStatus.default('PENDING'),
  reviewer_id: z.string().nullable().default(null),
  reviewer_role: zOperatorRole.nullable().default(null),
  review_reason: z.string().nullable().default(null),
  review_notes: z.string().nullable().default(null),
  lineage_manifest: zLineageVersionManifest,
  lineage_hash: z.string().min(1),
  correlation_id: z.string().min(1),
  created_at: z.string(),
  updated_at: z.string(),
  expires_at: z.string().nullable().default(null)
});

export type ApprovalRecord = z.infer<typeof zApprovalRecord>;

// -----------------------------------------------------------------------------
// 4. Request DTOs
// -----------------------------------------------------------------------------

export const zReviewCandidateRequest = z.object({
  action: zApprovalAction,
  reviewer_id: z.string().min(1, 'reviewer_id is required'),
  reviewer_role: zOperatorRole,
  review_reason: z.string().optional(),
  review_notes: z.string().optional()
});

export type ReviewCandidateRequest = z.infer<typeof zReviewCandidateRequest>;
