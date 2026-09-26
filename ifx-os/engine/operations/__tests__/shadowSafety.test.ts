/**
 * iFXTrades OS — Shadow Safety Hard-Lock Tests (Phase 9)
 * Location: /ifx-os/engine/operations/__tests__/shadowSafety.test.ts
 * 
 * Verifies Section 50 of Master Prompt:
 * Proves that an APPROVED candidate with valid tokens, distribution enabled,
 * and admin action STILL results in 0 real sends and strictly SHADOWED execution.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { OperationsService } from '../operationsService';
import { DistributionSafetyGuard, DistributionSafetyViolationError } from '../../distribution/safety/distributionSafetyGuard';
import { TelegramProvider } from '../../distribution/providers/telegramProvider';
import { WhatsAppProvider } from '../../distribution/providers/whatsAppProvider';

describe('Shadow Mode Absolute Publication Lock Verification (Phase 9)', { timeout: 15000 }, () => {
  let service: OperationsService;

  beforeEach(() => {
    DistributionSafetyGuard.resetConfig();
    service = new OperationsService();
  });

  it('guarantees that human approval NEVER triggers live external dispatch', async () => {
    // 1. Simulate environment where tokens and distribution are configured
    DistributionSafetyGuard.setConfigOverride({
      mode: 'SHADOW',
      globalKillSwitch: false, // Kill switch disarmed for test
      distributionEnabled: true,
      telegramEnabled: true,
      whatsappEnabled: true
    });

    // 2. Fetch pending candidate
    const approvals = await service.getApprovalQueue({ status: 'PENDING' });
    expect(approvals.length).toBeGreaterThan(0);
    const target = approvals[0];

    // 3. Admin operator executes APPROVE
    const approved = await service.reviewCandidate(target.approval_id, {
      action: 'APPROVE',
      reviewer_id: 'admin_user',
      reviewer_role: 'ADMIN',
      review_notes: 'Approved for future live activation.'
    });

    expect(approved.review_status).toBe('APPROVED');

    // 4. Verify that attempting a real send using TelegramProvider or WhatsAppProvider throws fatal error
    const tgProvider = new TelegramProvider();
    const waProvider = new WhatsAppProvider();

    const samplePayload = {
      channel: 'TELEGRAM' as const,
      recipient_or_target: '@ifxtrades_desk',
      text: 'Test message',
      formatted_text: '<b>Test message</b>',
      parse_mode: 'HTML' as const,
      message_type: 'TEXT' as const,
      source_links: [],
      disclaimer: 'Institutional research.',
      character_count: 12,
      disable_notification: false
    };

    // Real send MUST be rejected by DistributionSafetyGuard
    await expect(tgProvider.sendMessage(samplePayload)).rejects.toThrow(DistributionSafetyViolationError);
    await expect(waProvider.sendMessage({ ...samplePayload, channel: 'WHATSAPP' })).rejects.toThrow(DistributionSafetyViolationError);

    // 5. Verify that simulateSend() succeeds in SHADOW mode with 0 real sends
    const tgSimulation = await tgProvider.simulateSend(samplePayload);
    expect(tgSimulation.mode).toBe('SHADOW');
    expect(tgSimulation.provider_status).toBe('SHADOW_ACCEPTED');

    const waSimulation = await waProvider.simulateSend({
      ...samplePayload,
      channel: 'WHATSAPP',
      recipient_or_target: '+919876543210'
    });
    expect(waSimulation.mode).toBe('SHADOW');
    expect(waSimulation.provider_status).toBe('SHADOW_ACCEPTED');
  });
});
