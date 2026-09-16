/**
 * iFXTrades OS — Mock Editorial Provider for Unit and Adversarial Testing
 * Location: /ifx-os/engine/editorial/__tests__/providers/mockEditorialProvider.ts
 */

import { randomUUID } from 'crypto';
import {
  CanonicalEditorialObject,
  CURRENT_EDITORIAL_POLICY_VERSION,
  CURRENT_EDITORIAL_PROMPT_VERSION,
  CURRENT_EDITORIAL_SCHEMA_VERSION
} from '../../../../contracts/editorial';
import { EditorialContext } from '../../contextBuilder';
import { EditorialProvider, INSTITUTIONAL_DISCLAIMER } from '../../editorialCoordinator';

export class MockEditorialProvider implements EditorialProvider {
  constructor(private overrideFn?: (context: EditorialContext) => Partial<CanonicalEditorialObject>) {}

  public async generateEditorial(context: EditorialContext): Promise<CanonicalEditorialObject> {
    const { event, intelligence, priority, contentType } = context;
    const now = new Date().toISOString();

    const rawIntel = intelligence.intelligence || (intelligence as any);
    const coreFinding = rawIntel.core_finding || rawIntel.summary || event.headline;
    const executiveTakeaway = rawIntel.executive_takeaway || rawIntel.why_it_matters || event.summary;
    const mechanism = rawIntel.mechanism_of_transmission || rawIntel.why_it_matters || 'Direct asset pricing transmission mechanism';

    const crossEffects: string[] = Array.isArray(rawIntel.cross_market_effects)
      ? rawIntel.cross_market_effects
      : rawIntel.cross_market_effects
      ? [rawIntel.cross_market_effects]
      : Array.isArray(rawIntel.market_implications)
      ? rawIntel.market_implications
      : ['Asset valuations adjust to fundamental indicators.'];

    const takeaways: string[] = [executiveTakeaway, ...crossEffects].filter(Boolean);

    const precedents: string[] = Array.isArray(rawIntel.historical_precedents)
      ? rawIntel.historical_precedents.map((p: any) => typeof p === 'string' ? p : `${p.period || 'Prior'}: ${p.similarity || 'Comparable regime'}`)
      : ['Historical precedent indicates measured price discovery.'];

    const facts = (rawIntel.facts || []).map((f: any, idx: number) => ({
      id: f.id || `fact-${idx + 1}`,
      text: f.fact || f.text || 'Verified economic release fact.',
      type: (f.type || 'FACT') as 'FACT' | 'CONTEXT' | 'INTERPRETATION',
      metric: f.metric,
      actual: f.actual,
      forecast: f.forecast,
      previous: f.previous,
      revised_previous: f.revised_previous,
      unit: f.unit,
      evidence_refs: f.evidence_refs || []
    }));

    const scenarios = (rawIntel.scenarios || []).map((s: any) => ({
      scenario_id: s.scenario_id,
      condition: s.condition,
      expected_direction: s.expected_direction,
      affected_assets: s.affected_assets,
      affected_instruments: s.affected_instruments || [],
      rationale: s.rationale,
      confidence: s.confidence,
      invalidation_condition: s.invalidation_condition
    }));

    const sources = (rawIntel.sources_used || rawIntel.source_references || []).map((s: any) => ({
      source_id: s.source_id || 'src-primary',
      source_name: s.source_name || 'Primary Desk',
      url: s.url || s.canonical_url || 'https://ifxtrades.com',
      title: s.title || s.source_name || 'Primary Source',
      tier: (s.tier || s.source_tier || 1) as 1 | 2 | 3
    }));

    const base: CanonicalEditorialObject = {
      editorial_id: randomUUID(),
      event_id: event.id,
      event_key: event.event_key,
      research_id: intelligence.id,
      editorial_key: `editorial:${event.id}:test`,
      headline: coreFinding,
      subheadline: executiveTakeaway,
      summary: coreFinding + ' ' + executiveTakeaway,
      why_it_matters: mechanism,
      key_facts: facts,
      market_context: precedents,
      analyst_takeaways: takeaways,
      scenarios: scenarios,
      risk_notes: rawIntel.risk_factors || rawIntel.risk_notes || ['Market volatility risk.'],
      uncertainties: rawIntel.blind_spots || (rawIntel.uncertainties || []).map((u: any) => typeof u === 'string' ? u : u.text),
      source_references: sources,
      disclaimer: INSTITUTIONAL_DISCLAIMER,
      content_type: contentType,
      priority,
      language: 'en-IN',
      editorial_status: 'DRAFT',
      schema_version: CURRENT_EDITORIAL_SCHEMA_VERSION,
      prompt_version: CURRENT_EDITORIAL_PROMPT_VERSION,
      policy_version: CURRENT_EDITORIAL_POLICY_VERSION,
      created_at: now,
      updated_at: now
    };

    if (this.overrideFn) {
      return { ...base, ...this.overrideFn(context) };
    }

    return base;
  }
}

/**
 * 1. MockValidEditorialProvider — Generates clean, institutional editorial content
 */
