/**
 * iFXTrades OS — Live Dispatch Engine (Phase 10)
 * Location: /ifx-os/engine/operations/liveDispatchEngine.ts
 * 
 * Implements the controlled live activation execution pathway.
 * This is the ONLY component capable of generating a LiveDispatchToken
 * and attempting a real network execution against the Phase 10 safety constraints.
 */

import { v4 as uuidv4 } from 'uuid';
import { DistributionRepository } from '../distribution/repository/distributionRepository';
import { ChannelProvider } from '../distribution/providers/channelProvider';
import {
  DispatchAuthorizationToken,
  Phase10DispatchState,
  DispatchAttempt
} from '../../contracts/distribution';
import { DistributionSafetyGuard } from '../distribution/safety/distributionSafetyGuard';
import { FirstLiveDispatchLatch, FirstLiveDispatchState } from '../distribution/safety/firstLiveDispatchLatch';
import { DurableAuthorizationStore, IDurableAuthorizationStore } from '../distribution/safety/durableAuthorizationStore';

export interface PreflightReport {
  state: Phase10DispatchState;
  approval_valid: boolean;
  destination_verified: boolean;
  consent_verified: boolean;
  provider_healthy: boolean;
  kill_switch_active: boolean;
  live_mode_enabled: boolean;
  latch_state: FirstLiveDispatchState;
  errors: string[];
}

export interface LiveDispatchParams {
  approvalId: string;
  dispatchAuthorizationId: string;
  expectedChannel: string;
  expectedDestination: string;
  expectedContentVersion: string;
  operatorId: string;
  dryRun?: boolean;
}

export interface LiveDispatchResult {
  state: Phase10DispatchState;
  error?: string;
  attempt?: DispatchAttempt;
}

export class LiveDispatchEngine {
  private readonly authStore: IDurableAuthorizationStore;
  private readonly latch: FirstLiveDispatchLatch;

  constructor(
    private readonly repository: DistributionRepository,
    private readonly telegramProvider: ChannelProvider,
    private readonly whatsAppProvider: ChannelProvider,
    latch?: FirstLiveDispatchLatch,
    authStore?: IDurableAuthorizationStore
  ) {
    this.latch = latch || new FirstLiveDispatchLatch();
    this.authStore = authStore || new DurableAuthorizationStore();
  }

  /**
   * Performs a comprehensive preflight check without issuing an authorization.
   */
  async preflightCheck(approvalId: string, isDryRun: boolean = false): Promise<PreflightReport> {
    const errors: string[] = [];
    const approval = await this.repository.getApprovalById(approvalId);
    
    const killSwitch = await DistributionSafetyGuard.isGlobalKillSwitchActive();
    const liveMode = (await DistributionSafetyGuard.getExecutionMode()) === 'LIVE';
    const latchState = await this.latch.getState();

    if (!isDryRun && latchState === 'CONSUMED') {
      errors.push('First live dispatch latch has already been CONSUMED. Secondary live dispatch is prohibited.');
    }

    if (!approval) {
      errors.push('Approval record not found.');
      return this.buildPreflightReport(false, false, false, false, killSwitch, liveMode, latchState, errors, isDryRun);
    }

    if (approval.review_status !== 'APPROVED') {
      errors.push(`Approval status is ${approval.review_status}, expected APPROVED.`);
    }
    
    if (approval.expires_at && new Date(approval.expires_at) < new Date()) {
      errors.push('Approval has expired.');
    }

    const job = await this.repository.getJobById(approval.distribution_id);
    if (!job) {
      errors.push('Associated distribution job not found.');
      return this.buildPreflightReport(false, false, false, false, killSwitch, liveMode, latchState, errors, isDryRun);
    }

    // Destination & Consent Check
    const audience = job.audience;
    const destVerified = audience.destination_verification === 'VERIFIED';
    const consentVerified = audience.consent_state === 'OPTED_IN';
    
    if (!destVerified) {
      errors.push(`Destination state is ${audience.destination_verification}, expected VERIFIED.`);
    }
    if (!consentVerified) {
      errors.push(`Consent state is ${audience.consent_state}, expected OPTED_IN.`);
    }

    // Provider Health Check
    const provider = job.channel === 'TELEGRAM' ? this.telegramProvider : this.whatsAppProvider;
    const health = await provider.healthCheck();
    
    if (!health.healthy) {
      errors.push(`Provider health check failed: ${health.error}`);
    }

    const approvalValid = errors.filter(e => e.includes('Approval') || e.includes('distribution')).length === 0;

    let state: Phase10DispatchState = isDryRun ? 'DRY_RUN' : 'LIVE_READY';
    if (!liveMode && !isDryRun) {
      errors.push('System execution mode is not LIVE.');
      state = 'LIVE_DISABLED';
    }
    if (killSwitch) {
      errors.push('Kill switch is active.');
      state = 'LIVE_BLOCKED';
    }
    if (errors.length > 0 && state !== 'LIVE_DISABLED') {
      state = 'LIVE_BLOCKED';
    }

    return {
      state,
      approval_valid: approvalValid,
      destination_verified: destVerified,
      consent_verified: consentVerified,
      provider_healthy: health.healthy,
      kill_switch_active: killSwitch,
      live_mode_enabled: liveMode,
      latch_state: latchState,
      errors
    };
  }

