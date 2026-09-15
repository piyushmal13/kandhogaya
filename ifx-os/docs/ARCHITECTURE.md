# iFXTrades OS — Target Architecture Specification

**Document Version**: 1.0.0  
**Status**: APPROVED ARCHITECTURE DRAFT  
**Phase**: Phase 2 — Architecture Specification & Data Contracts  
**Location**: `/ifx-os/docs/ARCHITECTURE.md`  

---

## 1. System Overview

**iFXTrades OS** is an autonomous intelligence, research, and multi-channel marketing operating system designed to elevate iFXTrades from a conventional website into a premier institutional macro-intelligence and quantitative FX technology firm.

The core objective of the architecture is to replace ad-hoc, synthetic, and duplicated content workflows with a deterministic, auditable, and multi-model pipeline that ingests genuine macroeconomic and FX market events, verifies their provenance, deduplicates redundant reports, computes quantitative impact scores, extracts structured insights, and publishes channel-tailored research to the website and social broadcast networks (Telegram, WhatsApp, LinkedIn, Instagram, Email).

### 1.1 Core Architectural Principles
1. **Fact / Interpretation / Scenario Separation**: Facts are derived solely from verified primary sources. Interpretation represents reasoned analytical deductions. Scenarios present conditional market outlooks. Opinions are clearly labeled.
2. **Idempotence & Deduplication**: Multiple news feeds reporting on the same economic release (e.g. US Non-Farm Payrolls) collapse into a single canonical `ifx_event` with multiple supporting `ifx_event_sources`.
3. **Zero Fabricated Data**: No synthetic `Math.random()` jitter, simulated order books, or ungrounded statistics. If data is unavailable, the UI explicitly renders an offline state.
4. **Additive Non-Destructive Integration**: The existing production website, Express server, and Supabase `content_posts` database remain completely protected. The iFX OS communicates with legacy systems via verified adapters.
5. **Multi-Model Orchestration**: AI models (Gemini, GPT OSS, Qwen, DeepSeek) are treated as interchangeable worker nodes behind strict Zod validation schemas. Deterministic code is always favored over LLM calls where logic can be expressed programmatically.

---

## 2. Component Boundaries

