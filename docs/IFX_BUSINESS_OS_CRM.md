# IFXTrades Business OS — CRM & Integrations Architecture Spec

*Version 1.0.0 | Author: Principal Infrastructure Architect & Staff Full-Stack Engineer*  
*Global Footprint: Dubai • Bangkok • London • Singapore | Est. 2018*

---

## 1. Executive Overview

The **IFXTrades Business OS** provides institutional-grade customer relationship management, Introducing Broker (IB) partner tracking, deal pipelines, and automated event distribution for IFXTrades' global operations.

### Core Objectives
1. **Multi-Segment Lifecycle Management:** Unified data model for systematic traders, tier-1 Introducing Brokers (IBs), and B2B broker liquidity/growth clients.
2. **Deterministic Pipeline Telemetry:** Real-time visibility into deal stages (`lead` → `discovery` → `evaluation` → `contract_sent` → `closed_won` / `closed_lost`), pipeline value, average deal size, and conversion win rates.
3. **Audited Historical Lineage:** Immutable activity logging (`crm_activities`) for every stage progression, note, call, and milestone.
4. **Resilient Event Distribution:** Built-in cryptographic HMAC-SHA256 signing, deterministic idempotency keys, and safe serverless webhook dispatch to n8n, Slack, or webhook consumers with zero runtime crashes when endpoints are unconfigured.

---

## 2. Normalized CRM Schema & Row-Level Security

All tables are defined in `supabase/migrations/20261123_ifx_business_crm.sql` under the `public` schema with idempotent definitions, foreign keys, and indexes.

```mermaid
erDiagram
    USERS ||--o{ CRM_LEADS_CONTACTS : owns
    CRM_LEADS_CONTACTS ||--o{ CRM_DEALS_PARTNERS : attaches
    CRM_LEADS_CONTACTS ||--o{ CRM_ACTIVITIES : logs
    CRM_DEALS_PARTNERS ||--o{ CRM_ACTIVITIES : logs

    CRM_LEADS_CONTACTS {
        uuid id PK
        uuid owner_id FK
        text name
        text email
        text phone_or_telegram
        text source
        text segment
        text stage
        text status
        text notes
        jsonb metadata_json
        timestamptz created_at
        timestamptz updated_at
    }

    CRM_DEALS_PARTNERS {
        uuid id PK
        uuid owner_id FK
        uuid contact_id FK
        text title
        text pipeline_stage
        numeric deal_value
        text commission_model
        text status
        text notes
        jsonb metadata_json
        timestamptz created_at
        timestamptz updated_at
    }

    CRM_ACTIVITIES {
        uuid id PK
        uuid owner_id FK
        uuid contact_id FK
        uuid deal_id FK
        text activity_type
        text summary
        jsonb metadata_json
        timestamptz created_at
    }
```

### Table Specifications

#### 1. `crm_leads_contacts`
- **Segments:** `'trader'`, `'ib_partner'`, `'b2b_client'`
- **Stages:** `'new'`, `'contacted'`, `'qualified'`, `'proposal'`, `'negotiation'`, `'won'`, `'lost'`, `'nurture'`
- **Statuses:** `'active'`, `'inactive'`, `'archived'`
- **Indexes:** `owner_id`, `email`, `segment`, `stage`, `created_at DESC`
- **RLS:** Authenticated users access only records where `auth.uid() = owner_id`. System administrators (`role = 'admin'`) can inspect and update all records.

#### 2. `crm_deals_partners`
- **Pipeline Stages:** `'lead'`, `'discovery'`, `'evaluation'`, `'contract_sent'`, `'closed_won'`, `'closed_lost'`
- **Commission Models:** `'cpa'`, `'rev_share'`, `'hybrid'`, `'custom'`, `'subscription'`
- **Statuses:** `'open'`, `'won'`, `'lost'`, `'abandoned'`
- **Indexes:** `owner_id`, `contact_id`, `pipeline_stage`, `status`, `created_at DESC`
- **RLS:** Strict ownership boundary matching `owner_id` or admin role.

#### 3. `crm_activities`
- **Activity Types:** `'note'`, `'call'`, `'meeting'`, `'email'`, `'telegram'`, `'stage_change'`, `'deal_created'`, `'milestone'`, `'system'`
- **Indexes:** `owner_id`, `contact_id`, `deal_id`, `activity_type`, `created_at DESC`
- **RLS:** Audited records visible to record owners and administrators.

