/**
 * iFXTrades OS — WhatsApp Provider Test Suite
 * Location: /ifx-os/engine/distribution/__tests__/whatsAppProvider.test.ts
 */

import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { NormalizedDistributionPayload } from '../../../contracts/distribution';
import { WhatsAppProvider } from '../providers/whatsAppProvider';
import { DistributionSafetyGuard } from '../safety/distributionSafetyGuard';

describe('WhatsAppProvider', () => {
  let provider: WhatsAppProvider;

  const validPayload: NormalizedDistributionPayload = {
    channel: 'WHATSAPP',
    recipient_or_target: '+919876543210',
    text: 'Test WhatsApp Alert\n\nBody content',
    formatted_text: '*Test WhatsApp Alert*\n\nBody content',
    parse_mode: 'None',
    message_type: 'TEXT',
    source_links: ['https://www.ecb.europa.eu/press/key/date/2026/html/index.en.html'],
    disclaimer: 'For institutional review only.',
    character_count: 50,
    disable_notification: false
  };

  beforeEach(() => {
    DistributionSafetyGuard.resetConfig();
    provider = new WhatsAppProvider({
      accessToken: 'EAABwzL1234567890abcdefghijklmnopqrstuvwxyz',
      phoneNumberId: '109876543210987'
    });
  });

  afterEach(() => {
    DistributionSafetyGuard.resetConfig();
  });

  it('normalizes international phone numbers accurately into E.164 digits', () => {
    expect(WhatsAppProvider.normalizePhoneNumber('+91 98765-43210').normalized).toBe('919876543210');
    expect(WhatsAppProvider.normalizePhoneNumber('919876543210').valid).toBe(true);
    expect(WhatsAppProvider.normalizePhoneNumber('123').valid).toBe(false);
  });

  it('validates provider credentials format', async () => {
    const validCheck = await provider.validateConfiguration();
    expect(validCheck.valid).toBe(true);

    const badProvider = new WhatsAppProvider({ accessToken: 'short' });
    const badCheck = await badProvider.validateConfiguration();
    expect(badCheck.valid).toBe(false);
  });

  it('generates message preview without network call', async () => {
    const preview = await provider.previewMessage(validPayload);
    expect(preview.channel).toBe('WHATSAPP');
    expect(preview.target_name).toBe('+919876543210');
    expect(preview.preview_text).toContain('*Test WhatsApp Alert*');
  });

  it('hard-fails sendMessage() via DistributionSafetyGuard', async () => {
    await expect(provider.sendMessage(validPayload)).rejects.toThrow(
      /DISTRIBUTION SAFETY LOCK/
    );
  });

  it('simulates dispatch safely in SHADOW mode for valid recipient', async () => {
    const attempt = await provider.simulateSend(validPayload);
    expect(attempt.channel).toBe('WHATSAPP');
    expect(attempt.provider_status).toBe('SHADOW_ACCEPTED');
    expect(attempt.mode).toBe('SHADOW');
    expect(attempt.provider_request_id).toContain('wa_sim_');
    expect(attempt.error_message).toBeNull();
  });

  it('flags simulation error if recipient phone number is invalid', async () => {
    const invalidPhonePayload = {
      ...validPayload,
      recipient_or_target: 'not-a-number'
    };
    const attempt = await provider.simulateSend(invalidPhonePayload);
    expect(attempt.provider_status).toBe('SHADOW_PROVIDER_ERROR');
    expect(attempt.error_message).toContain('Invalid phone format');
  });

  it('reports unhealthy health check in test environment (missing creds)', async () => {
    const health = await provider.healthCheck();
    expect(health.healthy).toBe(false);
    expect(health.channel).toBe('WHATSAPP');
    expect(health.error).toMatch(/WhatsApp Access Token or Phone Number ID is missing|401 Unauthorized/);
  });
});
