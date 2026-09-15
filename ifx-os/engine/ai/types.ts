/**
 * iFXTrades OS — AI Provider Abstraction & Model Routing Types
 * Location: /ifx-os/engine/ai/types.ts
 */

export type ModelRole = 'primary' | 'fallback' | 'reviewer';

export type ModelCapability =
  | 'structured_reasoning'
  | 'macro_synthesis'
  | 'scenario_modeling'
  | 'source_grounded_summarization'
  | 'code_review';

export interface IfxAiRequest {
  systemInstruction: string;
  userPrompt: string;
  responseJsonSchema?: unknown;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
  seed?: number;
  modelOverride?: string;
}

export interface IfxAiTokenUsage {
  promptTokens: number;
  candidateTokens: number;
  totalTokens: number;
}

export interface IfxAiResponse {
  rawText: string;
  parsedJson: any;
  provider: string;
  model: string;
  modelVersion: string;
  tokenUsage?: IfxAiTokenUsage;
  latencyMs: number;
}

export type GeminiApiSurface = 'generate_content' | 'interactions';

export interface AiProviderHealth {
  healthy: boolean;
  providerId: string;
  apiSurface?: string;
  configuredModel?: string;
  message?: string;
}

export interface AiProvider {
  readonly providerId: string;
  generateStructured<T = any>(request: IfxAiRequest): Promise<IfxAiResponse>;
  healthCheck(): Promise<AiProviderHealth>;
}

export interface ModelRoutingConfig {
  primaryModel: string;
  fallbackModel?: string;
  reviewerModel?: string;
  timeoutMs: number;
  maxRetries: number;
  baseBackoffMs: number;
  hourlyBudgetTokens?: number;
  dailyBudgetTokens?: number;
}

export interface ResearchContextInput {
  event: {
    id: string;
    event_key: string;
    headline: string;
    summary: string;
    event_type: string;
    category: string;
    country?: string;
    currency?: string;
    currencies: string[];
    asset?: string;
    assets: string[];
    instrument?: string;
    instruments: string[];
    published_at: string;
    facts: any[];
    impact_score: number;
    confidence_score: number;
  };
  sources: Array<{
    id: string;
    source_id: string;
    source_name: string;
    source_tier: number;
    source_url: string;
    external_id?: string;
    headline: string;
    raw_excerpt?: string;
    published_at?: string;
  }>;
}
