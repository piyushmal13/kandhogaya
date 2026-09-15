/**
 * iFXTrades OS — Numeric Consistency Validator Tests
 * Location: /ifx-os/engine/editorial/__tests__/numericConsistency.test.ts
 */

import { describe, it, expect } from 'vitest';
import { randomUUID } from 'crypto';
import { validateNumericConsistency } from '../validation/numericConsistencyValidator';
import { CanonicalEditorialObject, ChannelVariant } from '../../../contracts/editorial';

function createMockCanonical(facts: Array<{ id: string; metric?: string; actual?: any; forecast?: any; previous?: any; text: string }>): CanonicalEditorialObject {
  return {
    editorial_id: randomUUID(),
    event_id: randomUUID(),
    event_key: 'event:test',
    research_id: randomUUID(),
    editorial_key: 'editorial:test:v1',
    headline: 'US CPI Slows to 3.1% YoY in January Meeting Consensus',
    subheadline: 'Headline inflation prints at 3.1% against 3.4% prior.',
    summary: 'The Labor Department released January CPI figures showing annualized price growth of 3.1%.',
    why_it_matters: 'Monetary policy implications remain focal as disinflation continues.',
    key_facts: facts.map(f => ({
      id: f.id,
      text: f.text,
      type: 'FACT' as const,
      metric: f.metric,
      actual: f.actual,
      forecast: f.forecast,
      previous: f.previous,
      evidence_refs: []
    })),
    market_context: [],
    analyst_takeaways: ['Data supports gradual policy recalibration.'],
    scenarios: [
      {
        scenario_id: 'scen-1',
        condition: 'If shelter costs decline further',
        expected_direction: 'BULLISH',
        affected_assets: ['Bonds'],
        affected_instruments: ['US10Y'],
        rationale: 'Yields could adjust lower.',
        confidence: 'HIGH',
        invalidation_condition: 'Core CPI reaccelerates.'
      }
    ],
    risk_notes: [],
    uncertainties: [],
    source_references: [
      {
        source_id: 'src-1',
        source_name: 'BLS',
        url: 'https://www.bls.gov',
        title: 'CPI Report',
        tier: 1
      }
    ],
    disclaimer: 'Disclaimer: Institutional analytical purposes only.',
    content_type: 'ECONOMIC_RELEASE',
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

function createMockVariant(channel: any, facts: Array<{ id: string; metric?: string; actual?: any; forecast?: any; previous?: any; text: string }>, body?: string): ChannelVariant {
  const b = body || 'US CPI rose 3.1% YoY in January. Previous was 3.4%.';
  return {
    variant_id: randomUUID(),
    editorial_id: randomUUID(),
    editorial_key: 'editorial:test:v1',
    variant_key: `variant:${channel}:test`,
    channel,
    headline: 'US CPI Prints 3.1% YoY in January',
    body: b,
    summary: 'US CPI rose 3.1%',
    key_facts: facts.map(f => ({
      id: f.id,
      text: f.text,
      type: 'FACT' as const,
      metric: f.metric,
      actual: f.actual,
      forecast: f.forecast,
      previous: f.previous,
      evidence_refs: []
    })),
    scenarios: [],
    sources: [],
    disclaimer: 'Disclaimer: Not financial advice.',
    character_count: b.length,
    word_count: 20,
    variant_status: 'APPROVED'
  };
}

describe('Numeric Consistency Validator', () => {
  it('passes when all variant numbers match canonical facts exactly', () => {
    const canonical = createMockCanonical([
      { id: 'f1', metric: 'CPI', actual: '3.1%', forecast: '3.1%', previous: '3.4%', text: 'US CPI was 3.1%' }
    ]);
    const variants = [
      createMockVariant('WEBSITE', [
        { id: 'f1', metric: 'CPI', actual: '3.1%', forecast: '3.1%', previous: '3.4%', text: 'US CPI was 3.1%' }
      ]),
      createMockVariant('TELEGRAM', [
        { id: 'f1', metric: 'CPI', actual: '3.1%', forecast: '3.1%', previous: '3.4%', text: 'US CPI was 3.1%' }
      ])
    ];

    const result = validateNumericConsistency(canonical, variants);
    expect(result.valid).toBe(true);
    expect(result.errors.length).toBe(0);
  });

  it('rejects when variant fact actual is altered (numeric drift)', () => {
    const canonical = createMockCanonical([
      { id: 'f1', metric: 'CPI', actual: '3.1%', forecast: '3.1%', previous: '3.4%', text: 'US CPI was 3.1%' }
    ]);
    const variants = [
      createMockVariant('TELEGRAM', [
        { id: 'f1', metric: 'CPI', actual: '3.5%', forecast: '3.1%', previous: '3.4%', text: 'US CPI was 3.5%' }
      ])
    ];

    const result = validateNumericConsistency(canonical, variants);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('Numeric mismatch in TELEGRAM fact [f1]'))).toBe(true);
  });

  it('detects unauthorized rogue percentage in variant body associated with metric', () => {
    const canonical = createMockCanonical([
      { id: 'f1', metric: 'CPI', actual: '3.1%', forecast: '3.1%', previous: '3.4%', text: 'US CPI was 3.1%' }
    ]);
    // Variant body claims CPI rose 5.8%
    const rogueVariant = createMockVariant('WHATSAPP', [
      { id: 'f1', metric: 'CPI', actual: '3.1%', forecast: '3.1%', previous: '3.4%', text: 'US CPI was 3.1%' }
    ], 'US CPI accelerated unexpectedly to 5.8% according to new estimates.');

    const result = validateNumericConsistency(canonical, [rogueVariant]);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('Unauthorized number "5.8%"'))).toBe(true);
  });
});
