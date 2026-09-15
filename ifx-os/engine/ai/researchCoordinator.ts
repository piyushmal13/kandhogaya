/**
 * iFXTrades OS — Research Coordinator & Master Pipeline Orchestrator
 * Location: /ifx-os/engine/ai/researchCoordinator.ts
 * 
 * Orchestrates the full Phase 5 pipeline:
 * Context -> Cache Check -> Budget Check -> Model Routing -> Quality Gate -> Persistence
 */

import { randomUUID } from 'crypto';
import {
  CURRENT_INTELLIGENCE_SCHEMA_VERSION,
  IfxEventIntelligence,
  StructuredIntelligence
} from '../../contracts/intelligence';
import { IfxEventRepository } from '../repository/types';
import { ModelRouter } from './modelRouter';
import { ResearchContextInput } from './types';
import { SYSTEM_RESEARCH_PROMPT_V1, buildMacroAnalysisPromptV1, CURRENT_RESEARCH_PROMPT_VERSION } from './prompts';
import { evaluateResearchQualityGate, QualityGateResult } from './validation';
import { computeInputHash, computeResearchKey, InMemoryResearchCache, ResearchCache } from './cache/researchCache';
import { BudgetGuard } from './cache/budgetGuard';

export interface ResearchCoordinatorOptions {
  modelRouter: ModelRouter;
  repository?: IfxEventRepository;
  cache?: ResearchCache;
  budgetGuard?: BudgetGuard;
}

export interface ResearchExecutionOptions {
  forceFresh?: boolean;
  skipPersistence?: boolean;
  modelOverride?: string;
  temperature?: number;
}

export interface ResearchCoordinatorResult {
  success: boolean;
  intelligence: StructuredIntelligence;
  gateResult: QualityGateResult;
  cached: boolean;
}

export class ResearchCoordinator {
  private modelRouter: ModelRouter;
  private repository?: IfxEventRepository;
  private cache: ResearchCache;
  private budgetGuard: BudgetGuard;

  constructor(options: ResearchCoordinatorOptions) {
    this.modelRouter = options.modelRouter;
    this.repository = options.repository;
    this.cache = options.cache || new InMemoryResearchCache();
    this.budgetGuard = options.budgetGuard || new BudgetGuard();
  }

  public async conductResearch(
    context: ResearchContextInput,
    options: ResearchExecutionOptions = {}
  ): Promise<ResearchCoordinatorResult> {
    const inputHash = computeInputHash({
      event: {
        id: context.event.id,
        event_key: context.event.event_key,
        headline: context.event.headline,
        facts: context.event.facts,
        impact_score: context.event.impact_score
      },
      sources: context.sources.map(s => ({
        id: s.id,
        source_id: s.source_id,
        source_tier: s.source_tier,
        url: s.source_url,
        excerpt: s.raw_excerpt
      }))
    });

    const targetModel = options.modelOverride || this.modelRouter.resolveModelForRole('primary');
    const researchKey = computeResearchKey({
      eventId: context.event.id,
      eventVersion: 1,
      promptVersion: CURRENT_RESEARCH_PROMPT_VERSION,
      model: targetModel,
      modelVersion: targetModel,
      inputHash
    });

    // 1. Cache Check
    if (!options.forceFresh) {
      const cached = await this.cache.get(researchKey);
      if (cached) {
        return {
          success: cached.validation_status === 'VALID',
          intelligence: cached,
          gateResult: {
            valid: cached.validation_status === 'VALID',
            status: cached.quality_status,
            hasCanonicalContradiction: false,
            stages: cached.validation_report?.stages || [],
            allErrors: cached.validation_report?.errors || [],
            allWarnings: cached.validation_report?.warnings || [],
            evaluatedAt: cached.generated_at
          },
          cached: true
        };
      }

      // Check repository for existing research key
      if (this.repository) {
        const persisted = await this.repository.getIntelligenceByResearchKey(researchKey);
        if (persisted) {
          await this.cache.set(researchKey, persisted.intelligence);
          return {
            success: persisted.intelligence.validation_status === 'VALID',
            intelligence: persisted.intelligence,
            gateResult: {
              valid: persisted.intelligence.validation_status === 'VALID',
              status: persisted.quality_status,
              hasCanonicalContradiction: false,
              stages: persisted.intelligence.validation_report?.stages || [],
              allErrors: persisted.intelligence.validation_report?.errors || [],
              allWarnings: persisted.intelligence.validation_report?.warnings || [],
              evaluatedAt: persisted.intelligence.generated_at
            },
            cached: true
          };
        }
      }
    }

    // 2. Budget Guard Check
    this.budgetGuard.checkBudget(1000);

    // 3. Build Prompts
    const userPrompt = buildMacroAnalysisPromptV1(context);

    // 4. Model Generation via Router
    const aiResponse = await this.modelRouter.executeStructured(
      {
        systemInstruction: SYSTEM_RESEARCH_PROMPT_V1,
        userPrompt,
        temperature: options.temperature ?? 0.1,
        modelOverride: options.modelOverride
      },
      'macro_synthesis'
    );

    // Record token usage
    if (aiResponse.tokenUsage?.totalTokens) {
      this.budgetGuard.recordUsage(aiResponse.tokenUsage.totalTokens);
    }

    // 5. Invariant Quality Gate Evaluation
    const gateResult = evaluateResearchQualityGate(aiResponse.parsedJson, context);

    // 6. Build Structured Intelligence Object
    const researchId = randomUUID();
    const nowIso = new Date().toISOString();

    const structuredIntelligence: StructuredIntelligence = {
      ...(gateResult.validatedPayload || aiResponse.parsedJson),
      research_id: researchId,
      event_id: context.event.id,
      event_key: context.event.event_key,
      model: aiResponse.model,
      model_version: aiResponse.modelVersion,
      prompt_version: CURRENT_RESEARCH_PROMPT_VERSION,
      schema_version: CURRENT_INTELLIGENCE_SCHEMA_VERSION,
      input_hash: inputHash,
      research_key: researchKey,
      generated_at: nowIso,
      validation_status: gateResult.valid ? 'VALID' : 'INVALID',
      quality_status: gateResult.status,
      validation_report: {
        stages: gateResult.stages,
        errors: gateResult.allErrors,
        warnings: gateResult.allWarnings,
        latencyMs: aiResponse.latencyMs,
        tokenUsage: aiResponse.tokenUsage,
        hasCanonicalContradiction: gateResult.hasCanonicalContradiction
      }
    };

    // 7. Persistence and Caching (ONLY if quality gate passed)
    if (gateResult.valid) {
      await this.cache.set(researchKey, structuredIntelligence);

      if (this.repository && !options.skipPersistence) {
        const dbEntity: IfxEventIntelligence = {
          id: researchId,
          event_id: context.event.id,
          research_key: researchKey,
          intelligence: structuredIntelligence,
          model: aiResponse.model,
          model_version: aiResponse.modelVersion,
          prompt_version: CURRENT_RESEARCH_PROMPT_VERSION,
          schema_version: CURRENT_INTELLIGENCE_SCHEMA_VERSION,
          input_hash: inputHash,
          quality_status: gateResult.status,
          confidence: structuredIntelligence.confidence,
          validation_report: structuredIntelligence.validation_report,
          generated_at: nowIso,
          created_at: nowIso
        };
        await this.repository.saveIntelligence(dbEntity);
      }
    }

    return {
      success: gateResult.valid,
      intelligence: structuredIntelligence,
      gateResult,
      cached: false
    };
  }
}
