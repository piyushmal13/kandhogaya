# IFXTrades OS — Master State Document

**Document Version**: 9.0.0  
**Status**: ACTIVE  
**Last Updated**: 2026-09-15  
**Phase Completed**: Phase 0, Phase 1, Phase 2, Phase 3, Phase 4, Phase 5, Phase 6, Phase 7, Phase 8 (Shadow Mode), and Phase 9 (Operations Command Center + Human Approval Gate)  
**Current Operating Phase**: Phase 9 Complete (Operations Command Center Active — Telegram & WhatsApp SHADOW-only — Section 55 Stop Condition Enforced)  

---

## 1. System Identity & Mission

**iFXTrades OS** is the autonomous Intelligence, Content, Marketing, and Digital Experience Operating System for **iFXTrades** (`piyushmal13/kandhogaya`).

### The Objective
To transform the platform into a premier institutional FX intelligence, research, and macro-financial technology brand driven by:
1. Genuine macroeconomic, central-bank, and institutional market data.
2. Verified event ingestion, normalization, and deduplication.
3. Transparent impact scoring and structured research generation.
4. Multi-channel distribution infrastructure (Web, Telegram, WhatsApp, LinkedIn, Instagram).
5. Strict auditability, cost control, zero fabricated claims, and complete operational transparency.

---

## 2. Core Architecture State

### High-Level Topology
```
                  ┌──────────────────────────────────────────────┐
                  │            PUBLIC CONSUMER & CLIENT          │
                  │   Vite + React 19 SPA (React Query + Motion) │
                  └──────────────────────┬───────────────────────┘
                                         │
                        ┌────────────────┴────────────────┐
                        ▼                                 ▼
         ┌─────────────────────────────┐   ┌─────────────────────────────┐
         │     Express Sovereign Node  │   │     Vercel Serverless /     │
         │ (server.ts / server-api/*)  │   │      Direct Supabase API    │
         │  - Redis In-Memory Cache    │   │  - Auth / Storage / Realtime│
         │  - Rate Limiting & Helmet   │   │  - Row-Level Security (RLS) │
         │  - Proxy & Secure API       │   │                             │
         └──────────────┬──────────────┘   └──────────────┬──────────────┘
                        │                                 │
                        └────────────────┬────────────────┘
                                         ▼
                      ┌────────────────────────────────────┐
                      │    PostgreSQL (Supabase Managed)   │
                      │  - schema_migrations runner       │
                      │  - content_posts / market_data    │
                      │  - leads / users / affiliate_codes│
                      │  - ifx_* tables (Additive Layer)  │
                      └────────────────────────────────────┘
```

### Boundary Isolation Rule
All new iFXTrades OS subsystems reside strictly under `/ifx-os/`:
- `/ifx-os/docs/` — Authoritative documentation, audit ledgers, registries, and runbooks.
- `/ifx-os/contracts/` — Formal TypeScript interfaces and contract types.
- `/ifx-os/test-fixtures/` — Sample structured events and adversarial fixtures for USD, EUR, GBP, JPY, CPI, NFP, rate decisions.
- `/ifx-os/engine/` — Normalized event pipeline, deterministic scoring, Phase 5 AI engine, and Phase 8 distribution engine.
- `/ifx-os/engine/distribution/` — Telegram & WhatsApp provider abstraction, safety guard, policy engine, and shadow simulator (Phase 8).
- `/ifx-os/website/` — Website read model adapters, Twelve Data provider, security filters, and test suites (Phase 7).
- `/ifx-os/orchestration/` — Job runner, retry policies, and audit logs.

---

## 3. Architecture Decisions Log (ADRs)

