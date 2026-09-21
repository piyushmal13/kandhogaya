/**
 * iFXTrades OS — Audience Consent & Opt-Out Suppression Test Suite
 * Location: /ifx-os/engine/distribution/__tests__/audienceConsent.test.ts
 */

import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { Audience } from '../../../contracts/distribution';
import { ChannelVariant } from '../../../contracts/editorial';
import { IfxEvent } from '../../../contracts/events';
import { DistributionPolicyEngine } from '../policy/distributionPolicyEngine';
import { DistributionSafetyGuard } from '../safety/distributionSafetyGuard';

describe('Audience Consent & Opt-Out Suppression', () => {
  let policyEngine: DistributionPolicyEngine;

  const validEvent: IfxEvent = {
    id: uuidv4(),
    event_key: 'evt_fed_statement',
    headline: 'Federal Reserve Leaves Policy Rate Unchanged at 5.25%-5.50%',
    summary: 'FOMC holds rates as inflation stabilizes toward target.',
    event_type: 'interest_rate_decision',
    category: 'central_bank',
    published_at: new Date().toISOString(),
    detected_at: new Date().toISOString(),
    facts: [],
    impact_score: 9.0,
    confidence_score: 0.99,
    currencies: ['USD'],
    assets: ['fx'],
    instruments: ['EURUSD'],
    content_status: 'ready',
    processing_status: 'verified',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  const validVariant: ChannelVariant = {
    variant_id: uuidv4(),
    editorial_id: uuidv4(),
    editorial_key: 'edt_fed_1',
    variant_key: 'var_fed_wa_1',
    channel: 'WHATSAPP',
    headline: '*FOMC Rate Decision: Federal Reserve Holds 5.25%-5.50%*',
    body: 'Rates desks hold defensive posture as Chairman signals higher-for-longer regime.',
    disclaimer: 'Institutional research. Not financial advice.',
    character_count: 140,
    word_count: 20,
    variant_status: 'APPROVED',
    key_facts: [],
    scenarios: [],
    sources: [
      {
        source_id: 'SRC-FED',
        source_name: 'Federal Reserve',
        url: 'https://www.federalreserve.gov/pressreleases.htm',
        title: 'FOMC Statement',
        tier: 1
      }
    ]
  };

  beforeEach(() => {
    DistributionSafetyGuard.resetConfig();
    DistributionSafetyGuard.setConfigOverride({ globalKillSwitch: false });
    policyEngine = new DistributionPolicyEngine();
  });

  afterEach(() => {
    DistributionSafetyGuard.resetConfig();
  });

  it('permits broadcast to audiences with explicit OPTED_IN status', async () => {
    const optedInAudience: Audience = {
      id: 'AUD-WA-1',
      type: 'WHATSAPP_BROADCAST',
      name: 'Verified Desk Clients',
      target_identifier: '+919876543210',
      consent_state: 'OPTED_IN',
      destination_verification: 'VERIFIED',
      is_active: true,
      quiet_hours_enabled: false,
      timezone: 'UTC'
    };

    const decision = await policyEngine.evaluate({
      event: validEvent,
      variant: validVariant,
      audience: optedInAudience,
      channel: 'WHATSAPP',
      dailyChannelSentCount: 0
    });

    expect(decision.decision).toBe('SHOULD_QUEUE');
    expect(decision.is_eligible).toBe(true);
  });

  it('suppresses dispatch to audiences with OPTED_OUT status', async () => {
    const optedOutAudience: Audience = {
      id: 'AUD-WA-2',
      type: 'WHATSAPP_BROADCAST',
      name: 'Unsubscribed Group',
      target_identifier: '+919876543211',
      consent_state: 'OPTED_OUT',
      destination_verification: 'VERIFIED',
      is_active: true,
      quiet_hours_enabled: false,
      timezone: 'UTC'
    };

    const decision = await policyEngine.evaluate({
      event: validEvent,
      variant: validVariant,
      audience: optedOutAudience,
      channel: 'WHATSAPP',
      dailyChannelSentCount: 0
    });

    expect(decision.decision).toBe('SHOULD_SUPPRESS');
    expect(decision.suppression_reason).toBe('OPT_OUT');
  });

  it('suppresses dispatch to audiences with BLOCKED status', async () => {
    const blockedAudience: Audience = {
      id: 'AUD-WA-3',
      type: 'WHATSAPP_BROADCAST',
      name: 'Spam Reported Target',
      target_identifier: '+919876543212',
      consent_state: 'BLOCKED',
      destination_verification: 'VERIFIED',
      is_active: false,
      quiet_hours_enabled: false,
      timezone: 'UTC'
    };

    const decision = await policyEngine.evaluate({
      event: validEvent,
      variant: validVariant,
      audience: blockedAudience,
      channel: 'WHATSAPP',
      dailyChannelSentCount: 0
    });

    expect(decision.decision).toBe('SHOULD_SUPPRESS');
    expect(decision.suppression_reason).toBe('BLOCKED');
  });

  it('suppresses dispatch to UNVERIFIED or UNKNOWN consent states', async () => {
    const unverifiedAudience: Audience = {
      id: 'AUD-WA-4',
      type: 'WHATSAPP_BROADCAST',
      name: 'Lead List Contact',
      target_identifier: '+919876543213',
      consent_state: 'UNVERIFIED',
      destination_verification: 'VERIFIED',
      is_active: true,
      quiet_hours_enabled: false,
      timezone: 'UTC'
    };

    const decision = await policyEngine.evaluate({
      event: validEvent,
      variant: validVariant,
      audience: unverifiedAudience,
      channel: 'WHATSAPP',
      dailyChannelSentCount: 0
    });

    expect(decision.decision).toBe('SHOULD_SUPPRESS');
    expect(decision.suppression_reason).toBe('UNVERIFIED_CONSENT');
  });
});
