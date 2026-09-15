/**
 * iFXTrades OS — Model Router & Capability Dispatcher
 * Location: /ifx-os/engine/ai/modelRouter.ts
 * 
 * Capability-based routing decoupled from hard-coded model generation names.
 * Operates on configuration and environment variables:
 * - IFX_AI_PRIMARY_MODEL (default: gemini-2.5-flash)
 * - IFX_AI_FALLBACK_MODEL (default: gemini-2.5-pro)
 * - IFX_AI_REVIEWER_MODEL (default: gemini-2.5-pro)
 */

import { AiProvider, IfxAiRequest, IfxAiResponse, ModelCapability, ModelRole, ModelRoutingConfig } from './types';

export interface ModelRouterOptions {
  config?: Partial<ModelRoutingConfig>;
  primaryProvider: AiProvider;
  fallbackProvider?: AiProvider;
}

export class ModelRouter {
  private config: ModelRoutingConfig;
  private primaryProvider: AiProvider;
  private fallbackProvider?: AiProvider;

  constructor(options: ModelRouterOptions) {
    const env = typeof process !== 'undefined' ? process.env : {};

    this.config = {
      primaryModel: options.config?.primaryModel || env.IFX_AI_PRIMARY_MODEL || 'gemini-2.5-flash',
      fallbackModel: options.config?.fallbackModel || env.IFX_AI_FALLBACK_MODEL || 'gemini-2.5-pro',
      reviewerModel: options.config?.reviewerModel || env.IFX_AI_REVIEWER_MODEL || 'gemini-2.5-pro',
      timeoutMs: options.config?.timeoutMs || 30000,
      maxRetries: options.config?.maxRetries ?? 2,
      baseBackoffMs: options.config?.baseBackoffMs ?? 500,
      hourlyBudgetTokens: options.config?.hourlyBudgetTokens || 500000,
      dailyBudgetTokens: options.config?.dailyBudgetTokens || 5000000
    };

    this.primaryProvider = options.primaryProvider;
    this.fallbackProvider = options.fallbackProvider;
  }

  public getConfig(): Readonly<ModelRoutingConfig> {
    return { ...this.config };
  }

  /**
   * Resolves the configured model identifier for a given role.
   */
  public resolveModelForRole(role: ModelRole): string {
    switch (role) {
      case 'primary':
        return this.config.primaryModel;
      case 'fallback':
        return this.config.fallbackModel || this.config.primaryModel;
      case 'reviewer':
        return this.config.reviewerModel || this.config.fallbackModel || this.config.primaryModel;
      default:
        return this.config.primaryModel;
    }
  }

  /**
   * Resolves the appropriate model role based on requested analytical capability.
   */
  public resolveRoleForCapability(capability: ModelCapability): ModelRole {
    switch (capability) {
      case 'structured_reasoning':
      case 'source_grounded_summarization':
        return 'primary';
      case 'macro_synthesis':
      case 'scenario_modeling':
        // Primary can handle synthesis, but high complexity can route to primary with fallback
        return 'primary';
      case 'code_review':
        return 'reviewer';
      default:
        return 'primary';
    }
  }

  /**
   * Executes a structured AI request using capability-based routing and automatic fallback.
   */
  public async executeStructured(
    request: IfxAiRequest,
    capability: ModelCapability = 'structured_reasoning'
  ): Promise<IfxAiResponse> {
    const primaryRole = this.resolveRoleForCapability(capability);
    const targetModel = request.modelOverride || this.resolveModelForRole(primaryRole);

    const enrichedRequest: IfxAiRequest = {
      ...request,
      modelOverride: targetModel,
      timeoutMs: request.timeoutMs || this.config.timeoutMs
    };

    try {
      return await this.primaryProvider.generateStructured(enrichedRequest);
    } catch (primaryError: any) {
      // If no fallback provider exists, or error is non-recoverable malformed output, rethrow
      if (!this.fallbackProvider) {
        throw primaryError;
      }

      // If primary failed with timeout or provider error, attempt fallback
      const fallbackModel = this.resolveModelForRole('fallback');
      const fallbackRequest: IfxAiRequest = {
        ...request,
        modelOverride: fallbackModel,
        timeoutMs: request.timeoutMs || this.config.timeoutMs
      };

      try {
        const response = await this.fallbackProvider.generateStructured(fallbackRequest);
        return {
          ...response,
          rawText: response.rawText
        };
      } catch (fallbackError: any) {
        throw new Error(
          `AI_ROUTER_ALL_MODELS_FAILED: Primary (${targetModel}) failed: "${primaryError.message}"; Fallback (${fallbackModel}) failed: "${fallbackError.message}"`
        );
      }
    }
  }
}
