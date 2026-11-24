# iFXTrades OS — Architectural Decision Records (ADRs)

**Document Version**: 1.0.0  
**Status**: APPROVED  
**Phase**: Phase 2 — Architecture Specification & Data Contracts  
**Location**: `/ifx-os/docs/DECISIONS.md`  

---

## ADR-001: Strict Top-Level Boundary Isolation (`/ifx-os/`)

- **Decision**: All iFXTrades OS architecture, engines, contracts, schemas, and adapters reside under `/ifx-os/`.
- **Reason**: The existing codebase contains active production systems (Express server, Vite SPA, Supabase CRM, Stripe payments). Modifying existing files in place poses severe regression risk.
- **Alternatives Considered**: 
  - Rewriting existing controllers in `server-api/`.
  - Creating a separate monorepo repository.
- **Tradeoffs**: Requires creating an adapter bridge to connect iFX OS outputs to legacy database tables (`content_posts`).
- **Impact**: Zero downtime and zero disruption to ongoing user sessions during development.
- **Reversibility**: High (The `/ifx-os/` folder can be removed or renamed without affecting the existing application).

---

## ADR-002: Additive Compatibility Adapter to `public.content_posts`

- **Decision**: The existing `content_posts` table is preserved. Published research from `ifx_content_variants` (channel: `'website'`) is bridged to `content_posts` via an automated adapter (`contentAdapter.ts`).
- **Reason**: The existing frontend routes (`/blog`, `/blog/:slug`), sitemap generators, and SEO indexing scripts already bind to `content_posts`. Overwriting or replacing this table would break the live website.
- **Alternatives Considered**:
  - Rewriting the frontend to query `ifx_events` directly.
  - Creating database views pointing from `content_posts` to `ifx_events`.
- **Tradeoffs**: Mild data redundancy (website articles exist both in `ifx_content_variants` and `content_posts`).
- **Impact**: Instant compatibility; newly published institutional research immediately renders on the live website.
- **Reversibility**: High (The adapter can be paused or redirected at any time).

---

## ADR-003: Multi-Source Provenance with Single Canonical Event

- **Decision**: Ingested sources are stored in `ifx_event_sources` and linked in a `1:N` relationship to a single canonical `ifx_events` record.
- **Reason**: The same macroeconomic release (e.g. US NFP or ECB interest rate decision) is reported across dozens of RSS feeds and wires. Creating a separate event for each report causes massive duplication and destroys institutional credibility.
- **Alternatives Considered**:
  - Flattening sources directly onto the event record.
  - Storing only the first source and discarding subsequent ones.
- **Tradeoffs**: Requires deduplication and source-merging logic.
- **Impact**: Every event maintains complete evidentiary auditability while users see exactly one authoritative intelligence brief.
- **Reversibility**: High.

---

## ADR-004: Versioned Impact Scoring Formula (1.0 to 10.0)

- **Decision**: Impact scoring is stored in `ifx_event_scores` with an explicit `scoring_version` field (`v1.0.0`).
- **Reason**: Quantitative scoring models evolve over time as new market correlations emerge. Historical scores must remain immutable so historical backtests and audit reports are not silently altered.
- **Alternatives Considered**:
  - Unversioned dynamic score computation on read.
  - Subjective, uncalculated LLM-assigned ratings.
- **Tradeoffs**: Additional storage row in `ifx_event_scores`.
- **Impact**: Complete transparency into why an event received an 8.5 vs 4.0 rating.
- **Reversibility**: High.

---

## ADR-005: Strict Zod Schema Enforcement on AI Generation

- **Decision**: AI model output must strictly produce structured JSON validated against a Zod schema before publication. Unvalidated raw text or direct HTML is rejected.
- **Reason**: LLMs can occasionally produce malformed tags, hallucinated numbers, or stray conversational phrases ("Here is your article:").
- **Alternatives Considered**:
  - Letting the LLM output raw HTML directly into the database.
  - Using regular expressions to clean up LLM output.
- **Tradeoffs**: Malformed LLM outputs trigger retry attempts, consuming minor API token overhead.
- **Impact**: Zero hallucinated financial claims or broken layouts reach the website.
- **Reversibility**: High.

---

## ADR-006: Permanent Quarantine of `scripts/seed-news-pipeline.ts`

- **Decision**: Quarantine `scripts/seed-news-pipeline.ts` and document it as deprecated legacy code. Do not run or depend on it.
- **Reason**: The script executes `supabase.from('content_posts').delete().is('author_id', null)`, which deletes production articles on run. It also generates 500 fake variations from 3 RSS feeds with random volume strings (`Vol 42`) and injected affiliate links.
- **Alternatives Considered**:
  - Modifying the script to remove the delete statement.
