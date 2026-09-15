# iFXTrades OS — Phase 8 Distribution Architecture Specification

**Document Version**: 1.0.0  
**Phase**: Phase 8 — Telegram + WhatsApp Distribution Engine (SHADOW MODE ONLY)  
**Location**: `/ifx-os/docs/PHASE_8_DISTRIBUTION_ARCHITECTURE.md`  
**Status**: APPROVED ARCHITECTURAL SPECIFICATION  

---

## 1. System Mission & Core Objective

The Phase 8 Distribution Engine provides multi-channel broadcast infrastructure for iFXTrades OS, enabling institutional research dispatches to **Telegram** and **WhatsApp** while enforcing **MANDATORY SHADOW MODE**.

The objective is to establish an end-to-end simulation pipeline answering:
> *"This is exactly what iFXTrades WOULD send, to WHOM, on WHICH channel, WHY, WHEN, and with WHAT provider payload"*  
...while guaranteeing that **zero network packets leave the system**.

```
Canonical Event (Phase 4)
        ↓
Validated Intelligence (Phase 5)
        ↓
Validated Editorial Variant (Phase 6)
        ↓
Distribution Policy Engine
        ↓
Audience Eligibility & Consent
        ↓
Channel Formatter (Telegram / WhatsApp)
        ↓
Safety Gate (DistributionSafetyGuard)
        ↓
Shadow Queue (ifx_distribution_jobs)
        ↓
Provider Simulation (Mock / Adapter)
        ↓
Audit Record (ifx_distribution_audit)
        ↓
[ ABSOLUTE LOCK — NO EXTERNAL SEND ]
```

---

## 2. Mandatory Shadow Mode & Safety Architecture

### 2.1 Execution Modes
The system recognizes four formal runtime states:
- `PREVIEW`: Internal formatting and visual verification.
- `SHADOW`: Full policy, deduplication, and provider simulation without network transmission. **(Phase 8 Mandated State)**.
- `LIVE`: Real network dispatches via external APIs. **(Hard-Blocked in Phase 8)**.
- `DISABLED`: Distribution engine completely powered down.

### 2.2 Absolute Publication Lock (`DistributionSafetyGuard`)
Enforced at the lowest provider boundary (`sendMessage()`):
```ts
DistributionSafetyGuard.assertDispatchAllowed(channel)
```
- In Phase 8, `assertDispatchAllowed()` unconditionally throws a `DistributionSafetyViolationError`.
- Even if live tokens are placed in environment variables, no message can be transmitted.
- Global kill switch (`IFX_GLOBAL_KILL_SWITCH = true`) and channel switches provide defense-in-depth.

---

## 3. Provider Abstraction Layer

All messaging protocols are isolated behind `ChannelProvider`:
- `validateConfiguration()`
- `previewMessage()`
- `sendMessage()` → Hard-blocked by safety lock
- `simulateSend()` → Executes shadow simulation
- `healthCheck()`

### 3.1 Telegram Adapter
- Normalizes chat/channel targets (`@channel` or numeric chat ID).
- Enforces HTML entity safety, source citations, and institutional disclaimers.
- Models Telegram bot limits: ~30 msg/sec overall, 1 msg/sec per individual chat, 4,000 char maximum.

### 3.2 WhatsApp Adapter
- Normalizes international phone numbers into E.164 digits without symbols.
- Supports `TEMPLATE`, `SESSIONAL`, `TEXT`, and `MEDIA` message structures.
- Models Meta Cloud API limits: ~10 msg/sec tier 1, 1,024 char body limit.

---

## 4. One Event → One Lineage Invariant

Every distribution job maintains complete end-to-end cryptographic traceability:
$$\text{event\_id} \longrightarrow \text{intelligence\_id} \longrightarrow \text{editorial\_id} \longrightarrow \text{variant\_id} \longrightarrow \text{distribution\_id}$$

- **`distribution_key`**: Deterministic SHA-256 fingerprint of `event_id + editorial_version + variant_version + channel + audience_id + policy_version`. Guarantees idempotent replay avoidance.
- **`message_hash`**: Deterministic SHA-256 fingerprint of `channel + recipient + normalized_text + source_urls`. Detects materially identical payloads across runs.

---

## 5. Policy Engine & Quality Gate

Eligibility is evaluated deterministically without LLM intervention:
1. **Priority Mapping**: Impact score $\ge 8.5 \rightarrow \text{CRITICAL}$, $\ge 7.0 \rightarrow \text{HIGH}$, $\ge 5.0 \rightarrow \text{NORMAL}$, $< 5.0 \rightarrow \text{LOW}$ (suppressed from urgent alerts).
2. **Frequency Caps**: Telegram max 8 high-impact alerts/24h; WhatsApp max 3 broadcasts/24h.
3. **Audience Consent**: Only `OPTED_IN` audiences are eligible. Rejects `OPTED_OUT`, `BLOCKED`, `UNVERIFIED`, `UNKNOWN`.
4. **Quiet Hours**: Configurable window (22:00 to 07:00). High-impact `CRITICAL` events may override if configured; otherwise suppressed with `QUIET_HOURS`.
5. **Content Quality Gate**: Inherits Phase 6 validation — requires verified canonical sources, strict numeric consistency with Phase 4 facts, and zero prohibited certainty claims (`guaranteed`, `100% win`, `zero risk`).

---

## 6. Data Storage & Schema (Additive)

Migration `20261122_ifx_os_distribution_schema.sql` establishes:
- `ifx_distribution_audiences`: Target channels, groups, and consent states.
- `ifx_distribution_jobs`: Distribution queue and lifecycle states (`SHADOWED`, `SUPPRESSED`).
- `ifx_distribution_attempts`: Simulation results and provider request IDs.
- `ifx_distribution_audit`: Immutable audit trail of every dispatch decision.

All tables are protected by Row-Level Security restricted to internal `service_role`. Legacy `content_posts` remains completely unmodified.

---

## 7. Delivery Status Lifecycle

```text
DISCOVERED → ELIGIBLE → RENDERED → VALIDATING → VALIDATED → QUEUED → SHADOWED
                                                                      │
                                                            (Terminal in Phase 8)
```
- In Phase 8, terminal states are strictly **`SHADOWED`** or **`SUPPRESSED`**.
- Status values `SENT`, `DELIVERED`, and `READ` are forbidden and will never appear during Phase 8.
