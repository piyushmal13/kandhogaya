/**
 * iFXTrades OS — Editorial Schema & Contract Tests
 * Location: /ifx-os/engine/editorial/__tests__/editorialSchema.test.ts
 */

import { describe, it, expect } from 'vitest';
import { randomUUID } from 'crypto';
import {
  zCanonicalEditorialObject,
  zChannelVariant,
  zMediaBrief,
  zSeoMetadata
} from '../../../contracts/editorial';

describe('Editorial Zod Schema Contracts', () => {
  it('validates a well-formed CanonicalEditorialObject', () => {
    const validCanonical = {
      editorial_id: randomUUID(),
      event_id: randomUUID(),
      event_key: 'event:ecb-rate-jan-2026',
      research_id: randomUUID(),
      editorial_key: 'editorial:ecb-rate-jan-2026:v1',
      headline: 'European Central Bank Keeps Policy Rates Unchanged at 4.00%',
      subheadline: 'Governing Council maintains restrictive stance across Eurozone member states.',
      summary: 'The ECB Governing Council decided to leave the three key interest rates unchanged at 4.00%.',
      why_it_matters: 'The steady rate policy reinforces market expectations that rate cuts will not be delivered hastily.',
      key_facts: [
        {
          id: 'fact-1',
          text: 'Deposit facility rate was held at 4.00%.',
          type: 'FACT' as const,
          metric: 'Deposit Rate',
          actual: 4.0,
          forecast: 4.0,
          previous: 4.0,
          unit: 'percent',
          evidence_refs: ['ev-1']
        }
      ],
      market_context: ['Euro sovereign bond yields stabilized after the statement.'],
      analyst_takeaways: ['The central bank remains strictly data-dependent.'],
      scenarios: [
        {
          scenario_id: 'scen-1',
          condition: 'If core inflation remains sticky above 2.5%',
          expected_direction: 'NEUTRAL' as const,
          affected_assets: ['EUR'],
          affected_instruments: ['EURUSD'],
          rationale: 'Persistent services inflation argues for protracted pause.',
          confidence: 'HIGH' as const,
          invalidation_condition: 'Sharp contraction in credit growth.'
        }
      ],
      risk_notes: ['Wage growth remains elevated.'],
      uncertainties: ['Energy price transmission dynamics.'],
      source_references: [
        {
          source_id: 'ecb-press',
          source_name: 'European Central Bank',
          url: 'https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.mp260122.en.html',
          title: 'Monetary Policy Decisions',
          tier: 1
        }
      ],
      disclaimer: 'Disclaimer: This report is for educational purposes only and not investment advice.',
      content_type: 'CENTRAL_BANK_UPDATE' as const,
      priority: 'HIGH' as const,
      language: 'en-IN',
      editorial_status: 'DRAFT' as const,
      schema_version: 'v1.0.0',
      prompt_version: 'v1.0.0',
      policy_version: 'v1.0.0',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    const parsed = zCanonicalEditorialObject.safeParse(validCanonical);
    expect(parsed.success).toBe(true);
  });

  it('rejects canonical object with invalid UUID or missing key facts', () => {
    const invalid = {
      editorial_id: 'not-a-uuid',
      event_id: randomUUID(),
      event_key: 'event:test',
      research_id: randomUUID(),
      editorial_key: 'editorial:test',
      headline: 'Short',
      subheadline: 'Short',
      summary: 'Short',
      why_it_matters: 'Short',
      key_facts: [], // empty facts
      scenarios: [],
      source_references: [],
      disclaimer: 'Short',
      content_type: 'UNKNOWN_TYPE',
      priority: 'HIGH',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    const parsed = zCanonicalEditorialObject.safeParse(invalid);
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues.some(i => i.path.includes('editorial_id'))).toBe(true);
      expect(parsed.error.issues.some(i => i.path.includes('key_facts'))).toBe(true);
    }
  });

  it('validates ChannelVariant schema with SEO metadata and media brief', () => {
    const validVariant = {
      variant_id: randomUUID(),
      editorial_id: randomUUID(),
      editorial_key: 'editorial:test:v1',
      variant_key: 'variant:website:test',
      channel: 'WEBSITE' as const,
      headline: 'US CPI Rises 3.1% YoY in January Meeting Expectations',
      dek: 'Energy declines counterbalanced by persistent core services inflation.',
      body: 'Detailed longform report containing extensive macroeconomic analysis of the release.',
      summary: 'US CPI rose 3.1% YoY in January.',
      seo_metadata: {
        slug_candidate: 'us-cpi-january-2026',
        seo_title: 'US CPI January 2026 Report | iFXTrades',
        meta_description: 'Comprehensive institutional analysis of the January US CPI inflation print.',
        canonical_topic: 'Inflation & Monetary Policy',
        entity_tags: ['CPI', 'USD', 'Federal Reserve']
      },
      key_facts: [],
      scenarios: [],
      sources: [],
      disclaimer: 'Disclaimer: For educational research purposes only.',
      character_count: 85,
      word_count: 12,
      variant_status: 'DRAFT' as const
    };

    const parsed = zChannelVariant.safeParse(validVariant);
    expect(parsed.success).toBe(true);
  });
});
