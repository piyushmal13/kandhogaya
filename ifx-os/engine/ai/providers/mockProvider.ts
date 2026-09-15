/**
 * iFXTrades OS — Mock AI Providers for Offline Deterministic Testing
 * Location: /ifx-os/engine/ai/providers/mockProvider.ts
 * 
 * 100% offline, zero-network test doubles covering valid research,
 * factual contradictions, ungrounded/hallucinated claims, malformed JSON, and timeouts.
 */

import { AiProvider, AiProviderHealth, IfxAiRequest, IfxAiResponse } from '../types';
import { RawModelResearchPayload } from '../../../contracts/intelligence';

export function createValidSamplePayload(overrides: Partial<RawModelResearchPayload> = {}): RawModelResearchPayload {
  return {
    summary: 'The Federal Reserve held the target range for the federal funds rate at 5.25%–5.50% in an anticipated decision.',
    why_it_matters: 'The decision preserves tight financial conditions while policymakers await further evidence of sustained disinflation toward the 2.0% objective.',
    facts: [
      {
        id: 'fact-1',
        text: 'The Federal Reserve maintained the target federal funds rate at 5.25%–5.50%.',
        type: 'FACT',
        confidence: 'HIGH',
        evidence_refs: ['ev-fed-001'],
        metric: 'federal_funds_rate',
        actual: 5.5,
        forecast: 5.5,
        previous: 5.5,
        unit: 'percent'
      }
    ],
    context: [
      {
        id: 'ctx-1',
        text: 'Interest rates have remained at a 22-year high since July 2023.',
        type: 'CONTEXT',
        confidence: 'HIGH',
        evidence_refs: ['ev-fed-001']
      }
    ],
    interpretations: [
      {
        id: 'interp-1',
        text: 'The FOMC statement reflects a hawkish hold stance, signaling higher-for-longer policy trajectory.',
        type: 'INTERPRETATION',
        confidence: 'MEDIUM',
        evidence_refs: ['ev-fed-001']
      }
    ],
    market_implications: [
      'Short-term Treasury yields likely to remain anchored in current range.',
      'US Dollar index (DXY) supported against lower-yielding G10 peers.'
    ],
    scenarios: [
      {
        scenario_id: 'scen-hawkish-hold',
        condition: 'If subsequent CPI releases print above 0.3% m/m headline run-rate',
        expected_direction: 'BULLISH',
        affected_assets: ['USD'],
        affected_instruments: ['USDJPY', 'EURUSD'],
        rationale: 'Persistent core price pressures would delay anticipated rate cuts, widening cross-currency yield differentials.',
        confidence: 'MEDIUM',
        invalidation_condition: 'Two consecutive sub-0.2% core CPI readings or rapid deterioration in non-farm payrolls below 100k.'
      }
    ],
    uncertainties: [
      {
        id: 'unc-1',
        text: 'Exact timing of the initial policy rate reduction remains contingent on incoming employment revisions.',
        reason: 'Mixed labor market signals between establishment survey and household survey.'
      }
    ],
    open_questions: [
      {
        id: 'oq-1',
        question: 'Will quantitative tightening (balance sheet runoff) pace be adjusted at the upcoming meeting?',
        target_data_source: 'FOMC Minutes Release'
      }
    ],
    confidence: 'HIGH',
    source_references: [
      {
        evidence_id: 'ev-fed-001',
        source_id: 'src-federal-reserve',
        source_name: 'Federal Reserve Board of Governors',
        canonical_url: 'https://www.federalreserve.gov/newsevents/pressreleases/monetary20260101a.htm',
        source_tier: 1,
        published_at: '2026-05-01T18:00:00.000Z',
        excerpt_snippet: 'The Federal Open Market Committee decided today to maintain the target range for the federal funds rate at 5-1/4 to 5-1/2 percent.'
      }
    ],
    ...overrides
  };
}

export class MockValidResearchProvider implements AiProvider {
  public readonly providerId = 'mock_valid_research';
  private payloadGenerator: (req: IfxAiRequest) => RawModelResearchPayload;

  constructor(customPayloadGenerator?: (req: IfxAiRequest) => RawModelResearchPayload) {
    this.payloadGenerator = customPayloadGenerator || (() => createValidSamplePayload());
  }

  public async healthCheck(): Promise<AiProviderHealth> {
    return {
      healthy: true,
      providerId: this.providerId,
      apiSurface: 'mock',
      configuredModel: 'mock-primary-model'
    };
  }

  public async generateStructured<T = any>(request: IfxAiRequest): Promise<IfxAiResponse> {
    const payload = this.payloadGenerator(request);
    const rawText = JSON.stringify(payload);
    return {
      rawText,
      parsedJson: payload,
      provider: this.providerId,
      model: request.modelOverride || 'mock-primary-model',
      modelVersion: 'v1.0.0-mock',
      tokenUsage: {
        promptTokens: 450,
        candidateTokens: 380,
        totalTokens: 830
      },
      latencyMs: 12
    };
  }
}

