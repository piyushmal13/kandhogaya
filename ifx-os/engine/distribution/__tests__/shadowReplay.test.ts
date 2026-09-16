/**
 * iFXTrades OS — Shadow Replay & Idempotency Test Suite
 * Location: /ifx-os/engine/distribution/__tests__/shadowReplay.test.ts
 * 
 * Directive #47:
 * Runs the same event set twice to verify deterministic keys, message hashes,
 * and duplicate shadow job prevention. Then changes editorial version to verify
 * new distribution lineage.
 */

import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { Audience } from '../../../contracts/distribution';
import { ChannelVariant } from '../../../contracts/editorial';
import { IfxEvent } from '../../../contracts/events';
import { DistributionOrchestrator } from '../distributionOrchestrator';
import { DistributionSafetyGuard } from '../safety/distributionSafetyGuard';

describe('Shadow Replay & Lineage Idempotency', () => {
  const testAudience: Audience = {
    id: 'AUD-TG-REPLAY',
    type: 'TELEGRAM_CHANNEL',
    name: 'Replay Channel',
    target_identifier: '@replay_desk',
    consent_state: 'OPTED_IN',
    destination_verification: 'VERIFIED',
    is_active: true,
    quiet_hours_enabled: false,
    timezone: 'UTC'
  };

  const sampleEvent: IfxEvent = {
    id: 'e1000000-1111-2222-3333-444444444444',
    event_key: 'evt_ecb_decision',
    headline: 'ECB Cuts Deposit Rate by 25bps to 3.50%',
    summary: 'Central bank eases policy stance amid softening inflation projections.',
    event_type: 'interest_rate_decision',
    category: 'central_bank',
    published_at: new Date().toISOString(),
    detected_at: new Date().toISOString(),
    facts: [{ metric: 'Deposit Rate', actual: 3.50, forecast: 3.50, previous: 3.75, unit: '%', timestamp: new Date().toISOString() }],
    impact_score: 8.9,
    confidence_score: 0.99,
    currencies: ['EUR', 'USD'],
    assets: ['fx'],
    instruments: ['EURUSD'],
    content_status: 'ready',
    processing_status: 'verified',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  const sampleVariantV1: ChannelVariant = {
    variant_id: 'v1000000-0000-0000-0000-000000000001',
    editorial_id: 'd1000000-0000-0000-0000-000000000001',
    editorial_key: 'edt_ecb_v1',
    variant_key: 'var_ecb_tg_v1',
    channel: 'TELEGRAM',
    headline: '🚨 ECB Cuts Deposit Rate 25bps to 3.50%',
    body: 'Governing council acts in line with consensus projections.',
    disclaimer: 'iFXTrades Institutional Research.',
    character_count: 120,
    word_count: 18,
    variant_status: 'APPROVED',
    key_facts: [],
    scenarios: [],
    sources: [
      {
        source_id: 'SRC-ECB',
        source_name: 'ECB Press',
        url: 'https://www.ecb.europa.eu/press/key/date/2026/html/index.en.html',
        title: 'ECB Press Release',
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

  it('runs same event twice: identical distribution key, identical message hash, no duplicate shadow jobs', async () => {
    const orchestrator = new DistributionOrchestrator();

    // Run 1
    const job1 = await orchestrator.processVariant(sampleEvent, sampleVariantV1, testAudience);
    expect(job1.status).toBe('SHADOWED');

    // Run 2 (Replay identical event & variant)
    const job2 = await orchestrator.processVariant(sampleEvent, sampleVariantV1, testAudience);

    // Distribution key must match
    expect(job1.distribution_key).toBe(job2.distribution_key);
    expect(job1.message_hash).toBe(job2.message_hash);
    expect(job1.distribution_id).toBe(job2.distribution_id);

    // Verify repository only has 1 job
    const repo = orchestrator.getRepository();
    const jobs = await repo.listJobs();
    expect(jobs.length).toBe(1);

    // Verify audit log has duplicate recorded
    const audits = await repo.listAuditRecords();
    expect(audits.length).toBe(2);
    expect(audits[1].decision).toBe('DUPLICATE_SUPPRESSED');
  });

  it('changes editorial version: produces new distribution lineage', async () => {
    const orchestrator = new DistributionOrchestrator();

    // Process v1
    const jobV1 = await orchestrator.processVariant(sampleEvent, sampleVariantV1, testAudience);

    // Create v2 variant with updated editorial key
    const sampleVariantV2: ChannelVariant = {
      ...sampleVariantV1,
      variant_id: 'v2000000-0000-0000-0000-000000000002',
      editorial_key: 'edt_ecb_v2',
      variant_key: 'var_ecb_tg_v2',
      body: 'Governing council acts in line with consensus projections. Upgraded growth caveats added.'
    };

    // Process v2
    const jobV2 = await orchestrator.processVariant(sampleEvent, sampleVariantV2, testAudience);

    // Keys must differ
    expect(jobV1.distribution_key).not.toBe(jobV2.distribution_key);
    expect(jobV1.distribution_id).not.toBe(jobV2.distribution_id);

    // Repository now holds both distinct versioned jobs
    const repo = orchestrator.getRepository();
    const jobs = await repo.listJobs();
    expect(jobs.length).toBe(2);
  });
});
