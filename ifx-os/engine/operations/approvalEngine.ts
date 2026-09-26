/**
 * iFXTrades OS — Approval Policy Engine & Immutability Validator
 * Location: /ifx-os/engine/operations/approvalEngine.ts
 * 
 * Enforces lineage immutability, role-based governance, and deterministic
 * approval requirement policies.
 */

import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import {
  ApprovalAction,
  ApprovalRecord,
  ApprovalStatus,
  LineageVersionManifest,
  OperatorRole,
  ReviewCandidateRequest
} from '../../contracts/approval';
import { DistributionJob } from '../../contracts/distribution';
import { IfxEvent } from '../../contracts/events';
import { IfxEditorialContent, ChannelVariant } from '../../contracts/editorial';
import { DistributionSafetyGuard } from '../distribution/safety/distributionSafetyGuard';

export class ApprovalPolicyViolationError extends Error {
  constructor(message: string, public readonly code = 'APPROVAL_POLICY_VIOLATION') {
    super(`[APPROVAL POLICY ENGINE] ${message}`);
    this.name = 'ApprovalPolicyViolationError';
    Object.setPrototypeOf(this, ApprovalPolicyViolationError.prototype);
  }
}

export class ApprovalEngine {
  /**
   * Deterministic check whether an artifact requires explicit human review.
   * Phase 9 Rule: ALL external distribution candidates, critical events (>= 8.5),
   * new audiences, or regenerated content unconditionally require approval.
   */
  static isApprovalRequired(job: DistributionJob, event?: IfxEvent): boolean {
    // All external distribution to Telegram or WhatsApp requires human gate in Phase 9
    if (job.channel === 'TELEGRAM' || job.channel === 'WHATSAPP') {
      return true;
    }
    // High impact events always require approval
    if (job.priority === 'CRITICAL' || (event && event.impact_score >= 8.5)) {
      return true;
    }
    return false;
  }

  /**
   * Generates a cryptographic SHA-256 fingerprint of the complete content lineage.
   * If any upstream element changes, this hash changes, invalidating prior approval.
   */
  static computeLineageHash(manifest: LineageVersionManifest): string {
    const raw = [
      manifest.event_id,
      manifest.event_key,
      manifest.intelligence_id,
      manifest.editorial_id,
      manifest.editorial_key,
      manifest.variant_id,
      manifest.variant_key,
      manifest.policy_version,
      manifest.message_hash,
      manifest.facts_hash || ''
    ].join('::');

    return crypto.createHash('sha256').update(raw).digest('hex');
  }

  /**
   * Deterministically stringifies an object by recursively sorting its keys.
   * Prevents false-positive lineage mismatches caused by PostgreSQL jsonb key reordering.
   */
  private static canonicalStringify(obj: any): string {
    if (obj === null || typeof obj !== 'object') {
      return JSON.stringify(obj);
    }
    if (Array.isArray(obj)) {
      return '[' + obj.map(item => this.canonicalStringify(item)).join(',') + ']';
    }
    const keys = Object.keys(obj).sort();
    return '{' + keys.map(k => JSON.stringify(k) + ':' + this.canonicalStringify(obj[k])).join(',') + '}';
  }

  /**
   * Assembles a LineageVersionManifest from canonical artifacts.
   */
  static buildManifest(
    event: IfxEvent,
    job: DistributionJob,
    variant: ChannelVariant,
    editorialKey: string
  ): LineageVersionManifest {
    const factsString = this.canonicalStringify(event.facts || []);
    const factsHash = crypto.createHash('sha256').update(factsString).digest('hex');

    return {
      event_id: event.id,
      event_key: event.event_key,
      intelligence_id: job.intelligence_id,
      editorial_id: job.editorial_id,
      editorial_key: editorialKey,
      variant_id: job.variant_id,
      variant_key: variant.variant_key,
      policy_version: job.policy_version,
      message_hash: job.message_hash,
      facts_hash: factsHash
    };
  }

  /**
   * Creates a new pending approval record.
   */
  static createApprovalRecord(params: {
    distributionJob: DistributionJob;
    manifest: LineageVersionManifest;
    correlationId: string;
    expiresInHours?: number;
  }): ApprovalRecord {
    const now = new Date();
    const expiresAt = params.expiresInHours
      ? new Date(now.getTime() + params.expiresInHours * 60 * 60 * 1000).toISOString()
      : null;

    const lineageHash = this.computeLineageHash(params.manifest);

    return {
      approval_id: uuidv4(),
      distribution_id: params.distributionJob.distribution_id,
      event_id: params.distributionJob.event_id,
      editorial_id: params.distributionJob.editorial_id,
      variant_id: params.distributionJob.variant_id,
      channel: params.distributionJob.channel,
      audience: params.distributionJob.audience,
      review_status: 'PENDING',
      reviewer_id: null,
      reviewer_role: null,
      review_reason: null,
      review_notes: null,
      lineage_manifest: params.manifest,
      lineage_hash: lineageHash,
      correlation_id: params.correlationId,
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
      expires_at: expiresAt
    };
  }

