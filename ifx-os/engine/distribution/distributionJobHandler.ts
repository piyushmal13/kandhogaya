/**
 * iFXTrades OS — Distribution Job Handler (Phase 11 Durable Execution Bridge)
 * Location: /ifx-os/engine/distribution/distributionJobHandler.ts
 *
 * Purpose:
 *   Bridges the durable job queue (ifx_jobs) with the existing
 *   DistributionOrchestrator.processVariant() pipeline, then creates
 *   the required approval record.
 *
 * Execution Path:
 *   JobWorker.processJob(DISTRIBUTION_JOB)
 *     → handleDistributionJob(jobRecord)
 *       → validate payload
 *       → hydrate event, variant, audience from payload
 *       → DistributionOrchestrator.processVariant(event, variant, audience)
 *       → ApprovalEngine.createApprovalRecord() [if approval required]
 *       → return (JobWorker marks SUCCEEDED / FAILED)
 *
 * Safety Invariants (Phase 10 boundary preserved):
 *   - MODE = SHADOW remains enforced by DistributionOrchestrator
 *   - Kill switch, rate limits, policy gates all enforced downstream
 *   - No direct provider calls — all pass through safety guard
 *   - Idempotency: distribution_key + message_hash dedup in orchestrator
 *   - Approval is required; approval does NOT trigger dispatch (Phase 9)
 *
 * Payload Contract (ifx_jobs.payload for DISTRIBUTION_JOB):
 *   {
 *     event:          IfxEvent        — full canonical event object
 *     variant:        ChannelVariant  — rendered channel variant
 *     audience:       Audience        — target audience record
 *     correlationId:  string          — pipeline correlation identifier
 *   }
 */

import { JobRecord } from '../jobs/jobRepository';
import { DistributionOrchestrator } from './distributionOrchestrator';
import { IfxEvent } from '../../contracts/events';
import { ChannelVariant } from '../../contracts/editorial';
import { Audience, DistributionJob } from '../../contracts/distribution';
import { ApprovalEngine } from '../operations/approvalEngine';
import { logger } from '../logging';

/**
 * Validates that the DISTRIBUTION_JOB payload contains the three required
 * domain objects: event, variant, and audience.
 *
 * Throws with a descriptive, non-retryable error if validation fails.
 */
function validateDistributionJobPayload(
  payload: any
): { event: IfxEvent; variant: ChannelVariant; audience: Audience; correlationId: string } {
  if (!payload) {
    throw new Error('DISTRIBUTION_JOB payload is null or undefined');
  }

  const { event, variant, audience, correlationId } = payload;

  if (!event || !event.id || !event.event_key) {
    throw new Error(
      'DISTRIBUTION_JOB payload missing or malformed "event" — requires at minimum { id, event_key }'
    );
  }

  if (!variant || !variant.variant_id || !variant.channel) {
    throw new Error(
      'DISTRIBUTION_JOB payload missing or malformed "variant" — requires at minimum { variant_id, channel }'
    );
  }

  if (!audience || !audience.id || !audience.target_identifier) {
    throw new Error(
      'DISTRIBUTION_JOB payload missing or malformed "audience" — requires at minimum { id, target_identifier }'
    );
  }

  // Validate channel consistency between variant and audience type
  const channel = variant.channel;
  if (channel !== 'TELEGRAM' && channel !== 'WHATSAPP') {
    throw new Error(
      `DISTRIBUTION_JOB variant.channel must be TELEGRAM or WHATSAPP, received: ${channel}`
    );
  }

  if (!correlationId || typeof correlationId !== 'string') {
    throw new Error(
      'DISTRIBUTION_JOB payload missing "correlationId" — required for approval lineage'
    );
  }

  return { event, variant, audience, correlationId };
}

/**
 * Handles a DISTRIBUTION_JOB claimed by the JobWorker.
 *
 * This function is the sole production bridge between the durable queue and the
 * distribution domain. It:
 *   1. Validates the job payload
 *   2. Instantiates a DistributionOrchestrator (using default config —
 *      which includes the existing safety guard, policy engine, rate limiter)
 *   3. Delegates to processVariant() which enforces ALL Phase 10 safety
 *   4. Creates an approval record if approval is required (Phase 9)
 *   5. Logs the terminal distribution status
 *
 * The caller (JobWorker) is responsible for marking the job as
 * SUCCEEDED or FAILED based on whether this function throws.
 */
export async function handleDistributionJob(
  job: JobRecord,
  orchestratorInstance?: DistributionOrchestrator
): Promise<DistributionJob> {
  const startMs = Date.now();

  logger.info(`[DistributionJobHandler] Processing DISTRIBUTION_JOB ${job.job_id}`, {
    job_id: job.job_id,
    idempotency_key: job.idempotency_key,
    entity_id: job.entity_id,
    attempt: job.attempt_count,
  });

  // 1. Validate payload structure
  const { event, variant, audience, correlationId } = validateDistributionJobPayload(job.payload);

  // 2. Resolve orchestrator (injected or default production configuration)
  //    This preserves the full safety chain:
  //    Policy → Rate Limiter → Cost Guard → Safety Guard → Provider (shadow)
  const orchestrator = orchestratorInstance ?? new DistributionOrchestrator();

  // 3. Delegate to the existing distribution pipeline
  //    processVariant() handles:
  //    - distribution_key generation & dedup
  //    - message_hash generation & dedup
  //    - policy evaluation (impact threshold, daily caps)
  //    - rate limiting
  //    - cost guard
  //    - provider simulation (SHADOW mode — zero external sends)
  //    - audit recording
  const distributionJob = await orchestrator.processVariant(event, variant, audience);

  // 4. Create approval record if approval is required (Phase 9 rule)
  //    Approval does NOT trigger dispatch — it gates future authorized execution.
  if (ApprovalEngine.isApprovalRequired(distributionJob, event)) {
    const manifest = ApprovalEngine.buildManifest(event, distributionJob, variant, variant.editorial_key);
    const approvalRecord = ApprovalEngine.createApprovalRecord({
      distributionJob,
      manifest,
      correlationId,
      expiresInHours: 24
    });

    // Persist approval via the orchestrator's repository
    const repository = orchestrator.getRepository();
    await repository.saveApproval(approvalRecord);

    logger.info(`[DistributionJobHandler] Approval record created`, {
      job_id: job.job_id,
      approval_id: approvalRecord.approval_id,
      distribution_id: distributionJob.distribution_id,
      channel: distributionJob.channel,
      review_status: approvalRecord.review_status,
    });
  }

  const durationMs = Date.now() - startMs;

  logger.info(`[DistributionJobHandler] Completed DISTRIBUTION_JOB ${job.job_id}`, {
    job_id: job.job_id,
    distribution_id: distributionJob.distribution_id,
    channel: distributionJob.channel,
    status: distributionJob.status,
    duration_ms: durationMs,
  });

  return distributionJob;
}
