# Phase 10: Dispatch State Machine

The Phase 10 integration standardizes the state model of any candidate payload traversing the live distribution network.

## State Definitions

- **SHADOW**: The payload is securely locked behind the Phase 8 shadow boundary. Simulated metrics exist, but zero live intent is registered.
- **DRY_RUN**: Operator generated an exact-scope token, but explicitly executed a dry-run. The engine bypassed the physical network fetch but executed all Live validation rules.
- **LIVE_DISABLED**: A valid approval exists and passes content checks, but the global `IFX_DISTRIBUTION_MODE` is not `LIVE`.
- **LIVE_READY**: The approval is perfectly valid, the destination verified, consent verified, and provider healthy. Ready to generate authorization.
- **LIVE_AUTHORIZATION_ISSUED**: A single-use 5-minute token has been cryptographicly bound to this payload.
- **LIVE_DISPATCHING**: The final TOCTOU check passed, and the provider is actively awaiting a network response from the Meta/Telegram API.
- **LIVE_SUCCESS**: The provider successfully returned a 200 OK with a valid `provider_request_id`.
- **LIVE_FAILED**: The provider network request failed, timed out, or returned a 4xx/5xx error.
- **LIVE_BLOCKED**: Execution was aborted locally because one or more preflight checks, TOCTOU safety guards, idempotency constraints, or kill-switches fired.
- **RECONCILIATION_REQUIRED**: A state mismatch occurred (e.g., system marked SUCCESS but audit trace dropped). Requires operator intervention.

## State Transitions
1. `SHADOW` -> `LIVE_READY` (if mode=LIVE and preflight=PASS)
2. `LIVE_READY` -> `LIVE_AUTHORIZATION_ISSUED` (via exact-scope CLI command generation)
3. `LIVE_AUTHORIZATION_ISSUED` -> `LIVE_DISPATCHING` (when token is passed to executor)
4. `LIVE_DISPATCHING` -> `LIVE_SUCCESS` / `LIVE_FAILED` / `LIVE_BLOCKED`
