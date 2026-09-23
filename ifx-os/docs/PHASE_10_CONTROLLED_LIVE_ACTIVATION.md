# Phase 10: Controlled Live Activation
## Phase 10.2 — Physical Telegram Dispatch Enablement

The objective of Phase 10 is to transition IFX-OS from absolute shadow simulation into a live, production-ready path governed by exact-scope human approval, double-verification (TOCTOU defense), and durable one-time latch protection, without enabling autonomous background publishing.

Phase 10.2 introduces physical Telegram dispatch capability to replace the simulated stub at the network edge, under ironclad safety invariants.

### Architecture Overview

```mermaid
graph TD
    A[Human Approval Gate] -->|Status = APPROVED| B(LiveDispatchEngine Preflight)
    B -->|Check Latch ARMED & Policies Pass| C{Issue DispatchAuthorizationToken}
    C -->|5-min Single-Use Exact-Scope Token| D[Operator CLI Execution]
    D -->|Calls executeLiveDispatch| E(LiveDispatchEngine TOCTOU Check)
    E -->|Re-verify State & Latch| F[Atomic Latch Consumption]
    F -->|LATCH CONSUMED| G[DistributionSafetyGuard.assertDispatchAllowed]
    G -->|Verify Token & LIVE Policy| H[TelegramProvider.sendMessage]
    H -->|HTTP POST 5000ms Timeout| I{Telegram Bot API}
    I -->|HTTP 200 + message_id| J[LIVE_SUCCESS]
    I -->|HTTP 4xx / 5xx Error| K[LIVE_FAILED with Category]
    I -->|Timeout / Ambiguous| L[RECONCILIATION_REQUIRED]
    J --> M[finally: freezeLiveDispatch]
    K --> M
    L --> M
    M --> N[State: FROZEN | mode=SHADOW | killSwitch=ACTIVE]
```

### Core Phase 10.2 Components

1. **Physical Telegram Bot API Integration**:
   - Dispatches payloads via HTTP `POST https://api.telegram.org/bot<token>/sendMessage`.
   - Enforces a 5000ms hard timeout via standard `AbortController`.
   - Formats parameters strictly: `chat_id`, `text`, `parse_mode: 'HTML'`.
   - Zero credential leakage: bot tokens and authorization headers are never logged or exposed in error messages.

2. **Durable One-Time Latch (`FirstLiveDispatchLatch`)**:
   - Enforces that exactly one live dispatch can occur during the initial rollout.
   - Backed by PostgreSQL authoritative control plane (`ifx_distribution_control_state` table). Filesystem JSON state and filesystem locks are NOT authoritative production safety state.
   - States: `ARMED` → `CONSUMED`.
   - Survives process restarts, container recycles, and multi-worker race conditions via PostgreSQL atomic conditional update.

3. **Deterministic Error Categorization**:
   All provider errors are mapped to explicit enum categories:
   - `AUTHENTICATION`: Invalid bot token (HTTP 401).
   - `AUTHORIZATION`: Insufficient bot permissions in target channel/chat.
   - `DESTINATION`: Target chat not found or bot blocked (HTTP 400/403).
   - `PAYLOAD_VALIDATION`: Text exceeds message length limits or malformed markup.
   - `RATE_LIMIT`: Provider rate limiting / flood control (HTTP 429).
   - `NETWORK`: Provider connection drop or DNS failure prior to transmission.
   - `PROVIDER`: Telegram API internal error (HTTP 5xx).
   - `TIMEOUT`: Request timed out (>5000ms).
   - `UNKNOWN`: Unrecognized error structures.

4. **Ambiguity and Timeout Handling**:
   - Any timeout or network drop where Telegram may have accepted the message is classified as `RECONCILIATION_REQUIRED`.
   - Automatic retries are strictly prohibited to prevent duplicate live messages.

5. **Post-Dispatch System Freeze**:
   - Regardless of whether the dispatch succeeds (`LIVE_SUCCESS`), fails (`LIVE_FAILED`), or enters `RECONCILIATION_REQUIRED`, the engine executes a `finally` block calling `DistributionSafetyGuard.freezeLiveDispatch()`.
   - Automatically drops database mode in `ifx_distribution_control_state` to `SHADOW`, sets `global_kill_switch = true`, and sets `frozen = true` with authoritative readback. PostgreSQL/Supabase is the sole source of truth for control plane state.
