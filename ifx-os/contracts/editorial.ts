/**
 * iFXTrades OS — Canonical Content & Editorial Data Contracts
 * Location: /ifx-os/contracts/editorial.ts
 * 
 * Strict contracts and Zod schemas for the Canonical Editorial Object,
 * channel variants, media briefs, and SEO packaging.
 */

import { z } from 'zod';
import {
  zConfidenceLevel,
  zMarketDirection,
  zQualityGateStatus
} from './intelligence';

export type EditorialContentType =
  | 'BREAKING_NEWS'
  | 'MARKET_ALERT'
  | 'MACRO_UPDATE'
  | 'CENTRAL_BANK_UPDATE'
  | 'ECONOMIC_RELEASE'
  | 'MARKET_ANALYSIS'
  | 'WEEKLY_RECAP'
  | 'DAILY_BRIEF'
  | 'EDUCATIONAL_EXPLAINER';

export type EditorialLifecycleStatus =
  | 'DRAFT'
  | 'VALIDATING'
  | 'APPROVED'
  | 'SCHEDULED'
  | 'PUBLISHED'
  | 'ARCHIVED'
  | 'REJECTED'
  | 'FAILED';

export type EditorialChannel =
  | 'WEBSITE'
  | 'TELEGRAM'
  | 'WHATSAPP'
  | 'LINKEDIN'
  | 'INSTAGRAM'
  | 'EMAIL';

export type EditorialPriority = 'BREAKING' | 'HIGH' | 'NORMAL' | 'LOW';

export const zEditorialContentType = z.enum([
  'BREAKING_NEWS',
  'MARKET_ALERT',
  'MACRO_UPDATE',
  'CENTRAL_BANK_UPDATE',
  'ECONOMIC_RELEASE',
  'MARKET_ANALYSIS',
  'WEEKLY_RECAP',
  'DAILY_BRIEF',
  'EDUCATIONAL_EXPLAINER'
]);

export const zEditorialLifecycleStatus = z.enum([
  'DRAFT',
  'VALIDATING',
  'APPROVED',
  'SCHEDULED',
  'PUBLISHED',
  'ARCHIVED',
  'REJECTED',
  'FAILED'
]);

export const zEditorialChannel = z.enum([
  'WEBSITE',
  'TELEGRAM',
  'WHATSAPP',
  'LINKEDIN',
  'INSTAGRAM',
  'EMAIL'
]);

export const zEditorialPriority = z.enum(['BREAKING', 'HIGH', 'NORMAL', 'LOW']);

/**
 * Structured Media Brief for Downstream Visual Generation
 */
export const zMediaBrief = z.object({
  visual_type: z.enum(['CHART_CARD', 'STAT_OVERLAY', 'CAROUSEL_COVER', 'INFOGRAPHIC_BACKDROP']),
  subject: z.string().min(5, 'subject must be descriptive'),
  headline_overlay: z.string().min(5, 'headline_overlay is required'),
  key_metric: z.string().optional(),
  supporting_elements: z.array(z.string()).default([]),
  brand_tone: z.string().default('institutional_dark'),
  aspect_ratio: z.enum(['1:1', '4:5', '16:9', '9:16']).default('1:1'),
  compliance_notes: z.string().optional()
});

/**
 * Structured SEO Metadata Candidate for Website Variant
 */
export const zSeoMetadata = z.object({
  slug_candidate: z.string().min(5, 'slug_candidate is required'),
  seo_title: z.string().min(10, 'seo_title is required').max(70, 'seo_title max 70 chars'),
  meta_description: z.string().min(20, 'meta_description is required').max(160, 'meta_description max 160 chars'),
  canonical_topic: z.string().min(3, 'canonical_topic is required'),
  entity_tags: z.array(z.string()).min(1, 'at least one entity tag is required')
});

export const zEditorialFact = z.object({
  id: z.string().min(1, 'id is required'),
  text: z.string().min(5, 'text is required'),
  type: z.literal('FACT'),
  metric: z.string().optional(),
  actual: z.union([z.number(), z.string()]).optional(),
  forecast: z.union([z.number(), z.string()]).optional(),
  previous: z.union([z.number(), z.string()]).optional(),
  revised_previous: z.union([z.number(), z.string()]).optional(),
  unit: z.string().optional(),
  evidence_refs: z.array(z.string()).default([])
});

export const zEditorialScenario = z.object({
  scenario_id: z.string().min(1, 'scenario_id is required'),
  condition: z.string().min(5, 'condition must be descriptive'),
  expected_direction: zMarketDirection,
  affected_assets: z.array(z.string()).min(1, 'at least one affected asset is required'),
  affected_instruments: z.array(z.string()).default([]),
  rationale: z.string().min(10, 'rationale is required'),
  confidence: zConfidenceLevel,
  invalidation_condition: z.string().min(5, 'invalidation_condition is required')
});

export const zEditorialSourceReference = z.object({
  source_id: z.string().min(1, 'source_id is required'),
  source_name: z.string().min(1, 'source_name is required'),
  url: z.string().url('url must be a valid URL'),
  title: z.string().min(1, 'title is required'),
  tier: z.number().int().min(1).max(3).default(1)
});

