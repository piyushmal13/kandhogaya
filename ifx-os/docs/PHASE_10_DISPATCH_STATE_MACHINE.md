# Phase 10: Dispatch State Machine

The Phase 10 dispatch state machine formalizes all lifecycle states and transitions for candidate payloads traversing the live distribution pipeline.

---

## 1. State Definitions

- **`SHADOW`**: The payload is locked behind the Phase 8 shadow boundary. Delivery is strictly simulated; network requests to live provider endpoints are prohibited.
- **`DRY_RUN`**: Exact-scope authorization token generated, full TOCTOU safety validation passed, but execution bypassed physical network call by explicit dry-run request.
- **`LIVE_DISABLED`**: An approval record is valid, but the system is blocked because authoritative PostgreSQL control plane state has `mode != 'LIVE'` or `global_kill_switch == true` (or environment fallback).
- **`LIVE_READY`**: Approval record is `APPROVED`, destination is verified, user consent is confirmed, provider health check succeeds, and the one-time latch is `ARMED`. Ready for authorization issuance.
- **`LIVE_AUTHORIZED`**: An exact-scope, 5-minute single-use `DispatchAuthorizationToken` has been generated and bound to this specific candidate.
- **`LIVE_DISPATCHING`**: Pre-invocation TOCTOU check passed, durable one-time latch atomically transitioned to `CONSUMED`, and the HTTP request is actively in-flight to the provider API.
- **`LIVE_SUCCESS`**: Provider returned HTTP 200 OK with a valid `provider_message_id`. Complete audit trail recorded.
- **`LIVE_FAILED`**: Network request or provider returned a deterministic failure with an explicit `DispatchFailureCategory`.
- **`LIVE_BLOCKED`**: Execution aborted locally prior to network transmission due to expired token, latch already consumed, kill-switch engaged, or scope mismatch.
- **`RECONCILIATION_REQUIRED`**: Request timed out (>5000ms) or dropped connection occurred where provider receipt cannot be confirmed. Automatic retry prohibited.
- **`FROZEN`**: Terminal safety state triggered immediately after any live dispatch attempt. Automatically sets PostgreSQL authoritative control state to `mode = 'SHADOW'`, `global_kill_switch = true`, and `frozen = true` with authoritative readback.

---

## 2. Formal State Transitions

```
[Candidate Approved]
       │
       ▼
   ┌─────────┐
   │ SHADOW  │
   └────┬────┘
        │ (Mode == LIVE, KillSwitch == OFF, Latch == ARMED, Preflight == PASS)
        ▼
   ┌────────────┐
   │ LIVE_READY │
   └────┬───────┘
        │
        ├───────────────────────────────────────────┐
        │ (Generate Token)                          │ (Execute Dry Run)
        ▼                                           ▼
┌─────────────────┐                          ┌─────────┐
│ LIVE_AUTHORIZED │                          │ DRY_RUN │
└───────┬─────────┘                          └─────────┘
        │ (executeLiveDispatch: TOCTOU Pass + Latch Consumed)
        ▼
┌──────────────────┐
│ LIVE_DISPATCHING │
└───────┬──────────┘
        │
        ├───────────────────┬───────────────────────┐
        │ (HTTP 200 OK)     │ (HTTP 4xx/5xx)        │ (Timeout >5000ms)
        ▼                   ▼                       ▼
┌──────────────┐    ┌─────────────┐    ┌─────────────────────────┐
│ LIVE_SUCCESS │    │ LIVE_FAILED │    │ RECONCILIATION_REQUIRED │
└───────┬──────┘    └──────┬──────┘    └────────────┬────────────┘
        │                  │                        │
        └──────────────────┴────────────────────────┘
                           │ (finally: freezeLiveDispatch)
                           ▼
                      ┌────────┐
                      │ FROZEN │
                      └────────┘
```

---

## 3. Transition Rules & Invariants

1. **No Autonomous Transition to `LIVE_READY`**: A candidate can only enter `LIVE_READY` if a human has explicitly approved the candidate in the Operations Command Center.
2. **Atomic Token & Latch Consumption**: Transitioning into `LIVE_DISPATCHING` irreversibly consumes both the token and the durable server-side latch.
3. **Strict Timeout Boundary**: Any network in-flight duration exceeding 5000ms automatically aborts the connection via `AbortController` and routes to `RECONCILIATION_REQUIRED`.
4. **Mandatory Freeze**: Any transition out of `LIVE_DISPATCHING` (`LIVE_SUCCESS`, `LIVE_FAILED`, or `RECONCILIATION_REQUIRED`) MUST enter `FROZEN`.
