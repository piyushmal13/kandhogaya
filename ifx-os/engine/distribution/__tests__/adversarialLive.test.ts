import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { DistributionSafetyGuard } from '../safety/distributionSafetyGuard';
import { LiveDispatchEngine, LiveDispatchParams } from '../../operations/liveDispatchEngine';
import { DistributionRepository, InMemoryDistributionRepository } from '../repository/distributionRepository';
import { ChannelProvider, ProviderHealthReport } from '../providers/channelProvider';
import { DispatchAuthorizationToken, DistributionJob, NormalizedDistributionPayload, DispatchAttempt } from '../../../contracts/distribution';
import { ApprovalRecord } from '../../../contracts/approval';

import path from 'path';
import fs from 'fs';
import { FirstLiveDispatchLatch } from '../safety/firstLiveDispatchLatch';
import { DurableAuthorizationStore } from '../safety/durableAuthorizationStore';

// Mock Provider
class MockLiveProvider implements ChannelProvider {
  channel: 'TELEGRAM' | 'WHATSAPP' = 'TELEGRAM';
  providerName = 'Mock Live Provider';
  sendCount = 0;
  shouldBeHealthy = true;

  async validateConfiguration() { return { valid: true, errors: [] }; }
  async previewMessage() { return {} as any; }
  
  async sendMessage(payload: NormalizedDistributionPayload, token: DispatchAuthorizationToken): Promise<DispatchAttempt> {
    DistributionSafetyGuard.assertDispatchAllowed(this.channel, token);
    this.sendCount++;
    return {
      attempt_id: uuidv4(),
      distribution_id: uuidv4(),
      channel: this.channel,
      mode: 'LIVE',
      timestamp: new Date().toISOString(),
      provider_status: 'SENT',
      provider_request_id: 'test_live',
      simulated_latency_ms: 10,
      error_message: null,
      payload_snapshot: {}
    };
  }
  
  async simulateSend() { return {} as any; }
  
  async healthCheck(): Promise<ProviderHealthReport> {
    return {
      healthy: this.shouldBeHealthy,
      channel: this.channel,
      provider_name: 'Mock',
      latency_ms: 10,
      mode: 'LIVE'
    };
  }
}

