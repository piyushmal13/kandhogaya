/**
 * iFXTrades OS — Macro Analysis Prompt Builder (v1)
 * Location: /ifx-os/engine/ai/prompts/macroAnalysis.v1.ts
 */

import { ResearchContextInput } from '../types';

export function buildMacroAnalysisPromptV1(context: ResearchContextInput): string {
  const { event, sources } = context;

  const factsJson = JSON.stringify(event.facts || [], null, 2);
  const sourcesFormatted = sources.map((src, idx) => `
[Source Ref #${idx + 1}]
- Evidence ID: ${src.id}
- Source ID: ${src.source_id}
- Source Name: ${src.source_name} (Tier ${src.source_tier})
- URL: ${src.source_url}
- Published At: ${src.published_at || 'Unknown'}
- Headline: ${src.headline}
- Content Excerpt:
${src.raw_excerpt || 'No excerpt available.'}
`).join('\n---\n');

  return `
PERFORM INSTITUTIONAL MACRO RESEARCH & SCENARIO ANALYSIS FOR THE FOLLOWING EVENT:

=== CANONICAL EVENT METADATA ===
Event ID: ${event.id}
Event Key: ${event.event_key}
Headline: ${event.headline}
Summary: ${event.summary}
Category: ${event.category}
Event Type: ${event.event_type}
Primary Currency: ${event.currency || 'N/A'}
Currencies: ${event.currencies?.join(', ') || 'None'}
Primary Asset: ${event.asset || 'N/A'}
Assets: ${event.assets?.join(', ') || 'None'}
Primary Instrument: ${event.instrument || 'N/A'}
Instruments: ${event.instruments?.join(', ') || 'None'}
Published At: ${event.published_at}
Deterministic Impact Score: ${event.impact_score} / 100
Confidence Score: ${event.confidence_score} / 100

=== VERIFIED CANONICAL ECONOMIC FACTS (AUTHORITATIVE) ===
${factsJson}

=== VERIFIED SOURCE EVIDENCE ===
${sourcesFormatted}

=== RESEARCH TASK REQUIREMENTS ===
Generate a complete structured research payload containing:
1. "summary": A concise 2-3 sentence institutional executive summary.
2. "why_it_matters": Strategic macro significance explaining monetary policy, growth, or cross-asset implications.
3. "facts": Array of verified facts directly from the canonical event and source evidence. Every item MUST have evidence_refs containing the exact Evidence ID.
4. "context": Array of macroeconomic context statements framing the current print in historical or cyclical perspective.
5. "interpretations": Array of analytical interpretations regarding policy direction, market pricing, and economic trajectory.
6. "market_implications": Array of actionable asset-allocation / rate / FX implications.
7. "scenarios": At least 1-2 robust conditional scenarios (bullish/bearish/neutral/volatile) with explicit invalidation conditions and affected assets.
8. "uncertainties": Explicit data gaps, revision risks, or exogenous factors.
9. "open_questions": Forward-looking catalysts or questions for subsequent central bank communications.
10. "confidence": Overall research confidence ("LOW", "MEDIUM", or "HIGH").
11. "source_references": Exact mirror of provided source references.
`.trim();
}
