/**
 * iFXTrades OS — Channel Variant Generation Tests
 * Location: /ifx-os/engine/editorial/__tests__/variantGeneration.test.ts
 */

import { describe, it, expect } from 'vitest';
import { randomUUID } from 'crypto';
import {
  generateAllChannelVariants,
  generateWebsiteVariant,
  generateTelegramVariant,
  generateWhatsAppVariant,
  generateLinkedInVariant,
  generateInstagramVariant,
  generateEmailVariant
} from '../variantGenerator';
import { CanonicalEditorialObject } from '../../../contracts/editorial';

function createSampleCanonical(): CanonicalEditorialObject {
  return {
    editorial_id: randomUUID(),
    event_id: randomUUID(),
    event_key: 'event:ecb-hold-2026',
    research_id: randomUUID(),
    editorial_key: 'editorial:ecb-hold-2026:v1',
    headline: 'European Central Bank Holds Key Rates Unchanged at 4.00% Across Eurozone',
    subheadline: 'Governing Council maintains steady policy posture as disinflation progresses slowly.',
    summary: 'The ECB Governing Council decided to keep the three key ECB interest rates unchanged. The deposit facility rate remains at 4.00%, main refinancing operations at 4.50%, and marginal lending facility at 4.75%.',
    why_it_matters: 'The decision cements the ECB commitment to keeping rates in restrictive territory until underlying price pressures convincingly moderate toward the 2% medium-term target.',
    key_facts: [
      {
        id: 'fact-1',
        text: 'Deposit facility rate remained steady at 4.00%.',
        type: 'FACT',
        metric: 'ECB Deposit Rate',
        actual: '4.00%',
        forecast: '4.00%',
        previous: '4.00%',
        unit: 'percent',
        evidence_refs: ['ev-1']
      }
    ],
    market_context: ['Euro sovereign bond spreads tightened slightly following the release.'],
    analyst_takeaways: [
      'The Governing Council continues its data-dependent, meeting-by-meeting approach.',
      'Staff projections indicate headline inflation reaching target in 2026.'
    ],
    scenarios: [
      {
        scenario_id: 'scen-ecb-1',
        condition: 'If negotiated wage growth moderates faster than anticipated in Q1',
        expected_direction: 'BEARISH',
        affected_assets: ['EUR', 'Eurozone Bonds'],
        affected_instruments: ['EURUSD', 'GER10Y'],
        rationale: 'Faster labor cost easing could bring forward the timing of an initial policy rate reduction.',
        confidence: 'HIGH',
        invalidation_condition: 'Energy price spikes reinflate headline index.'
      }
    ],
    risk_notes: ['Elevated domestic price pressures in services sector.'],
    uncertainties: ['Geopolitical fragmentation risks affecting trade channels.'],
    source_references: [
      {
        source_id: 'ecb-statement',
        source_name: 'European Central Bank',
        url: 'https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.mp260122.en.html',
        title: 'Monetary Policy Decisions - January 2026',
        tier: 1
      }
    ],
    disclaimer: 'Disclaimer: This intelligence brief is strictly for analytical and educational purposes.',
    content_type: 'CENTRAL_BANK_UPDATE',
    priority: 'HIGH',
    language: 'en-IN',
    editorial_status: 'APPROVED',
    schema_version: 'v1.0.0',
    prompt_version: 'v1.0.0',
    policy_version: 'v1.0.0',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
}

describe('Deterministic Channel Variant Generation', () => {
  const canonical = createSampleCanonical();

  it('generates all 6 channel variants', () => {
    const variants = generateAllChannelVariants(canonical);
    expect(variants.length).toBe(6);

    const channels = variants.map(v => v.channel);
    expect(channels).toContain('WEBSITE');
    expect(channels).toContain('TELEGRAM');
    expect(channels).toContain('WHATSAPP');
    expect(channels).toContain('LINKEDIN');
    expect(channels).toContain('INSTAGRAM');
    expect(channels).toContain('EMAIL');
  });

  it('generates a compliant WEBSITE variant with SEO metadata and longform structure', () => {
    const v = generateWebsiteVariant(canonical);
    expect(v.channel).toBe('WEBSITE');
    expect(v.character_count).toBeGreaterThanOrEqual(500);
    expect(v.seo_metadata).toBeDefined();
    expect(v.seo_metadata?.slug_candidate).toBeTruthy();
    expect(v.seo_metadata?.seo_title.length).toBeLessThanOrEqual(70);
    expect(v.seo_metadata?.meta_description.length).toBeLessThanOrEqual(160);
    expect(v.sources.length).toBeGreaterThanOrEqual(1);
  });

  it('generates a compliant TELEGRAM variant with clear formatting and bounds', () => {
    const v = generateTelegramVariant(canonical);
    expect(v.channel).toBe('TELEGRAM');
    expect(v.character_count).toBeLessThanOrEqual(4096);
    expect(v.body).toContain('Summary:');
    expect(v.body).toContain('Verified Facts:');
    expect(v.body).toContain('Disclaimer:');
  });

  it('generates a compliant WHATSAPP variant with scannable layout', () => {
    const v = generateWhatsAppVariant(canonical);
    expect(v.channel).toBe('WHATSAPP');
    expect(v.character_count).toBeLessThanOrEqual(4096);
    expect(v.body).toContain('*Key Verified Data:*');
  });

  it('generates a compliant LINKEDIN variant with professional hashtags and macro perspective', () => {
    const v = generateLinkedInVariant(canonical);
    expect(v.channel).toBe('LINKEDIN');
    expect(v.character_count).toBeLessThanOrEqual(3000);
    expect(v.body).toContain('#MacroEconomics');
    expect(v.body).toContain('Analytical Takeaways:');
  });

  it('generates a compliant INSTAGRAM variant with a structured media brief', () => {
    const v = generateInstagramVariant(canonical);
    expect(v.channel).toBe('INSTAGRAM');
    expect(v.character_count).toBeLessThanOrEqual(2200);
    expect(v.media_brief).toBeDefined();
    expect(v.media_brief?.visual_type).toBe('CHART_CARD');
    expect(v.media_brief?.brand_tone).toBe('institutional_dark');
    expect(v.media_brief?.aspect_ratio).toBe('1:1');
    expect(v.body).toContain('#ForexNews');
  });

  it('generates a compliant EMAIL variant with subject and preview bounds', () => {
    const v = generateEmailVariant(canonical);
    expect(v.channel).toBe('EMAIL');
    expect(v.headline.length).toBeLessThanOrEqual(80);
    expect(v.dek?.length).toBeLessThanOrEqual(140);
    expect(v.body).toContain('EXECUTIVE SUMMARY');
    expect(v.body).toContain('KEY VERIFIED METRICS');
  });

  it('computes unique, deterministic variant keys', () => {
    const v1 = generateTelegramVariant(canonical);
    const v2 = generateTelegramVariant(canonical);
    expect(v1.variant_key).toBe(v2.variant_key);

    const vEmail = generateEmailVariant(canonical);
    expect(v1.variant_key).not.toBe(vEmail.variant_key);
  });
});
