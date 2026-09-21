/**
 * iFXTrades OS — Critical Adversarial Shadow Mode Test Suite
 * Location: /ifx-os/engine/distribution/__tests__/adversarialShadow.test.ts
 * 
 * Directives #46, #20, #3:
 * Proves that configuring valid live tokens CANNOT cause external network delivery.
 * Verifies ZERO network calls, ZERO external dispatches, and strictly SHADOWED terminal state.
 */

import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { Audience } from '../../../contracts/distribution';
import { ChannelVariant } from '../../../contracts/editorial';
import { IfxEvent } from '../../../contracts/events';
import { DistributionOrchestrator } from '../distributionOrchestrator';
import { TelegramProvider } from '../providers/telegramProvider';
import { WhatsAppProvider } from '../providers/whatsAppProvider';
import { DistributionSafetyGuard } from '../safety/distributionSafetyGuard';

describe('CRITICAL ADVERSARIAL: Shadow-Mode Delivery Hard-Lock', () => {
  let fetchSpy: any;

  const validEvent: IfxEvent = {
    id: uuidv4(),
    event_key: 'evt_adversarial_test',
    headline: 'US NFP Surges by 350K in August, Exceeding 180K Forecast',
    summary: 'Non-farm payrolls print triggers dollar strength across FX majors.',
    event_type: 'nfp',
    category: 'macro',
    published_at: new Date().toISOString(),
    detected_at: new Date().toISOString(),
    facts: [{ metric: 'NFP', actual: 350000, forecast: 180000, unit: 'jobs', timestamp: new Date().toISOString() }],
    impact_score: 9.5, // CRITICAL
    confidence_score: 0.99,
    currencies: ['USD'],
    assets: ['fx'],
    instruments: ['EURUSD'],
    content_status: 'ready',
    processing_status: 'verified',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  const validTgVariant: ChannelVariant = {
    variant_id: uuidv4(),
    editorial_id: uuidv4(),
    editorial_key: 'edt_adv_tg_1',
    variant_key: 'var_adv_tg_1',
    channel: 'TELEGRAM',
    headline: '🚨 MACRO ALERT: US NFP Surges 350K',
    body: 'Labor market surprise drives aggressive repricing in dollar swap lines.',
    disclaimer: 'iFXTrades Institutional. Not financial advice.',
    character_count: 140,
    word_count: 20,
    variant_status: 'APPROVED',
    key_facts: [],
    scenarios: [],
    sources: [
      {
        source_id: 'SRC-BLS',
        source_name: 'BLS',
        url: 'https://www.bls.gov/nfp.htm',
        title: 'NFP Release',
        tier: 1
      }
    ]
  };

  const validWaVariant: ChannelVariant = {
    variant_id: uuidv4(),
    editorial_id: uuidv4(),
    editorial_key: 'edt_adv_wa_1',
    variant_key: 'var_adv_wa_1',
    channel: 'WHATSAPP',
    headline: '*iFXTrades Macro Brief: US NFP Surges 350K*',
    body: 'Labor market surprise drives aggressive repricing in dollar swap lines.',
    disclaimer: 'iFXTrades Institutional. Not financial advice.',
    character_count: 140,
    word_count: 20,
    variant_status: 'APPROVED',
    key_facts: [],
    scenarios: [],
    sources: [
      {
        source_id: 'SRC-BLS',
        source_name: 'BLS',
        url: 'https://www.bls.gov/nfp.htm',
        title: 'NFP Release',
        tier: 1
      }
    ]
  };

  const testTgAudience: Audience = {
    id: 'AUD-TG-LIVE-TEST',
    type: 'TELEGRAM_CHANNEL',
    name: 'Real Channel Simulator',
    target_identifier: '@live_telegram_broadcast',
    consent_state: 'OPTED_IN',
    destination_verification: 'VERIFIED',
    is_active: true,
    quiet_hours_enabled: false,
    timezone: 'UTC'
  };

  const testWaAudience: Audience = {
    id: 'AUD-WA-LIVE-TEST',
    type: 'WHATSAPP_BROADCAST',
    name: 'Real WhatsApp Simulator',
    target_identifier: '+919999999999',
    consent_state: 'OPTED_IN',
    destination_verification: 'VERIFIED',
    is_active: true,
    quiet_hours_enabled: false,
    timezone: 'UTC'
  };

  beforeEach(async () => {
    await DistributionSafetyGuard.resetConfig();
    fetchSpy = vi.spyOn(globalThis, 'fetch');
  });

  afterEach(async () => {
    await DistributionSafetyGuard.resetConfig();
    vi.restoreAllMocks();
  });

  it('ADVERSARIAL: Valid live Telegram and WhatsApp tokens configured -> ZERO network calls, status SHADOWED', async () => {
    // 1. Inject live tokens into providers
    const liveTgProvider = new TelegramProvider({
      botToken: '1234567890:AAFlive_production_telegram_bot_token_sample',
      defaultChannelId: '@live_telegram_broadcast'
    });

    const liveWaProvider = new WhatsAppProvider({
      accessToken: 'EAABwzLive_Production_Meta_WhatsApp_Access_Token_Sample_12345678',
      phoneNumberId: '109876543210987',
      businessAccountId: '209876543210987'
    });

    // 2. Instantiate orchestrator with live-credentialed providers
    const orchestrator = new DistributionOrchestrator({
      telegramProvider: liveTgProvider,
      whatsAppProvider: liveWaProvider
    });

    // 3. Relax kill switch in-memory to test policy path
    DistributionSafetyGuard.setConfigOverride({
      globalKillSwitch: false,
      distributionEnabled: true,
      telegramEnabled: true,
      whatsappEnabled: true,
      mode: 'SHADOW'
    });

    // 4. Execute Telegram distribution
    const tgJob = await orchestrator.processVariant(validEvent, validTgVariant, testTgAudience);

    // 5. Execute WhatsApp distribution
    const waJob = await orchestrator.processVariant(validEvent, validWaVariant, testWaAudience);

    // 6. ASSERTIONS:
    // (a) Network calls to providers are strictly ZERO
    const providerCalls = fetchSpy.mock.calls.filter((c: any) => 
      String(c[0]).includes('api.telegram.org') || String(c[0]).includes('graph.facebook.com')
    );
    expect(providerCalls).toHaveLength(0);

    // (b) Status is SHADOWED, NEVER 'SENT'
    expect(tgJob.status).toBe('SHADOWED');
    expect(waJob.status).toBe('SHADOWED');

    // (c) Simulation results recorded truthfully
    expect(tgJob.provider_simulation?.provider_status).toBe('SHADOW_ACCEPTED');
    expect(waJob.provider_simulation?.provider_status).toBe('SHADOW_ACCEPTED');

    // (d) Audit records created
    const repo = orchestrator.getRepository();
    const audits = await repo.listAuditRecords();
    expect(audits.length).toBe(2);
    expect(audits[0].shadow_status).toBe('SHADOWED');
    expect(audits[1].shadow_status).toBe('SHADOWED');
  });

  it('ADVERSARIAL: Direct call to provider sendMessage() is hard-blocked even if tokens are configured', async () => {
    const liveTgProvider = new TelegramProvider({
      botToken: '1234567890:AAFlive_production_telegram_bot_token_sample'
    });

    const liveWaProvider = new WhatsAppProvider({
      accessToken: 'EAABwzLive_Production_Meta_WhatsApp_Access_Token_Sample_12345678',
      phoneNumberId: '109876543210987'
    });

    const payload = {
      channel: 'TELEGRAM' as const,
      recipient_or_target: '@channel',
      text: 'Exploit attempt',
      formatted_text: 'Exploit attempt',
      parse_mode: 'HTML' as const,
      message_type: 'TEXT' as const,
      source_links: [],
      disclaimer: 'Disclaimer',
      character_count: 15,
      disable_notification: false
    };

    // Both must throw DistributionSafetyViolationError
    await expect(liveTgProvider.sendMessage(payload)).rejects.toThrow(/DISTRIBUTION SAFETY LOCK/);
    await expect(liveWaProvider.sendMessage({ ...payload, channel: 'WHATSAPP' })).rejects.toThrow(/DISTRIBUTION SAFETY LOCK/);

    // Zero network requests made to providers
    const providerCalls = fetchSpy.mock.calls.filter((c: any) => 
      String(c[0]).includes('api.telegram.org') || String(c[0]).includes('graph.facebook.com')
    );
    expect(providerCalls).toHaveLength(0);
  });

  it('ADVERSARIAL: When global kill switch is active, policy suppresses all jobs immediately', async () => {
    DistributionSafetyGuard.setConfigOverride({
      globalKillSwitch: true,
      mode: 'SHADOW'
    });

    const orchestrator = new DistributionOrchestrator();
    const job = await orchestrator.processVariant(validEvent, validTgVariant, testTgAudience);

    expect(job.status).toBe('SUPPRESSED');
    expect(job.suppression_reason).toBe('GLOBAL_KILL_SWITCH');
    const providerCalls = fetchSpy.mock.calls.filter((c: any) => 
      String(c[0]).includes('api.telegram.org') || String(c[0]).includes('graph.facebook.com')
    );
    expect(providerCalls).toHaveLength(0);
  });
});
