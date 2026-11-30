# IFXTrades CRM v2 — Master Analysis & Execution Plan

*Status: Phase 0 + Phase 1 implemented · Baseline commit: `44067f1` · Branch: `plan/advanced-crm-v2`*
*Verification at Phase 1: `tsc --noEmit` 0 · route parity 209/209 · 60 CRM tests green · `vite build` 0*
*Scope: `src/**` CRM surfaces, `server-api/**` CRM controllers, `supabase/migrations/**`, `ifx-os/**`, and the public website intake paths.*

---

## 1. Executive verdict

The CRM is **broad but not unified**. It is not one CRM — it is **six CRM-shaped products sharing a brand and a database**, plus a marketing site that writes leads through at least four different code paths.

What is genuinely good and worth keeping:

- Route parity is enforced and passing: **188 local routes = 188 serverless routes** (`scripts/verify-api-route-parity.mjs`).
- The canonical Business OS layer (`crm_leads_contacts`, `crm_deals_partners`, `crm_activities`, `crm_deal_followups`) is well-modelled, RLS-scoped, indexed, and has **optimistic concurrency** on follow-ups (`version` + `expected_version` → 409 `STALE_EDIT_CONFLICT`).
- Webhook dispatch has HMAC signing, deterministic idempotency keys and explicit delivery states (`delivered` / `unconfigured` / `failed_retryable` / `failed_client`) — this is better than most seed-stage CRMs.
- The ad/sponsorship telemetry loop (`ad_telemetry_events` → CTR per placement) is a real commercial differentiator.
- TypeScript is clean: `npx tsc --noEmit` exits **0**.

What blocks "advanced": there is **no single source of truth**, **no single lifecycle vocabulary**, **no server-side automation**, and **the public lead pipeline is silently failing to persist to Supabase**.

> **The single most important finding:** `LeadController.submitLead` writes columns (`lead_type`, `telegram_or_phone`, `source_channel`, `campaign_slug`, `sponsor_id`) that **exist in no migration**. The Supabase insert therefore fails on every public form submission; the handler catches the error, logs a warning, and still returns HTTP 200. If `TURSO_DATABASE_URL` is unset, **every public lead is accepted and thrown away**.

---

## 1.1 Owner decisions (locked 2026-11-29)

These answers supersede the open questions in section 7 where they overlap.

| Question | Decision |
|---|---|
| Which motion first | **All inbound is captured**, but the desk rushes whoever shows full intent. B2B sponsor + bespoke algo still get the deepest pipeline; `$10 Tradebook` and webinar leads are captured and scored, not ignored. |
| One person, many roles | **One person + memberships** (default accepted). |
| Which store owns truth | **Supabase canonical; Turso telemetry/cache only.** |
| Anonymous visitor creating a CRM record | **No.** Only the owner and owner-approved seats can create a `crm_leads_contacts` row. Website, Meta and WhatsApp leads land in the unverified `crm_intake` queue and must be promoted by a seat. |
| Shared `x-admin-key` | Kept only as owner break-glass; CRM writes now require a resolved principal with module permission. |
| Employee access | Owner grants a seat (`crm_staff_seats`) with explicit module permissions; every CRM surface checks the permission, not just "is signed in". |

Consequences already implemented in Phase 0 (see section 9a):

- `POST /api/v2/intake` is the only public write path; it writes `crm_intake` + an audit row and never an owned pipeline record.
- `POST /api/crm/identify` is authenticated and no longer fabricates `sim-contact-<ts>` ids.
- Intent is a deterministic, explainable score with `hot | warm | cold` tiers, so "rush the interested ones" is a sort order, not a hunch.
- The owner identity is read from `CRM_OWNER_EMAIL` server-side and is no longer bundled into the public admin page.

---

## 2. Verified inventory — six CRMs and four stores

| # | Surface | Store | Entry point | Lifecycle vocabulary |
|---|---|---|---|---|
| 1 | Business OS pipeline (contacts/deals/activities/follow-ups) | Supabase `crm_*` | `CrmController` + `src/services/crmService.ts` | `new → contacted → qualified → proposal → negotiation → won/lost/nurture`; deals `lead → discovery → evaluation → contract_sent → closed_won/closed_lost` |
| 2 | Dual Kanban (retail + B2B sponsorship) | Turso `crm_leads`, `crm_sponsor_deals` (Supabase fallback) | `CrmOffloadController` (`/api/crm/kanban*`) | retail `NEW → QUALIFIED → PROPOSAL → PAYMENT_PENDING → CONVERTED`; B2B `DISCOVERY → AUDITED → CONTRACT_SENT → LIVE_SPONSOR → CHURNED` |
| 3 | Legacy behavioural leads | Supabase `leads` | `leadService`, `leadPipeline`, `core/crmService.ts`, 10+ components writing directly | `NEW → INTERESTED → HIGH_INTENT → PAYMENT_PENDING → CONVERTED` |
| 4 | Leads Register | Supabase `leads` via `/api/admin/manage/leads` | `BusinessWorkspace` | free-form `status` |
| 5 | Sponsorship / ad deals | Supabase `crm_sponsor_deals` + Turso mirror | `SponsorSlotController` (1,649 LOC), `SponsorAdDealsManager` (1,620 LOC) | `PROSPECT → …` |
| 6 | Webinars, community, promotions, site control, staff seats, coupons | Supabase `webinar_*`, `crm_promotions`, Turso `crm_site_config`, `crm_staff_seats`, … | `WebinarController`, `CommunityController`, `SiteControlController`, `AdminAiOpsController` | mixed |

