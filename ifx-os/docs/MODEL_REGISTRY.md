# iFXTrades OS — AI Model Registry & Orchestration Policy

**Document Version**: 2.0.0  
**Status**: ACTIVE (Phase 5 Enforced)  
**Last Updated**: 2026-09-12  
**Location**: `/ifx-os/docs/MODEL_REGISTRY.md`  

---

## 1. Architectural Philosophy: Decoupled Capability Routing

The iFXTrades operating system rejects hard-coded model identifiers and model sprawl.
All AI behavior is decoupled from specific model generations and strictly isolated behind the `GeminiProvider` and `ModelRouter` interfaces:

1. **Architecture Capability Requirements**: What the system analytically requires from an LLM.
2. **Runtime Configuration**: The exact environment-driven model identifiers currently configured.
3. **Provider Availability**: What has been verified through offline test suites and live smoke tooling.

Future Gemini upgrades (e.g. newer model generations) require **zero business-logic rewrites**; they are activated purely via environment configuration variables (`IFX_AI_PRIMARY_MODEL`, `IFX_AI_FALLBACK_MODEL`, `IFX_AI_REVIEWER_MODEL`).

---

## 2. Distinction: Capabilities, Configuration & Availability

### 2.1 Architecture Capabilities (What the system requires)

| Capability Identifier | Required Analytical Properties | Minimum Context | Structured Output Interface | Target Role |
| :--- | :--- | :--- | :--- | :--- |
| `structured_reasoning` | Strict adherence to JSON Schema, reliable enum typing, precise metric key matching | 32k+ tokens | Native JSON Schema / Zod | `primary` |
| `macro_synthesis` | Institutional macroeconomic comprehension, central bank policy trajectory analysis | 64k+ tokens | Native JSON Schema / Zod | `primary` |
| `scenario_modeling` | Probabilistic conditionality, falsifiability modeling, invalidation trigger definition | 64k+ tokens | Native JSON Schema / Zod | `primary` / `fallback` |
| `source_grounded_summarization` | Zero fact mutation, verbatim citation of verified source evidence IDs | 32k+ tokens | Native JSON Schema / Zod | `primary` |
| `code_review` | Adversarial SQL schema and TypeScript type safety critique | 64k+ tokens | Text / Markdown | `reviewer` |

---

### 2.2 Runtime Configuration (What model is currently configured)

The `ModelRouter` resolves models dynamically at runtime via environment variables:

| Environment Variable | Default Fallback Value | Configured Role | Purpose in Phase 5 Engine |
| :--- | :--- | :--- | :--- |
| `IFX_AI_PRIMARY_MODEL` | `gemini-2.5-flash` | Primary Model | Generates structured macro intelligence, summaries, and scenarios |
| `IFX_AI_FALLBACK_MODEL` | `gemini-2.5-pro` | Fallback Model | Invoked automatically if primary encounters transient 429/5xx or timeout |
| `IFX_AI_REVIEWER_MODEL` | `gemini-2.5-pro` | Reviewer Model | Designated for deep analytical and adversarial code/schema verification |

**Operational Invariant**:
- The codebase contains **zero hard-coded model generation strings** in business logic.
- The `GeminiProvider` reads `process.env.IFX_AI_PRIMARY_MODEL` or accepts options during instantiation.

---

### 2.3 Provider Availability & Verification Status (What was successfully tested)

| Provider Adapter | Target Model / Mock | Status | Test Harness | Verification Date |
| :--- | :--- | :--- | :--- | :--- |
| `GeminiProvider (generate_content)` | Google GenAI SDK (`@google/genai` v1.44.0) | **OPERATIONAL (OFFLINE-VERIFIED)** | Offline Unit Tests (`geminiProvider.test.ts`) & Opt-in Smoke CLI (`ai-smoke.ts`) | 2026-09-12 |
| `GeminiProvider (interactions)` | Google GenAI SDK (`@google/genai` v1.44.0) | **IMPLEMENTED / NOT LIVE-VERIFIED** | Unit Tests with mocked SDK surface (`geminiProvider.test.ts`) | 2026-09-12 |
| `MockValidResearchProvider` | Deterministic synthetic generator | **OPERATIONAL** | 100% Offline Vitest (`modelRouter.test.ts`, `researchCoordinator.test.ts`) | 2026-09-12 |
| `MockContradictoryResearchProvider` | Contradictory actual rate simulator | **OPERATIONAL** | Factual contradiction verification (`canonicalFactValidation.test.ts`) | 2026-09-12 |
| `MockHallucinatingResearchProvider` | Orphan evidence & bogus metric simulator | **OPERATIONAL** | Evidence grounding verification (`evidenceValidation.test.ts`) | 2026-09-12 |
| `MockTimeoutProvider` | AbortSignal & timeout simulator | **OPERATIONAL** | Timeout & router fallback verification (`modelRouter.test.ts`) | 2026-09-12 |

