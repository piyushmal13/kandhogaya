# Phase 2: Architecture Specification & Data Contracts — Completion Report

**Platform**: iFXTrades Institutional Operating System  
**Repository**: `piyushmal13/kandhogaya`  
**Phase**: Phase 2 — Architecture Specification & Data Contracts  
**Execution Mode**: DESIGN + CONTRACTS ONLY  
**Date**: 2026-09-10  
**Status**: COMPLETE  

---

## 1. Architectural Decisions Summary

Phase 2 established 8 core Architectural Decision Records (ADR-001 through ADR-008):
- **ADR-001**: Strict top-level boundary isolation under `/ifx-os/` to preserve production integrity.
- **ADR-002**: Additive compatibility adapter connecting `ifx_content_variants` (channel: `'website'`) to the existing `public.content_posts` table without modifying existing frontend pages.
- **ADR-003**: Provenance tracking through a `1:N` relationship between `ifx_event_sources` and a single canonical `ifx_events` record.
- **ADR-004**: Versioned, transparent impact scoring (`1.0` to `10.0`) stored in `ifx_event_scores(scoring_version)`.
- **ADR-005**: Strict Zod schema enforcement on AI reasoning outputs to prevent hallucinated financial metrics or malformed HTML.
- **ADR-006**: Permanent quarantine and deprecation of the destructive legacy script `scripts/seed-news-pipeline.ts`.
- **ADR-007**: Commitment to genuine market data feeds and explicit offline indicators, eliminating synthetic `Math.random()` jitter.
- **ADR-008**: Complete decoupling of visual media rendering (ComfyUI / open models) from real-time text intelligence.

---

## 2. Final Data Model & Entity Relationships

The finalized data model comprises 8 core entities:
1. **`ifx_events`**: Canonical intelligence event with standardized ISO currency, country, asset class, verifiable facts, market context, and scenario breakdowns.
2. **`ifx_event_sources`**: Ingested feeds, source tiers (1, 2, 3), canonical URLs, external IDs, and raw SHA-256 payload checksums.
3. **`ifx_event_scores`**: Versioned quantitative scoring components (source confidence, market relevance, currency liquidity, surprise factor, central bank multiplier).
4. **`ifx_content_variants`**: Channel-specific editorial renderings (Website research, Telegram alerts, WhatsApp broadcasts, LinkedIn essays, Instagram carousel scripts).
5. **`ifx_channel_publications`**: Idempotent publication state, attempt counters, external message IDs, and delivery timestamps.
6. **`ifx_jobs`**: Durable queue managing background automation, retries, execution latencies, and dead-letter handling.
7. **`ifx_market_snapshots`**: Verified exchange quotes, bid/ask spreads, delay status, and data provider stamps.
8. **`ifx_economic_calendar`**: Scheduled release tracking (actual vs forecast vs previous).

---

## 3. Lifecycle State Machines

### Event Lifecycle:
`DISCOVERED` → `NORMALIZED` → `VERIFIED` → `DEDUPLICATED` → `CLASSIFIED` → `SCORED` → `ANALYZED` → `CONTENT_READY` → `QUEUED` → `PUBLISHED`  
*(Terminal / Recovery States: `REJECTED`, `FAILED`, `RETRYING`, `ARCHIVED`)*

### Content Publishing Lifecycle:
`DRAFT` → `REVIEW` → `APPROVED` → `SCHEDULED` → `PUBLISHED` → `ARCHIVED`  
*(Content Origins: `'automatic' | 'manual' | 'hybrid'`)*

---

## 4. Source Provenance & Ingestion Model

- **Tier 1 (Official)**: Federal Reserve, European Central Bank, Bank of England, US Bureau of Labor Statistics (BLS). Confidence weight: `1.00`. Supersedes lower tiers in data discrepancies.
- **Tier 2 (Reputable Media & APIs)**: ForexLive, WSJ Markets, CNBC, Twelve Data API. Confidence weight: `0.80`. Requires cross-confirmation.
- **Tier 3 (Commentary)**: Macro analyst blogs, institutional commentaries. Confidence weight: `0.50`. Used for contextual depth only.

---

## 5. Publication & Idempotency Model

