# iFXTrades OS — Phase 9.1 Dependency Graph

This document illustrates the actual implemented intelligence and distribution pipeline in iFXTrades OS as of Phase 9.1. 

## High-Level Pipeline Flow

```mermaid
graph TD
    A[SOURCE] -->|Ingest Fetcher| B[INGESTION]
    B -->|Normalization & Dedupe| C[EVENT]
    C -->|Quantitative Evaluator| D[SCORING]
    D -->|Context & Scenario Builder| E[AI INTELLIGENCE]
    E -->|Quality Gate & Canonical Assembly| F[EDITORIAL]
    F -->|Channel Formatting| G[CONTENT VARIANT]
    G -->|Policy Engine| H[DISTRIBUTION]
    H -->|Command Center| I[HUMAN APPROVAL]
    I -->|DistributionSafetyGuard| J[LIVE GATE]
    J -.->|Currently Blocked| K[EXTERNAL CHANNEL]

    classDef terminal fill:#ffcccc,stroke:#ff0000,stroke-width:2px;
    class J terminal;
```

## Transition Details

### 1. SOURCE → INGESTION
- **Module:** `ifx-os/engine/ingest/fetcher.ts`
- **Contract:** `IngestionSource`, `RawFeedItem`
- **Persistence:** None (in-memory parsing)
- **Validation:** SSRF-protection, valid XML/RSS schema, trusted domain check.
- **Failure Mode:** Drops feed, logs `FETCH_ERROR`.
- **Retry Behavior:** Configured exponential backoff via cron runner.
- **Human Intervention:** None.
- **External Side Effect:** Read-only HTTP GET to registered endpoint.

### 2. INGESTION → EVENT
- **Module:** `ifx-os/engine/ingest/normalize.ts`, `ifx-os/engine/ingest/dedupe.ts`
- **Contract:** `CanonicalEvent`, `EventSourceProvenance`
- **Persistence:** `ifx_events`, `ifx_event_sources`
- **Validation:** Zod schema validation, checksum deduplication, temporal windowing.
- **Failure Mode:** Event rejected as duplicate or malformed.
- **Retry Behavior:** None (deterministic rejection).
- **Human Intervention:** None.
- **External Side Effect:** None.

### 3. EVENT → SCORING
- **Module:** `ifx-os/engine/scoring/scoringEngine.ts`
- **Contract:** `EventImpactScore`
- **Persistence:** `ifx_event_scores`
- **Validation:** Formula bounds checking (must clamp between 1.0 and 10.0).
- **Failure Mode:** Defaults to baseline score on metric failure.
- **Retry Behavior:** None.
- **Human Intervention:** None.
- **External Side Effect:** None.

### 4. SCORING → AI INTELLIGENCE
- **Module:** `ifx-os/engine/editorial/contextBuilder.ts`
- **Contract:** `AIResearchContext`, `MarketScenario`
- **Persistence:** `ifx_event_intelligence` (Service-role only)
- **Validation:** Strict structured output parsing via GeminiProvider.
- **Failure Mode:** `AI_FACT_CONTRADICTION`, hallucination rejection.
- **Retry Behavior:** 2 retries with increased temperature variance.
- **Human Intervention:** None.
- **External Side Effect:** Outbound API call to Gemini.

### 5. AI INTELLIGENCE → EDITORIAL
- **Module:** `ifx-os/engine/editorial/editorialCoordinator.ts`
- **Contract:** `CanonicalEditorialObject`
- **Persistence:** `ifx_editorial_content`
- **Validation:** Source consistency validator, numeric drift check.
- **Failure Mode:** Fails quality gate, drops story.
- **Retry Behavior:** None.
- **Human Intervention:** None.
- **External Side Effect:** None.

### 6. EDITORIAL → CONTENT VARIANT
- **Module:** `ifx-os/engine/editorial/variantGenerator.ts`
- **Contract:** `ChannelVariant`
- **Persistence:** `ifx_content_variants`
- **Validation:** Channel-specific length limits, format policies (e.g., Markdown vs HTML).
- **Failure Mode:** Variant generation fails, specific channel skipped.
- **Retry Behavior:** None.
- **Human Intervention:** None.
- **External Side Effect:** None.

### 7. CONTENT VARIANT → DISTRIBUTION
- **Module:** `ifx-os/engine/distribution/policy/distributionPolicyEngine.ts`
- **Contract:** `DistributionJob`, `AudienceTarget`
- **Persistence:** `ifx_distribution_jobs`
- **Validation:** Frequency caps, quiet hours, opt-in consent verification.
- **Failure Mode:** Job marked `SUPPRESSED` with reason.
- **Retry Behavior:** None (policy rejections are final).
- **Human Intervention:** None.
- **External Side Effect:** None.

### 8. DISTRIBUTION → HUMAN APPROVAL
- **Module:** `ifx-os/engine/operations/approvalEngine.ts`
- **Contract:** `ApprovalRequest`, `ApprovalDecision`
- **Persistence:** `ifx_distribution_audit`
- **Validation:** Requires valid operator session, lineage verification, hash matching.
- **Failure Mode:** Left in `PENDING_REVIEW` queue.
- **Retry Behavior:** Indefinite wait until human action or expiry.
- **Human Intervention:** REQUIRED (Admin clicks Approve/Reject in Operations Command Center).
- **External Side Effect:** None.

### 9. HUMAN APPROVAL → LIVE GATE
- **Module:** `ifx-os/engine/distribution/safety/distributionSafetyGuard.ts`
- **Contract:** `SafetyContext`
- **Persistence:** None.
- **Validation:** `assertDispatchAllowed()` checks system mode (`SHADOW` vs `LIVE`) and global kill switch.
- **Failure Mode:** Throws `SafetyViolationError`.
- **Retry Behavior:** None.
- **Human Intervention:** None.
- **External Side Effect:** None.

### 10. LIVE GATE → EXTERNAL CHANNEL
- **Module:** `ifx-os/engine/distribution/providers/*`
- **Contract:** `ProviderDispatchResult`
- **Persistence:** `ifx_distribution_attempts`
- **Validation:** Provider API constraints.
- **Failure Mode:** Network error, rate limit hit.
- **Retry Behavior:** Exponential backoff if 429 or 5xx.
- **Human Intervention:** None.
- **External Side Effect:** Real message delivered to Telegram/WhatsApp.

---

## 🛑 CURRENT TERMINATION POINT

The pipeline is currently **hard-locked** at Step 9.

**LIVE GATE ↓ BLOCKED BY SHADOW MODE**

Any approved distribution job attempting to pass the Live Gate will execute entirely in memory via the `ShadowProvider` simulation, write a `SHADOWED` result to the database, and immediately terminate without issuing an external network request.