| ADR ID | Date | Decision | Impact | Status |
| :--- | :--- | :--- | :--- | :--- |
| **ADR-001** | 2026-09-10 | Strict `/ifx-os/` Boundary Isolation | Zero regression risk on active production codebase. | **Approved** |
| **ADR-002** | 2026-09-10 | Additive Compatibility Adapter to `content_posts` | New research publishes seamlessly to existing website frontend. | **Approved** |
| **ADR-003** | 2026-09-10 | Multi-Source Provenance with Single Canonical Event | Complete evidentiary trail while avoiding duplicate publications. | **Approved** |
| **ADR-004** | 2026-09-10 | Versioned Quantitative Impact Scoring (1.0–10.0) | Transparent scoring formula (`v1.0.0`) preserving historical audit integrity. | **Approved** |
| **ADR-005** | 2026-09-10 | Strict Zod Schema Enforcement on AI Outputs | Rejects unformatted HTML or hallucinated financial metrics. | **Approved** |
| **ADR-006** | 2026-09-10 | Permanent Quarantine of `seed-news-pipeline.ts` | Eliminates risk of automated database truncation. | **Approved** |
| **ADR-007** | 2026-09-10 | Elimination of Jitter Math & Fake Telemetry | Replace with genuine data and explicit offline indicators. | **Approved** |
| **ADR-008** | 2026-09-10 | Decoupling Visual Generation from Text Engine | Fast text alerts (<5s) unaffected by 30s visual rendering queues. | **Approved** |
| **ADR-009** | 2026-09-10 | SSRF-Hardened Ingestion Fetcher & Registry Enclave | Rejects private IP ranges, cloud metadata, and unregistered URLs. | **Approved** |
| **ADR-010** | 2026-09-10 | Zero-Dependency Deterministic RSS Parser & Normalizer | High-speed, robust XML parsing with zero LLM dependence. | **Approved** |
| **ADR-011** | 2026-09-12 | Multi-Tier Deterministic Event Key Hierarchy | External ID -> URL -> Headline Date Bucket -> Checksum fingerprint. Stable & collision-resistant. | **Approved** |
| **ADR-012** | 2026-09-12 | Contextually Corroborated Event Resolution | Rejects headline-similarity-only merges; requires entity/window proof to keep distinct stories separate. | **Approved** |
| **ADR-013** | 2026-09-12 | Strict Evidence-Based Instrument & Economic Fact Extraction | Guards against speculative numbers in prose commentary; extracts revisions safely. | **Approved** |
| **ADR-014** | 2026-09-12 | Versioned Quantitative Impact Scoring Formula (v1.0.0) | Immutable weights (Ws, Wm, Wc, Wu, Wb, Wx), normalized components clamped [1.0, 10.0]. | **Approved** |
| **ADR-015** | 2026-09-12 | Configurable Model Architecture & GeminiProvider Isolation | All AI calls decoupled from hard-coded models via ModelRouter and GeminiProvider. | **Approved** |
| **ADR-016** | 2026-09-12 | Strict Multi-Stage Quality Gate & Canonical Fact Authority | Phase 4 facts are authoritative. AI contradictions fail with `AI_FACT_CONTRADICTION`. | **Approved** |
| **ADR-017** | 2026-09-12 | Institutional Scenario Discipline & Invalidation | Strictly conditional if-then hypotheses with non-trivial invalidation conditions. | **Approved** |
| **ADR-018** | 2026-09-12 | Internal-by-Default Intelligence Policy | Raw intelligence restricted to backend service-role; zero public client reads. | **Approved** |
| **ADR-020** | 2026-09-12 | Canonical Content Object Separation | Exactly one authoritative canonical editorial object; all 6 channel variants derive downstream. | **Approved** |
| **ADR-021** | 2026-09-12 | Cross-Variant Numeric Consistency Enforcement | Zero tolerance for numeric drift across variants; numbers strictly match Phase 4/5 canonical facts. | **Approved** |
| **ADR-022** | 2026-09-12 | Channel Safety Bounds & Media Brief Contract | Strict length/format limits; Instagram requires structured Media Brief; Website requires SEO metadata. | **Approved** |
| **ADR-023** | 2026-09-12 | Unpublished Internal Holding State | Terminal state of Phase 6 is VALIDATED CONTENT READY (APPROVED/DRAFT). Zero external publishing. | **Approved** |
| **ADR-024** | 2026-09-15 | Real Market Data & Zero-Jitter Policy | All `Math.random()` jitter and synthetic tickers purged. Valid states: LIVE, DELAYED, LAST_KNOWN, UNAVAILABLE. | **Approved** |
| **ADR-025** | 2026-09-15 | Market Data Provider Abstraction & Truthful Degradation | Normalized provider interface; Twelve Data as primary public display; cache fallback; no fabricated prices. | **Approved** |
| **ADR-026** | 2026-09-15 | Strict Website AI Boundary & No Direct Browser LLM Execution | Browser never invokes Gemini. Private API keys eliminated from client bundle (`vite.config.ts`). | **Approved** |
| **ADR-027** | 2026-09-15 | Feature Flags & Zero-Redeploy Rollback Architecture | Independent runtime flags with URL query overrides (`?ifx_legacy=true`) and component safety quarantine. | **Approved** |
| **ADR-028** | 2026-09-15 | Public Read Model Narrowing & Security Boundary | Strict sanitization (`assertNoInternalLeakage`); prompts, diagnostics, and internal metadata stripped. | **Approved** |
| **ADR-029** | 2026-09-15 | Mandatory Shadow Mode for Distribution Engine | System mode locked to `SHADOW`; real sends simulated; terminal state strictly `SHADOWED` or `SUPPRESSED`. | **Approved** |
| **ADR-030** | 2026-09-15 | Absolute Publication Lock (`DistributionSafetyGuard`) | Provider `sendMessage()` hard-blocks via `assertDispatchAllowed()`; global kill switch active by default. | **Approved** |
| **ADR-031** | 2026-09-15 | Messaging Provider Abstraction (Telegram & WhatsApp) | `ChannelProvider` isolates Telegram Bot API and WhatsApp Cloud API specs, constraints, and rate limits. | **Approved** |
| **ADR-032** | 2026-09-15 | Audience Consent & Opt-Out Suppression | Enforces `OPTED_IN` requirement; automatically suppresses `OPTED_OUT`, `BLOCKED`, and `UNVERIFIED` targets. | **Approved** |
| **ADR-033** | 2026-09-15 | Deterministic Distribution Key & Message Hash | SHA-256 `distribution_key` (lineage) and `message_hash` (content) guarantee 100% replay idempotency. | **Approved** |
| **ADR-034** | 2026-09-15 | Centralized Frequency Caps & Quiet Hours Policy | Telegram max 8 alerts/24h, WhatsApp max 3 broadcasts/24h; quiet hours (22:00-07:00) with critical override. | **Approved** |