- **Tradeoffs**: Requires building the proper iFX OS ingestion engine to replace it in Phase 3.
- **Impact**: Eliminates the catastrophic risk of accidental database truncation.
- **Reversibility**: Permanent deprecation.

---

## ADR-007: Elimination of Market Data Jitter Math & Fake Telemetry

- **Decision**: Replace `(Math.random() - 0.5) * jitter` in `marketService.ts` and simulated order book generation in `BloombergTerminal.tsx` with genuine market data feeds and explicit offline indicators in Phase 9.
- **Reason**: An institutional intelligence platform cannot display fabricated financial numbers or synthetic orders without destroying trust.
- **Alternatives Considered**:
  - Keeping jitter as a "visual demo" feature.
- **Tradeoffs**: During market closed hours or API limits, the UI must show an explicit "Market Closed / Data Delayed" badge.
- **Impact**: Restores true institutional integrity.
- **Reversibility**: Irreversible commitment to truth in data.

---

## ADR-008: Decoupling Visual Generation from Text Processing

- **Decision**: Social carousel rendering and video script production are designed as independent downstream channel renderers rather than mixed into the core event analysis pipeline.
- **Reason**: Image and video models (ComfyUI / Wan / FLUX) require heavy GPU resources, longer compute cycles (10–60s), and specialized worker environments. Tying them to text processing would introduce massive latency to urgent breaking news alerts.
- **Alternatives Considered**:
  - Calling visual generation synchronously during event analysis.
- **Tradeoffs**: Requires an asynchronous event trigger for visual rendering jobs.
- **Impact**: Fast text alerts (Telegram/Web) broadcast in <5 seconds, while rich visual assets generate in parallel.
- **Reversibility**: High.

---

## ADR-009: SSRF-Hardened Ingestion Fetcher with Registry URL Enclave

