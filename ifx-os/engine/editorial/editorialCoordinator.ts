/**
 * iFXTrades OS — Master Editorial Coordinator
 * Location: /ifx-os/engine/editorial/editorialCoordinator.ts
 * 
 * Orchestrates the transformation of Phase 4 Canonical Events and Phase 5 Validated Intelligence
 * into a single Canonical Editorial Object and all 6 channel-specific variants.
 * 
 * Terminal State: VALIDATED CONTENT READY (Not published).
 */

import { randomUUID } from 'crypto';
import { CanonicalEvent } from '../../contracts/events';
import { EventIntelligence } from '../../contracts/intelligence';
import {
  CanonicalEditorialObject,
  ChannelVariant,
  EditorialFact,
  EditorialScenario,
  IfxEditorialContent,
  IfxContentVariantRecord,
  CURRENT_EDITORIAL_SCHEMA_VERSION,
  CURRENT_EDITORIAL_PROMPT_VERSION,
  CURRENT_EDITORIAL_POLICY_VERSION
} from '../../contracts/editorial';
import { IfxEventRepository } from '../repository/types';
import { buildEditorialContext, EditorialContext } from './contextBuilder';
import { generateAllChannelVariants } from './variantGenerator';
import { EditorialQualityGate, QualityGateEvaluationReport } from './qualityGate';
import {
  computeEditorialKey,
  EditorialCache,
  InMemoryEditorialCache
} from './cache/editorialCache';

export const INSTITUTIONAL_DISCLAIMER =
  'Disclaimer: This market intelligence brief is provided strictly for informational, educational, and analytical purposes and does not constitute financial, investment, or trading advice. Trading foreign exchange and leveraged financial instruments carries substantial risk of loss.';

export interface EditorialProvider {
  generateEditorial(context: EditorialContext): Promise<CanonicalEditorialObject>;
}

export interface EditorialCoordinatorOptions {
  repository?: IfxEventRepository;
  cache?: EditorialCache;
  provider?: EditorialProvider;
}

export interface CoordinateEditorialOptions {
  forceRefresh?: boolean;
  dryRun?: boolean;
}

export interface EditorialCoordinationResult {
  success: boolean;
  editorial: CanonicalEditorialObject;
  variants: ChannelVariant[];
  quality_report: QualityGateEvaluationReport;
  cached: boolean;
  editorial_key: string;
}

export class EditorialCoordinator {
  private repository?: IfxEventRepository;
  private cache: EditorialCache;
  private provider?: EditorialProvider;

  constructor(options: EditorialCoordinatorOptions = {}) {
    this.repository = options.repository;
    this.cache = options.cache || new InMemoryEditorialCache();
    this.provider = options.provider;
  }