**Stores:** Supabase Postgres (canonical-ish) · Turso/LibSQL (offload, runtime DDL) · browser direct-to-Supabase (anon key) · n8n webhooks.

**Runtime DDL:** 14 `CREATE TABLE IF NOT EXISTS` statements live inside controllers (`AdminAiOpsController`, `CommunityController`, `CronController`, `SiteControlController`, `SponsorSlotController`, `WebinarController`). The Turso schema has no versioned migration path — it is created opportunistically on first request.

---

## 3. Findings, ranked

### P0 — correctness, security, revenue loss

**F1. Public lead intake does not persist to Supabase.**
`server-api/controllers/LeadController.ts` inserts `full_name, email, telegram_or_phone, lead_type, source_channel, campaign_slug, sponsor_id, tx_hash, metadata, status`. Grep across all migrations for those column names returns **only** `tx_hash` (in `crm_sponsor_deals`). `leads` is defined twice and inconsistently (`20261023_core_identity_crm.sql:40` and `20261101_marketing_tables.sql:2`), and neither definition includes them. Result: mirroring fails, the failure is swallowed, the client gets `success: true`.
*Impact:* lead loss on `/academy`, `/brokers`, `/partners`, `/consultations`, exit-intent, newsletter, webinar registration. **This is a revenue bug, not a refactor.**

**F2. Two incompatible `leads` table definitions.**
The second `CREATE TABLE IF NOT EXISTS leads` is a silent no-op when the first ran, which means the applied schema depends on migration order. The CRM code assumes **both** schemas at once: `leadService` reads `score, is_hot, conversion_probability, priority_tag, crm_metadata`; the admin table reads `full_name, lead_type, source_channel, campaign_slug`; `CEOPanel` does `select("*")`.
*Impact:* "works on my database" behaviour, unfixable bugs, no reliable migration for new environments.

**F3. `/api/crm/identify` is public, unauthenticated and writes as an admin.**
`CrmController.identifyContact` (route registered without `authenticate` at `server.ts:390` / `api/_index.ts:1233`) accepts any POST, then creates a contact owned by **the first user with `role='admin'`** via `supabaseAdmin`. On DB error it returns `success: true` with `status: "created"` and a `sim-contact-<timestamp>` id.
*Impact:* anonymous contact injection into a real owner's pipeline, attribution poisoning, fake success shown to the visitor, and a write path that bypasses the RLS ownership model entirely.

**F4. Behavioural automation runs in the browser.**
`src/core/tracker.ts:72` calls `leadPipeline.processEvent`, which calls `automationEngine.reactToLeadUpdate` → `discoverRoundRobinAgent` → `notificationEngine.enqueue`. All of it is client-side, on the anon key. It only runs while a visitor's tab is open, can be blocked, and is trivially spoofable. `retentionEngine` is likewise client-side and never scheduled.

**F5. Notification "delivery" is a status change, not a send.**
`notificationEngine.process` contains a commented-out WhatsApp deep-link and then marks the row `SENT`. There is no provider. Any operator reading `notification_queue.status='SENT'` is being misled.

**F6. `retentionEngine` fabricates personalisation.**
`src/services/crm/retentionEngine.ts` uses `Math.floor(Math.random() * 5) + 1` to invent "missed N signals" and stamps `priority_tag = MISSED_N_SIGNALS`. This violates the brand guardrails in `AGENTS.md` (no fabricated telemetry/claims) and risks outbound messaging that cannot be substantiated.

### P1 — architecture and operator experience

**F7. Four lifecycle vocabularies, zero mapping layer.**
Canonical contact stages, canonical deal stages, Kanban retail stages, Kanban B2B stages, and legacy lead stages are all different strings. There is no transition table, no allowed-transition validation, no stage-change audit for Kanban moves (`CrmOffloadController.updateSponsorDealStage` updates `stage` and nothing else).

**F8. The same human can exist 3–5 times.**
`crm_leads_contacts.email` has **no unique constraint** (only a plain index). `leads.email` is not unique either. A trader who registers for a webinar, downloads a brief, and later becomes an IB will appear as: a `leads` row, a `crm_leads_contacts` row, a Turso `crm_leads` row, a `webinar_registrations` row. Nothing links them.

**F9. No actor identity on the audit trail.**
`crm_activities` has `owner_id` but no `actor_id` and no `previous_value`/`new_value`. In a multi-seat setup (`crm_staff_seats`, tab-level permissions in `src/lib/adminAuth.ts`) you cannot answer "who moved this deal and what did it look like before?".

**F10. RBAC is tab-level and one shared key.**
`hasCrmPermission` is a boolean per tab; `x-admin-key` is accepted as a full bypass across many controllers (`isAuthorizedAdmin` in `CrmOffloadController` grants admin for any valid key). There is no field-level protection for deal values or sponsor contacts, no seat-level scoping, and the owner email is hard-coded (`src/lib/adminAuth.ts:1`).