---

## 3. Serverless API Parity & Route Matrix

All endpoints are registered identically in local Express (`server.ts`) and Vercel Serverless (`api/index.ts`). Every endpoint is verified by `scripts/verify-api-route-parity.mjs` (currently **209 routes** across the whole API; the CRM subset below is the authoritative matrix).

| Method | Endpoint | Auth | Description | Controller Action |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/crm/contacts` | Bearer JWT | List contacts with optional segment/stage filter | `CrmController.getContacts` |
| `POST` | `/api/crm/contacts` | Bearer JWT | Create new contact & emit `lead.created` event | `CrmController.createContact` |
| `GET` | `/api/crm/contacts/:id` | Bearer JWT | Get contact details by UUID | `CrmController.getContactById` |
| `PATCH` | `/api/crm/contacts/:id` | Bearer JWT | Update contact attributes or notes | `CrmController.updateContact` |
| `DELETE` | `/api/crm/contacts/:id` | Bearer JWT | Soft/hard delete contact | `CrmController.deleteContact` |
| `POST` | `/api/crm/contacts/:id/convert` | Bearer JWT | Convert qualified contact to pipeline deal + audit | `CrmController.convertContactToDeal` |
| `GET` | `/api/crm/deals` | Bearer JWT | List pipeline deals with stage/status filters | `CrmController.getDeals` |
| `POST` | `/api/crm/deals` | Bearer JWT | Create deal under a contact | `CrmController.createDeal` |
| `GET` | `/api/crm/deals/:id` | Bearer JWT | Get deal details by UUID | `CrmController.getDealById` |
| `PATCH` | `/api/crm/deals/:id` | Bearer JWT | Update deal & emit `deal.stage_changed` | `CrmController.updateDeal` |
| `DELETE` | `/api/crm/deals/:id` | Bearer JWT | Delete deal | `CrmController.deleteDeal` |
| `GET` | `/api/crm/activities` | Bearer JWT | Get chronological activity log | `CrmController.getActivities` |
| `POST` | `/api/crm/activities` | Bearer JWT | Record manual note, call, or interaction | `CrmController.createActivity` |
| `GET` | `/api/crm/metrics` | Bearer JWT | Compute pipeline values, win rates, stage counts | `CrmController.getMetrics` |
| `POST` | `/api/crm/events/dispatch` | Bearer JWT | Manual/test event dispatch with HMAC headers | `CrmController.dispatchManualEvent` |

### Unified CRM v2 (Phase 1) — `/api/v2/crm/*`

All of these require a resolved CRM principal with the `leads` module permission. Money fields are redacted (returned as `null`) for seats without the `sponsors` scope; moving a deal requires `sponsors`.

| Method | Endpoint | Description | Controller |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v2/crm/overview` | Single "how many leads" count, intake/hot/deal/task/duplicate KPIs | `CrmOpsController.overview` |
| `GET` | `/api/v2/crm/pipelines` | Pipeline + stage catalog (DB-backed, code fallback) | `CrmOpsController.pipelines` |
| `GET` | `/api/v2/crm/board?pipeline=&q=&tier=&limit=` | One board contract for contact and deal pipelines, exact per-stage totals | `CrmOpsController.board` |
| `GET` | `/api/v2/crm/people?q=&page=&limit=&tier=` | Paginated person directory (`crm_persons`, contact fallback) | `CrmOpsController.people` |
| `GET` | `/api/v2/crm/people/:id` | Person 360: memberships, deals, activities, events, tasks, intake, consent | `CrmOpsController.person` |
| `POST` | `/api/v2/crm/stage` | Validated stage move + activity with before/after + `crm_events` + SLA task | `CrmOpsController.stage` |
| `GET` | `/api/v2/crm/tasks?state=&overdue=` | SLA task queue | `CrmOpsController.tasks` |
| `POST` | `/api/v2/crm/tasks` | Create a task | `CrmOpsController.createTask` |
| `PATCH` | `/api/v2/crm/tasks/:id/complete` | Close a task and log it | `CrmOpsController.completeTask` |
| `GET` | `/api/v2/crm/forecast` | Weighted / commit / best-case forecast, plus deals missing a close date | `CrmOpsController.forecast` |
| `GET` | `/api/v2/crm/attribution` | Won value per sponsor and campaign, plus unattributed won value | `CrmOpsController.attribution` |
| `POST` | `/api/v2/crm/attribution` | Record a first/last/linear touch (requires `sponsors`) | `CrmOpsController.recordAttribution` |
| `GET` | `/api/v2/crm/duplicates` | Pending duplicate person candidates | `CrmOpsController.duplicates` |
| `POST` | `/api/v2/crm/duplicates/:id/resolve` | Merge or keep-both decision (merge re-parents memberships, deals, activities, tasks, attribution) | `CrmOpsController.resolveDuplicate` |
| `GET` | `/api/v2/crm/data-quality` | People without owner/phone, stale deals, missing close dates, unreviewed intake | `CrmOpsController.dataQuality` |
| `POST` | `/api/v2/crm/admin/backfill` | Owner-only Turso `crm_leads` → `crm_persons` mirror | `CrmOpsController.backfill` |

### Unified CRM v2 (Phase 2) — escalation, growth and consent

| Method | Path | Purpose | Handler |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v2/crm/escalations` | Breached follow-ups, escalated tasks, waiting hot leads, off-SLA deals | `CrmGrowthController.escalations` |
| `POST` | `/api/v2/crm/escalations/run` | Apply the SLA policy (idempotent sweep) | `CrmGrowthController.runEscalations` |
| `GET` | `/api/v2/crm/sponsors/roi?from=&to=` | Per-placement spend vs leads vs won value, CPL and ROI | `CrmGrowthController.sponsorRoi` |
| `GET` | `/api/v2/crm/people/:id/consents` | Consent ledger per purpose | `CrmGrowthController.consents` |
| `POST` | `/api/v2/crm/people/:id/consents` | Grant or revoke a purpose-bound consent | `CrmGrowthController.setConsent` |
| `POST` | `/api/v2/crm/people/:id/erase` | Owner-only erasure: anonymise identity, keep business history | `CrmGrowthController.erasePerson` |

### Standard Response Envelope
All CRM responses strictly adhere to the unified IFXTrades JSON envelope:
```json
{
  "success": true,
  "data": { ... },
  "error": null,
  "meta": { "count": 12 }
}
```

---

## 4. Integrations & Automation Event Engine

The event engine located at `src/services/integrationsService.ts` handles typed lifecycle events, cryptographic signing, and safe webhook dispatches.

### Event Contracts

#### 1. `lead.created`
Emitted immediately upon lead or contact creation:
```json
{
  "id": "e2c3e1e9-4672-4b35-8663-cb6016cbdf41",
  "type": "lead.created",
  "timestamp": "2026-11-23T10:00:00.000Z",
  "idempotency_key": "d7a8fbb56... (sha256)",
  "source": "ifxtrades.crm",
  "data": {
    "contact_id": "90e290bf-c533-4f9e-a89c-5b23d9ad537f",
    "name": "Marcus Aurelius",
    "email": "m.aurelius@firm.ae",
    "segment": "ib_partner",
    "source": "partner_portal",
    "owner_id": "787f7a14-411a-4c28-912b-3162788e28ec"
  }
}
```

#### 2. `deal.stage_changed`
Emitted when a deal transitions across the pipeline (e.g. from `evaluation` to `contract_sent`):
```json
{
  "id": "c1f7b0b2-7bb3-41bb-9640-1a6697b003a2",
  "type": "deal.stage_changed",
  "timestamp": "2026-11-23T10:15:00.000Z",
  "idempotency_key": "893c5ae1... (sha256)",
  "source": "ifxtrades.crm",
  "data": {
    "deal_id": "f5127163-f935-430c-a99f-798835848bb2",
    "contact_id": "90e290bf-c533-4f9e-a89c-5b23d9ad537f",
    "title": "Institutional IB Liquidity Feed - Dubai Desk",
    "previous_stage": "evaluation",
    "new_stage": "contract_sent",
    "deal_value": 75000.00,
    "status": "open",
    "owner_id": "787f7a14-411a-4c28-912b-3162788e28ec"
  }
}
```

#### 3. `journal.milestone`
Emitted when an algorithmic trader reaches account or risk milestones:
```json
{
  "id": "a90dfb12-9844-4cb6-bb51-d41935fa78de",
  "type": "journal.milestone",
  "timestamp": "2026-11-23T11:00:00.000Z",
  "idempotency_key": "42fbb9a0... (sha256)",
  "source": "ifxtrades.journal",
  "data": {
    "user_id": "787f7a14-411a-4c28-912b-3162788e28ec",
    "milestone_type": "prop_pass",
    "milestone_name": "Prop Evaluation Phase 1 Passed",
    "trade_count": 84,
    "win_rate_pct": 64.28,
    "profit_factor": 2.14,
    "net_pnl": 12500.00
  }
}
```

### Security & Cryptographic Dispatch Headers

When sending webhook payloads to remote endpoints (e.g., n8n or Zapier), the following security headers are stamped:

| Header | Description | Example |
| :--- | :--- | :--- |
| `X-IFX-Event` / `x-ifx-event` | Event type identifier | `deal.stage_changed` |
| `X-Idempotency-Key` / `x-ifx-idempotency-key` | Deterministic SHA-256 hash preventing duplicate processing | `e3b0c44298fc1c149afbf...` |
| `X-IFX-Timestamp` / `x-ifx-timestamp` | Event creation ISO-8601 timestamp | `2026-11-23T10:15:00.000Z` |
| `X-IFX-Signature-256` / `x-ifx-signature` | HMAC-SHA256 signature using `IFX_WEBHOOK_SECRET` | `sha256=a1b2c3d4...` |

### Structured Webhook Delivery Statuses
Outbound dispatches categorize delivery into four explicit operational states:
1. `delivered`: Target returned HTTP 2xx. `success = true`, `isRetryable = false`.
2. `unconfigured`: No webhook URL provided in options or environment variables. Safe no-op, `success = true`, `isRetryable = false`.
3. `failed_retryable`: Target returned HTTP 5xx, HTTP 429, or network timeout/socket error occurred. `success = false`, `isRetryable = true`.
4. `failed_client`: Target returned HTTP 4xx (e.g. 400 Bad Request, 401 Unauthorized, 404). `success = false`, `isRetryable = false`.

When `ownerId` and a database client are provided, each dispatch status is automatically recorded in `crm_activities` under `activity_type = 'system'`.

### Safe Fail-Closed External I/O Invariant
In accordance with `AGENTS.md`, missing webhook configuration or offline endpoints **never** throw unhandled exceptions or 500 crashes:
- When `N8N_WEBHOOK_URL` is empty or unconfigured:
  `dispatchWebhookEvent()` returns `{ success: true, status: "unconfigured", error: null }`.
- When an external endpoint returns errors or network fails:
  `dispatchWebhookEvent()` catches the error, logs a structured warning, and returns `{ success: false, status: ... }` without blocking client API responses.

---

## 5. Pure Pipeline Metrics Engine

The `calculatePipelineMetrics()` function computes conversion metrics deterministically in O(N) time without requiring heavy database aggregations:

```typescript
import { calculatePipelineMetrics } from "./src/services/crmService";

const metrics = calculatePipelineMetrics(contacts, deals);
// Returns:
// {
//   total_contacts: 15,
//   contacts_by_segment: { trader: 10, ib_partner: 4, b2b_client: 1 },
//   contacts_by_stage: { new: 5, contacted: 4, qualified: 3, ... },
//   total_deals: 8,
//   total_pipeline_value: 145000.00,
//   won_deal_value: 65000.00,
//   deals_by_stage: { lead: 2, discovery: 2, evaluation: 1, contract_sent: 1, closed_won: 2, closed_lost: 0 },
//   average_deal_value: 18125.00,
//   win_rate_pct: 100.00
// }
```

---

## 6. Verification and Deployment Readiness

1. **Parity Check:** Run `npm run verify:api-parity` to ensure all 66 routes match across both environments.
2. **TypeScript Validation:** Run `npm run lint` once (`npm run type-check` is a compatibility alias for the same command).
3. **Vitest Suites:** Run `npm run test` to verify CRM and Integrations service contracts.
4. **Build Verification:** Run `npm run build:all` to compile Vite client and serverless API handlers.