/**
 * Generates assertions with hallucinated metrics, orphan evidence IDs, or ungrounded claims.
 */
export class MockHallucinatingResearchProvider implements AiProvider {
  public readonly providerId = 'mock_hallucinating_research';

  public async healthCheck(): Promise<AiProviderHealth> {
    return {
      healthy: true,
      providerId: this.providerId,
      apiSurface: 'mock',
      configuredModel: 'mock-hallucination-model'
    };
  }

  public async generateStructured<T = any>(request: IfxAiRequest): Promise<IfxAiResponse> {
    const payload = createValidSamplePayload({
      facts: [
        {
          id: 'fact-orphan',
          text: 'US GDP contracted unexpectedly by 4.2% in the current quarter.',
          type: 'FACT',
          confidence: 'HIGH',
          evidence_refs: ['non-existent-evidence-id-999'], // Orphan ref
          metric: 'gdp_growth',
          actual: -4.2
        }
      ]
    });

    return {
      rawText: JSON.stringify(payload),
      parsedJson: payload,
      provider: this.providerId,
      model: 'mock-hallucination-model',
      modelVersion: 'v1.0.0-mock',
      tokenUsage: { promptTokens: 400, candidateTokens: 300, totalTokens: 700 },
      latencyMs: 15
    };
  }
}

/**
 * Generates assertions that contradict Phase 4 canonical numbers.
 */
export class MockContradictoryResearchProvider implements AiProvider {
  public readonly providerId = 'mock_contradictory_research';

  public async healthCheck(): Promise<AiProviderHealth> {
    return {
      healthy: true,
      providerId: this.providerId,
      apiSurface: 'mock',
      configuredModel: 'mock-contradiction-model'
    };
  }

  public async generateStructured<T = any>(request: IfxAiRequest): Promise<IfxAiResponse> {
    const payload = createValidSamplePayload({
      facts: [
        {
          id: 'fact-contradiction',
          text: 'The Federal Reserve cut the target rate to 4.50%.',
          type: 'FACT',
          confidence: 'HIGH',
          evidence_refs: ['ev-fed-001'],
          metric: 'federal_funds_rate',
          actual: 4.5, // Canonical fact was 5.5%
          forecast: 5.5,
          previous: 5.5,
          unit: 'percent'
        }
      ]
    });

    return {
      rawText: JSON.stringify(payload),
      parsedJson: payload,
      provider: this.providerId,
      model: 'mock-contradiction-model',
      modelVersion: 'v1.0.0-mock',
      tokenUsage: { promptTokens: 420, candidateTokens: 320, totalTokens: 740 },
      latencyMs: 14
    };
  }
}

/**
 * Returns unparseable JSON or corrupted strings.
 */
export class MockMalformedResearchProvider implements AiProvider {
  public readonly providerId = 'mock_malformed_research';

  public async healthCheck(): Promise<AiProviderHealth> {
    return {
      healthy: true,
      providerId: this.providerId,
      apiSurface: 'mock',
      configuredModel: 'mock-malformed-model'
    };
  }

  public async generateStructured<T = any>(request: IfxAiRequest): Promise<IfxAiResponse> {
    const corruptedJson = '{"summary": "Federal Reserve holds rates...", "facts": [ BROKEN_JSON';
    return {
      rawText: corruptedJson,
      parsedJson: null as any,
      provider: this.providerId,
      model: 'mock-malformed-model',
      modelVersion: 'v1.0.0-mock',
      latencyMs: 10
    };
  }
}

/**
 * Simulates network timeouts.
 */
export class MockTimeoutProvider implements AiProvider {
  public readonly providerId = 'mock_timeout_provider';
  private delayMs: number;

  constructor(delayMs: number = 5000) {
    this.delayMs = delayMs;
  }

  public async healthCheck(): Promise<AiProviderHealth> {
    return {
      healthy: true,
      providerId: this.providerId,
      apiSurface: 'mock',
      configuredModel: 'mock-timeout-model'
    };
  }

  public async generateStructured<T = any>(request: IfxAiRequest): Promise<IfxAiResponse> {
    const timeoutMs = request.timeoutMs || 200;
    if (this.delayMs > timeoutMs) {
      await new Promise(resolve => setTimeout(resolve, timeoutMs + 10));
      throw new Error(`AI_TIMEOUT: Generation timed out after ${timeoutMs}ms.`);
    }
    await new Promise(resolve => setTimeout(resolve, this.delayMs));
    const payload = createValidSamplePayload();
    return {
      rawText: JSON.stringify(payload),
      parsedJson: payload,
      provider: this.providerId,
      model: 'mock-timeout-model',
      modelVersion: 'v1.0.0-mock',
      latencyMs: this.delayMs
    };
  }
}