/**
 * Strict Canonical Editorial Object Zod Schema
 */
export const zCanonicalEditorialObject = z.object({
  editorial_id: z.string().uuid('editorial_id must be a UUID'),
  event_id: z.string().uuid('event_id must be a UUID'),
  event_key: z.string().min(1, 'event_key is required'),
  research_id: z.string().uuid('research_id must be a UUID'),
  editorial_key: z.string().min(1, 'editorial_key is required'),
  headline: z.string().min(15, 'headline must be descriptive (min 15 chars)').max(160, 'headline max 160 chars'),
  subheadline: z.string().min(10, 'subheadline is required'),
  summary: z.string().min(25, 'summary is required'),
  why_it_matters: z.string().min(25, 'why_it_matters is required'),
  key_facts: z.array(zEditorialFact).min(1, 'at least one key fact is required'),
  market_context: z.array(z.string()).default([]),
  analyst_takeaways: z.array(z.string()).min(1, 'at least one analyst takeaway is required'),
  scenarios: z.array(zEditorialScenario).min(1, 'at least one scenario is required'),
  risk_notes: z.array(z.string()).default([]),
  uncertainties: z.array(z.string()).default([]),
  source_references: z.array(zEditorialSourceReference).min(1, 'at least one source reference is required'),
  disclaimer: z.string().min(20, 'disclaimer is required'),
  content_type: zEditorialContentType,
  priority: zEditorialPriority,
  importance: zEditorialPriority.optional(),
  language: z.string().default('en-IN'),
  editorial_status: zEditorialLifecycleStatus.default('DRAFT'),
  schema_version: z.string().default('v1.0.0'),
  prompt_version: z.string().default('v1.0.0'),
  policy_version: z.string().default('v1.0.0'),
  created_at: z.string(),
  updated_at: z.string()
});

/**
 * Strict Channel Content Variant Zod Schema
 */
export const zChannelVariant = z.object({
  variant_id: z.string().uuid('variant_id must be a UUID'),
  editorial_id: z.string().uuid('editorial_id must be a UUID'),
  editorial_key: z.string().min(1, 'editorial_key is required'),
  variant_key: z.string().min(1, 'variant_key is required'),
  channel: zEditorialChannel,
  headline: z.string().min(10, 'variant headline is required'),
  dek: z.string().optional(),
  body: z.string().min(20, 'body is required'),
  content: z.string().optional(),
  summary: z.string().optional(),
  call_to_action: z.string().optional(),
  media_brief: zMediaBrief.optional(),
  seo_metadata: zSeoMetadata.optional(),
  key_facts: z.array(zEditorialFact).default([]),
  scenarios: z.array(zEditorialScenario).default([]),
  sources: z.array(zEditorialSourceReference).default([]),
  disclaimer: z.string().min(10, 'disclaimer is required'),
  character_count: z.number().int().min(0),
  word_count: z.number().int().min(0),
  variant_status: zEditorialLifecycleStatus.default('DRAFT')
});

export type EditorialImportance = EditorialPriority;

export type EditorialSourceReference = z.infer<typeof zEditorialSourceReference>;

export type MediaBrief = z.infer<typeof zMediaBrief>;
export type SeoMetadata = z.infer<typeof zSeoMetadata>;
export type EditorialFact = z.infer<typeof zEditorialFact>;
export type EditorialScenario = z.infer<typeof zEditorialScenario>;
export type CanonicalEditorialObject = z.infer<typeof zCanonicalEditorialObject>;
export type ChannelVariant = z.infer<typeof zChannelVariant>;

/**
 * Database Row Entity for ifx_editorial_content
 */
export interface IfxEditorialContent {
  id: string;
  event_id: string;
  research_id: string;
  editorial_key: string;
  editorial: CanonicalEditorialObject;
  headline: string;
  content_type: EditorialContentType;
  priority: EditorialPriority;
  editorial_status: EditorialLifecycleStatus;
  schema_version: string;
  prompt_version: string;
  policy_version: string;
  input_hash: string;
  quality_status: 'PASS' | 'PASS_WITH_WARNINGS' | 'FAIL';
  validation_report?: Record<string, any>;
  created_at: string;
  updated_at: string;
}

/**
 * Database Row Entity for ifx_content_variants
 */
export interface IfxContentVariantRecord {
  id: string;
  editorial_id: string;
  variant_key: string;
  channel: EditorialChannel;
  variant: ChannelVariant;
  headline: string;
  character_count: number;
  word_count: number;
  status: EditorialLifecycleStatus;
  quality_status: 'PASS' | 'PASS_WITH_WARNINGS' | 'FAIL';
  validation_report?: Record<string, any>;
  created_at: string;
}

export const CURRENT_EDITORIAL_SCHEMA_VERSION = 'v1.0.0';
export const CURRENT_EDITORIAL_PROMPT_VERSION = 'v1.0.0';
export const CURRENT_EDITORIAL_POLICY_VERSION = 'v1.0.0';