---

## 4. Implementation Status Matrix

| Phase | Description | Status | Blockers | Verification Date |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 0** | Safety Preparation & Baseline Inspection | **COMPLETE** | None | 2026-09-10 |
| **Phase 1** | Complete Repository & Product Audit | **COMPLETE** | None | 2026-09-10 |
| **Phase 2** | Architecture Specification & Data Contracts | **COMPLETE** | None | 2026-09-10 |
| **Phase 3** | Ingestion Engine & Source Registry | **COMPLETE** | None | 2026-09-10 |
| **Phase 4** | Normalized Persistence, Resolution & Classification | **COMPLETE** | None | 2026-09-12 |
| **Phase 5** | AI Intelligence, Research, Context & Scenario Engine | **COMPLETE** | None | 2026-09-12 |
| **Phase 6** | Canonical Content, Editorial Intelligence & Channel Packaging | **COMPLETE** | None | 2026-09-12 |
| **Phase 7** | Website Intelligence Integration, Real Data & Product Reconstruction | **COMPLETE** | None | 2026-09-15 |
| **Phase 8** | Telegram + WhatsApp Distribution Engine (SHADOW MODE ONLY) | **COMPLETE** | None | 2026-09-15 |
| **Phase 9** | Operations Command Center + Human Approval Gate | **COMPLETE** | Phase 9 implementation active (Shadow only) | 2026-09-15 |
| **Phase 10** | Controlled Live Activation | **PLANNED** | Depends on human review | — |
| **Phase 11** | Autonomous Distribution + additional channels | **FUTURE** | Depends on Phase 10 | — |
| **Phase 12** | Advanced automation / monitoring / optimization / growth | **FUTURE** | Depends on Phase 11 | — |
| **Phase 13** | Production hardening / institutional operations | **FUTURE** | Depends on Phase 12 | — |

---

## 5. Approved Entity Model Summary

