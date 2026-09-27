import { describe, it, expect, vi, beforeEach } from 'vitest';
import { handleDistributionJob } from '../distributionJobHandler';
import { DistributionOrchestrator } from '../distributionOrchestrator';
import { ApprovalEngine } from '../../operations/approvalEngine';
import { IfxEvent } from '../../../contracts/events';
import { ChannelVariant } from '../../../contracts/editorial';
import { Audience } from '../../../contracts/distribution';

vi.mock('../distributionOrchestrator');
vi.mock('../../operations/approvalEngine');

describe('distributionJobHandler (Phase 11 Durable Execution)', () => {
  const mockEvent: IfxEvent = {
    id: 'evt-101',
    event_key: 'evt_test_key',
    headline: 'US CPI Release Tests',
    summary: 'Testing summary',
    event_type: 'cpi',
    category: 'macro',
    country: 'US',
    currency: 'USD',
    currencies: ['USD'],
    asset: 'fx',
    assets: ['fx'],
    instrument: 'EURUSD',
    instruments: ['EURUSD'],
    published_at: new Date().toISOString(),
    detected_at: new Date().toISOString(),
    facts: [],
    impact_score: 8.5,
    confidence_score: 0.95,
    content_status: 'ready',
    processing_status: 'verified',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  const mockVariant: ChannelVariant = {
    variant_id: '11111111-1111-1111-1111-111111111111',
    editorial_id: '22222222-2222-2222-2222-222222222222',
    editorial_key: 'edt_key',
    channel: 'TELEGRAM',
    variant_key: 'tg_breaking',
    headline: 'Breaking Telegram Headline',
    body: 'Telegram body text exceeding twenty characters for validity.',
    disclaimer: 'Institutional macro research disclaimer here.',
    character_count: 50,
    word_count: 8,
    variant_status: 'APPROVED',
    key_facts: [],
    scenarios: [],
    sources: []
  };

  const mockAudience: Audience = {
    id: 'aud-101',
    name: 'Main Telegram Channel',
    type: 'TELEGRAM_CHANNEL',
    target_identifier: '@testchannel',
    consent_state: 'OPTED_IN',
    destination_verification: 'VERIFIED',
    is_active: true,
    quiet_hours_enabled: false,
    timezone: 'UTC'
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('validates payload and throws on missing event', async () => {
    const invalidJob = {
      job_id: 'j-err-1',
      job_type: 'DISTRIBUTION_JOB',
      idempotency_key: 'idem-1',
      status: 'CLAIMED' as const,
      priority: 100,
      payload: { variant: mockVariant, audience: mockAudience, correlationId: 'c-1' },
      scheduled_at: new Date().toISOString(),
      available_at: new Date().toISOString(),
      claimed_at: new Date().toISOString(),
      lease_expires_at: null,
      lease_token: 'fake',
      attempt_count: 1,
      max_attempts: 3,
      last_error: null,
      entity_id: null,
      entity_version: null
    };

    await expect(handleDistributionJob(invalidJob)).rejects.toThrow(
      'DISTRIBUTION_JOB payload missing or malformed "event"'
    );
  });

  it('validates payload and throws on missing correlationId', async () => {
    const invalidJob = {
      job_id: 'j-err-2',
      job_type: 'DISTRIBUTION_JOB',
      idempotency_key: 'idem-2',
      status: 'CLAIMED' as const,
      priority: 100,
      payload: { event: mockEvent, variant: mockVariant, audience: mockAudience },
      scheduled_at: new Date().toISOString(),
      available_at: new Date().toISOString(),
      claimed_at: new Date().toISOString(),
      lease_expires_at: null,
      lease_token: 'fake',
      attempt_count: 1,
      max_attempts: 3,
      last_error: null,
      entity_id: null,
      entity_version: null
    };

    await expect(handleDistributionJob(invalidJob)).rejects.toThrow(
      'DISTRIBUTION_JOB payload missing "correlationId"'
    );
  });

  it('validates channel compatibility and throws on unsupported channel', async () => {
    const invalidJob = {
      job_id: 'j-err-3',
      job_type: 'DISTRIBUTION_JOB',
      idempotency_key: 'idem-3',
      status: 'CLAIMED' as const,
      priority: 100,
      payload: {
        event: mockEvent,
        variant: { ...mockVariant, channel: 'DISCORD' as any },
        audience: mockAudience,
        correlationId: 'c-1'
      },
      scheduled_at: new Date().toISOString(),
      available_at: new Date().toISOString(),
      claimed_at: new Date().toISOString(),
      lease_expires_at: null,
      lease_token: 'fake',
      attempt_count: 1,
      max_attempts: 3,
      last_error: null,
      entity_id: null,
      entity_version: null
    };

    await expect(handleDistributionJob(invalidJob)).rejects.toThrow(
      'variant.channel must be TELEGRAM or WHATSAPP'
    );
  });

  it('successfully processes variant and creates approval record when required', async () => {
    const validJob = {
      job_id: 'j-ok-1',
      job_type: 'DISTRIBUTION_JOB',
      idempotency_key: 'idem-ok-1',
      status: 'CLAIMED' as const,
      priority: 100,
      payload: {
        event: mockEvent,
        variant: mockVariant,
        audience: mockAudience,
        correlationId: 'corr-xyz'
      },
      scheduled_at: new Date().toISOString(),
      available_at: new Date().toISOString(),
      claimed_at: new Date().toISOString(),
      lease_expires_at: null,
      lease_token: 'fake',
      attempt_count: 1,
      max_attempts: 3,
      last_error: null,
      entity_id: mockEvent.id,
      entity_version: null
    };

    const mockDistributionJob = {
      distribution_id: 'dist-job-999',
      channel: 'TELEGRAM',
      status: 'SHADOW_VERIFIED'
    };

    const mockRepo = {
      saveApproval: vi.fn().mockResolvedValue({ approval_id: 'app-999' })
    };

    vi.spyOn(DistributionOrchestrator.prototype, 'processVariant').mockResolvedValueOnce(mockDistributionJob as any);
    vi.spyOn(DistributionOrchestrator.prototype, 'getRepository').mockReturnValue(mockRepo as any);
    vi.spyOn(ApprovalEngine, 'isApprovalRequired').mockReturnValue(true);
    vi.spyOn(ApprovalEngine, 'buildManifest').mockReturnValue({ manifest_id: 'm-1' } as any);
    vi.spyOn(ApprovalEngine, 'createApprovalRecord').mockReturnValue({
      approval_id: 'app-999',
      distribution_id: 'dist-job-999',
      channel: 'TELEGRAM',
      review_status: 'PENDING_REVIEW'
    } as any);

    const result = await handleDistributionJob(validJob);

    expect(result).toBe(mockDistributionJob);
    expect(DistributionOrchestrator.prototype.processVariant).toHaveBeenCalledWith(
      mockEvent,
      mockVariant,
      mockAudience
    );
    expect(ApprovalEngine.isApprovalRequired).toHaveBeenCalledWith(mockDistributionJob, mockEvent);
    expect(mockRepo.saveApproval).toHaveBeenCalled();
  });
});
