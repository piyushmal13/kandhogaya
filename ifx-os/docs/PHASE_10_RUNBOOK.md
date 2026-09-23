# Phase 10: Runbook — Controlled Live Activation & Dispatch

This runbook documents the exact sequence an operator must use to perform a live, zero-trust dispatch of an approved candidate on the IFX-OS platform.

---

## 1. Dispatch State Reference

Operators must be familiar with the 7 key dispatch states:

| State | Description | Operator Action |
|---|---|---|
| `LIVE_READY` | Candidate is `APPROVED`, provider healthy, destination verified & consented, kill switch off, and latch is `ARMED`. | System is eligible for token generation. |
| `LIVE_AUTHORIZED` | Exact-scope single-use token (`DispatchAuthorizationToken`) generated with 5-minute validity window. | Proceed to final execution within 5 minutes. |
| `LIVE_DISPATCHING` | TOCTOU check passed, latch consumed, payload transmitted to provider API via HTTP. | Await response (max 5000ms). |
| `LIVE_SUCCESS` | Provider returned HTTP 200 with verified `provider_message_id`. | Verify audit log and provider delivery. |
| `LIVE_FAILED` | Provider returned deterministic client/server error with explicit `DispatchFailureCategory`. | Inspect error category; do not retry blindly. |
| `RECONCILIATION_REQUIRED` | Request timed out (>5000ms) or dropped connection; message may have been delivered. | **HALT**: Perform manual Telegram chat inspection. **NEVER auto-retry**. |
| `FROZEN` | Post-dispatch safety freeze active (`mode=SHADOW`, `killSwitch=ACTIVE`). | System is safely locked. No further messages can be sent. |

---

## 2. Standard Execution Sequence

### Step 1: Target Verification
Confirm the target `ApprovalRecord` is in `APPROVED` status with verified destination and consent:
```bash
# Verify approval status and target details
npx ts-node ifx-os/engine/distribution/cli/livePreflight.ts <approval_id>
```
Expected output: State: `LIVE_READY`.

### Step 2: Latch State Verification
Ensure the durable one-time latch is armed in PostgreSQL:
- Verify `ifx_distribution_control_state` table in Supabase contains `first_live_latch_state = 'ARMED'` (PostgreSQL/Supabase control plane is authoritative; filesystem JSON state and filesystem locks are NOT authoritative).
- If the latch is `CONSUMED`, no live dispatches can be executed without administrative re-arming.

### Step 3: Dry-Run Simulation
Run the complete pipeline end-to-end with simulated delivery:
```bash
npx ts-node ifx-os/engine/distribution/cli/liveDryRun.ts <approval_id> <operator_id>
```
Verify that all TOCTOU checks, scope matching, and audit logging succeed.

### Step 4: Environment & Database Live Activation
Arm the database control state and environment for live execution (only upon explicit human authorization):
- Ensure `ifx_distribution_control_state` in PostgreSQL contains `mode = 'LIVE'`, `global_kill_switch = false`, and `frozen = false`.
```bash
export IFX_DISTRIBUTION_MODE=LIVE
export IFX_KILL_SWITCH_GLOBAL=false
```

### Step 5: Authorization & Physical Dispatch
Execute the physical dispatch. The engine generates the exact-scope authorization, atomically consumes the one-time latch, transmits the payload to Telegram API, logs the transaction, and executes the post-dispatch freeze:
```bash
npx ts-node ifx-os/engine/distribution/cli/liveDispatch.ts <approval_id> <operator_id>
```

> **WARNING**: DO NOT execute Step 5 during development or testing without explicit "GO LIVE TEST" human authorization.

---

## 3. Post-Dispatch Verification & Troubleshooting

### If Result is `LIVE_SUCCESS`
1. Confirm state transitioned to `FROZEN`.
2. Inspect the audit log for the recorded `provider_message_id`.
3. Check the target Telegram chat/channel to verify message layout, font rendering, and timestamp.

### If Result is `RECONCILIATION_REQUIRED`
1. **DO NOT RETRY**. The Telegram Bot API may have received and delivered the message before the client connection dropped or timed out.
2. Manually log into the Telegram client and inspect the destination chat (`chat_id`).
3. Check Telegram Bot API update history via `getUpdates` to determine if a message was dispatched.
4. Record the findings in the operational audit log before any manual recovery.

### If Result is `LIVE_FAILED`
1. Check `error_category` in the returned attempt record (`AUTHENTICATION`, `DESTINATION`, `RATE_LIMIT`, etc.).
2. Confirm the system automatically entered `FROZEN` state.
3. Address the underlying configuration or destination issue before any new approval cycle.
