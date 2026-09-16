/**
 * iFXTrades OS — Structured AI Intelligence Contracts & Zod Schemas
 * Location: /ifx-os/contracts/intelligence.ts
 */

import { z } from 'zod';

export type AssertionType =
  | 'FACT'
  | 'CONTEXT'
  | 'INTERPRETATION'
  | 'SCENARIO'
  | 'UNCERTAINTY'
  | 'OPEN_QUESTION';

export type ConfidenceLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export type MarketDirection = 'BULLISH' | 'BEARISH' | 'NEUTRAL' | 'VOLATILE';

export type QualityGateStatus = 'PASS' | 'PASS_WITH_WARNINGS' | 'FAIL';

export const zConfidenceLevel = z.enum(['LOW', 'MEDIUM', 'HIGH']);
export const zAssertionType = z.enum([
  'FACT',
  'CONTEXT',
  'INTERPRETATION',
  'SCENARIO',
  'UNCERTAINTY',
  'OPEN_QUESTION'
]);
export const zMarketDirection = z.enum(['BULLISH', 'BEARISH', 'NEUTRAL', 'VOLATILE']);
export const zQualityGateStatus = z.enum(['PASS', 'PASS_WITH_WARNINGS', 'FAIL']);

export const zSourceReference = z.object({
  evidence_id: z.string().min(1, 'evidence_id is required'),
  source_id: z.string().min(1, 'source_id is required'),
  source_name: z.string().min(1, 'source_name is required'),
  canonical_url: z.string().url('canonical_url must be a valid URL'),
  source_tier: z.number().int().min(1).max(3),
  published_at: z.string().optional(),
  excerpt_snippet: z.string().optional()
});

export const zResearchAssertion = z.object({
  id: z.string().min(1, 'id is required'),
  text: z.string().min(5, 'assertion text must be descriptive'),
  type: zAssertionType,
  confidence: zConfidenceLevel,
  evidence_refs: z.array(z.string()).default([]),
  metric: z.string().optional(),
  actual: z.union([z.number(), z.string()]).optional(),
  forecast: z.union([z.number(), z.string()]).optional(),
  previous: z.union([z.number(), z.string()]).optional(),
  revised_previous: z.union([z.number(), z.string()]).optional(),
  unit: z.string().optional(),
  fact: z.string().optional()
});

export const zResearchScenario = z.object({
  scenario_id: z.string().min(1, 'scenario_id is required'),
  condition: z.string().min(5, 'condition must be descriptive'),
  expected_direction: zMarketDirection,
  affected_assets: z.array(z.string()).min(1, 'at least one affected asset is required'),
  affected_instruments: z.array(z.string()).default([]),
  rationale: z.string().min(10, 'rationale must be analytical'),
  confidence: zConfidenceLevel,
  invalidation_condition: z.string().min(5, 'invalidation_condition is required')
});

export const zResearchUncertainty = z.object({
  id: z.string().min(1, 'id is required'),
  text: z.string().min(5, 'uncertainty text is required'),
  reason: z.string().min(5, 'reason is required')
});

export const zResearchOpenQuestion = z.object({
  id: z.string().min(1, 'id is required'),
  question: z.string().min(10, 'question must be descriptive'),
  target_data_source: z.string().optional()
});

/**
 * Strict Output Zod Schema for Raw Model Response
 */
export const zRawModelResearchPayload = z.object({
  summary: z.string().min(10, 'summary is required'),
  why_it_matters: z.string().min(10, 'why_it_matters is required'),
  facts: z.array(zResearchAssertion).min(1, 'at least one factual assertion is required'),
  context: z.array(zResearchAssertion).default([]),
  interpretations: z.array(zResearchAssertion).min(1, 'at least one analytical interpretation is required'),
  market_implications: z.array(z.string()).min(1, 'at least one market implication is required'),
  scenarios: z.array(zResearchScenario).min(1, 'at least one conditional scenario is required'),
  uncertainties: z.array(zResearchUncertainty).default([]),
  open_questions: z.array(zResearchOpenQuestion).default([]),
  confidence: zConfidenceLevel,
  source_references: z.array(zSourceReference).min(1, 'at least one source reference is required')
});

export type RawModelResearchPayload = z.infer<typeof zRawModelResearchPayload>;
export type ResearchAssertion = z.infer<typeof zResearchAssertion>;
export type ResearchScenario = z.infer<typeof zResearchScenario>;
export type ResearchUncertainty = z.infer<typeof zResearchUncertainty>;
export type ResearchOpenQuestion = z.infer<typeof zResearchOpenQuestion>;
export type ResearchSourceReference = z.infer<typeof zSourceReference>;

/**
 * Full Canonical Structured Intelligence Object
 */
export interface StructuredIntelligence extends RawModelResearchPayload {
  research_id: string; // UUID
  event_id: string; // UUID referencing ifx_events(id)
  event_key: string;
  model: string;
  model_version: string;
  prompt_version: string;
  schema_version: string;
  input_hash: string;
  research_key: string;
  generated_at: string;
  validation_status: 'VALID' | 'INVALID';
  quality_status: QualityGateStatus;
  validation_report?: Record<string, any>;

  // Legacy field compatibility
  core_finding?: string;
  executive_takeaway?: string;
  mechanism_of_transmission?: string;
  historical_precedents?: string[];
  cross_market_effects?: string[];
  risk_factors?: string[];
  blind_spots?: string[];
  sources_used?: string[];
}

/**
 * Database Row Entity for ifx_event_intelligence
 */
export interface IfxEventIntelligence {
  id: string;
  event_id: string;
  research_key: string;
  intelligence: StructuredIntelligence;
  model: string;
  model_version: string;
  prompt_version: string;
  schema_version: string;
  input_hash: string;
  quality_status: QualityGateStatus;
  confidence: ConfidenceLevel;
  validation_report?: Record<string, any>;
  generated_at: string;
  created_at: string;
}

export const CURRENT_INTELLIGENCE_SCHEMA_VERSION = 'v1.0.0';

export type EventIntelligence = IfxEventIntelligence;