  /**
   * Main entry point to coordinate canonical editorial and variant packaging
   */
  public async coordinateEditorial(
    event: CanonicalEvent,
    intelligence: EventIntelligence,
    options: CoordinateEditorialOptions = {}
  ): Promise<EditorialCoordinationResult> {
    // 1. Validate preconditions
    if (intelligence.quality_status === 'FAIL') {
      throw new Error(
        `Precondition failed: Cannot generate editorial from unvalidated intelligence (quality_status: FAIL).`
      );
    }

    // 2. Build deterministic editorial context
    const context = buildEditorialContext(event, intelligence);

    // 3. Compute deterministic editorial key
    const editorialKey = computeEditorialKey({
      eventId: event.id,
      researchId: intelligence.id,
      promptVersion: CURRENT_EDITORIAL_PROMPT_VERSION,
      policyVersion: CURRENT_EDITORIAL_POLICY_VERSION,
      inputHash: context.inputHash
    });

    // 4. Check cache if not forceRefresh
    if (!options.forceRefresh) {
      const cached = await this.cache.get(editorialKey);
      if (cached) {
        const variants = generateAllChannelVariants(cached);
        const qualityReport = EditorialQualityGate.evaluate(cached, variants, context);
        return {
          success: qualityReport.status !== 'FAIL',
          editorial: cached,
          variants,
          quality_report: qualityReport,
          cached: true,
          editorial_key: editorialKey
        };
      }

      if (this.repository) {
        const dbRecord = await this.repository.getEditorialByKey(editorialKey);
        if (dbRecord) {
          const variants = generateAllChannelVariants(dbRecord.editorial);
          const qualityReport = EditorialQualityGate.evaluate(dbRecord.editorial, variants, context);
          await this.cache.set(editorialKey, dbRecord.editorial);
          return {
            success: qualityReport.status !== 'FAIL',
            editorial: dbRecord.editorial,
            variants,
            quality_report: qualityReport,
            cached: true,
            editorial_key: editorialKey
          };
        }
      }
    }

    // 5. Generate Canonical Editorial Object (via Provider or Deterministic Fallback)
    let canonical: CanonicalEditorialObject;
    if (this.provider) {
      canonical = await this.provider.generateEditorial(context);
    } else {
      canonical = this.generateDeterministicCanonical(context, editorialKey);
    }

    // 6. Derive all 6 Channel Variants
    const variants = generateAllChannelVariants(canonical);

    // 7. Evaluate Master Editorial Quality Gate
    const qualityReport = EditorialQualityGate.evaluate(canonical, variants, context);
    const passed = qualityReport.status !== 'FAIL';

    canonical.editorial_status = passed ? 'APPROVED' : 'REJECTED';
    for (const v of variants) {
      v.variant_status = passed ? 'APPROVED' : 'REJECTED';
    }

    // 8. Persist and Cache (unless dryRun)
    if (!options.dryRun) {
      if (passed) {
        await this.cache.set(editorialKey, canonical);
      }

      if (this.repository) {
        const editorialRecord: IfxEditorialContent = {
          id: canonical.editorial_id,
          event_id: canonical.event_id,
          research_id: canonical.research_id,
          editorial_key: editorialKey,
          editorial: canonical,
          headline: canonical.headline,
          content_type: canonical.content_type,
          priority: canonical.priority,
          editorial_status: canonical.editorial_status,
          schema_version: canonical.schema_version,
          prompt_version: canonical.prompt_version,
          policy_version: canonical.policy_version,
          input_hash: context.inputHash,
          quality_status: qualityReport.status,
          validation_report: qualityReport,
          created_at: canonical.created_at,
          updated_at: canonical.updated_at
        };

        await this.repository.saveEditorial(editorialRecord);

        for (const v of variants) {
          const variantRecord: IfxContentVariantRecord = {
            id: v.variant_id,
            editorial_id: canonical.editorial_id,
            variant_key: v.variant_key,
            channel: v.channel,
            variant: v,
            headline: v.headline,
            character_count: v.character_count,
            word_count: v.word_count,
            status: v.variant_status,
            quality_status: qualityReport.variants_valid[v.channel] ? 'PASS' : 'FAIL',
            validation_report: qualityReport,
            created_at: canonical.created_at
          };
          await this.repository.saveVariant(variantRecord);
        }
      }
    }

    return {
      success: passed,
      editorial: canonical,
      variants,
      quality_report: qualityReport,
      cached: false,
      editorial_key: editorialKey
    };
  }

  /**
   * Deterministic baseline generator when no external AI provider is configured
   */
  private generateDeterministicCanonical(
    context: EditorialContext,
    editorialKey: string
  ): CanonicalEditorialObject {
    const { event, intelligence, priority, contentType } = context;
    const now = new Date().toISOString();

    const rawIntel = intelligence.intelligence || (intelligence as any);
    const coreFinding = rawIntel.core_finding || rawIntel.summary || event.headline;
    const executiveTakeaway = rawIntel.executive_takeaway || rawIntel.why_it_matters || event.summary;
    const mechanism = rawIntel.mechanism_of_transmission || rawIntel.why_it_matters || 'Direct asset pricing transmission mechanism';

    // Map verified facts
    const keyFacts: EditorialFact[] = (rawIntel.facts || []).map((f: any, idx: number) => ({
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

    // Map scenarios
    const scenarios: EditorialScenario[] = (rawIntel.scenarios || []).map((s: any) => ({
      scenario_id: s.scenario_id,
      condition: s.condition,
      expected_direction: s.expected_direction,
      affected_assets: s.affected_assets,
      affected_instruments: s.affected_instruments || [],
      rationale: s.rationale,
      confidence: s.confidence,
      invalidation_condition: s.invalidation_condition
    }));

    // Sources
    const sourceReferences = (rawIntel.sources_used || rawIntel.source_references || []).map((s: any) => ({
      source_id: s.source_id || 'src-primary',
      source_name: s.source_name || 'Primary Desk',
      url: s.url || s.canonical_url || 'https://ifxtrades.com',
      title: s.title || s.source_name || 'Primary Source',
      tier: (s.tier || s.source_tier || 1) as 1 | 2 | 3
    }));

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

    return {
      editorial_id: randomUUID(),
      event_id: event.id,
      event_key: event.event_key,
      research_id: intelligence.id,
      editorial_key: editorialKey,
      headline: coreFinding,
      subheadline: executiveTakeaway,
      summary: coreFinding + ' ' + executiveTakeaway,
      why_it_matters: mechanism,
      key_facts: keyFacts,
      market_context: precedents,
      analyst_takeaways: takeaways,
      scenarios,
      risk_notes: rawIntel.risk_factors || rawIntel.risk_notes || ['Market volatility risk.'],
      uncertainties: rawIntel.blind_spots || (rawIntel.uncertainties || []).map((u: any) => typeof u === 'string' ? u : u.text),
      source_references: sourceReferences,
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
  }
}