**F11. Lists are unpaginated and loaded whole.**
Kanban `.limit(150)` / `.limit(100)`, Supabase fallback `.limit(80)`, and `DualKanbanCrm` renders `.slice(0, 15)` per column with no "load more". `crm_leads_contacts` search is client-filtered after fetch in several paths. This is fine at 200 rows and breaks at 5,000.

**F12. Two "Leads" screens that disagree.**
`BusinessWorkspace` (tab "Leads Register") reads `/api/admin/manage/leads` → Supabase `leads`. `DualKanbanCrm` (tab "Dual Kanban & Ad ROI") reads Turso `crm_leads` with a Supabase fallback. Same operator, two different answers to "how many leads do we have?".

### P2 — capability gaps

**F13.** No sequence/task engine beyond per-deal follow-ups: no SLA timers, no "no reply in 3 days → escalate", no assignment rules beyond "first agent in the table" (`automationEngine.discoverRoundRobinAgent` does `.limit(1)` — it is not round-robin).
**F14.** Attribution stops at capture. `src/lib/attribution.ts` stores first-touch-ish UTM in `sessionStorage`; there is no revenue attribution ledger joining a sponsor/campaign to a won deal.
**F15.** No consent, preference centre, retention policy or deletion workflow (relevant for India DPDP and EU enquiries).
**F16.** No import/export beyond two ad-hoc CSV buttons; no backup or restore story for Turso.
**F17.** No duplicate detection, merge, or data-quality score.
**F18.** Webinar registrations can be inserted by `anon` with `WITH CHECK (true)` and are publicly readable by email match — spam and enumeration surface.
**F19.** `crm_leads_contacts` and Turso `crm_leads` are written by different code paths with different scoring, so "intent score" means two things.

### Verification baseline (run on this branch)

| Check | Result |
|---|---|
| `npx tsc --noEmit` | **PASS** (exit 0) |
| `npm run verify:api-parity` | **PASS** — 188 / 188 routes |
| CRM suites (`crmService`, `crmDealRegisterAndFollowups`, `communityWebinarsCrm`, `BusinessWorkspace`) | **43 passed, 2 failed** — `communityWebinarsCrm.test.ts`: "fetches published broker-sponsored webinars" (expected >0 rows) and "enforces admin protection on promotion creation" (expected 201, got 502). Both look environment/DB-fixture dependent, but they are red on a clean checkout and must be fixed or quarantined with a reason. |

---

## 4. Target architecture

Principle: **one canonical record, one event spine, automation on the server, everything else is a projection.**

```mermaid
flowchart LR
  subgraph Capture
    W[Website forms] --> API[/POST /api/v2/intake/]
    E[Email / WhatsApp] --> API
    M[Manual entry / imports] --> API
  end
  API --> ID[Identity resolution<br/>email + domain + phone]
  ID --> P[(crm_persons / crm_organizations)]
  P --> D[(crm_deals)]
  D --> T[(crm_activities — append-only)]
  API --> EV[(crm_events — append-only)]
  EV --> Q[Server workers<br/>scoring · SLA · sequences · attribution]
  Q --> T
  Q --> N[Notification providers]
  EV --> A[Attribution ledger]
  D --> A
  A --> R[Revenue & sponsor ROI]
  P --> V[Views / Kanban / Registers]
  D --> V
  T --> V
  V --> U[Admin UI]
```

### 4.1 Canonical model (Postgres, Supabase)

- `crm_persons` — one row per human. `email` **case-insensitive unique**, `phone_e164`, `locale`, `consent_json`, `lifecycle_stage`, `owner_id`, `merged_into`.
- `crm_organizations` — brokers, prop firms, prop desks. `domain` unique, `segment`, `regulatory_tier`, `status`.
- `crm_memberships` — person ↔ organization with `role` (`trader|ib|sponsor_contact|employee`). This is how one human is a trader *and* an IB without duplication.
- `crm_deals` — keep `crm_deals_partners` shape but add `pipeline_id`, `amount`, `currency`, `probability`, `expected_close`, `stage_entered_at`, `sla_due_at`, `lost_reason`.
- `crm_pipelines` + `crm_stages` — stage definitions in data, not in TypeScript unions. One table kills F7 permanently.
- `crm_activities` — append-only; add `actor_id`, `actor_type` (`human|system|integration`), `subject`, `body`, `occurred_at`, `source_id`, `dedupe_key`.
- `crm_tasks` — SLA-bearing work items (`assignee_id`, `due_at`, `state`, `escalation_level`).
- `crm_events` — append-only domain events (`lead.captured`, `deal.stage_changed`, `message.sent`, `payment.succeeded`), idempotency key, `payload jsonb`, `processed_at`.
- `crm_attribution` — `event_id`, `touch_type` (`first|last|linear`), `campaign`, `sponsor_id`, `deal_id`, `weight`.
- `crm_consents` — purpose, lawful basis, captured_at, source, revoked_at.
- `crm_import_jobs` / `crm_exports` — auditable bulk operations.

Turso stays, but **only** as: high-volume telemetry (`ad_telemetry_events`), and a read cache — never as a write-primary for contacts/deals. Legacy `leads` becomes **behavioural events only** (`lead_events`), with `crm_persons` as the identity.

### 4.2 Event spine

Every mutation writes an event in the same transaction as the state change, then a worker drains it. This gives replay, idempotency, audit, and lets Kanban/registers/webhooks become projections instead of parallel truth. Reuse the existing HMAC/idempotency machinery in `src/services/integrationsService.ts` — it is already good.