  /**
   * Validates lineage immutability.
   * If current manifest produces a different hash than the approved hash,
   * returns invalid with reason.
   */
  static validateLineageImmutability(
    approval: ApprovalRecord,
    currentManifest: LineageVersionManifest
  ): { valid: boolean; reason?: string } {
    const currentHash = this.computeLineageHash(currentManifest);
    if (currentHash !== approval.lineage_hash) {
      return {
        valid: false,
        reason: 'Lineage hash mismatch: content, facts, or policy version changed since approval request.'
      };
    }
    if (currentManifest.message_hash !== approval.lineage_manifest.message_hash) {
      return {
        valid: false,
        reason: 'Outbound message payload hash was modified after approval was initiated.'
      };
    }
    return { valid: true };
  }

  /**
   * Evaluates if approval has expired.
   */
  static isExpired(approval: ApprovalRecord): boolean {
    if (!approval.expires_at) return false;
    return new Date().getTime() > new Date(approval.expires_at).getTime();
  }

  /**
   * Revalidates safety invariants prior to granting human approval.
   */
  static async preApprovalSafetyCheck(job: DistributionJob): Promise<{ safe: boolean; errors: string[] }> {
    const errors: string[] = [];

    // Audience must be active and opted in
    if (!job.audience.is_active) {
      errors.push(`Target audience ${job.audience.name} is inactive.`);
    }
    if (job.audience.consent_state !== 'OPTED_IN') {
      errors.push(`Target audience consent state is ${job.audience.consent_state}; requires OPTED_IN.`);
    }

    // Message payload must be non-empty and well-formed
    if (!job.rendered_payload?.formatted_text || job.rendered_payload.formatted_text.trim().length === 0) {
      errors.push('Rendered distribution payload is empty or invalid.');
    }

    // Safety guard verification: In Phase 9, execution mode must remain strictly SHADOW
    const mode = await DistributionSafetyGuard.getExecutionMode();
    if (mode !== 'SHADOW') {
      errors.push(`System execution mode must be SHADOW in Phase 9, found: ${mode}`);
    }

    return {
      safe: errors.length === 0,
      errors
    };
  }

  /**
   * Executes review state transition with strict role-based authorization.
   */
  static async processReview(
    currentApproval: ApprovalRecord,
    currentManifest: LineageVersionManifest,
    job: DistributionJob,
    request: ReviewCandidateRequest
  ): Promise<ApprovalRecord> {
    // 1. Role Authorization Check: Only EDITOR or ADMIN may approve/reject
    if (request.reviewer_role !== 'EDITOR' && request.reviewer_role !== 'ADMIN') {
      throw new ApprovalPolicyViolationError(
        `Role ${request.reviewer_role} lacks clearance to review candidates. Requires EDITOR or ADMIN.`,
        'INSUFFICIENT_ROLE_CLEARANCE'
      );
    }

    // 2. Status Transition Check: Can only review PENDING or CHANGES_REQUESTED
    if (currentApproval.review_status !== 'PENDING' && currentApproval.review_status !== 'CHANGES_REQUESTED') {
      throw new ApprovalPolicyViolationError(
        `Cannot review approval in ${currentApproval.review_status} status. Only PENDING or CHANGES_REQUESTED records may be reviewed.`,
        'INVALID_STATUS_TRANSITION'
      );
    }

    // 3. Expiration Check
    if (this.isExpired(currentApproval)) {
      currentApproval.review_status = 'EXPIRED';
      currentApproval.updated_at = new Date().toISOString();
      throw new ApprovalPolicyViolationError(
        'Approval request has expired. Market conditions may have changed. New candidate generation required.',
        'APPROVAL_EXPIRED'
      );
    }

    // 4. Lineage Immutability Check
    const immutabilityCheck = this.validateLineageImmutability(currentApproval, currentManifest);
    if (!immutabilityCheck.valid) {
      throw new ApprovalPolicyViolationError(
        `Approval invalidated by lineage change: ${immutabilityCheck.reason}`,
        'LINEAGE_IMMUTABILITY_BREACH'
      );
    }

    // 5. Pre-Approval Safety Check (if approving)
    if (request.action === 'APPROVE') {
      const safety = await this.preApprovalSafetyCheck(job);
      if (!safety.safe) {
        throw new ApprovalPolicyViolationError(
          `Pre-approval safety checks failed: ${safety.errors.join('; ')}`,
          'SAFETY_CHECK_FAILED'
        );
      }
    }

    // 6. Rejection must provide a reason
    if (request.action === 'REJECT' && (!request.review_reason || request.review_reason.trim().length === 0)) {
      throw new ApprovalPolicyViolationError(
        'A formal rejection reason is mandatory when rejecting a distribution candidate.',
        'MISSING_REJECTION_REASON'
      );
    }

    // 7. Apply Transition
    const now = new Date().toISOString();
    let newStatus: ApprovalStatus;
    switch (request.action) {
      case 'APPROVE':
        newStatus = 'APPROVED';
        break;
      case 'REJECT':
        newStatus = 'REJECTED';
        break;
      case 'REQUEST_CHANGES':
        newStatus = 'CHANGES_REQUESTED';
        break;
      case 'CANCEL':
        newStatus = 'CANCELLED';
        break;
      default:
        throw new ApprovalPolicyViolationError(`Unknown approval action: ${request.action}`);
    }

    return {
      ...currentApproval,
      review_status: newStatus,
      reviewer_id: request.reviewer_id,
      reviewer_role: request.reviewer_role,
      review_reason: request.review_reason || null,
      review_notes: request.review_notes || null,
      updated_at: now
    };
  }
}
