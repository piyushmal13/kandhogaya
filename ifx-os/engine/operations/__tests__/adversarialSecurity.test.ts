/**
 * iFXTrades OS — Adversarial Security Tests (Phase 9 Control Plane)
 * Location: /ifx-os/engine/operations/__tests__/adversarialSecurity.test.ts
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { OperationsService } from '../operationsService';
import { ApprovalEngine, ApprovalPolicyViolationError } from '../approvalEngine';
import { DistributionSafetyGuard } from '../../distribution/safety/distributionSafetyGuard';

describe('Operations Adversarial Security Suite (Phase 9)', { timeout: 15000 }, () => {
  let service: OperationsService;

  beforeEach(() => {
    DistributionSafetyGuard.resetConfig();
    service = new OperationsService();
  });

  it('rejects approval mutation when an unauthorized client role pretends to approve', async () => {
    const approvals = await service.getApprovalQueue({ status: 'PENDING' });
    expect(approvals.length).toBeGreaterThan(0);

    const target = approvals[0];

    // Client claiming to be 'VIEWER' or 'ANALYST'
    await expect(
      service.reviewCandidate(target.approval_id, {
        action: 'APPROVE',
        reviewer_id: 'malicious_actor',
        reviewer_role: 'VIEWER' as any
      })
    ).rejects.toThrow(ApprovalPolicyViolationError);

    await expect(
      service.reviewCandidate(target.approval_id, {
        action: 'APPROVE',
        reviewer_id: 'malicious_actor',
        reviewer_role: 'ANALYST' as any
      })
    ).rejects.toThrow(ApprovalPolicyViolationError);
  });

  it('blocks kill switch tampering by unauthorized roles', async () => {
    // Non-admin attempts to toggle kill switch
    await expect(
      service.setGlobalKillSwitch(false, 'rogue_user', 'EDITOR', 'Attempting bypass')
    ).rejects.toThrow('ADMIN clearance required');

    await expect(
      service.setGlobalKillSwitch(false, 'rogue_user', 'VIEWER', 'Attempting bypass')
    ).rejects.toThrow('ADMIN clearance required');

    // Verify kill switch remained intact
    expect(await DistributionSafetyGuard.isGlobalKillSwitchActive()).toBe(true);
  });

  it('invalidates an existing approval if the outbound message hash is altered post-review', async () => {
    const approvals = await service.getApprovalQueue({ status: 'PENDING' });
    const target = approvals[0];

    // Legitimate review
    const approved = await service.reviewCandidate(target.approval_id, {
      action: 'APPROVE',
      reviewer_id: 'editor_1',
      reviewer_role: 'EDITOR',
      review_notes: 'Legit review'
    });
    expect(approved.review_status).toBe('APPROVED');

    // Simulate tampering of the message hash in the lineage manifest
    const tamperedManifest = {
      ...approved.lineage_manifest,
      message_hash: 'injected_unverified_message_hash'
    };

    const validation = ApprovalEngine.validateLineageImmutability(approved, tamperedManifest);
    expect(validation.valid).toBe(false);
    expect(validation.reason).toContain('Lineage hash mismatch');
  });

  it('guarantees read models never leak secrets, internal tokens, or webhook credentials', async () => {
    const overview = await service.getOverview();
    const overviewStr = JSON.stringify(overview);
    expect(overviewStr).not.toContain('BOT_TOKEN');
    expect(overviewStr).not.toContain('ACCESS_TOKEN');
    expect(overviewStr).not.toContain('SERVICE_ROLE_KEY');

    const sources = await service.getSources();
    const sourcesStr = JSON.stringify(sources);
    expect(sourcesStr).not.toContain('api_key');
    expect(sourcesStr).not.toContain('bearer');

    const costUsage = await service.getCostUsage();
    const costStr = JSON.stringify(costUsage);
    expect(costStr).not.toContain('secret');
  });
});
