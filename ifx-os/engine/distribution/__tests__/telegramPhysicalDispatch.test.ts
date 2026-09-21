/**
 * iFXTrades OS — Phase 10.2: Physical Telegram Dispatch Test Suite
 * Location: /ifx-os/engine/distribution/__tests__/telegramPhysicalDispatch.test.ts
 * 
 * Verifies real Telegram Bot API dispatch path, error categorization,
 * atomic First-Live-Dispatch latch, and finally-safe freeze behavior.
 * 
 * ZERO REAL NETWORK CALLS ARE MADE: Global fetch is strictly mocked in all tests.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import fs from 'fs';
import { DistributionSafetyGuard } from '../safety/distributionSafetyGuard';
import { FirstLiveDispatchLatch } from '../safety/firstLiveDispatchLatch';
import { DurableAuthorizationStore } from '../safety/durableAuthorizationStore';
import { TelegramProvider } from '../providers/telegramProvider';
import { LiveDispatchEngine } from '../../operations/liveDispatchEngine';
import { InMemoryDistributionRepository } from '../repository/distributionRepository';
import { ApprovalRecord } from '../../../contracts/approval';
import { DistributionJob } from '../../../contracts/distribution';

describe('Phase 10.2: Physical Telegram Dispatch & Safety Latch', () => {
  const testLatchPath = path.join(process.cwd(), 'ifx-os', 'state', `test_latch_${Date.now()}.json`);
  const testAuthPath = path.join(process.cwd(), 'ifx-os', 'state', `test_auth_phys_${Date.now()}.json`);
  let latch: FirstLiveDispatchLatch;
  let authStore: DurableAuthorizationStore;
  let repository: InMemoryDistributionRepository;
  let telegramProvider: TelegramProvider;
  let liveEngine: LiveDispatchEngine;

  let operatorId: string;
  let baseApproval: ApprovalRecord;
  let baseJob: DistributionJob;

  beforeEach(async () => {
    // Reset test latch
    latch = new FirstLiveDispatchLatch();
    await latch.resetForTesting();

    authStore = new DurableAuthorizationStore();
    await authStore.resetForTesting();

    // Reset Safety Guard and configure LIVE test mode
    DistributionSafetyGuard.resetConfig();
    DistributionSafetyGuard.setConfigOverride({
      mode: 'LIVE',
      globalKillSwitch: false,
      distributionEnabled: true,
      telegramEnabled: true,
      whatsappEnabled: true
    });

    repository = new InMemoryDistributionRepository();
    telegramProvider = new TelegramProvider({
      botToken: '123456789:ABCdefGHIjklMNOpqrsTUVwxyz',
      defaultChannelId: '@test_desk'
    });
    liveEngine = new LiveDispatchEngine(repository, telegramProvider, telegramProvider, latch, authStore);

    operatorId = uuidv4();
    const jobId = uuidv4();
    const approvalId = uuidv4();
    const eventId = uuidv4();

    baseJob = {
      distribution_id: jobId,
      distribution_key: 'test_dist_key',
      event_id: eventId,
      event_key: 'evt_fed_test',
      intelligence_id: uuidv4(),
      editorial_id: uuidv4(),
      variant_id: uuidv4(),
      channel: 'TELEGRAM',
      audience: {
        id: 'aud_tg_1',
        type: 'TELEGRAM_CHANNEL',
        name: 'Desk Broadcast',
        target_identifier: '@test_desk',
        consent_state: 'OPTED_IN',
        destination_verification: 'VERIFIED',
        is_active: true,
        quiet_hours_enabled: false,
        timezone: 'UTC'
      },
      priority: 'CRITICAL',
      status: 'APPROVED',
      eligibility: { is_eligible: true, reasons: [] },
      suppression_reason: null,
      message_hash: 'hash_test_1',
      rendered_payload: {
        channel: 'TELEGRAM',
        recipient_or_target: '@test_desk',
        text: 'FOMC Rate Decision: Holds at 5.25%-5.50%',
        formatted_text: '<b>FOMC Rate Decision</b>: Holds at 5.25%-5.50%',
        parse_mode: 'HTML',
        message_type: 'TEXT',
        source_links: ['https://federalreserve.gov'],
        disclaimer: 'Institutional research.',
        character_count: 50,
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
      correlation_id: 'corr_test_1',
      review_status: 'APPROVED',
      reviewer_id: operatorId,
      review_reason: 'Approved for test dispatch',
      review_notes: 'Looks good',
      lineage_hash: 'abc', reviewer_role: 'ADMIN', updated_at: new Date().toISOString(),
      lineage_manifest: {
        event_id: eventId,
        event_key: 'evt_hash_1',
        intelligence_id: baseJob.intelligence_id,
        editorial_id: baseJob.editorial_id,
        editorial_key: 'v1.0.0',
        variant_id: baseJob.variant_id,
        variant_key: 'v1.0.0',
        policy_version: 'v1.0.0',
        message_hash: 'payload_hash_1'
      },
      created_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 600000).toISOString(),
      audience: baseJob.audience
    };

    await repository.saveJob(baseJob);
    await repository.saveApproval(baseApproval);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    DistributionSafetyGuard.resetConfig();
    try {
      if (fs.existsSync(testLatchPath)) fs.unlinkSync(testLatchPath);
      if (fs.existsSync(`${testLatchPath}.lock`)) fs.unlinkSync(`${testLatchPath}.lock`);
      if (fs.existsSync(testAuthPath)) fs.unlinkSync(testAuthPath);
      if (fs.existsSync(`${testAuthPath}.lock`)) fs.unlinkSync(`${testAuthPath}.lock`);
    } catch {}
  });

  it('executes exactly one physical Telegram Bot API call on valid LIVE authorization', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (String(url).includes('/getMe')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ ok: true, result: { id: 12345, is_bot: true } })
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          result: {
            message_id: 987654
          }
        })
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const token = await liveEngine.generateAuthorization(baseApproval.approval_id, operatorId);
    expect(token).toBeDefined();

    const result = await liveEngine.executeLiveDispatch({
      approvalId: baseApproval.approval_id,
      dispatchAuthorizationId: token.authorization_id,
      expectedChannel: 'TELEGRAM',
      expectedDestination: '@test_desk',
      expectedContentVersion: 'v1.0.0',
      operatorId
    });

    expect(result.state).toBe('LIVE_SUCCESS');
    expect(result.attempt?.provider_status).toBe('SENT');
    expect(result.attempt?.provider_request_id).toBe('987654');

    const sendCalls = fetchMock.mock.calls.filter(c => String(c[0]).includes('/sendMessage'));
    expect(sendCalls).toHaveLength(1);

    // Verify request format matches Bot API requirements
    const [callUrl, callInit] = sendCalls[0];
    expect(callUrl).toContain('https://api.telegram.org/bot123456789:ABCdefGHIjklMNOpqrsTUVwxyz/sendMessage');
    const parsedBody = JSON.parse(callInit.body);
    expect(parsedBody.chat_id).toBe('@test_desk');
    expect(parsedBody.text).toContain('<b>FOMC Rate Decision</b>');
    expect(parsedBody.parse_mode).toBe('HTML');

    // Verify latch is now CONSUMED
    expect(await latch.getState()).toBe('CONSUMED');

    // Verify system FROZE immediately after the attempt
    expect(await DistributionSafetyGuard.getExecutionMode()).toBe('SHADOW');
    expect(await DistributionSafetyGuard.isGlobalKillSwitchActive()).toBe(true);
  });

  it('prevents replay attacks using the same authorization token (0 second network calls)', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (String(url).includes('/getMe')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ ok: true, result: { id: 12345, is_bot: true } })
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({ ok: true, result: { message_id: 111 } })
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const token = await liveEngine.generateAuthorization(baseApproval.approval_id, operatorId);

    // First execution succeeds
    const firstResult = await liveEngine.executeLiveDispatch({
      approvalId: baseApproval.approval_id,
      dispatchAuthorizationId: token.authorization_id,
      expectedChannel: 'TELEGRAM',
      expectedDestination: '@test_desk',
      expectedContentVersion: 'v1.0.0',
      operatorId
    });
    expect(firstResult.state).toBe('LIVE_SUCCESS');
    const firstSendCalls = fetchMock.mock.calls.filter(c => String(c[0]).includes('/sendMessage'));
    expect(firstSendCalls).toHaveLength(1);

    // Reset safety guard to LIVE to specifically test token replay block
    DistributionSafetyGuard.setConfigOverride({
      mode: 'LIVE',
      globalKillSwitch: false,
      distributionEnabled: true,
      telegramEnabled: true
    });

    // Attempt second execution with same token
    const secondResult = await liveEngine.executeLiveDispatch({
      approvalId: baseApproval.approval_id,
      dispatchAuthorizationId: token.authorization_id,
      expectedChannel: 'TELEGRAM',
      expectedDestination: '@test_desk',
      expectedContentVersion: 'v1.0.0',
      operatorId
    });

    expect(secondResult.state).toBe('LIVE_BLOCKED');
    expect(secondResult.error).toContain('already consumed');
    const totalSendCalls = fetchMock.mock.calls.filter(c => String(c[0]).includes('/sendMessage'));
    expect(totalSendCalls).toHaveLength(1); // 0 second network calls
  });

  it('hard-blocks execution when FirstLiveDispatchLatch is already CONSUMED (0 network calls)', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({ ok: true, result: { id: 12345, is_bot: true } })
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    // Generate token while latch is ARMED
    const token = await liveEngine.generateAuthorization(baseApproval.approval_id, operatorId);

    // Manually consume latch (e.g. from prior process run)
    await latch.consume();
    expect(await latch.getState()).toBe('CONSUMED');

    const result = await liveEngine.executeLiveDispatch({
      approvalId: baseApproval.approval_id,
      dispatchAuthorizationId: token.authorization_id,
      expectedChannel: 'TELEGRAM',
      expectedDestination: '@test_desk',
      expectedContentVersion: 'v1.0.0',
      operatorId
    });

    expect(result.state).toBe('LIVE_BLOCKED');
    expect(result.error).toContain('First physical live dispatch latch has already been CONSUMED');
    const sendCalls = fetchMock.mock.calls.filter(c => String(c[0]).includes('/sendMessage'));
    expect(sendCalls).toHaveLength(0);
  });

  it('blocks dispatch when Global Kill Switch is ACTIVE (0 network calls)', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({ ok: true, result: { id: 12345, is_bot: true } })
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const token = await liveEngine.generateAuthorization(baseApproval.approval_id, operatorId);

    // Re-engage kill switch
    DistributionSafetyGuard.setConfigOverride({
      mode: 'LIVE',
      globalKillSwitch: true,
      distributionEnabled: true,
      telegramEnabled: true
    });

    const result = await liveEngine.executeLiveDispatch({
      approvalId: baseApproval.approval_id,
      dispatchAuthorizationId: token.authorization_id,
      expectedChannel: 'TELEGRAM',
      expectedDestination: '@test_desk',
      expectedContentVersion: 'v1.0.0',
      operatorId
    });

    expect(result.state).toBe('LIVE_BLOCKED');
    expect(result.error).toContain('Kill switch');
    const sendCalls = fetchMock.mock.calls.filter(c => String(c[0]).includes('/sendMessage'));
    expect(sendCalls).toHaveLength(0);
  });

  it('blocks dispatch on destination mismatch (0 network calls)', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({ ok: true, result: { id: 12345, is_bot: true } })
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const token = await liveEngine.generateAuthorization(baseApproval.approval_id, operatorId);

    const result = await liveEngine.executeLiveDispatch({
      approvalId: baseApproval.approval_id,
      dispatchAuthorizationId: token.authorization_id,
      expectedChannel: 'TELEGRAM',
      expectedDestination: '@fraudulent_channel',
      expectedContentVersion: 'v1.0.0',
      operatorId
    });

    expect(result.state).toBe('LIVE_BLOCKED');
    expect(result.error).toContain('Destination mismatch');
    const sendCalls = fetchMock.mock.calls.filter(c => String(c[0]).includes('/sendMessage'));
    expect(sendCalls).toHaveLength(0);
  });

  it('blocks dispatch on content-version mismatch (0 network calls)', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({ ok: true, result: { id: 12345, is_bot: true } })
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const token = await liveEngine.generateAuthorization(baseApproval.approval_id, operatorId);

    const result = await liveEngine.executeLiveDispatch({
      approvalId: baseApproval.approval_id,
      dispatchAuthorizationId: token.authorization_id,
      expectedChannel: 'TELEGRAM',
      expectedDestination: '@test_desk',
      expectedContentVersion: 'v2.0.0-unapproved',
      operatorId
    });

    expect(result.state).toBe('LIVE_BLOCKED');
    expect(result.error).toContain('Content version mismatch');
    const sendCalls = fetchMock.mock.calls.filter(c => String(c[0]).includes('/sendMessage'));
    expect(sendCalls).toHaveLength(0);
  });

  it('blocks dispatch on unverified destination or non-OPTED_IN consent (0 network calls)', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({ ok: true, result: { id: 12345, is_bot: true } })
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const token = await liveEngine.generateAuthorization(baseApproval.approval_id, operatorId);

    // Modify audience consent to OPTED_OUT
    baseJob.audience.consent_state = 'OPTED_OUT';
    await repository.saveJob(baseJob);

    const result = await liveEngine.executeLiveDispatch({
      approvalId: baseApproval.approval_id,
      dispatchAuthorizationId: token.authorization_id,
      expectedChannel: 'TELEGRAM',
      expectedDestination: '@test_desk',
      expectedContentVersion: 'v1.0.0',
      operatorId
    });

    expect(result.state).toBe('LIVE_BLOCKED');
    expect(result.error).toContain('Consent');
    const sendCalls = fetchMock.mock.calls.filter(c => String(c[0]).includes('/sendMessage'));
    expect(sendCalls).toHaveLength(0);
  });

  it('blocks dispatch when authorization token has expired (0 network calls)', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({ ok: true, result: { id: 12345, is_bot: true } })
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const token = await liveEngine.generateAuthorization(baseApproval.approval_id, operatorId);
    token.expires_at = new Date(Date.now() - 1000).toISOString(); // Expired
    await authStore.saveToken(token);

    const result = await liveEngine.executeLiveDispatch({
      approvalId: baseApproval.approval_id,
      dispatchAuthorizationId: token.authorization_id,
      expectedChannel: 'TELEGRAM',
      expectedDestination: '@test_desk',
      expectedContentVersion: 'v1.0.0',
      operatorId
    });

    expect(result.state).toBe('LIVE_BLOCKED');
    expect(result.error).toContain('expired');
    const sendCalls = fetchMock.mock.calls.filter(c => String(c[0]).includes('/sendMessage'));
    expect(sendCalls).toHaveLength(0);
  });

  it('maps Telegram HTTP 401 Unauthorized to FAILED with category AUTHENTICATION', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (String(url).includes('/getMe')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ ok: true, result: { id: 12345, is_bot: true } })
        });
      }
      return Promise.resolve({
        ok: false,
        status: 401,
        statusText: 'Unauthorized',
        json: async () => ({ ok: false, error_code: 401, description: 'Unauthorized' })
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const token = await liveEngine.generateAuthorization(baseApproval.approval_id, operatorId);

    const result = await liveEngine.executeLiveDispatch({
      approvalId: baseApproval.approval_id,
      dispatchAuthorizationId: token.authorization_id,
      expectedChannel: 'TELEGRAM',
      expectedDestination: '@test_desk',
      expectedContentVersion: 'v1.0.0',
      operatorId
    });

    expect(result.state).toBe('LIVE_FAILED');
    expect(result.attempt?.provider_status).toBe('FAILED');
    expect(result.attempt?.error_category).toBe('AUTHENTICATION');
    expect(result.attempt?.error_message).toContain('Unauthorized');

    // Even on error, freeze is engaged
    expect(await DistributionSafetyGuard.getExecutionMode()).toBe('SHADOW');
    expect(await DistributionSafetyGuard.isGlobalKillSwitchActive()).toBe(true);
  });

  it('maps Telegram dispatch timeout to RECONCILIATION_REQUIRED and forbids automatic retry', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (String(url).includes('/getMe')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ ok: true, result: { id: 12345, is_bot: true } })
        });
      }
      const error: any = new Error('The operation was aborted');
      error.name = 'AbortError';
      return Promise.reject(error);
    });
    vi.stubGlobal('fetch', fetchMock);

    const token = await liveEngine.generateAuthorization(baseApproval.approval_id, operatorId);

    const result = await liveEngine.executeLiveDispatch({
      approvalId: baseApproval.approval_id,
      dispatchAuthorizationId: token.authorization_id,
      expectedChannel: 'TELEGRAM',
      expectedDestination: '@test_desk',
      expectedContentVersion: 'v1.0.0',
      operatorId
    });

    expect(result.state).toBe('RECONCILIATION_REQUIRED');
    expect(result.attempt?.provider_status).toBe('RECONCILIATION_REQUIRED');
    expect(result.attempt?.error_category).toBe('TIMEOUT');
    expect(result.attempt?.error_message).toContain('timed out after 5000ms');

    // Verify latch is CONSUMED so no retry occurs
    expect(await latch.getState()).toBe('CONSUMED');
    expect(await DistributionSafetyGuard.getExecutionMode()).toBe('SHADOW');
    expect(await DistributionSafetyGuard.isGlobalKillSwitchActive()).toBe(true);
  });

  it('records complete audit log and lineage with zero secrets on live execution', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (String(url).includes('/getMe')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ ok: true, result: { id: 12345, is_bot: true } })
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({ ok: true, result: { message_id: 555666 } })
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const token = await liveEngine.generateAuthorization(baseApproval.approval_id, operatorId);

    await liveEngine.executeLiveDispatch({
      approvalId: baseApproval.approval_id,
      dispatchAuthorizationId: token.authorization_id,
      expectedChannel: 'TELEGRAM',
      expectedDestination: '@test_desk',
      expectedContentVersion: 'v1.0.0',
      operatorId
    });

    const audits = await repository.listOperationsAudits();
    expect(audits.length).toBeGreaterThanOrEqual(2);

    const liveAudit = audits.find(a => a.action === 'LIVE_DISPATCH_SUCCESS');
    expect(liveAudit).toBeDefined();
    expect(liveAudit?.actor_id).toBe(operatorId);
    expect(liveAudit?.after_state.latch_state).toBe('CONSUMED');
    expect(liveAudit?.after_state.final_system_mode).toBe('SHADOW');
    expect(liveAudit?.after_state.final_kill_switch_state).toBe(true);
    expect(liveAudit?.after_state.provider_request_id).toBe('555666');

    // Verify zero secrets logged
    const serializedAudit = JSON.stringify(liveAudit);
    expect(serializedAudit).not.toContain('123456789:ABCdefGHIjklMNOpqrsTUVwxyz');
  });

  it('proves durable authorization survives process restart by reloading from persistent store', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (String(url).includes('/getMe')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ ok: true, result: { id: 12345, is_bot: true } })
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({ ok: true, result: { message_id: 112233 } })
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    // 1. Issue token on original engine
    const token = await liveEngine.generateAuthorization(baseApproval.approval_id, operatorId);
    expect(token).toBeDefined();

    // 2. Simulate worker/process crash and restart: create fresh store and engine reading same persistent file
    const restartedAuthStore = new DurableAuthorizationStore();
    const restartedEngine = new LiveDispatchEngine(repository, telegramProvider, telegramProvider, latch, restartedAuthStore);

    // 3. Execute dispatch with the restarted engine
    const result = await restartedEngine.executeLiveDispatch({
      approvalId: baseApproval.approval_id,
      dispatchAuthorizationId: token.authorization_id,
      expectedChannel: 'TELEGRAM',
      expectedDestination: '@test_desk',
      expectedContentVersion: 'v1.0.0',
      operatorId
    });

    expect(result.state).toBe('LIVE_SUCCESS');
    expect(result.attempt?.provider_status).toBe('SENT');
    expect(result.attempt?.provider_request_id).toBe('112233');
  });

  it('proves concurrent execution with same authorization results in exactly ONE winner and blocks second execution', async () => {
    let sendCalls = 0;
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (String(url).includes('/getMe')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ ok: true, result: { id: 12345, is_bot: true } })
        });
      }
      if (String(url).includes('/sendMessage')) {
        sendCalls++;
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ ok: true, result: { message_id: 445566 } })
        });
      }
      return Promise.resolve({ ok: true, status: 200, json: async () => ({}) });
    });
    vi.stubGlobal('fetch', fetchMock);

    const token = await liveEngine.generateAuthorization(baseApproval.approval_id, operatorId);

    // Two parallel workers attempting to consume the exact same authorization token
    const worker1 = liveEngine.executeLiveDispatch({
      approvalId: baseApproval.approval_id,
      dispatchAuthorizationId: token.authorization_id,
      expectedChannel: 'TELEGRAM',
      expectedDestination: '@test_desk',
      expectedContentVersion: 'v1.0.0',
      operatorId
    });

    const worker2 = liveEngine.executeLiveDispatch({
      approvalId: baseApproval.approval_id,
      dispatchAuthorizationId: token.authorization_id,
      expectedChannel: 'TELEGRAM',
      expectedDestination: '@test_desk',
      expectedContentVersion: 'v1.0.0',
      operatorId
    });

    const [res1, res2] = await Promise.all([worker1, worker2]);

    const states = [res1.state, res2.state];
    expect(states).toContain('LIVE_SUCCESS');
    expect(states).toContain('LIVE_BLOCKED');

    // Exactly one physical HTTP send executed
    expect(sendCalls).toBe(1);
  });

  it('proves post-dispatch freeze persists across processes and blocks subsequent live dispatch attempts', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (String(url).includes('/getMe')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ ok: true, result: { id: 12345, is_bot: true } })
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({ ok: true, result: { message_id: 778899 } })
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const token = await liveEngine.generateAuthorization(baseApproval.approval_id, operatorId);
    const result = await liveEngine.executeLiveDispatch({
      approvalId: baseApproval.approval_id,
      dispatchAuthorizationId: token.authorization_id,
      expectedChannel: 'TELEGRAM',
      expectedDestination: '@test_desk',
      expectedContentVersion: 'v1.0.0',
      operatorId
    });

    expect(result.state).toBe('LIVE_SUCCESS');

    // Clear runtime in-memory overrides to simulate a completely new process starting up
    DistributionSafetyGuard.setConfigOverride(null);

    // The persistent freeze state must report SHADOW and kill switch ACTIVE
    expect(await DistributionSafetyGuard.getExecutionMode()).toBe('SHADOW');
    expect(await DistributionSafetyGuard.isGlobalKillSwitchActive()).toBe(true);
  });
});
