# iFXTrades OS — Phase 9 Operations Command Center Architecture

## 1. Executive Summary

Phase 9 implements the centralized **Operations Command Center** and **Human Approval Gate** for iFXTrades OS. It creates a single operational control surface across the entire end-to-end intelligence and distribution lifecycle:

```text
SOURCE HEALTH
      ↓
INGESTION
      ↓
CANONICAL EVENTS
      ↓
AI INTELLIGENCE
      ↓
EDITORIAL
      ↓
WEBSITE
      ↓
TELEGRAM SHADOW
      ↓
WHATSAPP SHADOW
      ↓
SUPPRESSION / FAILURES
      ↓
COST / USAGE
      ↓
HUMAN APPROVAL
      ↓
FUTURE LIVE GATE (LOCKED 🔒)
```

**Crucial Invariant**: Telegram and WhatsApp distribution remains strictly in **SHADOW-only** mode. The Phase 8 Absolute Publication Lock (`DistributionSafetyGuard.assertDispatchAllowed()`) remains fully armed and authoritative.

---

## 2. Core Principles & Safeguards

### 2.1 Absolute Publication Lock
- `DISTRIBUTION MODE = SHADOW`
- `GLOBAL KILL SWITCH = ACTIVE`
- Human review action `APPROVE` marks an artifact as `APPROVED BUT SHADOW-LOCKED` for future dispatch authorization. It guarantees **zero live external network calls**.
- All live dispatch triggers in the Command Center UI are visibly disabled and locked.

### 2.2 Server-Side Role Governance
Four distinct operator clearance levels are enforced server-side on every internal endpoint:
1. **VIEWER**: Read-only observability over pipeline throughput, health metrics, and events.
2. **ANALYST**: Deep inspection of canonical quantitative facts, AI research theses, and scenario models.
3. **EDITOR**: Authorized to review, approve, reject, or request changes on distribution candidates.
4. **ADMIN**: Full operational authority, emergency kill switch activation/deactivation, and configuration management.

### 2.3 Fact Inspector: Segregation of Ground Truth
Canonical economic data points (actual vs consensus vs previous) are logically and visually segregated from probabilistic AI interpretations:
- **Canonical Facts**: Fixed, verified metrics extracted from Tier-1/Tier-2 government bulletins and market feeds.
- **AI Interpretation**: Probabilistic macro theses, why-it-matters rationales, and scenario projections.
- These layers are never visually collapsed into an indistinguishable block.

---

## 3. Subsystem Architecture

### 3.1 Operations Service (`/ifx-os/engine/operations/operationsService.ts`)
The `OperationsService` singleton coordinates observability across all underlying modules:
- **Source Observability**: Polls `defaultHealthTracker` for live latency, consecutive failures, and circuit-breaker states across registered feeds.
- **Event Monitor**: Aggregates canonical events from `IfxEventRepository`, computing driver scores and cross-asset correlations.
- **Lineage Inspector**: Reconstructs cryptographic provenance trees linking source evidence to rendered shadow payloads.
- **Cost Guard Integration**: Aggregates simulated Meta Cloud API expenditure ($0.045/msg) and bot telemetry, reporting strictly **$0.00 actual spend** labeled **ACCOUNTING ONLY**.
- **Audit Logger**: Appends correlation-aware records for every operator mutation.

### 3.2 Approval Engine (`/ifx-os/engine/operations/approvalEngine.ts`)
- **Immutability Enforcement**: Binds approvals to a SHA-256 fingerprint (`lineage_hash`) incorporating event version, intelligence version, editorial version, variant version, policy version, and rendered message hash. Any upstream modification invalidates prior approval.
- **Pre-Approval Invariants**: Validates recipient opt-in consent, non-empty payload integrity, and active shadow mode before granting clearance.
- **Expiration Guard**: Automatically invalidates pending approvals exceeding configured TTL thresholds (default 24h).

---

## 4. Internal API Boundaries (`/server-api/controllers/OperationsController.ts`)

| Route | Method | Clearance | Purpose |
| :--- | :--- | :--- | :--- |
| `/api/ops/overview` | `GET` | Viewer+ | Live metrics, scorecard, and pipeline counts |
| `/api/ops/sources` | `GET` | Viewer+ | Ingestion feed status, latencies, circuit breakers |
| `/api/ops/events` | `GET` | Analyst+ | Filterable event monitor table |
| `/api/ops/events/:id/lineage`| `GET` | Analyst+ | Deep lineage inspector with segregated facts |
| `/api/ops/distribution` | `GET` | Viewer+ | Shadow candidates with exact message previews |
| `/api/ops/approvals` | `GET` | Editor+ | Pending review queue |
| `/api/ops/approvals/:id/review`| `POST` | Editor+ | Approve, reject, or request candidate changes |
| `/api/ops/cost` | `GET` | Viewer+ | AI token and simulated distribution accounting |
| `/api/ops/health` | `GET` | Viewer+ | Subsystem health matrix |
| `/api/ops/alerts` | `GET` | Viewer+ | Actionable operational alerts |
| `/api/ops/alerts/:id/ack` | `POST` | Editor+ | Acknowledge active alert |
| `/api/ops/audit` | `GET` | Admin | Searchable audit stream with correlation IDs |
| `/api/ops/emergency/kill-switch`| `POST` | Admin | Toggle global emergency stop |
| `/api/ops/pipeline/trigger` | `POST` | Editor+ | On-demand pipeline shadow simulation run |

---

## 5. Security & Secret Protection

Under no circumstance does the Command Center or its API expose:
- Telegram Bot tokens or webhook secrets
- WhatsApp Cloud API tokens or business phone secrets
- Gemini API keys or internal developer credentials
- Supabase service role keys or database connection strings

All telemetry is sanitized before transmission across internal boundaries.
