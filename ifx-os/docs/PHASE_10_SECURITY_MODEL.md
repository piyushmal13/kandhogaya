# Phase 10: Security Model & Invariants

## 1. DispatchAuthorizationToken Specification

The `DispatchAuthorizationToken` is an exact-scope cryptographic primitive ensuring zero ambiguity in live dispatch execution.

### Token Attributes
- `authorization_id`: UUID strictly tracked by the `LiveDispatchEngine`.
- `approval_id`: UUID binding the authorization to exactly one verified `APPROVED` approval record.
- `operator_id`: Identity of the authenticated operator who explicitly issued the token.
- `expires_at`: 5-minute strict lease time from generation.
- `is_consumed`: Boolean preventing replay or duplicate execution.
- `expected_channel`: The exact distribution channel (`TELEGRAM`, `WHATSAPP`).
- `expected_destination`: The exact target chat/phone/channel ID.
- `expected_content_version`: The exact `editorial_key` / content version hash.
- `expected_event_id`: The exact underlying economic event ID.
- `consumed_at`: Timestamp of atomic single-use consumption.
- `consumed_by`: Operator identifier who executed the winning dispatch.

## 2. Durable Authorization Store (`DurableAuthorizationStore`)

Process-local in-memory storage (`issuedTokens = new Map(...)`) has been completely eliminated.
- **Authoritative Database Schema**: Backed by PostgreSQL migration `supabase/migrations/20261124_ifx_os_phase10_authorizations_schema.sql` (`ifx_dispatch_authorizations` table) and hardened by `20261126_ifx_os_phase10_authorization_rls_hardening.sql`.
- **Authoritative Control Plane**: PostgreSQL/Supabase control plane is authoritative. Filesystem JSON state and filesystem locks are NOT authoritative production safety state.
- **Atomic Single-Use Transition**: `atomicConsume()` enforces an atomic `ISSUED` → `CONSUMED` transition via Postgres `UPDATE ... WHERE ... RETURNING` constraints. Under concurrent execution across processes/workers, exactly ONE execution wins; all competing calls are hard-blocked with `LIVE_BLOCKED (ALREADY_CONSUMED)`.

## 3. Durable One-Time Latch (`FirstLiveDispatchLatch`)

To prevent accidental replay across multiple processes, worker crashes, or container spin-ups, the live execution path incorporates a durable server-side latch:
- **Authoritative Authority**: PostgreSQL `ifx_distribution_control_state` table (`first_live_latch_state` column). Filesystem JSON state and filesystem locks are NOT authoritative production safety state.
- State: `ARMED` → `CONSUMED`
- Atomic transition: Utilizes PostgreSQL conditional update (`UPDATE ifx_distribution_control_state SET first_live_latch_state = 'CONSUMED' WHERE id = 1 AND first_live_latch_state = 'ARMED' AND frozen = false`) to ensure atomic single consumption.
- Idempotency & Permanence: Once `CONSUMED`, the latch rejects all subsequent execution requests immediately with `LIVE_BLOCKED (LATCH_ALREADY_CONSUMED)`.

## 4. The TOCTOU Defense (Double Verification)

To prevent Time-of-Check to Time-of-Use race conditions or out-of-band state changes:
1. **At Preflight**: The system verifies approval status, event lineage, destination consent (`OPTED_IN`), destination verification (`VERIFIED`), provider health, latch state (`ARMED`), and kill switch status (`OFF`).
2. **At Immediate Pre-Invocation (`executeLiveDispatch`)**:
   - Re-evaluates token validity in durable store (not expired, not already consumed).
   - Re-evaluates latch state (`ARMED`).
   - Re-evaluates global kill switch and mode (`LIVE`).
   - Re-validates approval status (`APPROVED`) and non-expired window from authoritative repository.
   - Re-validates destination consent and verified status.
   - Asserts exact scope: Job channel, destination, editorial version, and event ID must match the token precisely.
3. **Atomic Single-Use Consumption**:
   - `authStore.atomicConsume(...)` atomically transitions the token to `CONSUMED`.
   - `FirstLiveDispatchLatch.consume(...)` atomically transitions the latch to `CONSUMED` before network transmission.

## 5. Secret Sanitization Guarantees

- Provider API credentials (`TELEGRAM_BOT_TOKEN`, `WHATSAPP_API_KEY`) are kept in secure environment variables.
- All log outputs and error messages run through redacting sanitizers that purge token substrings matching `/bot[0-9]+:[A-Za-z0-9_-]+/`.
- Raw authorization headers and bot tokens are excluded from audit records (`zDispatchAuditLog`).

## 6. Durable Post-Dispatch Freeze

Execution within `executeLiveDispatch` is wrapped in a `try...finally` block.
- Regardless of whether the call results in `SENT`, `FAILED`, or `RECONCILIATION_REQUIRED`, the `finally` block invokes `DistributionSafetyGuard.freezeLiveDispatch()`.
- `freezeLiveDispatch()` directly updates and authoritatively verifies persistent database state in `ifx_distribution_control_state`:
  - `mode = 'SHADOW'`
  - `global_kill_switch = true`
  - `frozen = true`
- **PostgreSQL/Supabase Authoritative Control Plane**: PostgreSQL/Supabase is the sole source of truth for control plane state. Filesystem JSON state and filesystem locks are NOT authoritative production safety state.
- Transition state becomes `FROZEN`, guaranteeing the system cannot execute subsequent messages without manual administrator intervention.