The iFXTrades OS is decomposed into 12 discrete, decoupled subsystems:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              iFXTrades OS Core                              │
├──────────────────────┬──────────────────────┬───────────────────────────────┤
│ 1. Source Ingestion  │ 2. Normalization     │ 3. Provenance Tracking        │
│    - RSS Feeds       │    - Clean HTML/XML  │    - Source Tiering (1, 2, 3) │
│    - Macro Calendars │    - Currency/Asset  │    - Raw Payload Checksum     │
│    - API Connectors  │    - UTC Timestamps  │    - Canonical URL Resolution │
├──────────────────────┼──────────────────────┼───────────────────────────────┤
│ 4. Deduplication     │ 5. Classification    │ 6. Impact Scoring             │
│    - URL / External  │    - Scheduled vs    │    - Algorithmic (1-10)       │
│    - Fingerprinting  │      Unscheduled     │    - Deviation vs Forecast    │
│    - Semantic Match  │    - Taxonomies      │    - Central Bank Multiplier  │
├──────────────────────┼──────────────────────┼───────────────────────────────┤
│ 7. Structured AI     │ 8. Variant Generator │ 9. Content Storage & Adapter  │
│    - Facts Extraction│    - Web Research    │    - Canonical Event Store    │
│    - Scenario Models │    - Telegram Alerts │    - Existing content_posts   │
│    - Zod Validation  │    - LinkedIn / WA   │      Compatibility Adapter    │
├──────────────────────┼──────────────────────┼───────────────────────────────┤
│ 10. Queue & Dispatch │ 11. Retry & Backoff  │ 12. Observability & Audit     │
│    - Channel Workers │    - Exponential     │    - Latency Tracking         │
│    - Idempotency Lock│    - Dead-Letter DLQ │    - Error Taxonomies         │
│    - Rate Limiters   │    - Circuit Breaker │    - Operational Dashboard    │
└──────────────────────┴──────────────────────┴───────────────────────────────┘
```

### Component Details

1. **Source Ingestion (`/ifx-os/engine/ingest`)**:
   - Manages rate-limited polling and webhook receivers across Tier 1, 2, and 3 feeds.
   - Enforces timeouts, User-Agent identification, and HTTP ETag/Last-Modified caching.
2. **Normalization (`/ifx-os/engine/normalize`)**:
   - Converts heterogeneous RSS, JSON, and calendar payloads into a standardized `RawIngestPayload`.
   - Normalizes currency codes (ISO 4217), country codes (ISO 3166-1 alpha-2), and timestamps (ISO 8601 UTC).
3. **Provenance (`/ifx-os/engine/provenance`)**:
   - Links every ingested item to its origin in `ifx_event_sources`.
   - Records source tier, raw excerpt, fetch latency, and external source identifier.
4. **Deduplication Engine (`/ifx-os/engine/dedup`)**:
   - Multi-stage matching: Exact hash -> Canonical URL -> Entity-Time Window -> Semantic vector overlap.
   - Merges redundant updates into a single primary `ifx_event`.
5. **Classification (`/ifx-os/engine/classify`)**:
   - Categorizes events into macroeconomic indicators (CPI, NFP, GDP), central bank communications (Rate Decisions, Minutes, Speeches), geopolitics, or liquidity alerts.
6. **Scoring Engine (`/ifx-os/engine/score`)**:
   - Versioned quantitative formula assigning an impact score from 1.0 to 10.0 based on historical volatility impact, forecast surprise, and currency relevance.
7. **Structured AI Analysis (`/ifx-os/engine/analyze`)**:
   - Employs primary AI (Gemini 2.5 Pro / Flash) with low temperature to produce strict JSON payloads adhering to the `StructuredAnalysisResult` schema.
8. **Editorial Variant Generation (`/ifx-os/engine/editorial`)**:
   - Produces channel-native variations: extensive institutional research for web, 2-line urgent alerts for Telegram, concise bulleted briefs for WhatsApp, macro essays for LinkedIn, and visual slide scripts for Instagram.
9. **Content Storage & Compatibility Adapter (`/ifx-os/adapters/content`)**:
   - Persists normalized events in `ifx_events` and variants in `ifx_content_variants`.
   - For web articles, an automated bridge formats and inserts the piece into the existing `public.content_posts` table, ensuring immediate compatibility with the current frontend.
10. **Distribution Engine (`/ifx-os/engine/distribute`)**:
    - Dispatches approved variants to external channels via their official APIs.
    - Maintains per-channel publication idempotency keys.
11. **Retry & Failure Recovery (`/ifx-os/orchestration/retries`)**:
    - Manages exponential backoff with jitter for transient network or API errors.
    - Routes permanently failing jobs to a dead-letter queue after reaching maximum retry thresholds.
12. **Observability & Health (`/ifx-os/orchestration/monitoring`)**:
    - Exposes operational metrics: ingestion success rate, queue depth, AI token consumption, publication latency, and channel health.

---

## 3. Data Flow Pipeline

The end-to-end data processing lifecycle is strictly unidirectional and linear:

```
[SOURCE FEED]
      │
      ▼
[1. INGEST] ──────────► Checks rate limit, fetches raw payload, validates headers.
      │
      ▼
[2. NORMALIZE] ───────► Strips markup, maps currency/asset symbols, converts UTC.
      │
      ▼
[3. PROVENANCE] ──────► Generates raw payload hash, logs source tier & URL.
      │
      ▼
[4. DEDUPLICATE] ─────► Checks existing events in 24h window.
      │                 - Match Found: Attaches source to existing event.
      │                 - New Event: Initializes new canonical event record.
      ▼
[5. CLASSIFY] ────────► Assigns event_type, country, asset class, scheduled status.
      │
      ▼
[6. SCORE] ───────────► Computes versioned impact score (1-10) and market relevance.
      │
      ▼