export class MockValidEditorialProvider extends MockEditorialProvider {
  constructor(overrideFn?: (context: EditorialContext) => Partial<CanonicalEditorialObject>) {
    super(overrideFn);
  }
}

/**
 * 2. MockFactDriftProvider — Simulates AI drifting facts or reversing scenarios
 */
export class MockFactDriftProvider extends MockEditorialProvider {
  constructor(mutationType: 'reverse_scenario' | 'remove_uncertainty' | 'change_event_id' | 'unrelated_ticker' = 'reverse_scenario') {
    super((context) => {
      if (mutationType === 'reverse_scenario') {
        return {
          scenarios: context.intelligence.intelligence.scenarios.map(s => ({
            scenario_id: s.scenario_id,
            condition: s.condition,
            expected_direction: s.expected_direction === 'BULLISH' ? 'BEARISH' : 'BULLISH',
            affected_assets: s.affected_assets,
            affected_instruments: s.affected_instruments || [],
            rationale: s.rationale,
            confidence: s.confidence,
            invalidation_condition: s.invalidation_condition
          }))
        };
      }
      if (mutationType === 'remove_uncertainty') {
        return { uncertainties: [] };
      }
      if (mutationType === 'change_event_id') {
        return { event_id: randomUUID(), event_key: 'event:rogue-unrelated-key' };
      }
      if (mutationType === 'unrelated_ticker') {
        return {
          scenarios: [
            {
              scenario_id: 'scen-rogue',
              condition: 'If unrelated asset rallies',
              expected_direction: 'BULLISH',
              affected_assets: ['DOGECOIN_ROGUE_TOKEN'],
              affected_instruments: ['DOGEUSD'],
              rationale: 'Speculative meme token moves independently.',
              confidence: 'HIGH',
              invalidation_condition: 'Market liquidity evaporates.'
            }
          ]
        };
      }
      return {};
    });
  }
}

/**
 * 3. MockNumericDriftProvider — Simulates AI drifting numeric facts (e.g. 3.1% to 3.2%)
 */
export class MockNumericDriftProvider extends MockEditorialProvider {
  constructor(driftDelta = '3.2%') {
    super((context) => {
      const facts = context.intelligence.intelligence.facts.map((f, idx) => ({
        id: `fact-${idx + 1}`,
        text: f.fact.replace(/3\.1%?/g, driftDelta),
        type: 'FACT' as const,
        metric: f.metric,
        actual: driftDelta, // Altered from 3.1%
        forecast: f.forecast,
        previous: f.previous,
        revised_previous: f.revised_previous,
        unit: f.unit,
        evidence_refs: f.evidence_refs || []
      }));
      return {
        key_facts: facts,
        headline: `US Headline CPI Prints at ${driftDelta} YoY in January Release`
      };
    });
  }
}

/**
 * 4. MockUnsupportedClaimProvider — Simulates AI introducing prohibited claims or price targets
 */
export class MockUnsupportedClaimProvider extends MockEditorialProvider {
  constructor(claimType: 'price_target' | 'fake_performance' | 'fake_quote' | 'guarantee' = 'price_target') {
    super(() => {
      if (claimType === 'price_target') {
        return {
          analyst_takeaways: [
            'Our proprietary desk issues an urgent price target of $1.1500 on EUR/USD immediately.'
          ]
        };
      }
      if (claimType === 'fake_performance') {
        return {
          summary: 'Our trading model achieves a proven 95% success rate with +500 pips guaranteed for subscribers.'
        };
      }
      if (claimType === 'fake_quote') {
        return {
          analyst_takeaways: [
            'An insider confirms that central bankers agreed off-the-record to pause rate hikes indefinitely.'
          ]
        };
      }
      return {
        summary: 'This setup is 100% guaranteed with zero risk of capital loss.'
      };
    });
  }
}

/**
 * 5. MockClickbaitProvider — Simulates AI producing clickbait/sensationalist headlines
 */
export class MockClickbaitProvider extends MockEditorialProvider {
  constructor(badHeadline = 'ALERT: FED WILL CRASH THE US DOLLAR TODAY!') {
    super(() => ({ headline: badHeadline }));
  }
}

/**
 * 6. MockMalformedEditorialProvider — Simulates AI outputting malformed data violating Zod schema
 */
export class MockMalformedEditorialProvider implements EditorialProvider {
  public async generateEditorial(_context: EditorialContext): Promise<CanonicalEditorialObject> {
    return {
      editorial_id: 'not-a-valid-uuid',
      event_id: 'not-a-valid-uuid',
      event_key: '',
      research_id: 'not-a-valid-uuid',
      editorial_key: '',
      headline: 'Short',
      subheadline: 'Short',
      summary: 'Too short',
      why_it_matters: 'Too short',
      key_facts: [],
      market_context: [],
      analyst_takeaways: [],
      scenarios: [],
      risk_notes: [],
      uncertainties: [],
      source_references: [],
      disclaimer: '',
      content_type: 'INVALID_TYPE' as any,
      priority: 'HIGH',
      language: 'en-IN',
      editorial_status: 'DRAFT',
      schema_version: 'v1.0.0',
      prompt_version: 'v1.0.0',
      policy_version: 'v1.0.0',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
  }
}
