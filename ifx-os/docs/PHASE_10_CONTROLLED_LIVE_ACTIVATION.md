# Phase 10: Controlled Live Activation
## Core Specification

The objective of Phase 10 is to move IFX-OS from absolute SHADOW execution into a live, production-ready path equipped for exact-scope human approval, without removing any safety guards or enabling autonomous scheduling.

### Architecture

```mermaid
graph TD
    A[Human Approval Gate] -->|Status = APPROVED| B(LiveDispatchEngine Preflight)
    B -->|IF Valid| C{Generate DispatchAuthorizationToken}
    C -->|5-min Single Use Token| D[Operator CLI Execution]
    D -->|Executes Dispatch| E(LiveDispatchEngine TOCTOU Check)
    E -->|Re-verify State| F[DistributionSafetyGuard]
    F -->|Verify Mode & Token| G[Provider API]
```

### Constraints Addressed
1. **Approval is Not Authorization**: Earning an `APPROVED` status is simply the right to request a single-use token.
2. **Explicit Scope Matching**: The authorization engine mathematically requires the `event_key`, `channel`, `destination`, and `editorial_key` to exactly match the payload inside the `DistributionJob` during final execution.
3. **Double Verification (TOCTOU Defense)**: We verify consent, environment, mode, expiration, and kill switches twice: once when issuing the token, and immediately before making the network request.
4. **Provider Health Authentication**: The `healthCheck()` on Telegram and WhatsApp actually hits network graph APIs to verify the tokens are valid and have not been globally rotated.