  private buildPreflightReport(
    appValid: boolean,
    destVerified: boolean,
    consentVerified: boolean,
    provHealthy: boolean,
    killSwitch: boolean,
    liveMode: boolean,
    latchState: FirstLiveDispatchState,
    errors: string[],
    isDryRun: boolean
  ): PreflightReport {
    return {
      state: 'LIVE_BLOCKED',
      approval_valid: appValid,
      destination_verified: destVerified,
      consent_verified: consentVerified,
      provider_healthy: provHealthy,
      kill_switch_active: killSwitch,
      live_mode_enabled: liveMode,
      latch_state: latchState,
      errors
    };
  }

  /**
   * Generates a single-use exact-scope authorization token.
   */
  async generateAuthorization(approvalId: string, operatorId: string, isDryRun: boolean = false): Promise<DispatchAuthorizationToken> {
    const preflight = await this.preflightCheck(approvalId, isDryRun);
    
    if (preflight.state !== 'LIVE_READY' && preflight.state !== 'LIVE_DISABLED' && preflight.state !== 'DRY_RUN') {
      if (preflight.state === 'LIVE_BLOCKED') {
        throw new Error(`Cannot generate Live Authorization: Preflight blocked. ${preflight.errors.join(' | ')}`);
      }
    }

    const approval = await this.repository.getApprovalById(approvalId);
    if (!approval) throw new Error('Approval not found');

    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 5); // 5 minute exact-scope lease

    const token: DispatchAuthorizationToken = {
      authorization_id: uuidv4(),
      approval_id: approvalId,
      event_id: approval.event_id,
      editorial_version_id: approval.lineage_manifest.editorial_key,
      channel: approval.channel,
      destination: approval.audience.target_identifier,
      operator_id: operatorId,
      issued_at: new Date().toISOString(),
      expires_at: expiresAt.toISOString(),
      is_consumed: false
    };

    await this.authStore.saveToken(token);

    // Record Operations Audit
    await this.repository.recordOperationsAudit({
      audit_id: uuidv4(),
      correlation_id: approval.correlation_id,
      actor_id: operatorId,
      actor_role: 'ADMIN',
      action: isDryRun ? 'DRY_RUN_AUTHORIZATION_ISSUED' : 'LIVE_AUTHORIZATION_ISSUED',
      object_type: 'APPROVAL',
      object_id: approvalId,
      before_state: null,
      after_state: {
        authorization_id: token.authorization_id,
        channel: token.channel,
        destination: token.destination
      },
      reason: `Authorization token issued for ${token.channel} destination ${token.destination}`,
      timestamp: new Date().toISOString()
    });