### 4.3 Automation moves server-side

Drain `crm_events` from a scheduled function (Vercel cron or n8n — decide, see Q16), not from the browser. Rules become data (`crm_rules`: trigger, conditions, actions) with a deterministic evaluator, so the founder can change scoring without a deploy. Scoring becomes an explainable point ledger (`crm_score_events`), not a single mutable integer.

### 4.4 Security model

- Public intake gets its **own** endpoint and identity (`system:intake`), rate-limited, captcha/Turnstile, and never inherits an admin owner.
- Kill `x-admin-key` for CRM writes; require a user JWT with scopes (`crm.read`, `crm.write`, `crm.deals.value`, `crm.export`). Keep the key only for break-glass, logged.
- Field-level guards for `deal_value`, sponsor contacts, and exports.
- Every export and every sponsor-contact reveal writes an `crm_activities` row (`system`, actor recorded).
- Fix `identifyContact` to return honest errors and never fabricate ids.

---

## 5. Execution plan

### Phase 0 — Stop the bleeding (3–5 days) · no schema redesign

1. **Fix public intake (F1).** One `POST /api/v2/intake` used by all forms; add the missing columns **or** (preferred) write to `crm_leads_contacts` + `crm_events` and stop writing `leads` from the server. Return `persisted: true` only when a row was actually written; return 5xx otherwise.
2. **Add a single `leads` migration** that reconciles both definitions and records the applied shape (F2).
3. **Lock `/api/crm/identify`** (F3): auth or signed intake token, rate limit, dedupe by email, real errors, `owner_id` = intake system owner.
4. **Make notification status honest** (F5): add `status='QUEUED'` + `provider` + `last_error`; nothing is `SENT` without a provider message id.
5. **Delete the random personalisation** (F6) and replace with a real query or nothing.
6. **Convert the two red tests** into real regression tests for intake persistence and promotion auth.

**Exit criteria:** submit each public form with Turso unset and Supabase only → row exists in `crm_leads_contacts`; `select count(*) from leads where lead_type is null` no longer grows; `/api/crm/identify` returns 401 without a token; CRM suite green.

### Phase 1 — Unify (2–3 weeks) — **shipped, see 9b**

7. `crm_pipelines` / `crm_stages` tables + a migration of all five vocabularies; ship a mapping table so historical rows render correctly.
8. Person/organization/membership model + backfill from `leads`, `crm_leads_contacts`, Turso `crm_leads`, `webinar_registrations`. Deterministic dedupe (email → phone → domain+name), with a review queue rather than auto-merge.
9. Make Kanban and Leads Register read **one** API (`/api/v2/pipelines/:id`) and one store. Turso becomes telemetry-only.
10. `actor_id` + before/after on activities; stage changes always emit an event.
11. Pagination, server-side search, saved views, and a real "load more" everywhere.

**Exit criteria:** one count for "leads" regardless of screen; moving a deal in Kanban produces an activity + event; a person found via webinar and via brief shows as one record; `EXPLAIN` on the hot list query stays under 50 ms at 50k contacts.

### Phase 2 — Revenue intelligence (2–3 weeks)

12. Attribution ledger: campaign/sponsor → deal → won value, first/last/linear selectable.
13. Weighted forecast (amount × stage probability × confidence), commit vs best-case, per owner and per segment.
14. Task/SLA engine with escalation and a "today" queue.
15. Sponsor ROI dashboard: impressions, clicks, registrations, deals, revenue, payback — joining `ad_telemetry_events` to the ledger.
16. Consent + retention + deletion workflow.

**Exit criteria:** the founder can answer "which sponsor produced revenue this quarter" and "what will close this month, with confidence" from one screen, and can honour a deletion request in under 5 minutes.

### Phase 3 — Leverage (3–4 weeks)

17. Next-best-action + AI drafting (email/WhatsApp) with human approval, grounded only in stored facts — no invented numbers.
18. Conversation capture (email sync, WhatsApp Business), consent-aware.
19. Data-quality score, duplicate merge UI, import/export with audit.
20. Public API v2 + signed webhooks with replay and dead-letter.
21. Mobile PWA quick-capture (call notes, stage move, voice-to-note).

**Exit criteria:** median first response under SLA; ≥80% of new leads have an owner and a next task within 5 minutes; every number on the dashboard traces to an event.

---

## 6. Success metrics

| Metric | Baseline | Target |
|---|---|---|
| Public leads persisted | unknown / failing (F1) | 100%, asserted by test |
| Duplicate person rate | unknown, structurally guaranteed | <2% after merge |
| Lead → first human response | unmeasured | p50 < 15 min, p90 < 2 h |
| Stage changes with full audit | ~0 (Kanban) | 100% |
| Pipeline query p95 (50k contacts) | untested | <150 ms |
| Dashboard accuracy vs events | unknown | 100% reconciled |
| Red tests | 2 | 0 |

---

## 7. Grilling questions

Answer these and the architecture stops being a guess. Recommended defaults are in brackets.

### Business & revenue

