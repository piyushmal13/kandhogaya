# IFXTrades Infinity OS — Active Handover

## Exact Current Checkpoint
- **Active Branch:** `qa/wave5-independent-bdc27116` (worktree: `C:\Users\Piyush\kandhogaya-qa-wave5`)
- **Latest Remote CI-Verified Candidate:** `48742dea9246dc4dfc6dce9c9ba69af7d445c55d` (GitHub Actions Run **`51153141961`** / Job `157978658840` — `completed success`)
- **Baseline `origin/main` (untouched):** `bdc271160bf9d8e72549492cc62572ab88a0e3b8` (`LIVE_VERIFIED`)
- **Upstream Draft PR `#68`:** `wave5/ifxtrades-reliability` @ `030c7483c2caacfb5245699868687c5a36358931`
- **Superseded PR `#67`:** `fix/wave41-reviewed-history` @ `e1902ffe` (do NOT merge wholesale)
- **Open Consolidated PR Link (1-click compare):** https://github.com/piyushmal13/kandhogaya/compare/main...qa/wave5-independent-bdc27116?expand=1

## Universal Resume Sequence
1. Read `AGENTS.md` and `docs/engineering/RELEASE_STATE.json`.
2. Run `git fetch origin --prune` and check `origin/main` vs active branch.
3. Read `docs/engineering/TASK_REGISTRY.json` and `DEFECT_REGISTRY.json`.
4. Read `docs/engineering/VERIFICATION_LEDGER.json` before re-running unchanged suites.
5. Run `npm run verify:governance` before and after edits.
6. Resume the highest-priority unblocked task without restarting completed work.

## Verified External Infrastructure Gaps / Exact Missing Access
1. **GitHub PR Creation (`chrome-devtools` MCP):** `new_page`, `navigate_page`, `take_snapshot`, `take_screenshot`, and `evaluate_script` are disabled on `chrome-devtools`; `gh` CLI is not installed and no GitHub MCP server is connected -> open consolidated PR manually via `https://github.com/piyushmal13/kandhogaya/compare/main...qa/wave5-independent-bdc27116?expand=1` and supersede/close PR `#67` + PR `#68`.
2. **Render MCP:** `list_workspaces` returned `unauthorized` (no Render workspace token authorized in this session) -> sign into Render MCP or inspect Render Dashboard to confirm backend deploy & run `supabase/migrations/20261223_site_settings_and_dispatch_claims.sql`.
3. **Isolated Staging Supabase (`C1`–`C10`):** No `supabase` CLI installed and local `.env` points to live Supabase (must NOT run destructive C1–C10 mutations on prod) -> supply isolated staging Supabase credentials to execute `docs/STAGING_RLS_VERIFICATION_PLAN.md` and verify `ifx_distribution_control_state (id=1)`.
4. **Live Auth / AI / External Desktop MCP Clients:** Non-owner live Google OAuth retest, live authenticated `Ask IFX AI` LLM response, and Claude/ChatGPT/Cursor/Codex desktop MCP handshakes require interactive live sign-in + external client host.

## Work Completed in Current Session
- Preserved all 13 QA fixes (`397d7de3`) + PR `#68` (`030c7483`) + `origin/main` (`bdc27116`).
- Fixed & locally verified `D-06-01` (in-memory purge of trades/accounts/alerts/drafts + versioned `ifx_tb_v2:<scope>:<slot>` storage isolation + `AuthContext` monotonic `profileFetchSeqRef` + `SIGNED_OUT` `isFetchingRef` reset + cross-tab epoch sync + lossless quarantine), `D-06-02` (account-switch epoch guard).
- Fixed & locally verified `D-02-01` (complete-only 4h bars), `D-02-02` (canonical `GC=F`/`SI=F`/`CL=F` futures & proxy provenance contract + live Yahoo Finance verification on `EURUSD`, `GBPUSD`, `XAUUSD`, `GC=F`, `WTI`), `D-02-03` (empty candle `no-store`).
- Fixed & locally verified `D-03-02`/`D-03-05` (`StrategyCoach.tsx` abort on revision/undo + `429 Retry-After`) and `D-06-04` (`calculatorSpecs.ts`/`CalculatorsHub.tsx` typed `Rate unavailable` across `lot`, `pip`, `margin`, `rr`, and `atr` tabs, `EURJPY` EURUSD margin, USD/EUR/JPY/CAD oracles).
- Reopened & hardened `D-08-05-DB-KILLSWITCH`: `checkBroadcastKillSwitch()` fails closed in production on DB timeout/missing row/permission error/malformed state; `socialDispatchClaimService.ts` + `20261223_site_settings_and_dispatch_claims.sql` enforce atomic DB claim ownership and no-retry guard on `unknown`; wired into BOTH `ensureDailyLinkedInCompanyDigest` AND `executeTelegramTeamCycle`/`cronAutoBroadcast` + `D-08-04` (`linkedin_sent` dedup).
- Fixed & locally verified `D-09-02` (MCP `Origin` `403`), `ifx.run_backtest` full JSON schema (`tools.ts`), `Developer.tsx` nested `<main>` removal, truthful maintenance copy on `About.tsx`/`Footer.tsx`, and `.github/workflows/ci.yml` (`qa/**` + `workflow_dispatch`).
- Fixed & locally verified `ResearchStudio.tsx` customer UX (`Production 1`): tucked optional CSV editor, fee/slippage/holdout cost inputs, and opt-in `Chart engine` selector inside collapsed `Advanced settings` drawer (`7/7` `ResearchStudio.test.tsx` PASS), added reproducible `Run manifest` summary line on every backtest report, and reordered `.github/workflows/deploy-cloudflare-pages.yml` so `CF_PAGES_DEPLOY_HOOK` runs before `indexing:indexnow`.
- Made permanent `docs/engineering/` control plane executable via `scripts/verify-engineering-governance.mjs` + `npm run verify:governance` in `.github/workflows/ci.yml`.

## Remaining External Gates (Requires Infrastructure / Owner Action)
- Confirm production/staging Supabase `ifx_distribution_control_state` (`id=1`, `global_kill_switch=false`, `frozen=false`) is seeded BEFORE enabling unattended production LinkedIn publishing (fail-closed lock will otherwise pause safely).
- Open/merge PR from `qa/wave5-independent-bdc27116` and confirm remote CI green.
- Hosted Supabase staging RLS `C1`-`C10` (`docs/STAGING_RLS_VERIFICATION_PLAN.md`)
- Non-owner live Google Sign-In OAuth retest
- Authenticated live `Ask IFX AI` inference verification
- External MCP desktop client handshakes (Claude/ChatGPT/Cursor/Codex)
- Cosmetic: `DESK CONCIERGE` pill overlap on `1440x900-journal.png` bottom-right when scrolled.

## Last Verification Commands (at `b01a9f86`)
- `npm test` -> `31/31` node:test + `147/147` Vitest files / `789/789` tests PASS
- `npm run lint` -> exit `0`
- `npm run verify:api-parity` -> PASS
- `vite build` + `embed-html-shell` + `verify-dist-assets` + `build:render` + `build:api` -> PASS
- Loopback HTTP MCP smoke + 5-viewport Playwright E2E -> PASS
