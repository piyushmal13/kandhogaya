/**
 * iFXTrades OS — Telegram Provider Test Suite
 * Location: /ifx-os/engine/distribution/__tests__/telegramProvider.test.ts
 */

import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { NormalizedDistributionPayload } from '../../../contracts/distribution';
import { TelegramProvider } from '../providers/telegramProvider';
import { DistributionSafetyGuard } from '../safety/distributionSafetyGuard';

describe('TelegramProvider', () => {
  let provider: TelegramProvider;

  const validPayload: NormalizedDistributionPayload = {
    channel: 'TELEGRAM',
    recipient_or_target: '@test_tg_desk',
    text: 'Test Telegram Alert\n\nBody content',
    formatted_text: '<b>Test Telegram Alert</b>\n\nBody content',
    parse_mode: 'HTML',
    message_type: 'TEXT',
    source_links: ['https://www.federalreserve.gov/news.htm'],
    disclaimer: 'For institutional review only.',
    character_count: 50,
    disable_notification: false
  };

  beforeEach(() => {
    DistributionSafetyGuard.resetConfig();
    provider = new TelegramProvider({
      botToken: '123456789:ABCdefGHIjklMNOpqrsTUVwxyz',
      defaultChannelId: '@test_tg_desk'
    });
  });

  afterEach(() => {
    DistributionSafetyGuard.resetConfig();
  });

  it('validates configuration format', async () => {
    const validCheck = await provider.validateConfiguration();
    expect(validCheck.valid).toBe(true);

    const badProvider = new TelegramProvider({ botToken: 'invalid_short_token' });
    const badCheck = await badProvider.validateConfiguration();
    expect(badCheck.valid).toBe(false);
    expect(badCheck.errors.length).toBeGreaterThan(0);
  });

  it('generates accurate message preview without network transmission', async () => {
    const preview = await provider.previewMessage(validPayload);
    expect(preview.channel).toBe('TELEGRAM');
    expect(preview.preview_text).toContain('<b>Test Telegram Alert</b>');
    expect(preview.character_count).toBe(validPayload.formatted_text.length);
    expect(preview.source_links).toEqual(validPayload.source_links);
  });

  it('hard-fails sendMessage() via DistributionSafetyGuard when authorization is missing', async () => {
    // Missing authorization token must hard block and produce zero network calls
    await expect(provider.sendMessage(validPayload)).rejects.toThrow(
      /DISTRIBUTION SAFETY LOCK/
    );
  });

  it('hard-fails sendMessage() when token is provided in default SHADOW mode', async () => {
    DistributionSafetyGuard.setConfigOverride({
      globalKillSwitch: false,
      distributionEnabled: true,
      telegramEnabled: true,
      mode: 'SHADOW'
    });

    const mockToken: import('../../../contracts/distribution').DispatchAuthorizationToken = {
      authorization_id: 'a0000000-0000-0000-0000-000000000001',
      approval_id: 'b0000000-0000-0000-0000-000000000001',
      event_id: 'c0000000-0000-0000-0000-000000000001',
      editorial_version_id: 'v1.0',
      channel: 'TELEGRAM',
      destination: '@test_tg_desk',
      operator_id: 'd0000000-0000-0000-0000-000000000001',
      issued_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 60000).toISOString(),
      is_consumed: false
    };
    await expect(provider.sendMessage(validPayload, mockToken)).rejects.toThrow(
      /Cannot execute LIVE authorization token in SHADOW mode/
    );
  });

  it('simulates dispatch safely in SHADOW mode', async () => {
    const attempt = await provider.simulateSend(validPayload);
    expect(attempt.channel).toBe('TELEGRAM');
    expect(attempt.provider_status).toBe('SHADOW_ACCEPTED');
    expect(attempt.mode).toBe('SHADOW');
    expect(attempt.provider_request_id).toContain('tg_sim_');
    expect(attempt.error_message).toBeNull();
  });

  it('flags error in simulation if payload exceeds Telegram 4096 char limit', async () => {
    const longPayload = {
      ...validPayload,
      formatted_text: 'A'.repeat(4500)
    };
    const attempt = await provider.simulateSend(longPayload);
    expect(attempt.provider_status).toBe('SHADOW_PROVIDER_ERROR');
    expect(attempt.error_message).toContain('exceeds 4096 character limit');
  });

  it('reports unhealthy health check in test environment (missing creds)', async () => {
    const health = await provider.healthCheck();
    expect(health.healthy).toBe(false);
    expect(health.channel).toBe('TELEGRAM');
    expect(health.error).toMatch(/Telegram Bot Token is missing|401 Unauthorized|Network error/);
  });
});
