/**
 * iFXTrades OS — Google Gemini Provider Adapter (Phase 5.1 Hardened)
 * Location: /ifx-os/engine/ai/providers/geminiProvider.ts
 * 
 * Strictly encapsulates the `@google/genai` SDK.
 * Supports configurable API surfaces:
 * - 'generate_content' (Standard Google GenAI SDK interface)
 * - 'interactions' (Interactions API interface supported in SDK v1.44.0)
 * 
 * All SDK-specific request/response types, endpoints, and errors are normalized.
 * No provider-specific credentials or structures leak beyond this adapter.
 */

import { GoogleGenAI } from '@google/genai';
import {
  AiProvider,
  AiProviderHealth,
  GeminiApiSurface,
  IfxAiRequest,
  IfxAiResponse,
  IfxAiTokenUsage
} from '../types';

export interface GeminiProviderOptions {
  apiKey?: string;
  defaultModel?: string;
  apiSurface?: GeminiApiSurface;
  timeoutMs?: number;
  maxRetries?: number;
  baseBackoffMs?: number;
}

export class GeminiProvider implements AiProvider {
  public readonly providerId = 'google_gemini';
  private client: GoogleGenAI | null = null;
  private readonly defaultModel: string;
  private readonly apiSurface: GeminiApiSurface;
  private readonly defaultTimeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseBackoffMs: number;

  constructor(options: GeminiProviderOptions = {}) {
    const key = options.apiKey || (typeof process !== 'undefined' ? (process.env.GEMINI_API_KEY || '') : '');
    if (key) {
      this.client = new GoogleGenAI({ apiKey: key });
    }

    // Environment/configuration-driven model identifier (Correction #1)
    this.defaultModel =
      options.defaultModel ||
      (typeof process !== 'undefined' ? (process.env.IFX_AI_PRIMARY_MODEL || 'gemini-2.5-flash') : 'gemini-2.5-flash');

    // Configurable API surface: 'generate_content' | 'interactions' (Phase 5.1)
    this.apiSurface =
      options.apiSurface ||
      (typeof process !== 'undefined' && process.env.GEMINI_API_SURFACE === 'interactions'
        ? 'interactions'
        : 'generate_content');

    this.defaultTimeoutMs = options.timeoutMs || 30000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseBackoffMs = options.baseBackoffMs ?? 500;
  }

  public getApiSurface(): GeminiApiSurface {
    return this.apiSurface;
  }

  public getDefaultModel(): string {
    return this.defaultModel;
  }

  public async healthCheck(): Promise<AiProviderHealth> {
    if (!this.client) {
      return {
        healthy: false,
        providerId: this.providerId,
        apiSurface: this.apiSurface,
        configuredModel: this.defaultModel,
        message: 'AI_PROVIDER_UNAVAILABLE: Gemini API key is not configured.'
      };
    }

    return {
      healthy: true,
      providerId: this.providerId,
      apiSurface: this.apiSurface,
      configuredModel: this.defaultModel
    };
  }

  /**
   * Generates structured JSON adhering to normalized IfxAiRequest specification.
   */
  public async generateStructured<T = any>(request: IfxAiRequest): Promise<IfxAiResponse> {
    if (!this.client) {
      throw new Error('AI_PROVIDER_UNAVAILABLE: Gemini API key is not configured. Set GEMINI_API_KEY.');
    }

    const modelToUse = request.modelOverride || this.defaultModel;
    const timeoutMs = request.timeoutMs || this.defaultTimeoutMs;

    let lastError: any = null;
    const startTime = Date.now();

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      if (attempt > 0) {
        const backoff = this.baseBackoffMs * Math.pow(2, attempt - 1);
        await new Promise(resolve => setTimeout(resolve, backoff));
      }

      const abortController = new AbortController();
      const timeoutHandle = setTimeout(() => abortController.abort(), timeoutMs);

      try {
        let generationResult: { rawText: string; tokenUsage?: IfxAiTokenUsage };

        if (this.apiSurface === 'interactions') {
          generationResult = await this.generateWithInteractions(
            modelToUse,
            request,
            timeoutMs,
            abortController
          );
        } else {
          generationResult = await this.generateWithGenerateContent(
            modelToUse,
            request,
            abortController
          );
        }

        clearTimeout(timeoutHandle);

        const rawText = generationResult.rawText || '{}';
        let parsedJson: any;
        try {
          parsedJson = JSON.parse(rawText);
        } catch (jsonErr: any) {
          throw new Error(`AI_MALFORMED_OUTPUT: Model returned unparseable JSON: ${jsonErr.message}`);
        }

        const latencyMs = Date.now() - startTime;

        return {
          rawText,
          parsedJson,
          provider: this.providerId,
          model: modelToUse,
          modelVersion: modelToUse,
          tokenUsage: generationResult.tokenUsage,
          latencyMs
        };
      } catch (err: any) {
        clearTimeout(timeoutHandle);
        lastError = err;

        // If error is malformed output, do not retry
        if (err.message && err.message.startsWith('AI_MALFORMED_OUTPUT:')) {
          throw err;
        }

        // Check if abort signal triggered timeout
        if (abortController.signal.aborted || err.name === 'AbortError') {
          throw new Error(`AI_TIMEOUT: Gemini generation timed out after ${timeoutMs}ms.`);
        }

        // Only retry transient errors (429 rate limit or 5xx server errors)
        const status = err.status || err.statusCode || (err.response && err.response.status);
        const isTransient = status === 429 || (status >= 500 && status < 600) || err.code === 'ECONNRESET';
        if (!isTransient || attempt === this.maxRetries) {
          break;
        }
      }
    }

