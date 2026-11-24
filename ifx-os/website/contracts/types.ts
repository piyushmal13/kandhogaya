/**
 * iFXTrades OS — Website Intelligence Read Models & Contracts
 * Location: /ifx-os/website/contracts/types.ts
 * 
 * Strict public read contracts and Zod schemas for website consumption.
 * Guarantees that internal AI prompts, raw provider diagnostics, database keys,
 * and private research fields never leak to the public web interface.
 */

import { z } from 'zod';

export type MarketDataStatus = 'live' | 'delayed' | 'stale_cache' | 'unconfigured' | 'last_known' | 'unavailable' | 'reference_rate';

export const zMarketDataStatus = z.enum(['live', 'delayed', 'stale_cache', 'unconfigured', 'last_known', 'unavailable', 'reference_rate']);

export interface WebsiteMarketQuote {
  symbol: string; // e.g. "EUR/USD", "XAU/USD"
  price: number | null;
  change_24h_pct: number | null;
  bid: number | null;
  ask: number | null;
  status: MarketDataStatus;
  timestamp: string; // ISO 8601 UTC
  delay_seconds: number;
  source: string;
}

export const zWebsiteMarketQuote = z.object({
  symbol: z.string().min(3),
  price: z.number().nullable(),
  change_24h_pct: z.number().nullable(),
  bid: z.number().nullable().optional(),
  ask: z.number().nullable().optional(),
  status: zMarketDataStatus,
  timestamp: z.string().min(10),
  delay_seconds: z.number().int().min(0),
  source: z.string().min(2)
});

export interface LatestEvent {
  id: string;
  event_key: string;
  title: string;
  category: string;
  country: string;
  currency: string;
  impact_score: number; // 0 to 100
  impact_tier: 'HIGH' | 'MEDIUM' | 'LOW';
  affected_currencies: string[];
  summary: string;
  source_name: string;
  source_url: string;
  published_at: string; // ISO 8601 UTC
}

export const zLatestEvent = z.object({
  id: z.string().min(1),
  event_key: z.string().min(1),
  title: z.string().min(5),
  category: z.string().min(2),
  country: z.string().min(2),
  currency: z.string().min(2),
  impact_score: z.number().min(0).max(100),
  impact_tier: z.enum(['HIGH', 'MEDIUM', 'LOW']),
  affected_currencies: z.array(z.string()),
  summary: z.string().min(10),
  source_name: z.string().min(1),
  source_url: z.string().url(),
  published_at: z.string().min(10)
});

export interface WebsiteScenario {
  condition: string;
  expected_direction: 'BULLISH' | 'BEARISH' | 'NEUTRAL' | 'VOLATILE';
  affected_assets: string[];
  rationale: string;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  invalidation_condition: string;
}

export const zWebsiteScenario = z.object({
  condition: z.string().min(5),
  expected_direction: z.enum(['BULLISH', 'BEARISH', 'NEUTRAL', 'VOLATILE']),
  affected_assets: z.array(z.string()).min(1),
  rationale: z.string().min(5),
  confidence: z.enum(['HIGH', 'MEDIUM', 'LOW']),
  invalidation_condition: z.string().min(5)
});

export interface WebsiteFact {
  text: string;
  actual?: string | number | null;
  forecast?: string | number | null;
  previous?: string | number | null;
}

export const zWebsiteFact = z.object({
  text: z.string().min(3),
  actual: z.union([z.string(), z.number()]).nullable().optional(),
  forecast: z.union([z.string(), z.number()]).nullable().optional(),
  previous: z.union([z.string(), z.number()]).nullable().optional()
});

export interface TopDriver {
  event_id: string;
  headline: string;
  subheadline: string;
  category: string;
  impact_score: number;
  impact_tier: 'HIGH' | 'MEDIUM' | 'LOW';
  affected_assets: string[];
  key_facts: WebsiteFact[];
  scenarios: WebsiteScenario[];
  why_it_matters: string;
  source_name: string;
  source_url: string;
  published_at: string;
}

export const zTopDriver = z.object({
  event_id: z.string().min(1),
  headline: z.string().min(10),
  subheadline: z.string().min(5),
  category: z.string().min(2),
  impact_score: z.number().min(0).max(100),
  impact_tier: z.enum(['HIGH', 'MEDIUM', 'LOW']),
  affected_assets: z.array(z.string()),
  key_facts: z.array(zWebsiteFact).min(1),
  scenarios: z.array(zWebsiteScenario).min(1),
  why_it_matters: z.string().min(10),
  source_name: z.string().min(1),
  source_url: z.string().url(),
  published_at: z.string().min(10)
});