[7. ANALYZE (AI)] ────► Extracts verifiable facts, market context, scenarios.
      │                 Enforces strict Zod schema validation.
      ▼
[8. CONTENT VARIANTS] ► Produces channel-specific renderings (Web, TG, WA, LI, IG).
      │
      ▼
[9. QUEUE & ADAPT] ───► Bridges Web variant to `content_posts`.
      │                 Enqueues social channel variants with publication locks.
      ▼
[10. DISTRIBUTE] ─────► Dispatches to Telegram, WhatsApp, LinkedIn APIs.
      │
      ▼
[11. AUDIT & LOG] ────► Records external message IDs, delivery timestamps, status.
```

---

## 4. Failure & Retry Recovery Flow

Reliability is built around isolated atomic jobs (`ifx_jobs`) and idempotent execution:

```
┌──────────────┐
│  START JOB   │
└──────┬───────┘
       │
       ▼
┌──────────────┐      ERROR (Transient)      ┌──────────────────┐
│ EXECUTE STEP ├────────────────────────────►│ CALCULATE DELAY  │
└──────┬───────┘                             │ backoff = 2^n    │
       │                                     └────────┬─────────┘
       │ SUCCESS                                      │
       ▼                                              ▼
┌──────────────┐                             ┌──────────────────┐
│  UPDATE JOB  │                             │  SCHEDULE RETRY  │
│  (COMPLETED) │                             └────────┬─────────┘
└──────────────┘                                      │
                                                      ▼
                              ┌────────────────────────────────────────┐
                              │ attempt_count < max_attempts (e.g. 5)? │
                              └───┬────────────────────────────────┬───┘
                                  │ YES                            │ NO
                                  ▼                                ▼
                         ┌─────────────────┐             ┌──────────────────┐
                         │ RE-ENQUEUE JOB  │             │ DEAD-LETTER (DLQ)│
                         │ (Status: RETRY) │             │ Status: FAILED   │
                         └─────────────────┘             │ Alert Ops Team   │
                                                         └──────────────────┘
