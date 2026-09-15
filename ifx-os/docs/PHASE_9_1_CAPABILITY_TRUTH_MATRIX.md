# iFXTrades OS — Phase 9.1 Capability Truth Matrix

This matrix classifies the actual repository implementation state as of Phase 9.1. It overrides any historical roadmap documents or legacy claims.

## Status Definitions
- **IMPLEMENTED**: Code exists, tests pass, deployed, and operating correctly in production/backend.
- **PARTIALLY_IMPLEMENTED**: Core foundation exists but relies on future work for full realization.
- **SHADOW_ONLY**: Implemented but strictly constrained to shadow execution (no external side effects).
- **DOCUMENTATION_ONLY**: Exists only in roadmaps, ADRs, or legacy plans. No code implementation.
- **LEGACY**: Old implementation that is being phased out or is quarantined.
- **DEPRECATED**: Old implementation that is no longer used.
- **NOT_IMPLEMENTED**: No code exists. Planned for a future phase.
- **BLOCKED**: Implementation is halted by a hard gate (e.g., safety policy or business decision).

## Capability Matrix

| Subsystem | Status | Evidence / Location |
| :--- | :--- | :--- |
| **ingestion** | IMPLEMENTED | `ifx-os/engine/ingest/fetcher.ts` |
| **source registry** | IMPLEMENTED | `ifx-os/engine/ingest/registry.ts` |
| **event normalization** | IMPLEMENTED | `ifx-os/engine/ingest/normalize.ts` |
| **event resolution** | IMPLEMENTED | `ifx-os/engine/resolve/resolver.ts` |
| **deduplication** | IMPLEMENTED | `ifx-os/engine/ingest/dedupe.ts` |
| **economics extraction** | IMPLEMENTED | `ifx-os/engine/economics/extractor.ts` |
| **impact scoring** | IMPLEMENTED | `ifx-os/engine/scoring/scoringEngine.ts` |
| **AI research** | IMPLEMENTED | `ifx-os/engine/editorial/editorialCoordinator.ts` |
| **AI quality gates** | IMPLEMENTED | `ifx-os/engine/editorial/qualityGate.ts` |
| **scenario engine** | IMPLEMENTED | `ifx-os/engine/editorial/contextBuilder.ts` |
| **canonical editorial** | IMPLEMENTED | `ifx-os/engine/editorial/index.ts` |
| **channel variants** | IMPLEMENTED | `ifx-os/engine/editorial/variantGenerator.ts` |
| **website read models** | IMPLEMENTED | `ifx-os/website/adapters/websiteAdapter.ts` |
| **real market data** | IMPLEMENTED | `ifx-os/website/market/twelveDataProvider.ts` |
| **Telegram** | SHADOW_ONLY | `ifx-os/engine/distribution/providers/telegramProvider.ts` |
| **WhatsApp** | SHADOW_ONLY | `ifx-os/engine/distribution/providers/whatsAppProvider.ts` |
| **distribution policy** | IMPLEMENTED | `ifx-os/engine/distribution/policy/distributionPolicyEngine.ts` |
| **safety guard** | IMPLEMENTED | `ifx-os/engine/distribution/safety/distributionSafetyGuard.ts` |
| **shadow simulation** | IMPLEMENTED | `ifx-os/engine/distribution/providers/shadowProviders.ts` |
| **audience consent** | IMPLEMENTED | `ifx-os/engine/distribution/policy/distributionPolicyEngine.ts` |
| **human approval** | IMPLEMENTED | `ifx-os/engine/operations/approvalEngine.ts` |
| **Operations Command Center** | IMPLEMENTED | `src/modules/admin/OperationsCommandCenter.tsx` |
| **audit logging** | IMPLEMENTED | `ifx-os/engine/operations/operationsService.ts` |
| **cost accounting** | IMPLEMENTED | `ifx-os/engine/distribution/policy/costGuard.ts` |
| **LinkedIn** | NOT_IMPLEMENTED | Phase 11 roadmap |
| **Instagram** | NOT_IMPLEMENTED | Phase 11 roadmap |
| **email** | NOT_IMPLEMENTED | Phase 11 roadmap |
| **scheduling** | NOT_IMPLEMENTED | Phase 12 roadmap |
| **autonomous orchestration** | PARTIALLY_IMPLEMENTED | `pipelineCoordinator.ts` exists, but live dispatch is locked. |
| **institutional feeds** | DOCUMENTATION_ONLY | Stale Phase 9 naming convention. |
| **order routing** | DOCUMENTATION_ONLY | Stale Phase 9 naming convention. |
| **observability** | NOT_IMPLEMENTED | Phase 12 roadmap |
| **disaster recovery** | NOT_IMPLEMENTED | Phase 13 roadmap |
| **production runbooks** | NOT_IMPLEMENTED | Phase 13 roadmap |
| **final production activation** | BLOCKED | Awaiting Phase 10 / Live Activation Gate. |
