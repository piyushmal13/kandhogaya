# IFXTrades Architecture

- **Frontend:** React + Vite + TypeScript deployed on Cloudflare Pages (`public/_routes.json` routes `/api/*`, `/sb/*`, `/assets/*` safely so missing static assets return `404` instead of SPA HTML).
- **Backend Parity:** Express server (`server.ts` -> `dist/server.js`) and serverless handler (`api/_index.ts` -> `api/index.js`). Every route must pass `npm run verify:api-parity`.
- **HTML Shell Integrity:** Build sequence runs `vite build`, then `scripts/embed-html-shell.mjs` (writes `server-api/generated/distHtmlShell.ts`), then `scripts/verify-dist-assets.mjs` before server/API bundling.
- **Auth & Data:** Supabase Auth + Postgres (RLS staging verification plan in `docs/STAGING_RLS_VERIFICATION_PLAN.md`), Turso/libSQL for supporting operational state, same-origin Google OAuth hardening.
- **Core Modules:**
  - Research Studio & Spec V2: `src/features/research/`, `src/lib/research/strategySpecV2.ts`, `src/lib/research/paperTrading.ts`
  - Tradebook Pro: `src/pages/TradingJournal.tsx`, `src/lib/journal/guestDraftQuarantine.ts`, `src/lib/journal/tradebookIntelligence.ts`
  - Market Data: `server-api/services/liveOhlcvService.ts`, `server-api/controllers/IntelligenceController.ts`
  - Risk Auditor: `server-api/controllers/StrategyAuditorController.ts`, `server-api/services/strategyStaticRules.ts`
  - MCP Bridge: `server-api/mcp/handler.ts` (`GET/POST /api/mcp`, JSON-RPC 2.0 `2025-03-26`, 7 public tools)
  - Publishing & Diagnostics: `server-api/controllers/BroadcastController.ts`, `server-api/services/socialMemoryService.ts`, `server-api/services/linkedinDeliveryDiagnostics.ts`
- **Historical Context:** Existing detailed audits remain in `docs/SystemStatusReport.md`, `docs/engineering/CODEBASE_HEALTH_AUDIT.md`, `THIRD_PARTY_NOTICES.md`.