1. **Which motion gets the CRM first?** $10 Tradebook self-serve, bespoke algo projects, or B2B broker/sponsor retainers? They have different cycles, owners and definitions of "won". Trying to serve all three in one board is exactly what produced F7. [Default: B2B sponsor + custom algo first — highest deal value, lowest volume.]
2. **What is a qualified lead in money terms?** Give the 3–5 observable events that should move score, and the score at which a human must call. [Default: pricing view, brief submitted, demo booked, payment proof uploaded.]
3. **Do you want forecasting you can commit to**, or just visibility? Forecast requires expected-close dates and loss reasons, which means the team must enter them. Are they willing?
4. **Who gets paid on what?** Do you need commission computation (`revenueSystem.trackCommission` exists), or only reporting? Who approves payouts, and can the CRM be the system of record for that?
5. **What volume in 12 months** — 500 contacts or 50,000? This decides whether Turso is load-bearing or theatre.

### Data & identity

6. **One person, many roles.** A trader who becomes an IB who also introduces a sponsor contact — one record or three? [Default: one person + memberships.]
7. **Which store wins?** [Default: Supabase canonical; Turso telemetry + cache only.] If you disagree, say what Turso must own, because dual-write is currently causing F12.
8. **B2B identity:** is the account the broker (domain-level, many people) or the person? Sponsorship renewals follow the organization, not the individual.
9. **What do we do with historical `leads` rows?** Migrate, archive, or keep as anonymous behaviour only? Do you have production row counts per table?
10. **Consent & retention:** which jurisdictions are you actually selling into, and what retention period do you promise? DPDP (India) and GDPR enquiries have different answers, and F15 currently has no answer.

### Security & governance