    // Sanitize error messages to ensure no credentials leak into logs
    const rawMsg = lastError?.message || String(lastError);
    const sanitizedMsg = rawMsg.replace(/key=[A-Za-z0-9_-]+/gi, 'key=[REDACTED]');

    throw new Error(`AI_PROVIDER_ERROR: Gemini API invocation failed (${this.apiSurface}): ${sanitizedMsg}`);
  }

  /**
   * Internal Adapter: Standard generateContent API surface.
   */
  private async generateWithGenerateContent(
    modelToUse: string,
    request: IfxAiRequest,
    abortController: AbortController
  ): Promise<{ rawText: string; tokenUsage?: IfxAiTokenUsage }> {
    if (!this.client) {
      throw new Error('AI_PROVIDER_UNAVAILABLE: Gemini API key is not configured.');
    }

    const config: Record<string, any> = {
      systemInstruction: request.systemInstruction,
      temperature: request.temperature ?? 0.1,
      responseMimeType: 'application/json',
      abortSignal: abortController.signal
    };

    if (request.responseJsonSchema) {
      config.responseJsonSchema = request.responseJsonSchema;
    }

    if (request.maxOutputTokens) {
      config.maxOutputTokens = request.maxOutputTokens;
    }

    if (request.seed !== undefined) {
      config.seed = request.seed;
    }

    const response = await this.client.models.generateContent({
      model: modelToUse,
      contents: request.userPrompt,
      config
    });

    const rawText = response.text || '{}';
    let tokenUsage: IfxAiTokenUsage | undefined;
    if (response.usageMetadata) {
      tokenUsage = {
        promptTokens: response.usageMetadata.promptTokenCount || 0,
        candidateTokens: response.usageMetadata.candidatesTokenCount || 0,
        totalTokens: response.usageMetadata.totalTokenCount || 0
      };
    }

    return { rawText, tokenUsage };
  }

  /**
   * Internal Adapter: Interactions API surface (supported in @google/genai v1.44.0).
   */
  private async generateWithInteractions(
    modelToUse: string,
    request: IfxAiRequest,
    timeoutMs: number,
    abortController: AbortController
  ): Promise<{ rawText: string; tokenUsage?: IfxAiTokenUsage }> {
    if (!this.client || !this.client.interactions) {
      throw new Error('AI_PROVIDER_UNAVAILABLE: Interactions API surface is not available in client.');
    }

    const params: Record<string, any> = {
      model: modelToUse,
      input: request.userPrompt,
      system_instruction: request.systemInstruction,
      response_mime_type: 'application/json',
      generation_config: {
        temperature: request.temperature ?? 0.1
      }
    };

    if (request.responseJsonSchema) {
      params.response_format = request.responseJsonSchema;
    }

    if (request.maxOutputTokens) {
      params.generation_config.max_output_tokens = request.maxOutputTokens;
    }

    if (request.seed !== undefined) {
      params.generation_config.seed = request.seed;
    }

    const interaction = await this.client.interactions.create(params as any, {
      signal: abortController.signal,
      timeout: timeoutMs
    });

    let rawText = '';
    if (interaction && interaction.outputs && Array.isArray(interaction.outputs)) {
      for (const output of interaction.outputs) {
        if ('text' in output && typeof (output as any).text === 'string') {
          rawText += (output as any).text;
        } else if ('parts' in output && Array.isArray((output as any).parts)) {
          for (const part of (output as any).parts) {
            if (typeof part.text === 'string') {
              rawText += part.text;
            }
          }
        }
      }
    }

    if (!rawText && (interaction as any)?.text) {
      rawText = (interaction as any).text;
    }

    let tokenUsage: IfxAiTokenUsage | undefined;
    if (interaction && interaction.usage) {
      const usage = interaction.usage as Record<string, number | undefined>;
      tokenUsage = {
        promptTokens: usage.prompt_token_count ?? usage.promptTokens ?? usage.promptTokenCount ?? 0,
        candidateTokens: usage.candidates_token_count ?? usage.candidateTokens ?? usage.candidatesTokenCount ?? 0,
        totalTokens: usage.total_token_count ?? usage.totalTokens ?? usage.totalTokenCount ?? 0
      };
    }

    return { rawText, tokenUsage };
  }
}