describe('Phase 10: Adversarial Live Dispatch Restrictions', () => {
  let repository: DistributionRepository;
  let telegramProvider: MockLiveProvider;
  let whatsAppProvider: MockLiveProvider;
  let liveEngine: LiveDispatchEngine;
  let testLatch: FirstLiveDispatchLatch;
  let testAuthStore: DurableAuthorizationStore;
  const testLatchPath = path.join(process.cwd(), 'ifx-os', 'state', 'test_latch_adv.json');
  const testAuthPath = path.join(process.cwd(), 'ifx-os', 'state', 'test_auth_adv.json');
  let baseJob: DistributionJob;
  let baseApproval: ApprovalRecord;
  let operatorId: string;

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-15T12:00:00Z'));
    
    testLatch = new FirstLiveDispatchLatch(testLatchPath);
    await testLatch.resetForTesting();

    testAuthStore = new DurableAuthorizationStore(testAuthPath);
    await testAuthStore.resetForTesting();

    DistributionSafetyGuard.resetConfig();
    DistributionSafetyGuard.setConfigOverride({
      mode: 'LIVE',
      globalKillSwitch: false, // Default off for these tests
      distributionEnabled: true,
      telegramEnabled: true,
      whatsappEnabled: true
    });

    repository = new InMemoryDistributionRepository();
    telegramProvider = new MockLiveProvider();
    whatsAppProvider = new MockLiveProvider();
    liveEngine = new LiveDispatchEngine(repository, telegramProvider, whatsAppProvider, testLatch, testAuthStore);

    operatorId = uuidv4();
    const jobId = uuidv4();
    const approvalId = uuidv4();
    const eventId = uuidv4();

    baseJob = {
      distribution_id: jobId,
      distribution_key: 'test_key',
      event_id: eventId,
      event_key: 'event_v1',
      intelligence_id: uuidv4(),
      editorial_id: uuidv4(),
      variant_id: uuidv4(),
      channel: 'TELEGRAM',
      audience: {
        id: 'aud_1',
        type: 'TELEGRAM_CHANNEL',
        name: 'Test',
        target_identifier: '@test',
        consent_state: 'OPTED_IN',
        destination_verification: 'VERIFIED',
        is_active: true,
        quiet_hours_enabled: false,
        timezone: 'UTC'
      },
      priority: 'NORMAL',
      status: 'APPROVED',
      eligibility: { is_eligible: true, reasons: [] },
      suppression_reason: null,
      message_hash: 'hash1',
      rendered_payload: {
        channel: 'TELEGRAM',
        recipient_or_target: '@test',
        text: 'Test',
        formatted_text: 'Test',
        parse_mode: 'HTML',
        message_type: 'TEXT',
        source_links: [],
        disclaimer: 'test',
        character_count: 4,
        disable_notification: false
      },
      provider_simulation: null,
      policy_version: 'v1.0.0',
      created_at: new Date().toISOString(),
      shadowed_at: null,
      updated_at: new Date().toISOString()
    };

    baseApproval = {
      approval_id: approvalId,
      distribution_id: jobId,
      event_id: eventId,
      editorial_id: baseJob.editorial_id,
      variant_id: baseJob.variant_id,
      channel: 'TELEGRAM',
      audience: baseJob.audience,
      review_status: 'APPROVED',
      reviewer_id: uuidv4(),
      reviewer_role: 'ADMIN',
      review_reason: 'OK',
      review_notes: '',
      lineage_manifest: {
        event_id: eventId,
        event_key: 'event_v1',
        intelligence_id: baseJob.intelligence_id,
        editorial_id: baseJob.editorial_id,
        editorial_key: 'ed_v1',
        variant_id: baseJob.variant_id,
        variant_key: 'var_v1',
        policy_version: 'v1.0',
        message_hash: 'hash1'
      },
      lineage_hash: 'lh1',
      correlation_id: 'corr1',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 86400000).toISOString()
    };

    await repository.saveJob(baseJob);
    await repository.saveApproval(baseApproval);
  });

  afterEach(async () => {
    vi.useRealTimers();
    if (fs.existsSync(testLatchPath)) {
      try {
        fs.unlinkSync(testLatchPath);
      } catch {}
    }
    if (fs.existsSync(testAuthPath)) {
      try {
        fs.unlinkSync(testAuthPath);
      } catch {}
    }
    if (fs.existsSync(`${testAuthPath}.lock`)) {
      try {
        fs.unlinkSync(`${testAuthPath}.lock`);
      } catch {}
    }
  });

  it('proves valid authorization with kill switch ACTIVE results in ZERO provider calls', async () => {
    const token = await liveEngine.generateAuthorization(baseApproval.approval_id, operatorId);
    
    // Arm Kill Switch mid-flight
    DistributionSafetyGuard.setConfigOverride({
      mode: 'LIVE',
      globalKillSwitch: true, // ACTIVE
      distributionEnabled: true,
      telegramEnabled: true,
      whatsappEnabled: true
    });

    const params: LiveDispatchParams = {
      approvalId: baseApproval.approval_id,
      dispatchAuthorizationId: token.authorization_id,
      expectedChannel: 'TELEGRAM',
      expectedDestination: '@test',
      expectedContentVersion: 'ed_v1',
      operatorId: operatorId
    };

    const res = await liveEngine.executeLiveDispatch(params);
    expect(res.state).toBe('LIVE_BLOCKED');
    expect(res.error).toContain('Final safety check blocked execution');
    expect(telegramProvider.sendCount).toBe(0);
  });

  it('proves valid approval but absent authorization results in ZERO provider calls', async () => {
    // Manually bypass engine to try provider directly (adversarial)
    let caught = false;
    try {
      await telegramProvider.sendMessage(baseJob.rendered_payload, undefined as any);
    } catch (e: any) {
      caught = true;
      expect(e.code).toBe('MISSING_AUTHORIZATION_TOKEN');
    }
    expect(caught).toBe(true);
    expect(telegramProvider.sendCount).toBe(0);
  });

  it('proves valid authorization + content version changed results in ZERO calls', async () => {
    const token = await liveEngine.generateAuthorization(baseApproval.approval_id, operatorId);
    
    // Simulate sneaky content edit after token issue
    const modifiedApproval = { ...baseApproval };
    modifiedApproval.lineage_manifest.editorial_key = 'ed_v2_hacked';
    await repository.saveApproval(modifiedApproval);

    const params: LiveDispatchParams = {
      approvalId: baseApproval.approval_id,
      dispatchAuthorizationId: token.authorization_id,
      expectedChannel: 'TELEGRAM',
      expectedDestination: '@test',
      expectedContentVersion: 'ed_v1', // What operator expects
      operatorId: operatorId
    };

    const res = await liveEngine.executeLiveDispatch(params);
    expect(res.state).toBe('LIVE_BLOCKED');
    expect(res.error).toContain('Content version mismatch');
    expect(telegramProvider.sendCount).toBe(0);
  });

  it('proves valid authorization + destination changed results in ZERO calls', async () => {
    const token = await liveEngine.generateAuthorization(baseApproval.approval_id, operatorId);
    
    // Attempt to hijack destination in execution params
    const params: LiveDispatchParams = {
      approvalId: baseApproval.approval_id,
      dispatchAuthorizationId: token.authorization_id,
      expectedChannel: 'TELEGRAM',
      expectedDestination: '@hacked_channel', // Operator trying to send elsewhere
      expectedContentVersion: 'ed_v1',
      operatorId: operatorId
    };

    const res = await liveEngine.executeLiveDispatch(params);
    expect(res.state).toBe('LIVE_BLOCKED');
    expect(res.error).toContain('Destination mismatch');
    expect(telegramProvider.sendCount).toBe(0);
  });

  it('proves first dispatch succeeds then second use of same authorization results in ZERO second calls', async () => {
    const token = await liveEngine.generateAuthorization(baseApproval.approval_id, operatorId);
    
    const params: LiveDispatchParams = {
      approvalId: baseApproval.approval_id,
      dispatchAuthorizationId: token.authorization_id,
      expectedChannel: 'TELEGRAM',
      expectedDestination: '@test',
      expectedContentVersion: 'ed_v1',
      operatorId: operatorId
    };

    const firstRes = await liveEngine.executeLiveDispatch(params);
    if (firstRes.state !== 'LIVE_SUCCESS') {
      console.log('Failed:', firstRes.error);
    }
    expect(firstRes.state).toBe('LIVE_SUCCESS');
    expect(telegramProvider.sendCount).toBe(1);

    const secondRes = await liveEngine.executeLiveDispatch(params);
    expect(secondRes.state).toBe('LIVE_BLOCKED');
    expect(secondRes.error).toContain('already consumed');
    expect(telegramProvider.sendCount).toBe(1); // STILL 1!
  });
});
