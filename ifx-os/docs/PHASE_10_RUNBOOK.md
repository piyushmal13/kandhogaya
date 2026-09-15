# Phase 10: Runbook

This runbook documents the exact sequence an operator must use to perform a live, zero-trust dispatch of a candidate on the IFX-OS platform.

## Execution Sequence

### 1. Identify Target
Obtain the UUID of the `ApprovalRecord` you wish to dispatch. Ensure it is in the `APPROVED` state.

### 2. Live Preflight
Run a dry simulation to verify that the environment, provider APIs, and exact-scope validations pass:
```bash
npx ts-node ifx-os/engine/distribution/cli/livePreflight.ts <approval_id>
```
Look for `State: LIVE_READY` or `State: LIVE_DISABLED` with all other metrics passing.

### 3. Dry Run Simulation
Run the complete Live Dispatch Engine pathway, including exact-scope authorization issuance and token consumption, but substituting `sendMessage()` with `simulateSend()` at the network layer.
```bash
npx ts-node ifx-os/engine/distribution/cli/liveDryRun.ts <approval_id> <your_operator_id>
```

### 4. Enable Live Mode (Global Safety Gate)
If you are ready for a real network send, you must ensure the system's execution mode is officially set to LIVE:
```bash
export IFX_DISTRIBUTION_MODE=LIVE
```

### 5. Final Dispatch Execution
Execute the live command. Note that this command will generate a 5-minute single-use token, perform TOCTOU checks, and physically transmit the payload to the provider API.
```bash
npx ts-node ifx-os/engine/distribution/cli/liveDispatch.ts <approval_id> <your_operator_id>
```

**STOP**: DO NOT run step 5 during Phase 10 development without explicit "GO LIVE TEST" authorization.