- **Event Idempotency**: Unique constraint on `ifx_events(event_key)` calculated via SHA-256 fingerprint of `source_id + external_id` or `normalized_headline + date`.
- **Channel Publication Idempotency**: Unique constraint on `ifx_channel_publications(event_id, channel)`. Row-level transactional locking (`FOR UPDATE SKIP LOCKED`) prevents double-publishing.
- **Anti-Spam Thresholds**: Maximum 8 Telegram alerts per day (`impact_score >= 7.0`); maximum 3 WhatsApp broadcasts per 24 hours (`impact_score >= 8.5`).

---

## 6. Failure Recovery & Retry Model

- **Transient Failures** (HTTP 429, 502/503/504, Redis timeouts): Exponential backoff with jitter (`delay = 2^attempt * base + random`).
- **Non-Transient Failures** (Schema validation rejections, auth errors): Immediate termination, zero retries, routed to dead-letter queue (`ifx_jobs.status = 'failed'`).
- **Circuit Breaker**: An operational threshold of 5 consecutive source failures pauses polling on that specific feed and notifies the operator.

---

## 7. Security Model Summary

- **Zero Committed Secrets**: All credentials injected via environment variables.
- **Strict Row-Level Security (RLS)**: Public client access restricted to `SELECT` on published articles and calendar items; zero client insert/update/delete privileges on any `ifx_*` table.
- **HMAC Webhook Verification**: Raw payload verification for Stripe (`STRIPE_WEBHOOK_SECRET`) and Meta/WhatsApp (`WHATSAPP_APP_SECRET`).
- **PII & Secret Masking**: Pino logger automatically scrubs authorization headers, passwords, secrets, and customer PII.

---

## 8. Migration & Backwards Compatibility Strategy

- **Additive Migrations**: Future database changes will be introduced in discrete forward migrations (`supabase/migrations/`) with checksum validation via `scripts/apply-migrations.js`.
- **Legacy Compatibility**: The existing `content_posts` table is retained. The adapter bridges website variants into `content_posts`, ensuring zero downtime or UI breakage.
- **Manual Post Protection**: Human-authored content retains `metadata->>'ifx_origin' = 'manual'` and is immune to automated cleanups.

---

## 9. AI Model & MCP Orchestration Strategy

- **Primary Orchestrator & Reasoning**: Google Gemini (2.5 Pro / Flash & 3.8 Flash).
- **Independent Code & Security Review**: GPT OSS 120B.
- **Coding Specialist**: Qwen 2.5 Coder.
- **Mathematical / Logic Fallback**: DeepSeek R1 / V3.
- **Visual AI**: ComfyUI / Wan / Open Media Stack (decoupled from real-time text pipeline).
- **Deterministic First**: Ingestion, parsing, hashing, deduplication, and database CRUD are strictly executed by deterministic TypeScript/SQL code—never delegated to LLMs.

---

## 10. Risk Register & Unresolved Issues

1. **Risk 1 (Addressed)**: Accidental data loss from `scripts/seed-news-pipeline.ts` has been mitigated through formal quarantine and deprecation in ADR-006.
2. **Risk 2 (Pending Phase 9)**: Synthetic market jitter math remains in production until genuine feeds are integrated in Phase 9.
3. **Unresolved Question 1**: Twelve Data Free Tier rate limit (8 requests/minute) will require upgrading to a paid tier or utilizing public central-bank delayed feeds for scaling.
4. **Unresolved Question 2**: Official WhatsApp Business Cloud API requires verified Meta Business Manager credentials before live broadcast activation in Phase 8.

---

## 11. Validation Results

All validation checks were executed successfully:
- **TypeScript Typecheck (`npm run type-check`)**: **PASS** (0 errors).
- **Accessibility Lint (`npm run alt-check`)**: **PASS** (100% images compliant).
- **Unit Test Suite (`npx vitest run`)**: **PASS** (3 test files, 5 tests passed).
- **Production Build (`npm run build`)**: **PASS** (Client SPA bundle created with 0 errors).

---

## 12. Exact Phase 3 Implementation Prerequisites

To proceed with **Phase 3: Ingestion Engine & Source Registry**:
1. Formal user approval of this Phase 2 Completion Report and architecture specifications.
2. Authorization to implement the rate-limited Ingestion Engine and Source Parsers under `/ifx-os/engine/ingest/`.
3. Confirmation of target initial feeds (`SRC-T1-FED-PRESS`, `SRC-T1-ECB-PRESS`, `SRC-T2-FOREXLIVE`).