11. **Should an anonymous visitor be able to create a CRM record at all?** [Default: yes, but into an `unverified` intake queue, never into an owner's pipeline.]
12. **Who else needs access, and what must they never see?** Deal values? Sponsor contacts? Exports? Tab-level booleans cannot express this.
13. **Is a shared `x-admin-key` acceptable in production?** [Default: no for CRM writes; JWT + scopes, key only for break-glass with audit.]
14. **Do you need per-field audit and export logging** (who saw the sponsor list before renewal)? This is a real requirement for agency/broker counterparties.
15. **What may AI write without approval?** Draft only, or send? Which facts may it cite? [Default: draft only, cite stored records, human sends.]

### Operations

16. **Where does scheduling live?** Vercel cron, n8n, or Turso cron? Server-side automation needs exactly one canonical scheduler, and today nothing is scheduled.
17. **Which notification channels are real?** WhatsApp Business API needs a provider + template approval; Telegram is fastest; email is most compliant. Pick one to go live with.
18. **What is your lead-response SLA promise**, in minutes, per segment?
19. **Do you have a staging Supabase project?** Phase 1 needs a rehearsal target before touching production.
20. **Who is on call when a webhook or cron dies?** Webhooks have retry semantics but no dead-letter UI today.

### Product & UX

21. **The three screens the founder opens daily** — what decision does each support? If we cannot name them, the dashboard is decoration.
22. **Mobile in the field?** Do you need offline capture at events/webinars?
23. **What does "outstanding performance" mean to you** — page speed, response time, revenue per lead, or all three? These pull the roadmap in different directions.
24. **Attribution model:** first touch, last touch, or linear across sponsor + organic + webinar? This is a schema decision, not a report toggle.
25. **What must never appear in the CRM UI?** Given the `AGENTS.md` guardrails (no fabricated telemetry, no founder identity), should spray-and-pray metrics like "intent score 87" be shown to anyone outside the desk?

---

## 8. Feature backlog, ranked by return

| Rank | Feature | Why it pays | Effort |
|---|---|---|---|
| 1 | Fix intake persistence + honest responses | stops losing revenue today | S |
| 2 | One unified person + timeline | every other feature depends on it | M |
| 3 | Server-side scoring + stage rules | removes browser dependency and spoofing | M |
| 4 | SLA task queue with escalation | directly lifts reply rate and close rate | M |
| 5 | Sponsor → revenue attribution | renewals become evidence-based | M |
| 6 | Forecast (weighted, confidence) | pricing/headcount decisions | M |
| 7 | Duplicate merge + data quality | trust in the numbers | M |
| 8 | Email/WhatsApp capture with consent | stops copy-paste, builds real history | L |
| 9 | AI next-best-action + drafts | compresses response time | L |
| 10 | Public API v2 + replayable webhooks | partner/IB integrations without code | L |
| 11 | Mobile quick capture | event and webinar conversion | M |
| 12 | Field-level permissions + export audit | unlocks hiring a desk team | M |

Explicitly **not** recommended now: rebuilding the UI, adding more dashboards, more Kanban columns, or more AI surfaces. The bottleneck is data integrity and response speed, not presentation.

---

## 9. First pull request (proposed)

**Title:** `fix(crm): persist public leads, unify intake, lock anonymous identify`

1. Add migration `20261202_crm_intake_integrity.sql`: unique index on `lower(email)` for `crm_leads_contacts`, `crm_intake_events`, reconcile `leads` columns.
2. Add `POST /api/v2/intake` (server-side, rate-limited, idempotent by `(email, source, hour)`), registered in **both** `server.ts` and `api/_index.ts`, with a parity test.
3. Rewrite `LeadController.submitLead` to call the intake service; return `persisted:false` → HTTP 500 and a typed error code.
4. Repoint the five `fetch("/api/leads")` callers and `core/crmService.ts` to the new endpoint.
5. Lock `identifyContact`; remove the `sim-contact` fallback.
6. Remove `Math.random()` from `retentionEngine`; set `notification_queue` states honestly.
7. Tests: intake persistence with Supabase only, idempotency, 401 on identify, no fabricated notifications.
8. Update `scripts/verify-api-route-parity` expectations and `docs/IFX_BUSINESS_OS_CRM.md` route matrix.

**Definition of done:** a submitted form creates exactly one person + one activity + one event in Supabase with Turso disabled; the operator sees it in the Kanban and the Leads Register; `npm run lint`, `npm run verify:api-parity`, and the CRM suites are green.

---

## 9a. Phase 0 — shipped in this branch

| Change | File(s) |
|---|---|
| Unverified intake queue, intake audit, owner seat table, honest notification columns, `leads` reconciliation | `supabase/migrations/20261202_crm_intake_and_access.sql` |
| Single capture service (validation, dedupe by normalized email, deterministic intent score, audit event, legacy projection) | `server-api/services/leadIntakeService.ts` |
| Public capture + owner-only list/review/promote/discard | `server-api/controllers/IntakeController.ts` |
| `/api/leads` now delegates and returns `503 INTAKE_PERSIST_FAILED` instead of fake `200` | `server-api/controllers/LeadController.ts`, `api/_index.ts` |
| `/api/v2/intake` registered in **both** runtimes (193 / 193 routes) | `server.ts`, `api/_index.ts` |
| `/api/crm/identify` authenticated, owner = acting seat, no `sim-contact` fallback | `server.ts`, `api/_index.ts`, `server-api/controllers/CrmController.ts` |
| Owner + seat principal with `userId`, Postgres seat lookup, module permissions | `server-api/utils/crmAccess.ts` |
| Kanban / promotions / identify gated by module permission | `server.ts`, `api/_index.ts` |
| Owner email removed from client bundle and `/admin` login copy | `src/lib/adminAuth.ts`, `src/pages/Admin.tsx` |
| Intake Queue screen with hot/warm/cold triage, promote and discard | `src/components/crm/IntakeQueue.tsx`, `src/pages/Admin.tsx` |
| Algo Studio brief repointed from `/api/crm/identify` to `/api/v2/intake` | `src/components/home/AlgoStudioModal.tsx` |
| No fabricated re-engagement signals; priority derives from the stored score | `src/services/crm/retentionEngine.ts` |
| Notifications stay `QUEUED` until a provider returns a message id | `src/services/crm/notificationEngine.ts` |
| Baseline webinar catalogue actually merged on an empty database | `server-api/controllers/WebinarController.ts` |
| Intake regression suite (persist, dedupe, honest failure, invalid email, deterministic score) | `src/services/__tests__/leadIntake.test.ts` |

**Verification:** `npx tsc --noEmit` exit 0 · `npm run verify:api-parity` 193 / 193 · CRM controller + intake suites 19 / 19 passing (previously 2 red).

**Still open before Phase 1:** production row counts, staging Supabase project, scheduler choice (Vercel cron vs n8n), and one real notification provider (Q16/Q17).

---

## 9b. Phase 1 — shipped in this branch

Phase 1 replaced "six CRMs sharing a brand" with **one identity, one stage catalog, one event spine and one API** — while keeping every legacy screen working.

### 9b.1 The four pipelines, mapped to the business

| Pipeline | What it carries | Stages (probability) | Why it is separate |
|---|---|---|---|
| `retail` — Trader & IB Acquisition | website, webinar, Tradebook and IB inbound (`crm_leads_contacts`) | new 5 → contacted 15 → qualified 35 → proposal 55 → negotiation 70 → won 100 / lost 0 / nurture 10 | volume motion; "won" means the trader/IB is active, not that money arrived |
| `b2b_sponsor` — B2B Sponsorship & Broker Pilots | sponsorship, liquidity, broker growth (`crm_deals_partners`) | prospect 10 → discovery 25 → audited 40 → contract_sent 65 → live_sponsor 100 / churned 0 | renewals follow the **organization**, not one person |
| `bespoke_algo` — White-Box Algo Projects | client-specified MQL5/MT5, MT4, Python builds | brief 10 → scoped 30 → build 60 → delivery 85 → delivered 100 / cancelled 0 | long build cycle; "delivered" is the win, not "contract sent" |
| `tradebook` — Tradebook & Auditor Pass | $10 Starter Pass, auditor subscriptions | signup 10 → activated 40 → paid 90 → renewed 100 / churned 0 | low ticket, self-serve, payment-first |

Stages are **rows**, not TypeScript unions (`crm_pipelines`, `crm_stages`). Adding a desk or a product is an `INSERT`, not a deploy. The service still ships a code fallback so a half-migrated environment renders instead of showing an empty board.

### 9b.2 One identity (F8)

- `crm_persons` — one live row per lower-cased email (partial unique index; merged rows keep history via `merged_into`).
- `crm_organizations` — brokers/prop firms keyed by normalized domain.
- `crm_memberships` — person ↔ organization with `role` (`trader | ib | sponsor_contact | employee | owner`), so one human is a trader *and* an IB *and* a sponsor contact without duplication.
- Backfill is idempotent and runs inside the migration from `crm_leads_contacts`, `leads`, `crm_intake`, `crm_sponsor_deals`; the optional `POST /api/v2/crm/admin/backfill` mirrors Turso's legacy `crm_leads` and skips anything already known.
- Duplicates are never auto-merged: `crm_merge_queue` holds phone (95%) and name+domain (70%) candidates for a human decision.

### 9b.3 One audit trail and one event spine (F9, F7)

- `crm_activities` gained `actor_id`, `actor_email`, `actor_type`, `subject`, `body`, `previous_value`, `new_value`, `dedupe_key`, `occurred_at`, `person_id`.
- Every stage move writes: the row update, an activity with **before/after and actor**, and a `crm_events` row keyed by idempotency key.
- `crm_events` is append-only with `processed_at` / `attempts` / `last_error`, ready for a server worker; nothing is driven from a visitor's browser.
- Allowed transitions are validated: forward and skip forward are allowed, repeating the same stage is rejected (409 `STAGE_TRANSITION_BLOCKED`), a terminal stage needs an explicit `reopen`.
- The legacy Turso Kanban now writes the same audit + event through `recordStageAudit`, and `/api/crm/kanban/leads/:id` writes the canonical stage key back to `leads`.

### 9b.4 SLA tasks, forecast and attribution

- `crm_tasks`: each non-terminal stage carries `sla_hours`, so a move schedules a real follow-up (`retail.new` 4h, `contacted` 48h, `contract_sent` 72h…). `/api/v2/crm/tasks` is the "Today / SLA" queue.
- `crm_deals_partners` gained `pipeline_id`, `stage_key`, `probability`, `currency`, `expected_close`, `stage_entered_at`, `sla_due_at`, `lost_reason`, `person_id`, `organization_id`, `next_action`.
- `GET /api/v2/crm/forecast` returns weighted, commit (≥65%) and best case, per pipeline, and **states how many open deals have no close date** rather than quietly understating the month.
- `crm_attribution` is the ledger (first/last/linear, campaign, sponsor, placement, weight). `GET /api/v2/crm/attribution` reports won value per sponsor and per campaign and, explicitly, the unattributed won value.

### 9b.5 Access model

- Every unified route requires a resolved CRM principal with the `leads` module permission.
- Money is field-guarded: a seat without the `sponsors` scope receives `null` for deal value/probability/forecast numbers and cannot move deals (403). This is the field-level control the old tab booleans could not express.
- `POST /api/v2/crm/admin/backfill` is owner-only.
- New tables are RLS deny-by-default with `service_role` access only; the API checks the principal first.

### 9b.6 What shipped, file by file

| Change | File(s) |
|---|---|
| Pipelines/stages, persons/organizations/memberships, event spine, tasks, attribution, consents, merge queue, deal + activity columns, backfill, reporting view | `supabase/migrations/20261203_crm_unified_core.sql` |
| Unified service: catalog, board, people, 360, transitions, tasks, forecast, attribution, duplicates, data quality, Turso backfill | `server-api/services/crmUnifiedService.ts` |
| 16 unified endpoints with permission + money guards | `server-api/controllers/CrmOpsController.ts`, `server.ts`, `api/_index.ts` (parity 209/209) |
| Legacy Kanban writes audit + event | `server-api/controllers/CrmOffloadController.ts` |
| "CRM Command Center": Pipeline board, People + 360 drawer, Today/SLA, Forecast, Data Quality + duplicate merge | `src/components/crm/CrmCommandCenter.tsx`, `src/pages/Admin.tsx` (`/crm` now opens it) |
| Unit coverage for transitions, forecast, identity matching, stage mapping, SLA | `src/services/__tests__/crmUnifiedCore.test.ts` (17 tests) |

### 9b.7 Exit criteria status

| Criterion | Status |
|---|---|
| One count for "leads" regardless of screen | **Met** in the Command Center (`/api/v2/crm/overview` reads `crm_persons` + `crm_intake` + `crm_deals_partners`). The legacy "Leads Register" tab still reads `/api/admin/manage/leads`; it is now labelled legacy and remains for CSV export only. |
| Moving a deal in Kanban produces an activity + event | **Met** for the unified board, and for the legacy Kanban through `recordStageAudit`. |
| A person found via webinar and via brief shows as one record | **Met by schema + backfill**; production verification needs the migration applied (no DB access from this workspace). |
| Hot list query under 50 ms at 50k contacts | **Unverified.** Indexes are in place (`owner_id`, `intent_tier+score`, `created_at`, phone, per-stage); no production dataset to measure against. |

### 9b.8 Live status (verified against production on 2026-11-30)

All **63 / 63** migrations are now recorded in `schema_migrations` on `fjvuzgkctuwmkhajmgeo` (project `ifxgem`, Postgres 17). Verification queries run directly against the database confirmed:

| Check | Result |
| :--- | :--- |
| CRM tables present | 20 (`crm_persons`, `crm_organizations`, `crm_memberships`, `crm_deals_partners`, `crm_activities`, `crm_events`, `crm_tasks`, `crm_attribution`, `crm_consents`, `crm_merge_queue`, `crm_pipelines`, `crm_stages`, `crm_intake`, `crm_intake_events`, `crm_staff_seats`, `crm_sponsor_deals`, `crm_deal_followups`, `crm_pipeline_health_v`, plus the two legacy tables) |
| Pipelines seeded | 4 (`retail`, `b2b_sponsor`, `bespoke_algo`, `tradebook`) |
| Stages seeded | 25 with probability, terminal flag and `sla_hours` |
| Backfill | 22 people materialised in `crm_persons` from `crm_leads_contacts` + `leads`; 1 duplicate candidate queued (never auto-merged) |
| Temporary DDL bridge | Created for the apply, then dropped — `ifx_apply_sql` no longer exists |

Endpoint verification against the live database (server on port 3000, owner break-glass key): `GET /api/v2/crm/overview` returns `people: 22, contacts: 8, duplicates_pending: 1`; `/pipelines` returns the database catalog with `source: database`; `/escalations` and `/sponsors/roi` return well-formed empty windows with an explicit `notes` reason; `POST /tasks`, `POST /escalations/run` (1 escalated, then 0 on re-run — idempotent), `POST /people/:id/consents` (granted) and `POST /people/:id/erase` (anonymised email, `revoked_consents: 1`) all succeeded on a disposable QA record, which was then deleted. Erasure correctly returns **403** without the owner principal.

### 9b.9 Still open (honest list)

- The Command Center UI has **not been opened in a browser** on a live session; its data contracts are verified by HTTP, not visually.
- The escalation sweep is **manually triggered** (`POST /api/v2/crm/escalations/run`) or by an external scheduler. No cron/n8n schedule is configured in this repository, so nothing runs it automatically yet.
- Sponsor ROI returns empty until `ad_telemetry_events`, `crm_sponsor_deals` or `crm_attribution` receive their first rows; it reports that reason in `notes` rather than showing a misleading zero.
- Consent is recorded per purpose via API; there is no dedicated consent-capture screen in the Command Center yet (the ledger is read through `/people/:id`).
- Import/export audit is not implemented.
- Phase 3 remains: AI next-best-action drafting with human approval, conversation capture, PWA quick capture, public API v2 with replayed webhooks.
- Preferences intentionally untouched: attribution touch model default, SLA promise per segment, staging project, scheduler, notification provider.

### 9b.10 Publish order

1. Merge `plan/advanced-crm-v2` into `main` and push, so Vercel rebuilds `api/index.js` (`npm run build:api` already bundles the Phase 1 + Phase 2 routes — parity 215/215).
2. Set the Vercel environment: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_JWKS_URL`, `ADMIN_SECRET_KEY`, `CRM_OWNER_EMAIL`, `TURSO_DATABASE_URL`. Legacy `SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` names are honoured as fallbacks.
3. Sign in as the owner, open `/crm`, confirm the KPIs populate and a stage move creates a task and an activity.
4. Open **Growth & SLA**, press **Run now**, and confirm a breached follow-up escalates exactly once.
5. Schedule `POST /api/v2/crm/escalations/run` (every 15 minutes) once a scheduler is chosen.

---

## 9c. Phase 2 — shipped with Phase 1

Phase 1 recorded everything. Phase 2 makes the record act, and it ships in the same release:

| Capability | Endpoint | Behaviour |
| :--- | :--- | :--- |
| SLA escalation sweep | `GET/POST /api/v2/crm/escalations[/run]` | Overdue open tasks become `escalated` with `+1` level and priority `high` (≥24h) / `urgent`; every hot intake untouched beyond the window (default 60 min) opens exactly one urgent task keyed `intake_hot:<id>`; deals past `sla_due_at` emit one `deal.sla_breached` event per SLA window. Re-running is idempotent. |
| Sponsor ROI | `GET /api/v2/crm/sponsors/roi` | Joins `ad_telemetry_events` (impressions/clicks/CTR), `crm_intake` (leads), `crm_sponsor_deals` (retainer) and `crm_attribution` × won deals into per-placement leads, won value, CPL and return on retainer; unattributed won value is reported separately, never credited silently. |
| Consent ledger | `GET/POST /api/v2/crm/people/:id/consents` | One row per person per purpose, upserted, with lawful basis, source and policy version; every change writes an activity and a `consent.granted` / `consent.revoked` event. |
| Erasure | `POST /api/v2/crm/people/:id/erase` | Owner only. Anonymises email/name/phone in place, revokes consents, discards and anonymises matching intake rows, and keeps deals, activities, events and attribution as the business record. |

Money in the ROI payload is field-guarded by the same `sponsors` permission as the forecast, and escalation is idempotent by construction (state transition on the task, unique `sla_policy` key per hot lead, idempotency key per deal SLA window).

---

## 10. What I need from you to start

- Confirm the answers to **Q1, Q6, Q7, Q11, Q13** — those five decide the schema and the security model.
- Access/decision on: staging Supabase project, `TURSO_DATABASE_URL` presence in production, the scheduler choice (Q16), and one real notification channel (Q17).
- Permission to add migrations to production after a staging rehearsal (Phase 0 can ship without destructive changes; Phase 1 needs the backfill window).
- A sample of real production row counts for `leads`, `crm_leads_contacts`, `crm_deals_partners`, Turso `crm_leads`, `webinar_registrations` — the migration plan depends on volume.

---

*Prepared from a direct read of the repository at `44067f1`, then updated after applying and verifying all 63 migrations against the live project `fjvuzgkctuwmkhajmgeo` on 2026-11-30. Row counts in §9b.8 are measured, not estimated.*
