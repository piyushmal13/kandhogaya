# iFXTrades OS — Live Activation Readiness Gate

**Status:** INCOMPLETE (Do not activate)

This is a gate document. **It does NOT activate anything.** It documents the mandatory conditions required before the first external message is ever permitted to be sent to a live audience.

> [!WARNING]
> **HUMAN APPROVAL DOES NOT BY ITSELF AUTHORIZE UNRESTRICTED AUTONOMOUS EXTERNAL PUBLICATION.**  
> Passing human approval in the Operations Command Center merely marks a candidate as `APPROVED`. If the global live gate is not satisfied, the system remains in SHADOW mode.

---

## 1. DATA READINESS
Before live activation, the following data lifecycle components must be verified:
- [ ] **Verified Source:** Only tier-approved, whitelisted institutional sources are active.
- [ ] **Canonical Event:** Deterministic resolution properly isolates distinct events.
- [ ] **Provenance:** Every event retains a cryptographically sound source evidence trail.
- [ ] **Canonical Facts:** Data extraction relies strictly on parsed XML/JSON facts, not LLM hallucination.
- [ ] **Impact Score:** Versioned scoring formula (`v1.0.0`) behaves as expected under production volume.
- [ ] **AI Quality Gate:** The context builder successfully traps contradictions (`AI_FACT_CONTRADICTION`).
- [ ] **Editorial Quality Gate:** The editorial coordinator rejects speculative or ungrounded statements.

## 2. DISTRIBUTION READINESS
- [ ] **Audience Validation:** Target audiences are cleanly separated (e.g., Telegram internal test group vs. public broadcast).
- [ ] **Explicit Consent:** The system strictly enforces the `OPTED_IN` audience constraint.
- [ ] **Deduplication:** Hash-based `distribution_key` checks prevent identical payloads from firing twice.
- [ ] **Frequency Limits:** Daily message caps per audience are enforced.
- [ ] **Quiet Hours:** Non-critical messages are held during global quiet hours (22:00-07:00).
- [ ] **Provider Health:** Provider initialization correctly fails closed if APIs are unreachable.
- [ ] **Rate Limits:** In-memory and persistent rate limiting protects against provider HTTP 429s.
- [ ] **Cost Guard:** Cost accounting accurately tracks Gemini and WhatsApp per-message pricing limits.

## 3. GOVERNANCE
- [ ] **Reviewer Identity:** Authenticated admin identity is securely attached to every decision.
- [ ] **Reviewer Role:** Row-Level Security validates that only authorized roles can issue an `APPROVE` mutation.
- [ ] **Approval Validations:** The approval mutation strictly validates the payload.
- [ ] **Approval Expiration:** Stale approvals are automatically discarded if dispatch is delayed.
- [ ] **Approval Invalidation:** Modification to the underlying event invalidates any pending approvals.
- [ ] **Immutable Lineage:** The `distribution_audit` ledger correctly binds the user, action, hash, and timestamp.
- [ ] **Audit Record:** A read-only audit log is accessible for compliance review.

## 4. SECURITY
- [ ] **Credential Storage:** Provider API keys are securely stored in server environment variables.
- [ ] **Credential Redaction:** Provider tokens never leak into client-side JS bundles.
- [ ] **Server-Side Authorization:** All dispatch operations run strictly on the sovereign backend node.
- [ ] **Webhook Verification:** Inbound webhook payloads from n8n/Telegram are cryptographically verified.
- [ ] **Browser Credential Isolation:** The `vite.config.ts` boundary confirms zero LLM/API keys are exposed to the browser.

## 5. SAFETY
- [ ] **Global Kill Switch:** The system-wide kill switch is tested and confirmed to sever all dispatch instantly.
- [ ] **Distribution Safety Guard:** `assertDispatchAllowed()` is robust and impossible to bypass.
- [ ] **Environment Guard:** Production routines refuse to run in development or test environments.
- [ ] **Dry-Run:** Dry-run CLI parameters correctly suppress database writes.
- [ ] **Shadow Replay:** Shadow mode accurately simulates delivery latency, success, and failure branches.
- [ ] **Rollback:** Safe fallback routines exist if a provider SDK update breaks.
- [ ] **Adversarial Tests:** The `ifx:ops:test` suite (265 tests) remains 100% green against adversarial inputs.

## 6. OPERATIONS
- [ ] **Logging:** Structured JSON logging is active for all dispatch boundaries.
- [ ] **Monitoring:** The Operations Command Center accurately reflects queue depth and job statuses.
- [ ] **Alerts:** Critical pipeline failures trigger internal developer alerts (e.g., Discord/Slack).
- [ ] **Retry Handling:** Intermittent network failures queue jobs for exponential backoff retry.
- [ ] **Incident Response:** A documented protocol exists for handling rogue dispatch incidents.
- [ ] **Rollback Procedure:** Instructions for toggling the system back to `SHADOW` mode are documented and understood.