    return token;
  }

  /**
   * Final TOCTOU check, exact-scope validation, and physical dispatch execution.
   */
  async executeLiveDispatch(params: LiveDispatchParams): Promise<LiveDispatchResult> {
    const token = await this.authStore.getToken(params.dispatchAuthorizationId);
    
    if (!token) {
      return { state: 'LIVE_BLOCKED', error: 'Authorization token not found.' };
    }
    if (token.is_consumed) {
      return { state: 'LIVE_BLOCKED', error: 'Authorization token already consumed (Idempotency failure).' };
    }
    if (new Date(token.expires_at) < new Date()) {
      return { state: 'LIVE_BLOCKED', error: 'Authorization token expired.' };
    }
    if (token.operator_id !== params.operatorId) {
      return { state: 'LIVE_BLOCKED', error: 'Operator mismatch.' };
    }
    if (token.approval_id !== params.approvalId) {
      return { state: 'LIVE_BLOCKED', error: 'Approval ID mismatch.' };
    }

    // Check First-Live-Dispatch Latch before real attempt
    if (!params.dryRun) {
      const latchState = await this.latch.getState();
      if (latchState === 'CONSUMED') {
        return { state: 'LIVE_BLOCKED', error: 'First physical live dispatch latch has already been CONSUMED.' };
      }
    }

    // Re-evaluate Preflight (Final TOCTOU check)
    const finalPreflight = await this.preflightCheck(params.approvalId, params.dryRun);
    if (finalPreflight.state === 'LIVE_BLOCKED') {
      return { state: 'LIVE_BLOCKED', error: `Final safety check blocked execution: ${finalPreflight.errors.join(' | ')}` };
    }

    const approval = (await this.repository.getApprovalById(params.approvalId))!;
    const job = (await this.repository.getJobById(approval.distribution_id))!;

    // Exact Scope Match verification immediately prior to execution
    if (token.channel !== params.expectedChannel || job.channel !== params.expectedChannel) {
      return { state: 'LIVE_BLOCKED', error: `Channel mismatch. Expected ${params.expectedChannel}.` };
    }
    if (token.destination !== params.expectedDestination || job.audience.target_identifier !== params.expectedDestination) {
      return { state: 'LIVE_BLOCKED', error: `Destination mismatch. Expected ${params.expectedDestination}.` };
    }
    if (token.editorial_version_id !== params.expectedContentVersion || approval.lineage_manifest.editorial_key !== params.expectedContentVersion) {
      return { state: 'LIVE_BLOCKED', error: `Content version mismatch. Expected ${params.expectedContentVersion}.` };
    }
    if (job.audience.consent_state !== 'OPTED_IN') {
      return { state: 'LIVE_BLOCKED', error: `Consent mismatch: ${job.audience.consent_state}` };
    }
    if (job.audience.destination_verification !== 'VERIFIED') {
      return { state: 'LIVE_BLOCKED', error: `Destination unverified: ${job.audience.destination_verification}` };
    }

    // ATOMIC TOKEN CONSUMPTION (Survives restarts and prevents concurrent double-sends)
    const consumeRes = await this.authStore.atomicConsume(token.authorization_id, params.operatorId);
    if (!consumeRes.success) {
      return {
        state: 'LIVE_BLOCKED',
        error: `Authorization token consumption failed (${consumeRes.reason}): already consumed or expired.`
      };
    }

    // For non-dry-run, atomically consume the first-live latch before provider call
    if (!params.dryRun) {
      const consumed = await this.latch.consume({
        approval_id: params.approvalId,
        operator_id: params.operatorId,
        channel: params.expectedChannel,
        destination: params.expectedDestination,
        correlation_id: approval.correlation_id
      });
      if (!consumed) {
        return { state: 'LIVE_BLOCKED', error: 'First live dispatch latch was already consumed (concurrent invocation blocked).' };
      }
    }

    const provider = job.channel === 'TELEGRAM' ? this.telegramProvider : this.whatsAppProvider;

    try {
      let attempt: DispatchAttempt;
      let outcomeState: Phase10DispatchState;
      
      if (params.dryRun) {
        // DRY RUN: Same exact token path, but provider simulates
        attempt = await provider.simulateSend(job.rendered_payload);
        outcomeState = 'DRY_RUN';
      } else {
        // LIVE EXECUTION: The provider internally calls DistributionSafetyGuard.assertDispatchAllowed()
        // and executes real HTTP dispatch
        attempt = await provider.sendMessage(job.rendered_payload, token);
        if (attempt.provider_status === 'SENT') {
          outcomeState = 'LIVE_SUCCESS';
        } else if (attempt.provider_status === 'RECONCILIATION_REQUIRED') {
          outcomeState = 'RECONCILIATION_REQUIRED';
        } else {
          outcomeState = 'LIVE_FAILED';
        }
      }
      
      // Update Job status
      job.status = (outcomeState === 'LIVE_SUCCESS') ? 'SENT' : (outcomeState === 'DRY_RUN' ? 'SHADOWED' : 'FAILED');
      job.updated_at = new Date().toISOString();
      await this.repository.saveJob(job);

      // Record System Audit with complete lineage, zero secrets
      await this.repository.recordOperationsAudit({
        audit_id: uuidv4(),
        correlation_id: approval.correlation_id,
        actor_id: params.operatorId,
        actor_role: 'ADMIN',
        action: params.dryRun ? 'DRY_RUN_DISPATCH_SUCCESS' : (outcomeState === 'LIVE_SUCCESS' ? 'LIVE_DISPATCH_SUCCESS' : 'LIVE_DISPATCH_FAILED'),
        object_type: 'DISTRIBUTION_JOB',
        object_id: job.distribution_id,
        before_state: null,
        after_state: {
          authorization_id: token.authorization_id,
          channel: token.channel,
          destination: token.destination,
          editorial_version: token.editorial_version_id,
          latch_state: 'CONSUMED',
          provider_status: attempt.provider_status,
          provider_request_id: attempt.provider_request_id,
          error_category: attempt.error_category || null,
          final_system_mode: 'SHADOW',
          final_kill_switch_state: true
        },
        reason: params.dryRun
          ? 'Dry-run dispatch simulation executed'
          : `Live dispatch attempt executed with outcome: ${attempt.provider_status}`,
        timestamp: new Date().toISOString()
      });

      return { state: outcomeState, attempt, error: attempt.error_message || undefined };
    } catch (err: any) {
      // Update Job status
      job.status = 'FAILED';
      job.updated_at = new Date().toISOString();
      await this.repository.saveJob(job);

      await this.repository.recordOperationsAudit({
        audit_id: uuidv4(),
        correlation_id: approval.correlation_id,
        actor_id: params.operatorId,
        actor_role: 'ADMIN',
        action: 'LIVE_DISPATCH_EXCEPTION',
        object_type: 'DISTRIBUTION_JOB',
        object_id: job.distribution_id,
        before_state: null,
        after_state: {
          authorization_id: token.authorization_id,
          error: err.message,
          final_system_mode: 'SHADOW',
          final_kill_switch_state: true
        },
        reason: `Live dispatch threw exception: ${err.message}`,
        timestamp: new Date().toISOString()
      });

      return { state: 'LIVE_FAILED', error: err.message };
    } finally {
      // FINALLY-SAFE POST-ATTEMPT FREEZE:
      // After any physical attempt (success, failure, timeout, or uncaught exception),
      // lock distribution back to SHADOW and engage global kill switch immediately.
      if (!params.dryRun) {
        await DistributionSafetyGuard.freezeLiveDispatch();
      }
    }
  }
}
