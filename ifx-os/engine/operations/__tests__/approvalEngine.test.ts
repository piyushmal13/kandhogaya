/**
 * iFXTrades OS — Approval Policy Engine & Immutability Unit Tests
 * Location: /ifx-os/engine/operations/__tests__/approvalEngine.test.ts
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { ApprovalEngine, ApprovalPolicyViolationError } from '../approvalEngine';
import { DistributionJob } from '../../../contracts/distribution';
import { IfxEvent } from '../../../contracts/events';
import { ChannelVariant } from '../../../contracts/editorial';
import { DistributionSafetyGuard } from '../../distribution/safety/distributionSafetyGuard';

describe('ApprovalEngine Suite (Phase 9)', () => {
  let sampleEvent: IfxEvent;
  let sampleJob: DistributionJob;
  let sampleVariant: ChannelVariant;

  beforeEach(() => {
    DistributionSafetyGuard.resetConfig();

    sampleEvent = {
      id: uuidv4(),
      event_key: 'evt_test_cpi_2026',
      headline: 'US CPI Advances 0.4% in August',
      summary: 'Inflation numbers exceed consensus forecasts.',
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
      facts: [
        { metric: 'CPI MoM', actual: 0.4, forecast: 0.3, previous: 0.2, unit: '%', timestamp: new Date().toISOString() }
      ],
      impact_score: 9.0,
      confidence_score: 0.98,
      content_status: 'ready',
      processing_status: 'verified',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    sampleJob = {
      distribution_id: uuidv4(),
      distribution_key: 'dist_key_123',
      event_id: sampleEvent.id,
      event_key: sampleEvent.event_key,
      intelligence_id: uuidv4(),
      editorial_id: uuidv4(),
      variant_id: uuidv4(),
      channel: 'TELEGRAM',
      audience: {
        id: 'AUD-TG',
        type: 'TELEGRAM_CHANNEL',
        name: 'iFXTrades Macro Desk',
        target_identifier: '@ifxtrades_desk',
        consent_state: 'OPTED_IN',
        destination_verification: 'VERIFIED',
        is_active: true,
        quiet_hours_enabled: false,
        timezone: 'UTC'
      },
      priority: 'CRITICAL',
      status: 'SHADOWED',
      eligibility: { is_eligible: true, reasons: ['Passed all policy filters'] },
      suppression_reason: null,
      message_hash: 'hash_abc_123',
      rendered_payload: {
        channel: 'TELEGRAM',
        recipient_or_target: '@ifxtrades_desk',
        text: 'Headline and body',
        formatted_text: '<b>Headline</b>\n\nBody text with details',
        parse_mode: 'HTML',
        message_type: 'TEXT',
        source_links: ['https://bls.gov'],
        disclaimer: 'Institutional research.',
        character_count: 50,
        disable_notification: false
      },
      provider_simulation: null,
      policy_version: 'v1.0.0',
      created_at: new Date().toISOString(),
      shadowed_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    sampleVariant = {
      variant_id: sampleJob.variant_id,
      editorial_id: sampleJob.editorial_id,
      editorial_key: 'edt_test_123',
      variant_key: 'var_tg_test_123',
      channel: 'TELEGRAM',
      headline: sampleEvent.headline,
      body: sampleEvent.summary,
      disclaimer: 'Institutional research.',
      character_count: 100,
      word_count: 15,
      variant_status: 'APPROVED',
      key_facts: [],
      scenarios: [],
      sources: []
    };
  });

  it('determines that all external distribution candidates require human approval', () => {
    const requiresTg = ApprovalEngine.isApprovalRequired(sampleJob, sampleEvent);
    expect(requiresTg).toBe(true);

    const waJob = { ...sampleJob, channel: 'WHATSAPP' as const };
    const requiresWa = ApprovalEngine.isApprovalRequired(waJob, sampleEvent);
    expect(requiresWa).toBe(true);
  });

  it('creates an approval record with cryptographic lineage hash', () => {
    const manifest = ApprovalEngine.buildManifest(sampleEvent, sampleJob, sampleVariant, 'edt_test_123');
    const approval = ApprovalEngine.createApprovalRecord({
      distributionJob: sampleJob,
      manifest,
      correlationId: 'corr_test_001',
      expiresInHours: 24
    });

    expect(approval.approval_id).toBeDefined();
    expect(approval.review_status).toBe('PENDING');
    expect(approval.lineage_hash).toBeDefined();
    expect(approval.correlation_id).toBe('corr_test_001');
    expect(approval.expires_at).toBeDefined();
  });

  it('authorizes approval transition when executed by an EDITOR or ADMIN', async () => {
    const manifest = ApprovalEngine.buildManifest(sampleEvent, sampleJob, sampleVariant, 'edt_test_123');
    const approval = ApprovalEngine.createApprovalRecord({
      distributionJob: sampleJob,
      manifest,
      correlationId: 'corr_test_002'
    });

    const approved = await ApprovalEngine.processReview(approval, manifest, sampleJob, {
      action: 'APPROVE',
      reviewer_id: 'editor_user_1',
      reviewer_role: 'EDITOR',
      review_notes: 'Reviewed numbers and source links.'
    });

    expect(approved.review_status).toBe('APPROVED');
    expect(approved.reviewer_role).toBe('EDITOR');
    expect(approved.reviewer_id).toBe('editor_user_1');
  });

  it('rejects approval transition when attempted by a read-only VIEWER or ANALYST', async () => {
    const manifest = ApprovalEngine.buildManifest(sampleEvent, sampleJob, sampleVariant, 'edt_test_123');
    const approval = ApprovalEngine.createApprovalRecord({
      distributionJob: sampleJob,
      manifest,
      correlationId: 'corr_test_003'
    });

    await expect(
      ApprovalEngine.processReview(approval, manifest, sampleJob, {
        action: 'APPROVE',
        reviewer_id: 'viewer_user_1',
        reviewer_role: 'VIEWER'
      })
    ).rejects.toThrow(ApprovalPolicyViolationError);

    await expect(
      ApprovalEngine.processReview(approval, manifest, sampleJob, {
        action: 'APPROVE',
        reviewer_id: 'analyst_user_1',
        reviewer_role: 'ANALYST'
      })
    ).rejects.toThrow(ApprovalPolicyViolationError);
  });

  it('mandates a formal rejection reason when rejecting a candidate', async () => {
    const manifest = ApprovalEngine.buildManifest(sampleEvent, sampleJob, sampleVariant, 'edt_test_123');
    const approval = ApprovalEngine.createApprovalRecord({
      distributionJob: sampleJob,
      manifest,
      correlationId: 'corr_test_004'
    });

    await expect(
      ApprovalEngine.processReview(approval, manifest, sampleJob, {
        action: 'REJECT',
        reviewer_id: 'editor_1',
        reviewer_role: 'EDITOR',
        review_reason: '' // Empty reason
      })
    ).rejects.toThrow('A formal rejection reason is mandatory');

    const rejected = await ApprovalEngine.processReview(approval, manifest, sampleJob, {
      action: 'REJECT',
      reviewer_id: 'editor_1',
      reviewer_role: 'EDITOR',
      review_reason: 'Market narrative has shifted following Fed commentary.'
    });

    expect(rejected.review_status).toBe('REJECTED');
    expect(rejected.review_reason).toContain('Market narrative has shifted');
  });

  it('invalidates approval when lineage or message hash has changed (immutability)', async () => {
    const manifest = ApprovalEngine.buildManifest(sampleEvent, sampleJob, sampleVariant, 'edt_test_123');
    const approval = ApprovalEngine.createApprovalRecord({
      distributionJob: sampleJob,
      manifest,
      correlationId: 'corr_test_005'
    });

    // Tamper with message hash in current manifest
    const alteredManifest = { ...manifest, message_hash: 'altered_tampered_hash' };

    await expect(
      ApprovalEngine.processReview(approval, alteredManifest, sampleJob, {
        action: 'APPROVE',
        reviewer_id: 'admin_1',
        reviewer_role: 'ADMIN'
      })
    ).rejects.toThrow('Approval invalidated by lineage change');
  });

  it('detects expired approvals and prevents approval execution', async () => {
    const manifest = ApprovalEngine.buildManifest(sampleEvent, sampleJob, sampleVariant, 'edt_test_123');
    const approval = ApprovalEngine.createApprovalRecord({
      distributionJob: sampleJob,
      manifest,
      correlationId: 'corr_test_006',
      expiresInHours: -1 // Expired 1 hour ago
    });

    expect(ApprovalEngine.isExpired(approval)).toBe(true);

    await expect(
      ApprovalEngine.processReview(approval, manifest, sampleJob, {
        action: 'APPROVE',
        reviewer_id: 'editor_1',
        reviewer_role: 'EDITOR'
      })
    ).rejects.toThrow('Approval request has expired');
  });
});