```

### Transient vs Non-Transient Errors
- **Transient (Retryable)**: HTTP 429 (Rate Limit), HTTP 502/503/504 (Gateway Timeout), Network disconnect, Redis lock acquisition failure, AI service temporary capacity overload.
- **Non-Transient (Fatal - No Retry)**: HTTP 400 (Bad Request / Malformed input), HTTP 401/403 (Invalid credentials), Schema validation failure (Zod rejection of hallucinated structure), Duplicate event constraint violation.

---

## 5. Idempotency Model

To guarantee that duplicate events are not created and that published articles or Telegram/WhatsApp messages are never broadcast twice:

1. **Event Ingestion Idempotency**:
   - `event_key`: A deterministic SHA-256 fingerprint generated from `source_id + external_id` or `normalized_headline + event_date`.
   - PostgreSQL unique index on `ifx_events(event_key)`.
   - `ON CONFLICT (event_key) DO UPDATE` attaches the secondary source to `ifx_event_sources` rather than creating a second event.
2. **Channel Publication Idempotency**:
   - `idempotency_key`: A composite string `event_id + channel + content_variant_id`.
   - PostgreSQL unique constraint on `ifx_channel_publications(event_id, channel)`.
   - When a distribution worker claims a publication job, it acquires a row-level transactional lock (`FOR UPDATE SKIP LOCKED`) and updates status to `publishing`.
   - Once published, `external_message_id` is persisted and status transitioned to `published`. Repeated runs find status `published` and exit with 0 mutations.

---

## 6. Coexistence Model: Manual vs Automated Content

The platform must support three operational modalities for content:
1. **Automated Content**: High-frequency macroeconomic event coverage, central-bank statements, and data print summaries ingested and published autonomously.
2. **Manual Editorial Content**: Long-form strategic op-eds, company milestones, thought leadership essays, and proprietary market commentaries authored directly by human analysts via `/admin`.
3. **Hybrid Content**: Automated research drafts flagged as `status: 'review'` for human analyst enrichment, quote addition, and editorial polish prior to publication.

### Architectural Separation
- The `origin` field distinguishes every publication: `'automatic' | 'manual' | 'hybrid'`.
- All automated items are linked to their parent `ifx_event_id`.
- Manual posts created in `src/modules/admin/ContentManager.tsx` continue to insert directly into `content_posts` with `author_id` set to the logged-in administrator's UUID.
- The automated publishing adapter inserts into `content_posts` with `metadata.ifx_origin = 'automatic'` and `author_id = SYSTEM_ORCHESTRATOR_UUID`.
- Cleanup routines and query filters distinguish between human articles and machine-generated intelligence, ensuring no human post can ever be deleted or overwritten by automated pipelines.

---

## 7. Website Intelligence Layer & Public Boundary Architecture (Phase 7)

Phase 7 introduces the website read model abstraction layer, separating internal intelligence and external provider details from the public consumer interface.

### 7.1 Architecture Topology
```
                     ┌────────────────────────────────────────────────────────┐
                     │               WEBSITE READ INTERFACE                   │
                     │          (React 19 SPA / Vite Components)              │
                     └───────────────────────────┬────────────────────────────┘
                                                 │
                                                 ▼
                     ┌────────────────────────────────────────────────────────┐
                     │            WEBSITE ADAPTER & READ MODELS               │
                     │           (/ifx-os/website/adapters/*)                 │
                     │  - WebsiteAdapter (Aggregates Intelligence & Stories)  │
                     │  - MarketAdapter (Aggregates Truthful Quotes)          │
                     │  - Security Sanitizer (assertNoInternalLeakage)        │
                     └─────────────┬───────────────────────────┬──────────────┘
                                   │                           │
                    ┌──────────────┘                           └──────────────┐
                    ▼                                                         ▼
┌──────────────────────────────────────┐                   ┌──────────────────────────────────────┐
│       INTERNAL EDITORIAL & EVENTS     │                   │          REAL MARKET DATA            │
│  - Phase 4 Canonical Events          │                   │  - MarketDataProvider (Interface)    │
│  - Phase 5 Validated Intelligence    │                   │  - TwelveDataProvider (HTTP / WS)    │
│  - Phase 6 Canonical Editorial       │                   │  - Supabase Quote Cache (LAST_KNOWN) │
│  - Internal DB (Service Role Only)   │                   │  - Zero Synthetic Fallbacks          │
└──────────────────────────────────────┘                   └──────────────────────────────────────┘
```

### 7.2 Market Data Abstraction & Zero-Jitter Policy
To guarantee institutional integrity, all simulated market theatrics, fake pips, and `Math.random()` jitter are permanently purged.

1. **Provider Abstraction Chain**:
   ```
   MarketDataProvider (Interface)
         ↓
   TwelveDataProvider (Adapter)
         ↓
   NormalizedMarketSnapshot
         ↓
   WebsiteMarketQuote (Public Read Model)
         ↓
   UI Components (FortressHero, MarketTicker)
   ```
2. **Deterministic State Machine**:
   - `LIVE`: Verified quote received within 60s from an active exchange/provider feed.
   - `DELAYED`: Verified quote explicitly flagged as delayed by the provider (e.g. 15-minute standard feed).
   - `LAST_KNOWN`: Provider network failure or rate limit; verified quote served from Supabase cache with age < 60 minutes.
   - `UNAVAILABLE`: Provider down or unconfigured, and cache exceeds 60 minutes. Price and change are strictly `null`. No synthetic fallback is ever generated.

### 7.3 Authority Chains & Intelligence Separation
Website data strictly adheres to two independent, unmerged authority chains:
- **Market Price Chain**: Real Market Provider → Normalized Snapshot → Website Read Model → UI. (AI is never used as a price source).
- **Macro Intelligence Chain**: Phase 4 Canonical Event → Phase 5 Validated Intelligence → Phase 6 Validated Editorial → Website Adapter → UI.

### 7.4 Security Boundary & Public Read Model Narrowing
1. **Frontend AI Boundary**: The browser bundle never invokes Gemini or any LLM directly. All AI analysis occurs server-side or during scheduled background jobs. `GEMINI_API_KEY` is completely excluded from client-side bundles (`vite.config.ts`).
2. **Internal Leakage Prevention (`assertNoInternalLeakage`)**: Public read models are deliberately narrower than internal models. The security boundary strictly rejects payloads containing:
   - AI system prompts or instructions.
   - Model versions or provider tokens.
   - Quality gate diagnostics or raw validation traces.
   - Database service-role credentials or internal IDs.

### 7.5 Feature Flags & Instant Rollback
The website integration is protected by granular feature flags with dual-tier evaluation:
- Environment variables (`VITE_IFX_OS_*`).
- Runtime URL query parameters (`?ifx_legacy=true`, `?ifx_preview=true`).
- Allows instant rollback without code redeployment in the event of an upstream provider outage.

### 7.6 Component Quarantine & Transition Matrix
Existing components are classified into four operational states:
- `KEEP`: Core branding, structural layouts, institutional navigation.
- `ADAPT`: Tickers and headers upgraded to consume truthful `WebsiteMarketQuote` read models.
- `REPLACE`: Simulated performance generators replaced with authentic Strategy Framework specifications.
- `DEPRECATE`: Fake urgency banners, simulated order matching, and synthetic trader counters quarantined behind feature flags.

---

## 8. Telegram + WhatsApp Distribution Subsystem (Phase 8 — Shadow Mode)

Phase 8 creates the multi-channel distribution infrastructure for Telegram and WhatsApp, operating strictly in **MANDATORY SHADOW MODE**.

### 8.1 Distribution Pipeline
```
Canonical Event (Phase 4)
        ↓
Validated Intelligence (Phase 5)
        ↓
Phase 6 Channel Variant (TELEGRAM / WHATSAPP)
        ↓
Distribution Policy Engine (Deterministic Eligibility & Frequency Caps)
        ↓
Audience Model & Opt-In Verification (OPTED_IN requirement)
        ↓
Channel Payload Normalizer (HTML entities / E.164 phone formatting)
        ↓
Safety Guard (DistributionSafetyGuard.assertDispatchAllowed)
        ↓
Shadow Queue (ifx_distribution_jobs)
        ↓
Provider Simulation (Telegram / WhatsApp Cloud API Simulation)
        ↓
Audit Log (ifx_distribution_audit)
        ↓
[ ZERO EXTERNAL NETWORK DISPATCH ]
```

### 8.2 Architectural Principles & Safety Invariants
1. **Mandatory Shadow Mode**: Formal execution modes (`PREVIEW`, `SHADOW`, `LIVE`, `DISABLED`). Phase 8 operates exclusively in `SHADOW`.
2. **Absolute Publication Lock**: `DistributionSafetyGuard.assertDispatchAllowed()` is called by every provider's `sendMessage()` before any network dispatch, unconditionally throwing `DistributionSafetyViolationError`.
3. **Channel Provider Abstraction**: Dedicated `TelegramProvider` and `WhatsAppProvider` isolate provider SDKs, endpoints, rate limits, and authentication formats behind `ChannelProvider`.
4. **Deterministic Lineage Tracking**:
   - `distribution_key`: `sha256(event_id + editorial_version + variant_version + channel + audience_id + policy_version)`
   - `message_hash`: `sha256(channel + recipient + normalized_text + source_urls)`
   - Guarantees 100% replay idempotency.
5. **Audience Consent & Suppression**:
   - Only `OPTED_IN` recipients are eligible.
   - `OPTED_OUT`, `BLOCKED`, `UNVERIFIED`, and `UNKNOWN` targets are automatically suppressed with auditable reason codes.
6. **Centralized Frequency & Quiet Hour Controls**:
   - Telegram daily cap: max 8 high-impact alerts/24h.
   - WhatsApp daily cap: max 3 broadcasts/24h.
   - Configurable quiet hours (22:00 to 07:00) with `CRITICAL` priority override support.


