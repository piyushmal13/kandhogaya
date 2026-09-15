/**
 * iFXTrades OS — Scenario Analysis Prompt Builder (v1)
 * Location: /ifx-os/engine/ai/prompts/scenarioAnalysis.v1.ts
 */

import { ResearchContextInput } from '../types';

export function buildScenarioAnalysisPromptV1(context: ResearchContextInput): string {
  const { event } = context;

  return `
DEVELOP DETAILED CROSS-ASSET CONDITIONAL SCENARIOS FOR:
Event: ${event.headline}
Asset Class Focus: Currencies (${event.currencies?.join(', ') || 'Global FX'}), Rates & Indices.

INSTRUCTIONS:
For each conditional path:
1. State the exact trigger condition (macro data surprise, central bank guidance shift).
2. Assign expected directional impact: BULLISH | BEARISH | NEUTRAL | VOLATILE.
3. Explicitly name the affected assets and instruments.
4. Provide a sound institutional economic rationale.
5. Define the strict invalidation condition under which the thesis fails.
`.trim();
}
