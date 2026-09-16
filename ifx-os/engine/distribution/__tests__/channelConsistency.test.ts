/**
 * iFXTrades OS — Channel Consistency Test Suite
 * Location: /ifx-os/engine/distribution/__tests__/channelConsistency.test.ts
 * 
 * Directive #48:
 * Verifies that given one canonical event/editorial story, Telegram and WhatsApp
 * preserve identical event identity, identical verified numbers, and identical source citations.
 */

import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { Audience } from '../../../contracts/distribution';
import { ChannelVariant } from '../../../contracts/editorial';
import { IfxEvent } from '../../../contracts/events';
import { DistributionOrchestrator } from '../distributionOrchestrator';
import { DistributionSafetyGuard } from '../safety/distributionSafetyGuard';

describe('Cross-Channel Factual Consistency (Telegram vs WhatsApp)', () => {
  const tgAudience: Audience = {
    id: 'AUD-TG-DESK',
    type: 'TELEGRAM_CHANNEL',
    name: 'TG Channel',
    target_identifier: '@ifx_tg',
    consent_state: 'OPTED_IN',
    destination_verification: 'VERIFIED',
    is_active: true,
    quiet_hours_enabled: false,
    timezone: 'UTC'
  };

  const waAudience: Audience = {
    id: 'AUD-WA-DESK',
    type: 'WHATSAPP_BROADCAST',
    name: 'WA Broadcast',
    target_identifier: '+919876543210',
    consent_state: 'OPTED_IN',
    destination_verification: 'VERIFIED',
    is_active: true,
    quiet_hours_enabled: false,
    timezone: 'UTC'
  };

  const canonicalEvent: IfxEvent = {
    id: 'e9990000-0000-0000-0000-000000000099',
    event_key: 'evt_boe_rate_decision',
    headline: 'Bank of England Lowers Bank Rate by 25bps to 5.00%',
    summary: 'MPC votes 5-4 in favor of easing borrowing benchmark.',
    event_type: 'interest_rate_decision',
    category: 'central_bank',
    published_at: new Date().toISOString(),
    detected_at: new Date().toISOString(),
    facts: [
      { metric: 'Bank Rate', actual: 5.00, forecast: 5.00, previous: 5.25, unit: '%', timestamp: new Date().toISOString() }
    ],
    impact_score: 9.1,
    confidence_score: 0.99,
    currencies: ['GBP', 'USD'],
    assets: ['fx'],
    instruments: ['GBPUSD'],
    content_status: 'ready',
    processing_status: 'verified',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  const editorialId = 'edt99900-0000-0000-0000-000000000099';
  const editorialKey = 'edt_boe_cut_v1';
  const canonicalSource = 'https://www.bankofengland.co.uk/monetary-policy-summary-and-minutes/2026';

  const tgVariant: ChannelVariant = {
    variant_id: uuidv4(),
    editorial_id: editorialId,
    editorial_key: editorialKey,
    variant_key: 'var_tg_boe_v1',
    channel: 'TELEGRAM',
    headline: '🚨 BOE CUT: Bank of England Lowers Bank Rate to 5.00%',
    body: 'MPC delivers 25bps rate cut from 5.25% to 5.00% in a tight 5-4 vote.\n\n• Rate: 5.00% (Prev: 5.25%)\n• Vote split: 5-4',
    disclaimer: 'iFXTrades Institutional Research. Not investment advice.',
    character_count: 160,
    word_count: 24,
    variant_status: 'APPROVED',
    key_facts: [],
    scenarios: [],
    sources: [
      {
        source_id: 'SRC-BOE',
        source_name: 'Bank of England',
        url: canonicalSource,
        title: 'MPC Summary',
        tier: 1
      }
    ]
  };

  const waVariant: ChannelVariant = {
    variant_id: uuidv4(),
    editorial_id: editorialId,
    editorial_key: editorialKey,
    variant_key: 'var_wa_boe_v1',
    channel: 'WHATSAPP',
    headline: '*BOE Interest Rate Decision: Bank Rate Lowered to 5.00%*',
    body: 'Bank of England eases benchmark by 25bps from 5.25% to 5.00%.\n\n*Key Metric:* 5.00% vs Previous 5.25%.\n*Vote Split:* 5 members voted to cut, 4 to hold.',
    disclaimer: 'Institutional research. Not investment advice.',
    character_count: 180,
    word_count: 28,
    variant_status: 'APPROVED',
    key_facts: [],
    scenarios: [],
    sources: [
      {
        source_id: 'SRC-BOE',
        source_name: 'Bank of England',
        url: canonicalSource,
        title: 'MPC Summary',
        tier: 1
      }
    ]
  };

  beforeEach(() => {
    DistributionSafetyGuard.resetConfig();
    DistributionSafetyGuard.setConfigOverride({
      globalKillSwitch: false,
      distributionEnabled: true,
      telegramEnabled: true,
      whatsappEnabled: true,
      mode: 'SHADOW'
    });
  });

  afterEach(() => {
    DistributionSafetyGuard.resetConfig();
  });

  it('proves Telegram and WhatsApp share identical event identity, verified numbers, and source URLs', async () => {
    const orchestrator = new DistributionOrchestrator();

    const tgJob = await orchestrator.processVariant(canonicalEvent, tgVariant, tgAudience);
    const waJob = await orchestrator.processVariant(canonicalEvent, waVariant, waAudience);

    // 1. Same event identity
    expect(tgJob.event_id).toBe(canonicalEvent.id);
    expect(waJob.event_id).toBe(canonicalEvent.id);
    expect(tgJob.event_key).toBe(canonicalEvent.event_key);
    expect(waJob.event_key).toBe(canonicalEvent.event_key);

    // 2. Same editorial parent
    expect(tgJob.editorial_id).toBe(editorialId);
    expect(waJob.editorial_id).toBe(editorialId);

    // 3. Same canonical source citations
    expect(tgJob.rendered_payload.source_links).toEqual([canonicalSource]);
    expect(waJob.rendered_payload.source_links).toEqual([canonicalSource]);

    // 4. Numeric consistency: both reference 5.00% and 5.25%
    expect(tgJob.rendered_payload.formatted_text).toContain('5.00%');
    expect(tgJob.rendered_payload.formatted_text).toContain('5.25%');
    expect(waJob.rendered_payload.formatted_text).toContain('5.00%');
    expect(waJob.rendered_payload.formatted_text).toContain('5.25%');

    // 5. Priority match
    expect(tgJob.priority).toBe('CRITICAL');
    expect(waJob.priority).toBe('CRITICAL');

    // 6. Both in SHADOWED state
    expect(tgJob.status).toBe('SHADOWED');
    expect(waJob.status).toBe('SHADOWED');
  });
});
