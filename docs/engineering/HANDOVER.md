# IFXTrades Engineering Handover

## Current Branch Checkpoints
- **Integration Candidate (`qa/wave5-independent-bdc27116`):** Reconciles `33fbaff2` (collapsed `Advanced settings` drawer in `ResearchStudio.tsx`, reproducible run manifest, Cloudflare Pages hook ordering) plus the production dependency audit remediation (`src/lib/htmlExtract.ts` replacing `cheerio`, `es-toolkit` updated to `1.54.0`).
- **Base `origin/main`:** `bdc271160bf9d8e72549492cc62572ab88a0e3b8` (`LIVE_VERIFIED`).
- **Prior Remote CI Green on Candidate Line:** Run `51153141961` (`48742dea`) passed; Run `51163384626` (`33fbaff2`) failed only at `npm audit --omit=dev --audit-level=high`, which this patch resolves locally (`0` high, `0` critical).
- **Separate Feature Branch (`PR #69` / `wave6/academy-global-market` @ `660f78b7`):** Remote CI runs `51157194647` and `51157194738` passed; local dual-theme Playwright (`360/390/768/1440` Pearl/Obsidian) and HTTP loopback (`401/400/403/409/422/200` + `IFX-GM-*` certificate + CRM split) passed. Do not merge `PR #69` until isolated Render/Supabase staging and two hosted learner accounts are verified.
- **Draft PR `#68` (`030c7483`) and PR `#67` (`e1902ffe`):** Superseded by `qa/wave5-independent-bdc27116`; compare/open PR at `https://github.com/piyushmal13/kandhogaya/compare/main...qa/wave5-independent-bdc27116?expand=1`.

## Verified Results on Current Candidate
- `npm audit --omit=dev --audit-level=high`: pass (`0` high, `0` critical; `8` low/moderate).
- `npm run lint`: pass (`tsc --noEmit` exit `0`).
- `npm test`: `alt-check` pass, `31/31` `node:test`, `150/150` Vitest files (`800/800` tests) pass.
- `npm run verify:api-parity`: pass (`292` local / `292` serverless).
- `npm run verify:governance`: pass.
- `vite build`, `embed-html-shell.mjs`, `verify-dist-assets.mjs`, `build:render`, `build:api`: pass (`8` assets verified, `dist/server.js` `2.1mb`, `api/index.js` `2.1mb`).
- Chromium verification on built `dist/`:
  - `studio-top-1440.png` and `studio-top-390.png`: CSV editor, fee/slippage/holdout inputs, and chart engine selector remain collapsed under `Advanced settings` (`advOpen: false`).
  - `pw-v8-qa-wave5.mjs`: `5/5` viewports (`360x800`, `390x844`, `768x1024`, `1280x720`, `1440x900`), `GBPUSD` `1h` `limit=240` handoff, `28` canvases, `0` overflow, `0` page errors.
  - `pw-functional-acceptance.mjs`: Studio backtest -> `EMA 12` revision -> undo to `EMA 9`, `$10,000` lot check (`0.50` lots), honest missing `EURJPY` cross-rates, Community maintenance notice, Auditor tabs interactive.
  - `pw-dual-theme-11routes.mjs`: `74/74` checks pass across Obsidian and Pearl themes (`0` failures).
  - `mcp-http-smoke.ts`: `GET 200` (`7` tools), `initialize 200` (`2025-03-26`), `notifications/initialized 202`, `ifx.list_indicators` (`30`), evil `Origin` `403`, `ifxtrades.com` `Origin` `200`.

## Remaining External Gates (Unblocked Only With Credentials / Owner Action)
1. **Remote PR & CI Check:** Confirm the pushed commit passes `IFX Trades CI/CD Pipeline` on GitHub and open the consolidation PR from `qa/wave5-independent-bdc27116` (close/supersede `#67` and `#68`). (`gh` CLI is not installed locally and GitHub OAuth plugin is absent.)
2. **Render & Hosted Staging (`PR #69` + Backend Deploy):** Render MCP returns `unauthorized` for workspace `tea-d6f4nd08tnhs73chm6o0`; no Render API token or CLI is available in session.
3. **Isolated Staging Supabase (`C1`–`C10` + `PR #69` Two-Account Flow):** Local `.env` (`APP_URL="http://localhost:3000"`) does not provide isolated non-production staging Supabase credentials, and `supabase` CLI is absent. Seed `ifx_distribution_control_state` (`id=1`, `global_kill_switch=false`, `frozen=false`) and run `docs/STAGING_RLS_VERIFICATION_PLAN.md` plus Account A/B Academy certification checks on isolated staging before production promotion.
4. **Live Browser / External Client Checks:** Non-owner live Google OAuth sign-in, authenticated live `Ask IFX AI` LLM completion, and Claude/ChatGPT/Cursor/Codex desktop MCP handshakes require live session login or those desktop clients.
