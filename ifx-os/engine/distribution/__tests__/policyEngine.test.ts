/**
 * iFXTrades OS — Distribution Policy Engine Test Suite
 * Location: /ifx-os/engine/distribution/__tests__/policyEngine.test.ts
 */

import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { Audience } from '../../../contracts/distribution';
import { ChannelVariant } from '../../../contracts/editorial';
import { IfxEvent } from '../../../contracts/events';
import { DistributionPolicyEngine } from '../policy/distributionPolicyEngine';
import { DistributionSafetyGuard } from '../safety/distributionSafetyGuard';

describe('DistributionPolicyEngine', () => {
  let policyEngine: DistributionPolicyEngine;

  const sampleAudience: Audience = {
    id: 'AUD-TG-1',
    type: 'TELEGRAM_CHANNEL',
    name: 'Test Telegram Desk',
    target_identifier: '@test_tg_desk',
    consent_state: 'OPTED_IN',
    destination_verification: 'VERIFIED',
    is_active: true,
    quiet_hours_enabled: true,
    timezone: 'UTC'
  };

  const sampleEvent: IfxEvent = {
    id: uuidv4(),
    event_key: 'evt_us_cpi',
    headline: 'US CPI Accelerates to 3.2%',
    summary: 'Macro consumer price print exceeds estimates.',
    event_type: 'cpi',
    category: 'macro',
    published_at: new Date().toISOString(),
    detected_at: new Date().toISOString(),
    facts: [],
    impact_score: 8.8, // CRITICAL
    confidence_score: 0.99,
    currencies: ['USD'],
    assets: ['fx'],
    instruments: ['EURUSD'],
    content_status: 'ready',
    processing_status: 'verified',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  const sampleVariant: ChannelVariant = {
    variant_id: uuidv4(),
    editorial_id: uuidv4(),
    editorial_key: 'edt_cpi_1',
    variant_key: 'var_cpi_tg_1',
    channel: 'TELEGRAM',
    headline: '🚨 MACRO BREAKING: US CPI Accelerates to 3.2%',
    body: 'Core rates volatility pricing adjusted upward.',
    disclaimer: 'Institutional research broadcast.',
    character_count: 120,
    word_count: 18,
    variant_status: 'APPROVED',
    key_facts: [],
    scenarios: [],
    sources: [
      {
        source_id: 'SRC-BLS',
        source_name: 'BLS',
        url: 'https://www.bls.gov/cpi',
        title: 'CPI Release',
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

  it('calculates deterministic priority based on impact score', () => {
    expect(policyEngine.calculatePriority(9.0)).toBe('CRITICAL');
    expect(policyEngine.calculatePriority(8.5)).toBe('CRITICAL');
    expect(policyEngine.calculatePriority(7.5)).toBe('HIGH');
    expect(policyEngine.calculatePriority(5.5)).toBe('NORMAL');
    expect(policyEngine.calculatePriority(4.0)).toBe('LOW');
  });

  it('approves eligible high-impact event when all gates pass', async () => {
    // Evaluation during active hours (e.g. 12:00 UTC)
    const activeTime = new Date('2026-09-15T12:00:00Z');
    const decision = await policyEngine.evaluate({
      event: sampleEvent,
      variant: sampleVariant,
      audience: sampleAudience,
      channel: 'TELEGRAM',
      dailyChannelSentCount: 2,
      evaluationTimeUtc: activeTime
    });

    expect(decision.decision).toBe('SHOULD_QUEUE');
    expect(decision.is_eligible).toBe(true);
    expect(decision.priority).toBe('CRITICAL');
    expect(decision.suppression_reason).toBeNull();
  });

  it('suppresses event when impact score is below threshold (LOW priority)', async () => {
    const lowEvent = { ...sampleEvent, impact_score: 3.5 };
    const decision = await policyEngine.evaluate({
      event: lowEvent,
      variant: sampleVariant,
      audience: sampleAudience,
      channel: 'TELEGRAM',
      dailyChannelSentCount: 0
    });

    expect(decision.decision).toBe('SHOULD_SUPPRESS');
    expect(decision.priority).toBe('LOW');
    expect(decision.is_eligible).toBe(false);
  });

  it('suppresses dispatch when daily frequency cap is exceeded', async () => {
    const decision = await policyEngine.evaluate({
      event: sampleEvent,
      variant: sampleVariant,
      audience: sampleAudience,
      channel: 'TELEGRAM',
      dailyChannelSentCount: 8 // Limit is 8 for Telegram
    });

    expect(decision.decision).toBe('SHOULD_SUPPRESS');
    expect(decision.suppression_reason).toBe('FREQUENCY_CAP_EXCEEDED');
  });

  it('suppresses variant if not in APPROVED status', async () => {
    const draftVariant = { ...sampleVariant, variant_status: 'DRAFT' as const };
    const decision = await policyEngine.evaluate({
      event: sampleEvent,
      variant: draftVariant,
      audience: sampleAudience,
      channel: 'TELEGRAM',
      dailyChannelSentCount: 0
    });

    expect(decision.decision).toBe('SHOULD_SUPPRESS');
    expect(decision.suppression_reason).toBe('CONTENT_NOT_APPROVED');
  });

  it('suppresses variant containing prohibited certainty language', async () => {
    const dirtyVariant = {
      ...sampleVariant,
      body: 'This trade is guaranteed 100% win with zero risk profit.'
    };
    const decision = await policyEngine.evaluate({
      event: sampleEvent,
      variant: dirtyVariant,
      audience: sampleAudience,
      channel: 'TELEGRAM',
      dailyChannelSentCount: 0
    });

    expect(decision.decision).toBe('SHOULD_SUPPRESS');
    expect(decision.suppression_reason).toBe('PROHIBITED_CLAIM');
  });

  it('suppresses variant lacking verified canonical sources', async () => {
    const sourcelessVariant = { ...sampleVariant, sources: [] };
    const decision = await policyEngine.evaluate({
      event: sampleEvent,
      variant: sourcelessVariant,
      audience: sampleAudience,
      channel: 'TELEGRAM',
      dailyChannelSentCount: 0
    });

    expect(decision.decision).toBe('SHOULD_SUPPRESS');
    expect(decision.suppression_reason).toBe('MISSING_SOURCE');
  });

  it('suppresses normal event during quiet hours but allows critical override', async () => {
    const quietTime = new Date('2026-09-15T23:00:00Z'); // 23 UTC is quiet hour (17 to 1)

    // Normal impact (7.2) -> suppressed
    const highEvent = { ...sampleEvent, impact_score: 7.2 };
    const normalDecision = await policyEngine.evaluate({
      event: highEvent,
      variant: sampleVariant,
      audience: sampleAudience,
      channel: 'TELEGRAM',
      dailyChannelSentCount: 0,
      evaluationTimeUtc: quietTime
    });
    expect(normalDecision.decision).toBe('SHOULD_SUPPRESS');
    expect(normalDecision.suppression_reason).toBe('QUIET_HOURS');

    // Critical impact (9.2) -> allowed by critical override
    const criticalEvent = { ...sampleEvent, impact_score: 9.2 };
    const criticalDecision = await policyEngine.evaluate({
      event: criticalEvent,
      variant: sampleVariant,
      audience: sampleAudience,
      channel: 'TELEGRAM',
      dailyChannelSentCount: 0,
      evaluationTimeUtc: quietTime
    });
    expect(criticalDecision.decision).toBe('SHOULD_QUEUE');
    expect(criticalDecision.is_eligible).toBe(true);
  });
});
