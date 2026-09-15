/**
 * iFXTrades OS — Gemini Provider Adapter Test Suite (Phase 5.1 Hardened)
 * Location: /ifx-os/engine/ai/__tests__/geminiProvider.test.ts
 */

import { describe, it, expect, vi } from 'vitest';
import { GeminiProvider } from '../providers/geminiProvider';
import { IfxAiRequest } from '../types';

describe('Gemini Provider Adapter Suite (Offline Hardened)', () => {
  it('instantiates provider without throwing even if API key is absent', () => {
    const provider = new GeminiProvider({ apiKey: '' });
    expect(provider.providerId).toBe('google_gemini');
    expect(provider.getApiSurface()).toBe('generate_content');
  });

  it('supports configurable API surfaces (generate_content and interactions)', () => {
    const defaultProvider = new GeminiProvider({ apiKey: 'dummy-key' });
    expect(defaultProvider.getApiSurface()).toBe('generate_content');

    const interactionsProvider = new GeminiProvider({
      apiKey: 'dummy-key',
      apiSurface: 'interactions'
    });
    expect(interactionsProvider.getApiSurface()).toBe('interactions');
  });

  it('fails closed with AI_PROVIDER_UNAVAILABLE and detailed health when credentials are missing', async () => {
    const provider = new GeminiProvider({ apiKey: '' });
    const health = await provider.healthCheck();

    expect(health.healthy).toBe(false);
    expect(health.providerId).toBe('google_gemini');
    expect(health.message).toContain('AI_PROVIDER_UNAVAILABLE');

    await expect(
      provider.generateStructured({
        systemInstruction: 'Test system instruction',
        userPrompt: 'Test user prompt'
      })
    ).rejects.toThrow('AI_PROVIDER_UNAVAILABLE: Gemini API key is not configured.');
  });

  it('reports healthy status with active configuration when client is initialized', async () => {
    const provider = new GeminiProvider({
      apiKey: 'dummy-key-for-offline-test',
      defaultModel: 'custom-gemini-test-model',
      apiSurface: 'interactions'
    });

    const health = await provider.healthCheck();
    expect(health.healthy).toBe(true);
    expect(health.providerId).toBe('google_gemini');
    expect(health.configuredModel).toBe('custom-gemini-test-model');
    expect(health.apiSurface).toBe('interactions');
  });

  it('adheres to configuration-driven model identifiers instead of hard-coded contracts', () => {
    const provider = new GeminiProvider({
      apiKey: 'dummy-key',
      defaultModel: 'configured-gemini-custom'
    });

    expect(provider.getDefaultModel()).toBe('configured-gemini-custom');
  });

  it('normalizes response structure accurately from generate_content surface', async () => {
    const provider = new GeminiProvider({ apiKey: 'dummy-key' });

    // Mock underlying client.models.generateContent
    const mockClient = (provider as any).client;
    mockClient.models.generateContent = vi.fn().mockResolvedValue({
      text: '{"summary": "Macro release confirmed", "status": "OK"}',
      usageMetadata: {
        promptTokenCount: 150,
        candidatesTokenCount: 100,
        totalTokenCount: 250
      }
    });

    const request: IfxAiRequest = {
      systemInstruction: 'Test instructions',
      userPrompt: 'Test prompt'
    };

    const response = await provider.generateStructured(request);

    expect(response.provider).toBe('google_gemini');
    expect(response.model).toBe('gemini-2.5-flash');
    expect(response.parsedJson).toEqual({ summary: 'Macro release confirmed', status: 'OK' });
    expect(response.tokenUsage).toEqual({
      promptTokens: 150,
      candidateTokens: 100,
      totalTokens: 250
    });
    expect(response.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it('normalizes response structure accurately from interactions surface with identical parity', async () => {
    const provider = new GeminiProvider({
      apiKey: 'dummy-key',
      apiSurface: 'interactions'
    });

    const mockClient = (provider as any).client;
    mockClient.interactions.create = vi.fn().mockResolvedValue({
      id: 'inter-123',
      outputs: [
        {
          parts: [
            { text: '{"summary": "Macro release via interactions API", "status": "OK"}' }
          ]
        }
      ],
      usage: {
        prompt_token_count: 200,
        candidates_token_count: 120,
        total_token_count: 320
      }
    });

    const request: IfxAiRequest = {
      systemInstruction: 'Test instructions',
      userPrompt: 'Test prompt'
    };

    const response = await provider.generateStructured(request);

    expect(response.provider).toBe('google_gemini');
    expect(response.parsedJson).toEqual({
      summary: 'Macro release via interactions API',
      status: 'OK'
    });
    expect(response.tokenUsage).toEqual({
      promptTokens: 200,
      candidateTokens: 120,
      totalTokens: 320
    });
  });

  it('sanitizes API credentials from error messages and logs', async () => {
    const provider = new GeminiProvider({ apiKey: 'AIzaSySecretApiKey123456789' });

    const mockClient = (provider as any).client;
    mockClient.models.generateContent = vi.fn().mockRejectedValue(
      new Error('Failed request to https://generativelanguage.googleapis.com?key=AIzaSySecretApiKey123456789')
    );

    try {
      await provider.generateStructured({
        systemInstruction: 'Test',
        userPrompt: 'Test'
      });
      expect.fail('Should have thrown error');
    } catch (err: any) {
      expect(err.message).toContain('AI_PROVIDER_ERROR');
      expect(err.message).toContain('key=[REDACTED]');
      expect(err.message).not.toContain('AIzaSySecretApiKey123456789');
    }
  });

  it('throws AI_MALFORMED_OUTPUT on unparseable JSON without retrying', async () => {
    const provider = new GeminiProvider({ apiKey: 'dummy-key' });
    let attempts = 0;

    const mockClient = (provider as any).client;
    mockClient.models.generateContent = vi.fn().mockImplementation(async () => {
      attempts++;
      return { text: 'UNPARSEABLE_NON_JSON_RESPONSE' };
    });

    await expect(
      provider.generateStructured({
        systemInstruction: 'Test',
        userPrompt: 'Test'
      })
    ).rejects.toThrow('AI_MALFORMED_OUTPUT');

    expect(attempts).toBe(1); // Did not retry unparseable JSON
  });
});
