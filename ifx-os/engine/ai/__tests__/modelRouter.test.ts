/**
 * iFXTrades OS — Model Router Test Suite (Corrections #1 & #2)
 * Location: /ifx-os/engine/ai/__tests__/modelRouter.test.ts
 */

import { describe, it, expect, vi } from 'vitest';
import { ModelRouter } from '../modelRouter';
import { MockValidResearchProvider, MockTimeoutProvider } from '../providers/mockProvider';

describe('Model Router & Capability Dispatcher Suite', () => {
  it('resolves models from configurable options and environment variables without hard-coding', () => {
    const primaryMock = new MockValidResearchProvider();
    const router = new ModelRouter({
      config: {
        primaryModel: 'custom-primary-model-v1',
        fallbackModel: 'custom-fallback-model-v1',
        reviewerModel: 'custom-reviewer-model-v1'
      },
      primaryProvider: primaryMock
    });

    expect(router.resolveModelForRole('primary')).toBe('custom-primary-model-v1');
    expect(router.resolveModelForRole('fallback')).toBe('custom-fallback-model-v1');
    expect(router.resolveModelForRole('reviewer')).toBe('custom-reviewer-model-v1');
  });

  it('maps analytical capabilities to appropriate model roles', () => {
    const primaryMock = new MockValidResearchProvider();
    const router = new ModelRouter({ primaryProvider: primaryMock });

    expect(router.resolveRoleForCapability('structured_reasoning')).toBe('primary');
    expect(router.resolveRoleForCapability('macro_synthesis')).toBe('primary');
    expect(router.resolveRoleForCapability('code_review')).toBe('reviewer');
  });

  it('executes successfully via primary provider', async () => {
    const primaryMock = new MockValidResearchProvider();
    const router = new ModelRouter({ primaryProvider: primaryMock });

    const response = await router.executeStructured({
      systemInstruction: 'Test system instruction',
      userPrompt: 'Test user prompt'
    });

    expect(response.provider).toBe('mock_valid_research');
    expect(response.parsedJson).toBeDefined();
    expect(response.tokenUsage?.totalTokens).toBeGreaterThan(0);
  });

  it('automatically falls back to fallbackProvider when primary provider fails', async () => {
    const failingPrimary = new MockTimeoutProvider(100); // Times out quickly
    const fallbackMock = new MockValidResearchProvider();

    const router = new ModelRouter({
      config: { timeoutMs: 50 },
      primaryProvider: failingPrimary,
      fallbackProvider: fallbackMock
    });

    const response = await router.executeStructured({
      systemInstruction: 'Test system instruction',
      userPrompt: 'Test user prompt',
      timeoutMs: 50
    });

    expect(response.provider).toBe('mock_valid_research');
    expect(response.parsedJson).toBeDefined();
  });

  it('throws AI_ROUTER_ALL_MODELS_FAILED when both primary and fallback fail', async () => {
    const failingPrimary = new MockTimeoutProvider(100);
    const failingFallback = new MockTimeoutProvider(100);

    const router = new ModelRouter({
      config: { timeoutMs: 30 },
      primaryProvider: failingPrimary,
      fallbackProvider: failingFallback
    });

    await expect(
      router.executeStructured({
        systemInstruction: 'Test system instruction',
        userPrompt: 'Test user prompt',
        timeoutMs: 30
      })
    ).rejects.toThrow('AI_ROUTER_ALL_MODELS_FAILED');
  });
});