1. **`ifx_events`**: Master canonical economic and market events.
2. **`ifx_event_sources`**: Provenance records linking multiple Tier 1, 2, and 3 feeds to events.
3. **`ifx_event_scores`**: Versioned transparent scoring metrics (1.0 to 10.0).
4. **`ifx_event_intelligence`**: Validated institutional research, macro context, and conditional scenarios (Internal service-role only).
5. **`ifx_editorial_content`**: Master canonical editorial objects (one story per event/research version).
6. **`ifx_content_variants`**: Channel-native content renderings (Website, Telegram, WhatsApp, LinkedIn, Instagram, Email).
7. **`ifx_distribution_audiences`**: Channel target groups, channels, and opt-in consent states (Phase 8).
8. **`ifx_distribution_jobs`**: Shadow queue records and lifecycle states (`SHADOWED`, `SUPPRESSED`).
9. **`ifx_distribution_attempts`**: Simulated provider dispatch attempts and request IDs.
10. **`ifx_distribution_audit`**: Immutable audit ledger tracking every distribution decision.
11. **`ifx_jobs`**: Durable queue for background automation and retries.
12. **`ifx_market_snapshots`**: Verified market prices and exchange timestamps.
13. **`ifx_economic_calendar`**: Scheduled release tracking (actual vs forecast vs previous).
14. **Website Public Read Models**: `WebsiteMarketQuote`, `HomepageIntelligence`, `TopDriver`, `LatestEvent`, `EconomicRelease`, `EditorialStory`.

---

## 6. Event & Content Lifecycle State Machines

### Event Lifecycle:
`DISCOVERED` → `NORMALIZED` → `VERIFIED` → `DEDUPLICATED` → `CLASSIFIED` → `SCORED` → `ANALYZED` → `CONTENT_READY` → `QUEUED` → `PUBLISHED`  
*(Error States: `REJECTED`, `FAILED`, `RETRYING`, `ARCHIVED`)*

### Distribution Lifecycle (Phase 8 & 9):
`DISCOVERED` → `ELIGIBLE` → `RENDERED` → `VALIDATING` → `VALIDATED` → `QUEUED` → `SHADOWED` → `HUMAN_REVIEW` → `APPROVED`  
*(Suppressed States: `SUPPRESSED` with auditable reason)*  
*(Terminal Approved Meaning: `APPROVED BUT SHADOW-LOCKED` — Zero External Sends in Phase 9)*  
*(Forbidden States in Phase 9: `SENT`, `DELIVERED`, `READ`)*

---

## 7. Migration & Compatibility Strategy

- **Additive Tables**: Schema migrations `20261119_ifx_os_core_schema.sql`, `20261120_ifx_os_intelligence_schema.sql`, `20261121_ifx_os_editorial_schema.sql`, `20261122_ifx_os_distribution_schema.sql`, and `20261123_ifx_os_phase9_operations_schema.sql` create core event, score, editorial, distribution, approval, and audit tables without modifying legacy tables.
- **Service-Role Isolation**: All operational tables are protected by Row-Level Security restricting read/write access to internal `service_role`.
- **Absolute Publication Lock**: `DistributionSafetyGuard.assertDispatchAllowed()` guarantees zero network dispatches during Phase 9.

---

## 8. Final Stop Condition (Section 55 Enforced)

Phase 9 is complete with **OPERATIONS COMMAND CENTER & HUMAN APPROVAL GATE FULLY OPERATIONAL**, while **TELEGRAM AND WHATSAPP REMAIN 100% SHADOW-ONLY**.

In strict adherence to Section 55 of the Phase 9 Master Implementation Prompt:

```text
OPERATIONS COMMAND CENTER = READY
HUMAN APPROVAL = READY
TELEGRAM = SHADOW
WHATSAPP = SHADOW
LIVE DISPATCH = LOCKED 🔒
```

- Live Telegram sends: **`0`**
- Live WhatsApp sends: **`0`**
- External live notifications: **`0`**
- Distribution Mode: **`SHADOW`**
- Global Kill Switch: **`ACTIVE (ARMED)`**
- Public operational dashboard: **`NO`**
- Secrets exposed: **`NO`**
- Autonomous live publication: **`LOCKED`**


