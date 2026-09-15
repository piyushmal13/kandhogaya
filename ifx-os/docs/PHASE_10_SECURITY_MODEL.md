# Phase 10: Security Model

## DispatchAuthorizationToken Architecture

The most critical addition to Phase 10 is the `DispatchAuthorizationToken`, an exact-scope primitive that prevents ambiguous execution.

### Token Specification
- `authorization_id`: UUID strictly tracked by the `LiveDispatchEngine`.
- `approval_id`: UUID binding the authorization to exactly one verified approval record.
- `operator_id`: The ID of the authenticated user explicitly requesting the dispatch.
- `expires_at`: 5-minute strict lease time.
- `is_consumed`: Boolean preventing idempotency race conditions (enforced before TOCTOU checks).

### The TOCTOU Defense

A common vulnerability in distribution systems is "Time of Check to Time of Use" (TOCTOU). To prevent a scenario where a token is issued on a valid candidate, but then the underlying event is secretly edited via API before dispatch, the `executeLiveDispatch` method does the following:

1. Validates the Token's immediate properties (expiration, consumed status).
2. Sets `is_consumed = true` immediately in memory to lock out simultaneous duplicate requests.
3. Performs a **Full Re-evaluation** (`preflightCheck()`) to ensure no kill switches were armed, nor destination consents revoked in the milliseconds prior.
4. Performs an **Exact Scope Check**, asserting:
   - Token's `editorial_version_id` exactly matches the `lineage_manifest.editorial_key` stored in the Approval record.
   - Token's `channel` matches the Job channel.
   - Token's `destination` matches the Job destination.

This ensures that the exact cryptographic string that the operator saw and authorized is the exact string mathematically guaranteed to be sent to the network layer.