- **Decision**: The ingestion HTTP fetcher (`fetcher.ts`) enforces strict SSRF protections: it only requests URLs explicitly registered in the source registry, rejects private IP ranges (RFC 1918 `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), localhost/loopback (`127.0.0.0/8`, `::1`), cloud metadata endpoints (`169.254.169.254`, `metadata.google.internal`), and non-HTTP/HTTPS protocols.
- **Reason**: Central bank and financial feed ingestion handles untrusted external network endpoints. Accepting unvalidated URLs or following uncontrolled redirects risks cloud credential exfiltration or internal network compromise.
- **Alternatives Considered**:
  - Unrestricted `fetch()` requests relying solely on network firewalls.
  - Allowing arbitrary user-submitted RSS endpoints.
- **Tradeoffs**: New sources must be formally added to the registered source enclave before being ingested.
- **Impact**: Complete immunity against Server-Side Request Forgery (SSRF) and metadata service enumeration.
- **Reversibility**: Permanent security invariant.

---

## ADR-010: Zero-Dependency Deterministic RSS Parser & Normalization

- **Decision**: Ingestion parsing and normalization rely purely on a deterministic XML parser (`parsers/rss.ts`) and rule-based dictionary extraction rather than LLM inference.
- **Reason**: RSS feeds are structured data. Using LLMs for parsing or date extraction introduces nondeterminism, latency, token costs, hallucination risk, and unnecessary failure modes into a foundational ingestion tier.
- **Alternatives Considered**:
  - LLM-assisted feed parsing and entity extraction.
  - Heavy multi-megabyte external XML parsing libraries.
- **Tradeoffs**: Complex non-standard RSS extensions require dedicated parser adapters (e.g. `FederalReserveRssParser`, `EcbRssParser`, `ForexLiveRssParser`).
- **Impact**: 100% deterministic parsing, sub-millisecond execution times, zero runtime API costs, and predictable ISO UTC timestamp normalization.
- **Reversibility**: Permanent architecture standard for intake tier.

---

## ADR-011: Multi-Tier Deterministic Event Key Generation Hierarchy

- **Decision**: Canonical `event_key` identifiers are generated through a strict 4-tier hierarchy: (1) Trusted `source_id + external_id`, (2) Normalized `canonical_url` hash, (3) Normalized `headline + date_bucket` slug hash, (4) Content fingerprint SHA-256 hash. Zero randomness, zero UUIDs, and zero timestamp drift are permitted.
- **Reason**: Downstream deduplication, event merging, and auditability require immutable, reproducible event keys. Reprocessing the exact same event at any point in the future must yield the exact same key.
- **Alternatives Considered**: Random UUIDs, system timestamp hashes, LLM-generated slugs.
- **Tradeoffs**: Minor slug truncation on verbose titles.
- **Impact**: Guaranteed idempotency and zero accidental duplicate events.
- **Reversibility**: Permanent architecture invariant.

---

## ADR-012: Contextually Corroborated Cross-Source Event Resolution

- **Decision**: Merging two reports into one canonical event requires strict contextual corroboration (matching event type, sovereign entity, currency, and a bounded time window <= 2 hours). Headline similarity alone (>85%) is NEVER sufficient to merge events. Structurally divergent stories (e.g. "Fed holds rates" vs "Fed official Waller signals cuts") are resolved as `RELATED_EVENT` to preserve distinct sub-stories within story clusters.
- **Reason**: Macroeconomic news flows produce evolving storylines, subsequent speeches, market reactions, and separate releases that use similar words. Naively merging based on headline similarity destroys evidentiary precision.
- **Alternatives Considered**: Unconditional cosine/Levenshtein similarity merging, LLM-based clustering.
- **Tradeoffs**: Slightly more granular event counts for multi-part breaking news cycles.
- **Impact**: Absolute truth in event identity; zero corrupted merges.
- **Reversibility**: High.

---

## ADR-013: Strict Evidence-Based Instrument & Economic Fact Extraction

- **Decision**: The economic extractor strictly distinguishes official release prints (Actual vs Forecast vs Prior) from speculative prose commentary ("Markets expect inflation around 3.1%"). Ambiguous prose numbers are rejected from being assigned as `actual`. Historical revisions ("revised to 159k from 142k") are extracted and preserved without overwriting prior values. Instrument detection requires explicit pair notations (e.g. `EURUSD`, `EUR/USD`, `cable`, `DXY`) rather than independent word occurrences.
- **Reason**: Financial markets punish inaccurate economic numbers. Fabricating an actual release figure from speculative analyst quotes destroys institutional credibility.
- **Alternatives Considered**: Greedy regex number matching, LLM number extraction.
- **Tradeoffs**: Ambiguous prose remains unextracted until an official print is observed.
- **Impact**: 100% trustworthy macroeconomic data points in `ifx_events.facts` and `ifx_economic_calendar`.
- **Reversibility**: Permanent data integrity invariant.

---

## ADR-014: Versioned Immutable Impact Scoring Formula (`v1.0.0`)

- **Decision**: The algorithmic impact score (1.0 to 10.0) is computed via an immutable set of 6 weighted components totaling 1.00: Source Confidence ($W_s=0.20$), Market Relevance ($W_m=0.20$), Currency Relevance ($W_c=0.15$), Surprise Factor ($W_u=0.15$), Central Bank Factor ($W_b=0.15$), and Cross-Market Factor ($W_x=0.15$). Scores are clamped strictly between 1.0 and 10.0 and versioned with `scoring_version = 'v1.0.0'`.
- **Reason**: Quantitative scores drive downstream distribution thresholds. Evolving scoring models in future phases must never silently alter historical scores, enabling backtesting and auditability.
- **Alternatives Considered**: Unweighted heuristic scores, LLM qualitative sentiment ratings.
- **Tradeoffs**: Requires persisting `ifx_event_scores` records alongside events.
- **Impact**: Completely transparent, reproducible, and mathematically auditable impact ratings.
- **Reversibility**: High (New model versions will be introduced as `v1.1.0` or `v2.0.0` without overwriting historical rows).

---

## ADR-015: Configurable Model Architecture & GeminiProvider Isolation

- **Decision**: AI model identifiers (`IFX_AI_PRIMARY_MODEL`, `IFX_AI_FALLBACK_MODEL`, `IFX_AI_REVIEWER_MODEL`) are strictly configuration-driven and resolved dynamically via the `ModelRouter`. All `@google/genai` SDK interactions are encapsulated behind `GeminiProvider`. The rest of the OS depends exclusively on normalized `IfxAiRequest`, `IfxAiResponse`, and `AiProvider` interfaces.
- **Reason**: Hard-coding specific model generations (e.g. `gemini-2.5-flash` or `gemini-2.5-pro`) tightly couples business logic to external API lifecycles. Decoupling capabilities from model strings enables seamless future upgrades without codebase rewrites.
- **Alternatives Considered**: Hard-coded model constants in service files, direct SDK imports across multiple modules.
- **Tradeoffs**: Requires maintaining provider translation adapters.
- **Impact**: Zero business-logic changes required when deploying newer Gemini versions.
- **Reversibility**: Permanent architectural pattern.

---

## ADR-016: Strict Multi-Stage Quality Gate & Canonical Fact Authority

- **Decision**: Phase 4 canonical numbers (actual, forecast, previous, revised, timestamps, source identity, deterministic score) remain authoritative. AI is never the database of factual truth. If an AI assertion contradicts canonical facts, the quality gate rejects it with `AI_FACT_CONTRADICTION`. The system never auto-corrects AI contradictions before marking them valid; rejection is immediate. Furthermore, all AI generations must pass a sequential 6-stage verification invariant: `schema -> evidence -> canonical_fact -> numeric -> entity -> scenario -> quality_gate`.
- **Reason**: Market intelligence consumers cannot tolerate factual hallucinations or inverted policy rates. A strict rejection gate guarantees that unsupported claims cannot pass into persisted intelligence.
- **Alternatives Considered**: "Zero hallucination" guarantees (unverifiable), downstream regex sanitation, silent auto-correction of numbers.
- **Tradeoffs**: AI generations with contradicted figures are rejected and require reprocessing.
- **Impact**: Guaranteed factual fidelity; zero unverified or contradicted facts in `ifx_event_intelligence`.
- **Reversibility**: Permanent safety invariant.

---

## ADR-017: Institutional Scenario Discipline & Probabilistic Invalidation

- **Decision**: Market scenarios generated by AI must adhere to strict financial conditionality: (1) must be structured as "if-then" hypotheses, (2) must NOT assert unconditional certainty (forbidden words: "guaranteed", "100%", "will definitely", "zero risk"), (3) must specify affected assets and instruments, and (4) must define an explicit, non-trivial `invalidation_condition`.
- **Reason**: Financial markets are inherently non-deterministic and probabilistic. Absolute certainty claims violate institutional risk standards and damage platform credibility.
- **Alternatives Considered**: Unconstrained narrative summaries, free-form text predictions.
- **Tradeoffs**: Slightly stricter validation rejections if prompt outputs drift.
- **Impact**: Institutional-grade scenario modeling with clear falsifiability conditions.
- **Reversibility**: Permanent quality standard.

---

## ADR-018: Internal-by-Default Intelligence Policy & Restricted Access

- **Decision**: Table `public.ifx_event_intelligence` is internal by default during Phase 5. Only the backend service role possesses read/write privileges; public `anon` and `authenticated` client read access is strictly denied at the database RLS level. Public distribution and UI rendering are deferred to downstream publication phases (Phase 6+).
- **Reason**: Raw AI research output must remain isolated in the internal intelligence layer until formal multi-channel editorial transformation and safety reviews are enacted.
- **Alternatives Considered**: Direct client read queries to `ifx_event_intelligence`.
- **Tradeoffs**: Frontend client cannot query raw Phase 5 research directly.
- **Impact**: Zero premature public exposure of uncurated intelligence.
- **Reversibility**: Permanent access policy for Phase 5.

---

## ADR-019: Gemini Provider Hardening & Dual API Surface Encapsulation (Phase 5.1)

- **Decision**: Encapsulate both the standard `generateContent` and the emerging `Interactions API` surfaces exclusively within `GeminiProvider`. The rest of the iFX OS is isolated from all Gemini SDK details via normalized `IfxAiRequest`, `IfxAiResponse`, and `AiProviderHealth` contracts. The active API surface is selectable via `GEMINI_API_SURFACE` (`generate_content` as verified operational baseline; `interactions` as implemented, non-live-verified capability).
- **Reason**: Google recommends the Interactions API for new Gemini workloads while supporting `generateContent`. Decoupling the OS from specific API surfaces guarantees that future Google API shifts require zero architectural or business-logic revisions.
- **Alternatives Considered**: Hard-coding `generateContent` across services, completely rewriting provider to untested Interactions API prematurely.
- **Tradeoffs**: Requires maintaining two internal adapter paths inside `geminiProvider.ts`.
- **Impact**: 100% provider isolation; seamless runtime switchability; strict credential redaction in errors.
- **Reversibility**: High.

---

## ADR-020: Canonical Content Object Separation & Single Source of Editorial Truth

- **Decision**: Establish an immutable separation between the single Canonical Editorial Object (`CanonicalEditorialObject`) and downstream channel-specific variants (`ChannelVariant`). Exactly one authoritative editorial object is produced per event/research version. All 6 channel formats (`WEBSITE`, `TELEGRAM`, `WHATSAPP`, `LINKEDIN`, `INSTAGRAM`, `EMAIL`) are derived as downstream representations.
- **Reason**: Generating variants independently from raw LLM prompts causes factual hallucination, numeric drift, and inconsistent positioning between social media and the official website.
- **Alternatives Considered**: Direct independent LLM prompting per channel.
- **Tradeoffs**: Requires deterministic transformation pipelines and cross-variant consistency checks.
- **Impact**: Guaranteed "One Story — Many Formats" integrity.
- **Reversibility**: Permanent architectural invariant.

---

## ADR-021: Cross-Variant Numeric Consistency Enforcement

- **Decision**: Implement strict cross-variant numeric checking in `numericConsistencyValidator`. All numeric values (actual, forecast, previous, basis points, percentages) referenced in any variant must match the canonical facts from Phase 4 and Phase 5 exactly. Any variation (e.g. 3.1% in website vs 3.5% on Telegram) triggers a fatal quality gate rejection.
- **Reason**: In institutional finance, cross-channel factual discrepancy destroys user trust and institutional credibility.
- **Alternatives Considered**: Tolerating minor variance in social media copy, post-publish errata.
- **Tradeoffs**: Rejects copy if formatting or rounding drifts unexpectedly.
- **Impact**: Zero numeric drift across all publication channels.
- **Reversibility**: Permanent safety standard.

---

## ADR-022: Channel Safety Bounds & Media Brief Contract

- **Decision**: Enforce explicit character, word, and metadata constraints per distribution channel. Instagram requires a structured `MediaBrief` object (`visual_type`, `headline_overlay`, `key_metric`, `aspect_ratio: 1:1`); Website requires `SeoMetadata` (`slug_candidate`, `seo_title`, `meta_description`, `entity_tags`); Telegram and WhatsApp enforce strict message size limits (<4,096 chars). All channels require institutional disclaimers and verified source links.
- **Reason**: Downstream visual generation queues and platform API constraints require structured metadata upfront, avoiding runtime truncation or rendering failures.
- **Alternatives Considered**: Free-form unconstrained channel text generation.
- **Tradeoffs**: Rigid validation bounds require tailored channel formatting logic.
- **Impact**: Predictable, robust channel delivery across all 6 targets.
- **Reversibility**: High (bounds can be adjusted per platform API evolution).

---

## ADR-023: Unpublished Internal Holding State

- **Decision**: The terminal state of Phase 6 is `VALIDATED CONTENT READY` (`APPROVED` or `DRAFT` in internal tables `ifx_editorial_content` and `ifx_content_variants`). External publishing APIs (Telegram Bot, WhatsApp Business, LinkedIn OAuth, Instagram Graph API) and production website integration (`content_posts`) remain strictly disabled and offline until Phase 7 and Phase 8.
- **Reason**: Content intelligence and packaging must be fully verified and audited before any live external public broadcast.
- **Alternatives Considered**: Auto-publishing immediately upon Phase 6 completion.
- **Tradeoffs**: Formatted content remains internal until publication phase activation.
- **Impact**: Zero production disruption; complete safety during development.
- **Reversibility**: Permanent phased boundary rule.

---

## ADR-024: Real Market Data & Zero-Jitter Policy

- **Decision**: Completely eliminate all `Math.random()` price jitter, synthetic percentages, fabricated ticker values, fake latency numbers, and simulated live prices across all public website paths. The system may only display market values obtained from a configured real provider. Valid quote states are strictly `LIVE`, `DELAYED`, `LAST_KNOWN`, and `UNAVAILABLE`. When no trustworthy value exists, the state is `UNAVAILABLE` and price is `null`. Zero synthetic fallback is permitted.
- **Reason**: Phase 7 Directive #1. An institutional-grade research platform cannot display fabricated financial numbers without violating financial integrity standards and destroying user trust.
- **Alternatives Considered**: Retaining random micro-movements as a purely decorative visual ticker. (Firmly rejected).
- **Tradeoffs**: When upstream providers suffer outages, the UI displays explicit "Provider Unavailable" badges rather than active price action.
- **Impact**: 100% data authenticity; zero hallucinated market movements.
- **Reversibility**: Permanent foundational policy.

---

## ADR-025: Market Data Provider Abstraction & Truthful Degradation

- **Decision**: Implement a provider-neutral abstraction layer (`MarketDataProvider` interface → `TwelveDataProvider` adapter → `NormalizedMarketSnapshot` → `WebsiteMarketQuote`). Twelve Data is selected as the primary provider for public website display, backed by Supabase quote caching for `LAST_KNOWN` status during transient outages. If quote age exceeds 60 minutes, the quote degrades to `UNAVAILABLE`.
- **Reason**: Phase 7 Directives #2 and #3. The frontend must remain entirely unaware of vendor SDKs, proprietary endpoints, rate limits, or credentials.
- **Alternatives Considered**: Binding React components directly to Twelve Data or OANDA REST endpoints.
- **Tradeoffs**: Requires maintaining the normalization adapter and state machine.
- **Impact**: Seamless provider portability; safe multi-tier degradation; complete vendor credential isolation.
- **Reversibility**: High.

---

## ADR-026: Strict Website AI Boundary & No Direct Browser LLM Execution

- **Decision**: Prohibit the frontend browser bundle from calling Gemini or any AI provider directly. Remove `'process.env.GEMINI_API_KEY'` from the Vite configuration (`vite.config.ts`). The website is strictly a consumer of validated Phase 5 intelligence and Phase 6 editorial objects processed server-side.
- **Reason**: Phase 7 Directives #5 and #22. Direct browser execution exposes private API credentials, increases client-side latency, and bypasses institutional quality gates.
- **Alternatives Considered**: Allowing client-side Gemini Flash calls for dynamic interactive analysis.
- **Tradeoffs**: Any real-time AI interactivity must be mediated via sovereign server endpoints.
- **Impact**: Zero browser credential leakage; strict enforcement of quality gates prior to public display.
- **Reversibility**: Permanent architectural invariant.

---

## ADR-027: Feature Flags & Zero-Redeploy Rollback Architecture

- **Decision**: Enforce a comprehensive feature flag system (`IFX_OS_WEBSITE`, `IFX_OS_HOME_INTELLIGENCE`, `IFX_OS_MARKET_DATA`, `IFX_OS_EDITORIAL`, `IFX_OS_ECONOMIC_CALENDAR`, `IFX_OS_LEGACY_SIMULATIONS_DISABLED`) supporting dual-mode evaluation: static environment variables and runtime URL query parameter overrides (`?ifx_legacy=true`, `?ifx_preview=true`).
- **Reason**: Phase 7 Directives #6 and #7. Enables instant operational rollback to legacy components without requiring a production redeployment.
- **Alternatives Considered**: Hard cutover with immediate deletion of legacy homepage components.
- **Tradeoffs**: Legacy components must be maintained in a quarantined state during the burn-in period.
- **Impact**: Zero risk of operational downtime or broken user journeys during rollout.
- **Reversibility**: High (flags can be toggled in milliseconds).

---

## ADR-028: Public Read Model Narrowing & Security Boundary (`assertNoInternalLeakage`)

- **Decision**: Deliberately narrow public read models compared to internal intelligence objects. Implement runtime assertion checks (`assertNoInternalLeakage`) on all public website payloads. The sanitizer rejects any payload containing prompt templates, model versions, token counts, quality gate diagnostics, internal scoring component weights, or database service-role secrets.
- **Reason**: Phase 7 Directives #11 and #22. Proprietary intelligence scoring methodologies, internal prompt engineering, and operational diagnostic logs must remain strictly confidential.
- **Alternatives Considered**: Passing full raw event intelligence objects to the frontend and hiding fields with CSS or component-level destructuring.
- **Tradeoffs**: Requires explicit schema mapping between internal entities and public contracts.
- **Impact**: Complete operational security; zero risk of confidential IP or credential leakage.
- **Reversibility**: Permanent security standard.

---

## ADR-029: Mandatory Shadow Mode for Distribution Engine (Phase 8)

- **Decision**: Lock the distribution system execution mode to `SHADOW` throughout Phase 8. The engine validates variants, determines audience eligibility, calculates priority, generates provider payloads, records audit entries, and simulates provider dispatches. Terminal lifecycle states are strictly `SHADOWED` or `SUPPRESSED`. Real external sends are blocked.
- **Reason**: Phase 8 Core Objective. Proves complete operational readiness and delivers exact preview fidelity without risk of accidental subscriber broadcast or provider billing.
- **Alternatives Considered**: Direct live testing with a test Telegram channel and WhatsApp number. (Firmly rejected).
- **Tradeoffs**: Live delivery verification deferred to future authorized rollout phases.
- **Impact**: Zero risk of accidental broadcasts; complete testability of complex routing and policy logic.
- **Reversibility**: Mandatory phased gate.

---

## ADR-030: Absolute Publication Lock (`DistributionSafetyGuard`)

- **Decision**: Implement an unconditional publication lock (`DistributionSafetyGuard.assertDispatchAllowed()`) executed at the lowest practical provider boundary (`ChannelProvider.sendMessage()`). In Phase 8, this check unconditionally throws `DistributionSafetyViolationError`. Global kill switch (`IFX_GLOBAL_KILL_SWITCH = true`) is active by default.
- **Reason**: Directives #2, #3, and #21. Defense-in-depth safety ensuring that configuring live API credentials alone can never trigger an external dispatch.
- **Alternatives Considered**: Standard boolean check `if (!process.env.SEND_ENABLED) return;` at controller level.
- **Tradeoffs**: Calling `sendMessage()` throws an error rather than silently doing nothing.
- **Impact**: Mathematically impossible for accidental dispatch code paths to bypass the lock.
- **Reversibility**: Permanent architectural safety guard.

---

## ADR-031: Channel Provider Abstraction (Telegram & WhatsApp)

- **Decision**: Isolate all transport protocols behind a normalized `ChannelProvider` interface (`TelegramProvider`, `WhatsAppProvider`). Normalizes chat/channel targets, HTML entity conversion, E.164 phone formatting, and provider-specific rate limits (~30 msg/sec for Telegram, ~10 msg/sec for WhatsApp Cloud API).
- **Reason**: Directives #4, #5, #6. Prevents vendor-specific API structures from leaking into editorial and scoring engines.
- **Alternatives Considered**: Calling `axios.post` to Telegram/Meta directly from distribution workers.
- **Tradeoffs**: Requires intermediate payload normalization classes.
- **Impact**: High modularity; clean mockability for unit testing; provider portability.
- **Reversibility**: High.

---

## ADR-032: Audience Consent & Opt-Out Suppression

- **Decision**: Enforce an explicit audience consent state machine (`OPTED_IN`, `OPTED_OUT`, `BLOCKED`, `UNVERIFIED`, `UNKNOWN`). Only `OPTED_IN` targets are eligible for broadcast. Any target with `OPTED_OUT`, `BLOCKED`, or `UNVERIFIED` is automatically suppressed with auditable reason codes.
- **Reason**: Directives #10, #11, #12. Compliance with Meta WhatsApp Business Policy, GDPR, and anti-spam regulations.
- **Alternatives Considered**: Assuming all configured recipients are eligible unless explicitly blocked.
- **Tradeoffs**: Broadcasts require explicit opt-in verification.
- **Impact**: High trust; zero spam compliance violations.
- **Reversibility**: Permanent policy standard.

---

## ADR-033: Deterministic Lineage Tracking (`distribution_key` & `message_hash`)

- **Decision**: Require dual deterministic SHA-256 keys on all distribution jobs:
  1. `distribution_key`: Hash of `event_id + editorial_version + variant_version + channel + audience_id + policy_version`.
  2. `message_hash`: Hash of `channel + recipient + normalized_text + source_urls`.
- **Reason**: Directives #9, #15, #16. Guarantees complete end-to-end lineage (`event → intelligence → editorial → variant → distribution`) and prevents duplicate transmissions.
- **Alternatives Considered**: Using random UUIDs with application-level polling checks.
- **Tradeoffs**: Requires database unique constraints on `distribution_key`.
- **Impact**: 100% idempotent replays; duplicate runs produce 0 duplicate records.
- **Reversibility**: Permanent architectural invariant.

---

## ADR-034: Centralized Frequency Caps & Quiet Hours Policy

- **Decision**: Centralize channel frequency caps (Telegram max 8 high-impact alerts/24h, WhatsApp max 3 broadcasts/24h) and audience quiet hours (22:00 to 07:00) inside `DistributionPolicyEngine`. High-impact `CRITICAL` events ($\ge 8.5$) may override quiet hours if configured.
- **Reason**: Directives #13, #14, #32. Prevents notification fatigue and preserves high institutional signal-to-noise ratio.
- **Alternatives Considered**: Hard-coding limits inside individual channel adapters.
- **Tradeoffs**: Suppresses lower-impact macro commentary during high-volume market sessions.
- **Impact**: Consistent, disciplined broadcast schedule across all channels.
- **Reversibility**: High (thresholds configurable in policy config).

---

## ADR-035: Unified Operations Command Center & Single Control Plane

- **Decision**: Centralize observability, health tracking, event inspection, and approval gating across all 9 pipeline stages (Source Health → Ingestion → Events → AI Intelligence → Editorial → Website → Telegram Shadow → WhatsApp Shadow → Suppression/Cost → Human Approval → Future Live Gate) into a single internal console (`OperationsCommandCenter`).
- **Reason**: Phase 9 Master Prompt Section 1 & 8. Eliminates operational fragmentation and allows authorized operators to understand complete pipeline state without inspecting code.
- **Alternatives Considered**: Disconnected admin panels across separate routes.
- **Tradeoffs**: Requires a unified internal read model aggregating multiple subsystems.
- **Impact**: Zero-friction end-to-end operational visibility.
- **Reversibility**: High.

---

## ADR-036: Server-Side Role-Based Operator Clearance

- **Decision**: Enforce explicit operator clearance roles (`VIEWER`, `ANALYST`, `EDITOR`, `ADMIN`) strictly server-side on every internal endpoint. `VIEWER` is read-only; `ANALYST` inspects research; `EDITOR` reviews and approves candidates; `ADMIN` controls emergency stops and configuration.
- **Reason**: Phase 9 Master Prompt Section 4 & 36. Prevents client-side privilege escalation and ensures non-repudiation.
- **Alternatives Considered**: Client-side conditional rendering only.
- **Tradeoffs**: Requires checking user role metadata on mutation API endpoints.
- **Impact**: Complete defense-in-depth against unauthorized actions.
- **Reversibility**: Permanent security invariant.

---

## ADR-037: Segregated Fact Inspector

- **Decision**: Never visually or logically merge canonical economic facts (Actual vs Consensus vs Previous) with probabilistic AI interpretations or scenarios. The Fact Inspector renders fixed ground truth in a verified green enclosure, completely separate from AI projections.
- **Reason**: Phase 9 Master Prompt Section 14. Financial operators require immediate, unambiguous clarity on what is an official government release print vs an AI speculative thesis.
- **Alternatives Considered**: Markdown blocks interweaving facts and opinions.
- **Tradeoffs**: Requires structured fact array extraction from canonical events.
- **Impact**: Absolute clarity between real market data and machine reasoning.
- **Reversibility**: Permanent UI and data model invariant.

---

## ADR-038: Cryptographic Lineage Immutability & Auto-Invalidation of Approvals

- **Decision**: Bind every approval record to a deterministic SHA-256 fingerprint (`lineage_hash`) computed over `event_id + event_key + intelligence_id + editorial_id + editorial_key + variant_id + variant_key + policy_version + message_hash + facts_hash`. If any upstream artifact changes after review is requested, prior approval is automatically invalidated.
- **Reason**: Phase 9 Master Prompt Section 7 & 22. Guarantees that an approved candidate cannot be swapped or silently modified post-approval.
- **Alternatives Considered**: Soft-linking approvals to event ID only.
- **Tradeoffs**: Minor edits require re-submitting for approval.
- **Impact**: Ironclad cryptographic lineage integrity; zero stale approvals.
- **Reversibility**: Permanent architectural invariant.

---

## ADR-039: Shadow Mode Human Clearance ("Approved But Shadow-Locked")

- **Decision**: Explicitly define human approval in Phase 9 as `APPROVED BUT SHADOW-LOCKED`. An approval action authorizes future live readiness, but under no circumstance initiates an external network dispatch. The Phase 8 publication lock remains unconditionally authoritative.
- **Reason**: Phase 9 Master Prompt Section 2, 5, 23, 50. Prevents premature distribution during testing and inspection.
- **Alternatives Considered**: Giving editors an immediate live dispatch toggle.
- **Tradeoffs**: System remains in simulation mode until Phase 10 live gate authorization.
- **Impact**: 100% guarantee of zero accidental external sends.
- **Reversibility**: Authoritative until Phase 10 milestone.

---

## ADR-040: Emergency Global Kill Switch Architecture with Audit Logging

- **Decision**: Implement an emergency global stop capable of immediately halting all candidate evaluation and provider simulation. Activation/deactivation requires `ADMIN` role, mandatory operator justification, and produces an immutable audit record with correlation ID.
- **Reason**: Phase 9 Master Prompt Section 24, 25, 32. Provides immediate, non-repudiable emergency intervention capability.
- **Alternatives Considered**: Environment variable changes requiring server restart.
- **Tradeoffs**: In-memory runtime override must be synchronized with persistent storage.
- **Impact**: Instantaneous fail-safe mechanism against rogue automation.
- **Reversibility**: Permanent operational safety feature.


## ADR-007: Physical Removal of the Quarantined Legacy News Seeder
- **Date**: 2026-11-24
- **Status**: Approved
- **Decision**: Delete `scripts/seed-news-pipeline.ts` from the repository rather than leave a destructive executable in a general-purpose scripts directory.
- **Reason**: The script deleted all public content rows with a null author and generated 500 synthetic article variations with injected promotional content. It had no package-script or CI workflow entry point; repository references described it as quarantined and forbidden to execute.
- **Safety**: This change removes source code only. It does not execute the script, access Supabase, delete database rows, or modify production content.
