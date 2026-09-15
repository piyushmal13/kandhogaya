# iFXTrades OS — Automation Matrix

**Document Version**: 1.0.0  
**Status**: APPROVED SPECIFICATION  
**Phase**: Phase 2 — Architecture Specification & Data Contracts  
**Location**: `/ifx-os/docs/AUTOMATION_MATRIX.md`  

---

## 1. Operating Model Overview

All automated background workflows are structured as durable, discrete, and observable jobs managed via the `ifx_jobs` queue. Automations are triggered via cron schedules, webhooks, or event listeners, with full retry backoff and failure isolation.

---

## 2. Automation Master Matrix

| Automation | Trigger | Frequency | Input | Processing | Output | Channel | Failure Behavior | Retry Behavior | Owner |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AUT-001: Tier-1 Macro Ingestion** | Cron | Every 5 min | Central Bank RSS (Fed, ECB, BoE) | XML parse, ETag validation, payload checksum | Raw records in `ifx_event_sources` | Internal | Log error, backoff 60s | 3 attempts, exponential backoff (30s, 60s, 120s) | Ingest Worker |
| **AUT-002: Tier-2 Financial Feed Ingestion** | Cron | Every 3 min | ForexLive, WSJ Markets, CNBC RSS | XML parse, HTML sanitization, headline hash | Raw records in `ifx_event_sources` | Internal | Skip failed feed, continue others | 3 attempts with 30s delay | Ingest Worker |
| **AUT-003: Economic Calendar Polling** | Cron / Schedule | Every 15 min (Every 1 min around 08:30/14:30 ET) | BLS, BEA, Eurostat release schedules | Compares scheduled vs actual numbers; detects deviations | Populates `ifx_economic_calendar` | Internal | Maintain previous cache | 5 attempts with 15s delay | Macro Calendar Worker |
| **AUT-004: Event Deduplication & Merging** | Event (New source raw record) | Immediate (<5s latency) | New `ifx_event_sources` rows | SHA-256 fingerprint, canonical URL check, entity-window overlap | Creates or updates `ifx_events` | Internal | Quarantine duplicate, alert if ambiguous | 2 attempts; lock on event_key | Dedup Engine |
| **AUT-005: Quantitative Impact Scoring** | Event (New `ifx_events` record) | Immediate (<3s latency) | Normalized `ifx_events` record | Versioned algorithm: currency liquidity + deviation + central bank factor | Populates `ifx_event_scores` | Internal | Assign default conservative score (5.0) | 2 attempts | Scoring Engine |
| **AUT-006: Structured AI Analysis** | Event (High impact score >= 6.0) | Immediate (<15s latency) | Verified facts + source metadata | Invokes Gemini 2.5 Pro with low temp; validates Zod schema | Structured JSON in `ifx_events.facts` & `interpretation` | Internal | Fallback to secondary model; never publish fake analysis | 3 attempts; route to DLQ if schema invalid | AI Orchestrator |
| **AUT-007: Website Editorial Publication** | Event (Analysis Completed) | Immediate (<10s latency) | Analyzed `ifx_events` | Adapts to `content_posts` format; generates deterministic slug | Inserts into `public.content_posts` | Website (`/blog`) | Rollback transaction, flag job | 3 attempts with exponential delay | Content Adapter |
| **AUT-008-SHADOW: Telegram Breaking Alert (Shadow Simulation)** | Event (Impact score >= 7.0) | Immediate (<5s latency) | Phase 6 Telegram variant + Canonical facts | Policy evaluation, daily cap check (8/day), payload normalization, safety lock assertion | Populates `ifx_distribution_jobs` (`status: 'SHADOWED'`) | Telegram (Shadow Queue) | Record shadow audit, mark `SUPPRESSED` | 0 external retries (Shadow mode simulation) | Distribution Orchestrator |
| **AUT-009-SHADOW: WhatsApp High-Impact Broadcast (Shadow Simulation)** | Event (Impact score >= 8.5) | Immediate (<15s latency) | Phase 6 WhatsApp variant + Canonical facts | Policy evaluation, daily cap check (3/day), opt-in consent check, safety lock assertion | Populates `ifx_distribution_jobs` (`status: 'SHADOWED'`) | WhatsApp (Shadow Queue) | Record shadow audit, mark `SUPPRESSED` | 0 external retries (Shadow mode simulation) | Distribution Orchestrator |
| **AUT-010: LinkedIn Institutional Brief** | Event (Macro or Central Bank score >= 7.0) | Scheduled (Max 2/day) | Market context + Scenario analysis | Renders long-form analytical post with hashtags | LinkedIn Company Page post | LinkedIn | Mark publication `failed` in registry | 3 attempts | Social Worker |
| **AUT-011: Morning Market Briefing** | Cron | Daily at 06:00 UTC | Canonical events from past 12h + overnight Asian session | Aggregates overnight events, key currency ranges, day watchlist | Article in `content_posts` + Telegram summary | Website & Telegram | Alert editor if generation delayed past 06:15 UTC | 3 attempts | Briefing Engine |
| **AUT-012: Evening Market Wrap** | Cron | Daily at 21:00 UTC | Full day's canonical events + daily FX pair performance | Analyzes winners/losers, US session recap, yields/gold correlation | Article in `content_posts` + Telegram summary | Website & Telegram | Retry with cached snapshots if data provider down | 3 attempts | Briefing Engine |
| **AUT-013: Dynamic SEO Indexing & Ping** | Event (New publication in `content_posts`) | Debounced (5 min window) | New published article URL | Invokes Google Indexing API & IndexNow API | Search engine crawl ping | Search Engines | Log non-fatal error; sitemap remains fallback | 2 attempts | SEO Worker |
| **AUT-014: System Health & Quota Monitor** | Cron | Every 10 min | Supabase connection, Redis ping, AI API quota, error rate | Assesses failed jobs in past hour; checks circuit breaker thresholds | Logs to `system_logs`, triggers Sentry alert if critical | Admin Dashboard & Sentry | Auto-restart failed queue worker processes | None (Standing Monitor) | System Ops |
| **AUT-015: Real-Time Market Quote Polling** | Polling / Request | 60s live TTL (300s cache) | Configured provider instrument list | Twelve Data API fetch, staleness verification, quote normalization | `WebsiteMarketQuote` read model | Website | Fallback to Supabase cache (`LAST_KNOWN`); if >60m degrade to `UNAVAILABLE` | 2 attempts, 5s timeout | Market Adapter |
| **AUT-016: Homepage Intelligence Aggregation** | Polling / Request | 60s in-memory cache | Verified canonical events & approved Phase 6 editorial | Deterministic ranking (60% score + 40% freshness), `assertNoInternalLeakage` | `HomepageIntelligence` read model | Website | Render degraded state; zero synthetic drivers | In-memory stale-while-revalidate | Website Adapter |

---

## 3. Queue Management & Dead-Letter Handling

1. **Queue Isolation**:
   - Ingestion jobs, website jobs, and shadow distribution jobs run in separate logical queues.
2. **Dead-Letter Queue (DLQ)**:
   - Jobs that fail policy or schema validation transition to `status: 'SUPPRESSED'` or `'FAILED'` in `ifx_distribution_jobs`.
3. **Execution Locks**:
   - Queue workers use PostgreSQL advisory locks or in-memory idempotency locks to guarantee zero duplicate distribution records.

---

## 4. Phase 8 Completion & Directive #54 Final Stop Condition

With Phase 8 complete:
- Telegram and WhatsApp distribution infrastructure (`AUT-008-SHADOW` and `AUT-009-SHADOW`) is fully operational in **MANDATORY SHADOW MODE**.
- In strict accordance with **Directive #54 (Final Stop Condition)** of the Phase 8 Implementation Authorization:
  - All external broadcast automations remain **HARD-LOCKED IN SHADOW MODE**.
  - No real Telegram or WhatsApp messages are dispatched.
  - Zero subscribers contacted.
  - Autonomous live social publishing remains frozen.