export interface EconomicRelease {
  id: string;
  event_name: string;
  country: string;
  currency: string;
  scheduled_time: string; // ISO 8601 UTC
  actual: number | null;
  forecast: number | null;
  previous: number | null;
  revised_previous: number | null;
  unit: string | null;
  impact: 'low' | 'medium' | 'high' | 'extreme';
  status: 'scheduled' | 'released' | 'revised' | 'cancelled' | 'unavailable';
  is_released: boolean;
  source: string;
}

export const zEconomicRelease = z.object({
  id: z.string().min(1),
  event_name: z.string().min(3),
  country: z.string().min(2),
  currency: z.string().min(2),
  scheduled_time: z.string().min(10),
  actual: z.number().nullable(),
  forecast: z.number().nullable(),
  previous: z.number().nullable(),
  revised_previous: z.number().nullable(),
  unit: z.string().nullable().optional(),
  impact: z.enum(['low', 'medium', 'high', 'extreme']),
  status: z.enum(['scheduled', 'released', 'revised', 'cancelled', 'unavailable']),
  is_released: z.boolean(),
  source: z.string().min(1)
});

export interface EditorialStory {
  editorial_id: string;
  slug: string;
  headline: string;
  subheadline: string;
  summary: string;
  why_it_matters: string;
  key_facts: WebsiteFact[];
  analyst_takeaways: string[];
  scenarios: WebsiteScenario[];
  risk_notes: string[];
  uncertainties: string[];
  source_references: Array<{
    source_name: string;
    url: string;
    title: string;
  }>;
  disclaimer: string;
  published_at: string;
  reading_time_minutes: number;
}

export const zEditorialStory = z.object({
  editorial_id: z.string().min(1),
  slug: z.string().min(3),
  headline: z.string().min(10),
  subheadline: z.string().min(5),
  summary: z.string().min(20),
  why_it_matters: z.string().min(10),
  key_facts: z.array(zWebsiteFact).min(1),
  analyst_takeaways: z.array(z.string()).min(1),
  scenarios: z.array(zWebsiteScenario).min(1),
  risk_notes: z.array(z.string()).default([]),
  uncertainties: z.array(z.string()).default([]),
  source_references: z.array(
    z.object({
      source_name: z.string().min(1),
      url: z.string().url(),
      title: z.string().min(1)
    })
  ).min(1),
  disclaimer: z.string().min(10),
  published_at: z.string().min(10),
  reading_time_minutes: z.number().int().min(1)
});

export interface HomepageIntelligence {
  top_driver: TopDriver | null;
  live_pulse: LatestEvent[];
  upcoming_releases: EconomicRelease[];
  featured_research: EditorialStory[];
  market_snapshot: WebsiteMarketQuote[];
  as_of: string;
}

export const zHomepageIntelligence = z.object({
  top_driver: zTopDriver.nullable(),
  live_pulse: z.array(zLatestEvent),
  upcoming_releases: z.array(zEconomicRelease),
  featured_research: z.array(zEditorialStory),
  market_snapshot: z.array(zWebsiteMarketQuote),
  as_of: z.string().min(10)
});

/**
 * Strict Security Guardrail:
 * Checks any object recursively to verify forbidden private fields
 * never leak into website read models.
 */
const FORBIDDEN_KEYS = new Set([
  'prompt',
  'internal_prompt',
  'system_instruction',
  'gemini',
  'gemini_key',
  'api_key',
  'apikey',
  'secret',
  'service_role',
  'service_key',
  'quality_gates',
  'quality_gate_diagnostics',
  'raw_provider_response',
  'raw_diagnostics',
  'database_url',
  'connection_string',
  'private_research_payload'
]);

export function assertNoInternalLeakage(data: unknown, path = 'root'): void {
  if (data === null || data === undefined || typeof data !== 'object') {
    return;
  }

  if (Array.isArray(data)) {
    data.forEach((item, idx) => assertNoInternalLeakage(item, `${path}[${idx}]`));
    return;
  }

  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    const lowerKey = key.toLowerCase();
    if (
      FORBIDDEN_KEYS.has(lowerKey) ||
      lowerKey.includes('prompt') ||
      lowerKey.includes('gemini') ||
      lowerKey.includes('secret') ||
      lowerKey.includes('apikey') ||
      lowerKey.includes('api_key') ||
      lowerKey.includes('service_role') ||
      lowerKey.includes('service_key') ||
      lowerKey.includes('quality_gate')
    ) {
      throw new Error(`[Security Violation]: Forbidden internal key "${key}" detected at ${path}.${key}`);
    }
    assertNoInternalLeakage(value, `${path}.${key}`);
  }
}
