# IFXTrades Project Infinity V6 — Engineering Handover

- **Current Objective:** Complete P0 security/auth remediation (`P0-A`–`P0-D`), PR #52 CI integration, and Phase B/C default-disabled Research Studio foundation, then prepare clean PR checkpoints.
- **Current Branch & Base:** `fix/p0-sign-in-routing` (base `main@d620a212`, P0 commit `be4516a0`, plus local uncommitted increments).
- **Verified Local Work:**
  - P0-A (`be4516a0`): `/sb/*` in `public/_routes.json`, `private, no-store` + header stripping in `functions/_shared/proxyOrigin.ts`, `/sign-in` & `/signin` redirects in `src/App.tsx`.
  - P0-B: `GoogleOAuthController.ts` requires `ifx_oauth_nonce`, strict `email_verified === true`, `ifxtrades.pages.dev` allowlist, fail-closed prod state secret.
  - P0-C: `supabase/migrations/20261220_infinity_v6_p0_security_hardening.sql` (SQL written with `BEFORE INSERT OR UPDATE` role-escalation protection, **not applied**); `docs/STAGING_RLS_VERIFICATION_PLAN.md` created; `server-api/utils/crmAccess.ts` revokes hardcoded `CANONICAL_BOSS_EMAIL` when `CRM_OWNER_EMAIL` is rotated.
  - PR #52 + Research Terminal: `vitest.config.ts` excludes `**/*.node.test.*`; full `npm test` passed (`alt-check`, 31/31 `node:test`, 115/115 Vitest files / 660 tests), `verify:api-parity` (289/289), `npm run lint` (exit 0). Interactive Lightweight Charts 5.3.0 terminal (`ResearchChart.tsx`, `ResearchEquityChart.tsx`, `ResearchStudio.tsx`) wired to 5 strategies (`sma`, `ema`, `momentum_roc`, `mean_reversion_zscore`, `donchian_breakout`), 6 indicators (`indicators.ts`), chronological bar replay (`Space`/`ArrowLeft`/`ArrowRight`), robustness panels (`robustness.ts`), Web Worker `runComparisonJob` with cancellation/stale-job protection, `Sensitivity` parameter grid, read-only `Tradebook Diff`, and `localStorage` prefs persistence; `LUXALGO_FEATURE_PARITY_MATRIX.md` created. Isolated worktree `infinity/v6/vela-eval` (`ca3d90ff`) unified `CommonChartEngineProps` and recorded 1k/10k Chromium benchmarks + `0` Vela advisories while keeping `@luxalgo/vela@0.11.4` strictly behind `research_vela_chart: false`.
- **Blockers & Unverified Gates:**
  - Live Cloudflare Pages `/sb/*`, live Supabase RLS staging test (`20261220_infinity_v6_p0_security_hardening.sql`), `wrangler` CLI, `gh` CLI, and `A21`–`A23` owner release signoff.
- **Prohibited Without Approval:** Production deployment, `git push`, `apply-migrations` on production, package installs, paid service upgrades, or customer data access.
- **Next Smallest Executable Action:**
  1. Run full `npm test` (`alt-check` + `test:research` + full `vitest run`) to verify zero regressions across all 600+ existing tests.
  2. Split or stage clean commits/branches (`infinity/v6/p0-auth`, `infinity/v6/security-rls`, `infinity/v6/research-ci`, `infinity/v6/research-studio`) once owner approves PR creation.
