# IFXTrades Project Infinity V6 — Execution Status

**Last Updated:** 2026-12-20  
**Branch:** `fix/p0-sign-in-routing` (base `main@d620a212`, P0 commit `be4516a0`, local uncommitted V6/OAuth/PR #52 increments)  
**Target:** `piyushmal13/kandhogaya` (`www.ifxtrades.com` / `api.ifxtrades.com`)

---

## 1. Verified Completions (Local / Offline)

| Work ID | Scope | Files | Verification | Status |
|---|---|---|---|---|
| P0 Edge & SPA Routing (`A12`/`A13`) | `/sb/*` added to `public/_routes.json`; `/sign-in` & `/signin` redirect to `/login` preserving query/hash/state; `proxyOrigin.ts` forces `private, no-store` and strips `CDN-Cache-Control`, `Cloudflare-CDN-Cache-Control`, `Surrogate-Control`, `Expires` on all `/sb/*`, `/api/auth/*`, and credentialed requests | `public/_routes.json`, `src/App.tsx`, `functions/_shared/proxyOrigin.ts`, `src/routes/authRedirects.test.tsx`, `functions/_shared/proxyOrigin.test.ts` | Committed (`be4516a0`); loopback TCP + headless Chromium smoke passed; Vitest 10/10 passed | VERIFIED_LOCAL (live unverified) |
| P0 OAuth Hardening (`A14`/`A15`) | Enforced required `ifx_oauth_nonce` cookie, strict `email_verified === true`, tightened `ALLOWED_ORIGIN_PATTERNS` to `ifxtrades.pages.dev` (removed wildcard `*.pages.dev`), and fail-closed in production when no persistent state secret is set | `server-api/controllers/GoogleOAuthController.ts`, `server-api/controllers/GoogleOAuthController.test.ts` | Vitest 4/4 passed | VERIFIED_LOCAL |
| PR #52 Repair (`f5363563`) | Integrated `scripts/research/*.node.test.mjs` into `package.json` (`test:research` + `test`) and added Vitest coverage for `src/lib/research/csv.ts` & `backtest.ts` | `package.json`, `src/lib/research/csv.ts`, `src/lib/research/backtest.ts`, `scripts/research/*.node.test.mjs`, `src/lib/research/research.test.ts` | `npm run test:research` 31/31 passed; Vitest `research.test.ts` 2/2 passed | VERIFIED_LOCAL |
| Phase B Contract & Policy (`B06`/`B07`) | Advisory capability contract + fail-closed `GET /api/v1/research/capabilities` with `authenticate` on both `server.ts` and `api/_index.ts`, `Cache-Control: private, no-store`, and spoofed geo/query rejection | `shared/contracts/research/capabilities.ts`, `server-api/research/capabilities.ts`, `server-api/research/capabilities.test.ts`, `server.ts`, `api/_index.ts` | Vitest 6/6 passed; `npm run verify:api-parity` 289/289 passed | VERIFIED_LOCAL |
| Phase B/C Isolated Research Studio (`B10`/`C18`) | Strictly default-disabled (`research_studio: false` in `useFlags.ts`) `/algorithms/studio` workspace for historical CSV backtesting, deterministic next-open fills, fees, slippage, in-sample/held-out split, SVG equity curve, drawdown, and assumptions | `src/hooks/useFlags.ts`, `src/features/research/ResearchStudio.tsx`, `src/pages/ResearchStudio.tsx`, `src/pages/ResearchStudio.test.tsx`, `src/App.tsx` | Vitest 2/2 passed | VERIFIED_LOCAL |

---

## 2. Audit Findings & Blockers Requiring Owner / Live Access

1. **Live P0 & Deployment Verification (G0/G1):**
   - `wrangler` and `gh` CLI are not installed locally; Cloudflare Pages `_routes.json` manifest deployment, Render `api.ifxtrades.com` health/secrets, and authenticated Supabase test-account sign-in remain **unverified in production**.
2. **Database & Security Audit Findings (`supabase/migrations/` & `server-api/utils/crmAccess.ts`):**
   - **CRITICAL:** `supabase/migrations/20261124_sovereign_quant_journal.sql:73-91` (`get_trader_quant_edge`) and `20261204_wave1_commerce_and_telemetry.sql:51-125` (`redeem_crm_coupon`) are `SECURITY DEFINER` RPCs without `REVOKE EXECUTE FROM anon, authenticated` / `auth.uid() IS NOT NULL` checks.
   - **CRITICAL:** `supabase/migrations/20261023_core_identity_crm.sql:24-28` allows authenticated users to `UPDATE` `public.users` without restricting `role` column updates.
   - **HIGH:** `server-api/utils/crmAccess.ts:8,16-19` contains a hardcoded `CANONICAL_BOSS_EMAIL` alongside `getOwnerEmail()`; `src/hooks/useFlags.ts:43-76` defaults `admin_panel: true` and commercial modules to `true` on fallback.
   - **Instruction Hierarchy:** `AGENTS.md` conflicts with `.antigravity/rules.md` (`/journal` vs `/tradebook`, Dual Obsidian/Pearl vs Obsidian-only, city hubs) and `CLAUDE.md` (`TRUTHPACK-FIRST`).
3. **Runtime Blocker Note:**
   - `server.ts:774` executes `startServer()` unconditionally at module load; therefore `api/_index.ts` is tested with real Express `app` HTTP dispatch, while `server.ts` is verified via `npm run verify:api-parity` + route registration assertion + isolated Express router test.

---

## 3. Exact Next Actions (Ordered)

1. **Phase A / Security Hardening (Local, Additive):**
   - Prepare a reversible additive Supabase migration hardening `get_trader_quant_edge`, `redeem_crm_coupon`, and `public.users.role` column update protection (requires owner review before `apply-migrations`).
   - Remove hardcoded `CANONICAL_BOSS_EMAIL` backdoor in `server-api/utils/crmAccess.ts` (use env `CRM_OWNER_EMAIL` only) and add unit tests.
2. **Phase A Live Gates (`A21`–`A23`):**
   - Obtain owner-approved preview/staging access to verify `/sb/*`, `/sign-in`, and Google OAuth end-to-end with a dedicated test account and sanitized trace.
3. **CI Full Suite Verification:**
   - Run full `npm test` (`alt-check` + `test:research` + full `vitest run`) and `npx cross-env NODE_ENV=production vite build && npm run build:render` in clean CI/local environment before opening PRs.
