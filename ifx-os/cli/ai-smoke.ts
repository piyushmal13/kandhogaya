/**
 * iFXTrades OS — Live Model Smoke Test CLI (Correction #10)
 * Location: /ifx-os/cli/ai-smoke.ts
 * 
 * Explicitly opt-in live smoke test verifying Gemini provider, configured model,
 * and structured output validation on a controlled canonical event.
 * 
 * INVARIANTS:
 * - NEVER publishes to social or public channels
 * - NEVER touches `content_posts` or public UI
 * - FAILS CLOSED when GEMINI_API_KEY is not set
 */

import { GeminiProvider } from '../engine/ai/providers/geminiProvider';
import { ModelRouter } from '../engine/ai/modelRouter';
import { ResearchCoordinator } from '../engine/ai/researchCoordinator';
import { ResearchContextInput } from '../engine/ai/types';

async function runAiSmokeTest() {
  console.log('================================================================');
  console.log('       iFXTrades OS — Live AI Provider Smoke Test               ');
  console.log('================================================================');

  const apiKey = process.env.GEMINI_API_KEY;
  const configuredModel = process.env.IFX_AI_PRIMARY_MODEL || 'gemini-2.5-flash';

  console.log(`[Config] Configured Model:  ${configuredModel}`);
  console.log(`[Config] API Key Detected:  ${apiKey ? 'YES (Length: ' + apiKey.length + ')' : 'NO'}`);
  console.log(`[Config] Publishing:        DISABLED (Hard-locked)`);
  console.log(`[Config] UI Mutation:       DISABLED (Hard-locked)`);
  console.log('----------------------------------------------------------------');

  if (!apiKey) {
    console.error('\n❌ FAIL CLOSED: GEMINI_API_KEY environment variable is not configured.');
    console.error('To run live model smoke test, set GEMINI_API_KEY in your environment:');
    console.error('  $env:GEMINI_API_KEY="your-key-here"  (PowerShell)');
    console.error('  npm run ifx:ai:smoke\n');
    process.exit(1);
  }

  const provider = new GeminiProvider({ apiKey, defaultModel: configuredModel });
  const health = await provider.healthCheck();
  console.log(`[Config] API Surface:       ${health.apiSurface}`);
  if (!health.healthy) {
    console.error(`\n❌ Provider health check failed: ${health.message}`);
    process.exit(1);
  }

  const modelRouter = new ModelRouter({ primaryProvider: provider });
  const coordinator = new ResearchCoordinator({ modelRouter });

  const controlledContext: ResearchContextInput = {
    event: {
      id: 'smoke-evt-fed-controlled-001',
      event_key: 'fed-rates-controlled-smoke',
      headline: 'Federal Reserve Holds Federal Funds Rate at 5.50%',
      summary: 'FOMC leaves target range unchanged at 5.25%-5.50% at recent monetary policy meeting.',
      event_type: 'interest_rate_decision',
      category: 'central_banks',
      country: 'US',
      currency: 'USD',
      currencies: ['USD'],
      asset: 'RATES',
      assets: ['USD', 'RATES'],
      instrument: 'US10Y',
      instruments: ['EURUSD', 'USDJPY'],
      published_at: new Date().toISOString(),
      facts: [
        {
          metric: 'federal_funds_rate',
          actual: 5.50,
          forecast: 5.50,
          previous: 5.50,
          unit: 'percent'
        }
      ],
      impact_score: 85,
      confidence_score: 95
    },
    sources: [
      {
        id: 'smoke-src-fed-001',
        source_id: 'src-federal-reserve',
        source_name: 'Federal Reserve Board of Governors',
        source_tier: 1,
        source_url: 'https://www.federalreserve.gov/newsevents/pressreleases/monetary20260101a.htm',
        headline: 'Federal Reserve Press Release: FOMC Statement',
        raw_excerpt: 'The Federal Open Market Committee decided today to maintain the target range for the federal funds rate at 5-1/4 to 5-1/2 percent.'
      }
    ]
  };

  console.log('[Execution] Dispatching controlled event to live Gemini model...');
  const startTime = Date.now();

  try {
    const result = await coordinator.conductResearch(controlledContext, {
      forceFresh: true,
      skipPersistence: true // Do not persist smoke run by default
    });

    const durationMs = Date.now() - startTime;
    console.log(`[Execution] Model responded in ${durationMs}ms.`);
    console.log(`[Execution] Model Used:       ${result.intelligence.model}`);
    console.log(`[Execution] Quality Gate:     ${result.gateResult.status}`);
    console.log(`[Execution] Validated:        ${result.success ? 'YES' : 'NO'}`);
    console.log(`[Execution] Research Key:     ${result.intelligence.research_key}`);
    console.log(`[Execution] Summary:          ${result.intelligence.summary}`);
    console.log(`[Execution] Facts Count:      ${result.intelligence.facts?.length || 0}`);
    console.log(`[Execution] Scenarios Count:  ${result.intelligence.scenarios?.length || 0}`);

    if (result.gateResult.allWarnings.length > 0) {
      console.log(`[Warnings] ${JSON.stringify(result.gateResult.allWarnings, null, 2)}`);
    }

    if (!result.success) {
      console.error(`[Errors] ${JSON.stringify(result.gateResult.allErrors, null, 2)}`);
      console.error('\n❌ Live smoke test failed Quality Gate.');
      process.exit(1);
    }

    console.log('\n✅ Live AI Model Smoke Test PASSED all Phase 5 validation gates.');
    console.log('================================================================');
  } catch (err: any) {
    console.error(`\n❌ Error during live model execution: ${err.message}`);
    process.exit(1);
  }
}

runAiSmokeTest().catch(err => {
  console.error('Fatal CLI Error:', err);
  process.exit(1);
});