---

## 3. Provider Encapsulation & Gemini API Evolution (Phase 5.1 Hardened)

All Google GenAI SDK (`@google/genai` v1.44.0) interactions are isolated strictly within:
`/ifx-os/engine/ai/providers/geminiProvider.ts`

### 3.1 Supported API Surfaces in `@google/genai` v1.44.0:
1. **`generate_content`** (Default / Operational Baseline):
   - Invokes `client.models.generateContent({ model, contents, config })`.
   - Structured JSON schema enforcement via `responseMimeType: 'application/json'` and `responseJsonSchema`.
   - Verified through offline unit test suites and opt-in smoke CLI.
2. **`interactions`** (Implemented / Not Live-Verified):
   - Invokes `client.interactions.create({ model, input, system_instruction, response_mime_type, response_format, generation_config })`.
   - Supported natively in installed SDK v1.44.0 (`BaseInteractions`).
   - Selected via `GEMINI_API_SURFACE=interactions` or provider option `{ apiSurface: 'interactions' }`.
   - Produces identical normalized `IfxAiResponse`.
   - Status: **IMPLEMENTED / NOT LIVE-VERIFIED** (No authenticated live requests have been executed against live Google servers without live credentials).

### 3.2 Normalization Boundary:
The rest of the iFX OS depends exclusively on normalized abstractions:
- Request: `IfxAiRequest`
- Response: `IfxAiResponse`
- Health: `AiProviderHealth` (`{ healthy, providerId, apiSurface, configuredModel }`)
- Provider Interface: `AiProvider`

The rest of the OS never imports `@google/genai` directly. Any future SDK updates or parameter changes are handled entirely within `geminiProvider.ts`.

---

## 4. Testing & Smoke Invariant

1. **Vitest Standard Execution (100% Offline)**:
   - All 21 Vitest test suites execute strictly offline with deterministic mock providers.
   - Zero live API calls are permitted during standard CI/CD or local test runs.
2. **Opt-in Live Smoke Testing (`npm run ifx:ai:smoke`)**:
   - Explicitly opt-in CLI tool for manual credential and model connectivity testing.
   - Fails closed immediately if `GEMINI_API_KEY` is not present in the environment.
   - Operates on a single controlled event; never publishes to public feeds, social media, or `content_posts`.

---

## 5. Phase 6 Editorial Providers & Offline Mock Architecture

In accordance with Phase 6 Section 39, the editorial packaging engine operates 100% offline during normal CI/CD and testing through dedicated, strongly typed mock providers:

| Mock Provider | Analytical Role | Adversarial Failure Coverage |
| :--- | :--- | :--- |
| `MockValidEditorialProvider` | Baseline compliant generation | Generates compliant canonical editorial object and 6 channel variants |
| `MockFactDriftProvider` | Factual drift and inversion simulation | Tests scenario reversals, uncertainty removal, event ID changes, and unrelated tickers |
| `MockNumericDriftProvider` | Precision numeric drift simulation | Tests 3.1% changed to 3.2% (numeric drift rejection) |
| `MockUnsupportedClaimProvider` | Promotional & financial advice violation | Tests unsupported price targets, fake quotes, fake win-rate claims, and guarantees |
| `MockClickbaitProvider` | Sensationalist headline simulation | Tests clickbait, all-caps, and urgency prefix rejection |
| `MockMalformedEditorialProvider` | Malformed schema output simulation | Tests strict Zod schema validation and rejection |

All 10 mandatory adversarial failure cases from Phase 6 Section 41 are tested and verified offline via `ifx-os/engine/editorial/__tests__/adversarial.test.ts`.
