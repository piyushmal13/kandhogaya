# IFXTrades Independent QA & Repair Evidence Index (Wave 5)

- **Baseline `B` (`origin/main`):** `bdc271160bf9d8e72549492cc62572ab88a0e3b8` (Wave 4.1 — all 3 workflows green: `50784773966`, `50784773734`, `50784773951`)
- **Incoming Wave 5 Candidate `C` (Draft PR `#68`, `wave5/ifxtrades-reliability`):** `030c7483c2caacfb5245699868687c5a36358931` (`2/2` PR CI workflows green: `50974517052`, `50974517057`)
- **Overlapping Superseded PR `#67` (`fix/wave41-reviewed-history`):** `e1902ffe4c6a66ce328320f788afd61c29acc378` (merge-base `ff47efa5` — do NOT merge wholesale)
- **QA Worktree & Branch (`I` = `C` + QA fixes):** `C:\Users\Piyush\kandhogaya-qa-wave5` on `qa/wave5-independent-bdc27116`

## Actual Specialist Subagents Used (4 concurrent read-only auditors)
1. `bd7b585c-107b-4b5d-8877-4dd41591de57` — Agents 02 & 03 (Market Data, Chart Recovery & IFX AI Continuity)
2. `201d9191-8da3-4a96-bba0-e5d6be1e4829` — Agent 04 (Independent Quant Oracle Audit)
3. `934e7018-b89e-4e6c-ba87-ed3ed208bd7a` — Agents 06 & 07 (Calculators, Tradebook & Calendar)
4. `1eeab2c7-2b0c-457d-9544-2b945977fc5d` — Agents 08 & 09 (Community, LinkedIn Crons, MCP & Risk Auditor)

## Fixed Defects on `qa/wave5-independent-bdc27116` (Zero Overlap with `C` except tiny Spec V2 bounds guard)

| ID | Sev | Area | Fix Summary | Status |
|---|---|---|---|---|
| **D-04-07** | P1 | `src/lib/research/paperTrading.ts` | Include buy-side fee in `avgEntryPrice` cost basis so `realizedPnl === cashDelta` (`-198.02` vs prior `-99.01` at 100 bps) | `FIXTURE PASS` |
| **D-04-08** | P1 | `src/lib/research/paperTrading.ts` | Fill marketable gap-open pending `SELL` limits before intrabar SL/TP; clear `stopLoss`/`takeProfit` on full close | `FIXTURE PASS` |
| **D-04-11** | P2 | `src/lib/research/paperTrading.ts` | Derive monotonic limit IDs from max existing numeric ID instead of array length | `FIXTURE PASS` |
| **D-04-C4** | P1 | `src/lib/research/strategySpecV2.ts` | Validate `stopLossPct`, `takeProfitPct`, `trailingStopPct`, `maxDailyLossPct` are finite in `(0, 100)` | `FIXTURE PASS` |
| **D-06-03** | P1 | `src/lib/journal/tradebookIntelligence.ts` | Fix inverted MT5 commission sign (`pnl + commission + swap`, matching `forexMath.ts` / `tradebookDiagnostics.ts`) | `FIXTURE PASS` |
| **D-07-01** | P1 | `src/lib/journal/tradebookIntelligence.ts` | Require valid 3-letter currency (`/^[A-Z]{3}$/`) when matching high-impact event windows | `FIXTURE PASS` |
| **D-06-05** | P1 | `src/lib/research/tradebookCompare.ts` | Guard `totalFeesDelta` with `diffNullable` so non-finite fees return `null` | `FIXTURE PASS` |
| **D-06-08** | P2 | `src/lib/journal/guestDraftQuarantine.ts` | Deduplicate `corruptBackups` by raw payload across interrupted retries | `FIXTURE PASS` |
| **D-07-03** | P1 | `src/lib/research/calendarEvents.ts` | Reject non-finite `releaseTime`, `publishedAt`, `availableAt`, `revisedAt` (`NaN > maxTime` bug) | `FIXTURE PASS` |
| **D-09-05** | P1 | `server-api/services/strategyStaticRules.ts` | Strip `/* */` block comments; stop false positives on benign `atrMultiplier`/`atr * 2;`; catch `OrderSend(..., 0, 0);` without trailing comma | `FIXTURE PASS` |
| **D-09-06** | P1 | `server-api/services/strategyStaticRules.ts` | Mask `AKIA`, `sk-`/`sk_`/`gsk_`, `AIza`, `ghp_`/`gho_`, JWT `eyJ...`, PEM keys, DB URL creds, unquoted secret assignments | `FIXTURE PASS` |
| **D-09-07** | P1 | `server-api/controllers/StrategyAuditorController.ts` | Reject `>200,000` char source payloads with HTTP `413`; remove raw `err.message` leak in `500`; remove dead unsafe `callGroqAudit`/`runStaticAudit` | `FIXTURE PASS` |
| **D-09-01/03** | P1/P2 | `server-api/mcp/handler.ts` | Return `202` for id-less `ping` notifications; reject non-object/array `params`/`arguments` with HTTP `400` / `-32602` | `FIXTURE PASS` |
| **D-06-01 (mem) / D-06-02** | P0/P1 | `src/pages/TradingJournal.tsx` | Purge sensitive in-memory React state on `app:logout` or `user?.id` transition (preserving `ifx_tradebook_quarantined_drafts_v1`); add monotonic `accountSwitchSeqRef` + `activeUserIdRef` guard in `handleSelectAccount` | `FIXTURE PASS` |
| **D-02-01** | P1 | `server-api/services/liveOhlcvService.ts` | Export `aggregateTo4h` with distinct UTC hour tracking; drop partial 1h–3h buckets so incomplete intervals are never emitted as closed 4h history | `FIXTURE PASS` |
| **D-02-03** | P1 | `server-api/controllers/IntelligenceController.ts` | Set `Cache-Control: no-store` on empty `candles: []` responses while preserving `public, max-age=30, s-maxage=60` on non-empty bars | `FIXTURE PASS` |
| **D-08-04** | P1 | `server-api/services/socialMemoryService.ts` | Include `linkedin_sent` inside `isDuplicateSocialHeadline` so LinkedIn-only posts are deduplicated accurately | `FIXTURE PASS` |
| **D-09-02** | P1 | `server-api/mcp/handler.ts` | Enforce `isAllowedMcpOrigin` allowlist on browser `Origin` headers (`403` on disallowed origins; allow absent `Origin` for CLI/desktop MCP clients) | `FIXTURE PASS` |

## Defects Verified Fixed by Candidate `C` (`030c7483`, PR `#68`)
- `D-04-01`, `D-04-02`, `D-04-03`, `D-04-06`, `D-04-09`, `D-04-10`: `strategySpecV2.ts` ordered fills, entry-bar SL, open-peak trailing stop, prior-day daily guard, `openPosition: false` (`11/11` tests pass).
- `D-08-01..03`: Community placed in honest maintenance mode (`Community.test.tsx` pass).
- `0bb5e4ca`: Missing `/api/*` and `/assets/*` return `404` (`assets.test.ts` `4/4` pass).
- `dfcd3ba3`: `calculateLotSize` loss-budget enforcement (`forexMath.test.ts` `5/5` pass).
- `2da4369f`: LinkedIn delivery diagnostics (`linkedinDeliveryDiagnostics.test.ts` `17/17` pass).

## V8 Integrated Verification Evidence (Local on `qa/wave5-independent-bdc27116`)
- `npm test`: `alt-check` pass, `31/31` native Node research tests pass, **`147/147` Vitest files / `789/789` tests pass** (`75.81s`).
- `npm run lint` (`tsc --noEmit`): exit `0`.
- `npm run verify:api-parity`: identical method/path pairs confirmed across both entrypoints.
- Safe offline builds (no prebuild generators): `vite build`, `embed-html-shell.mjs` (`14034` bytes), `verify-dist-assets.mjs` (`8` assets parity OK), `build:render` (`dist/server.js 2.0mb`), `build:api` (`api/index.js 2.0mb`).
- Loopback HTTP MCP handshake (`scratch/mcp-http-smoke.ts`): `GET /api/mcp` `200` (`7` tools), `initialize` `200` (`2025-03-26`), `notifications/initialized` `202` (empty body), `tools/call ifx.list_indicators` (`30`), disallowed `Origin: https://evil.example` -> `403`, allowed `Origin: https://www.ifxtrades.com` -> `200`.
- Playwright 5-viewport E2E (`360×800`, `390×844`, `768×1024`, `1280×720`, `1440×900` against fresh `dist/`): all 5 sent first candle fetch `?symbol=GBPUSD&tf=1h&limit=240`, kept `GBPUSD` + `1h`, passed EMA 9→12 single-field revision, rendered `28` canvases, `0px` horizontal overflow on Home/Studio/Journal/Community, `0` `pageerror`s. Visual screenshots reviewed (`1440x900-studio.png`, `390x844-studio.png`, `1440x900-journal.png`, `390x844-journal.png`).

## Remaining Unfixed Defects / External Gates
- **D-06-01 (persistent storage) [P0]** Unscoped `localStorage` keys across shared-device logins (`ifx_tradebook_*`) — requires owner decision on user-scoped key migration so existing single-user browser drafts remain recoverable.
- **D-06-04 [P1]** `CalculatorsHub.tsx` / `calculatorSpecs.ts` `EURJPY` margin/pip USD conversion when live quotes are absent.
- **D-02-02 [P1]** `liveOhlcvService.ts` futures-vs-spot proxy labeling (`GC=F`/`SI=F`/`CL=F`/`^IXIC`/`BTCUSDT`).
- **D-03-01..05 [P1]** `StrategyCoach.tsx` / `ResearchStudio.tsx` `applyRevision` original textarea text remains unchanged (chips & Spec V2 card update cleanly), Undo abort, `429`/`Retry-After` UI handling.
- **D-08-05..08 [P1/P2]** `BroadcastController.ts` DB-level kill-switch unification (env kill switches `BROADCAST_AUTO_LIVE`/`BROADCAST_KILL_SWITCH`/`IFX_GLOBAL_KILL_SWITCH` are already checked at line 3016), concurrent double-post race, timeout-after-acceptance reconciliation, `run-autonomous-crons.ts --strict`.
- **D-09-02 (auth note)** `POST /api/mcp` `Origin` allowlist is enforced; `authenticate` middleware wiring remains required before adding any non-public authenticated MCP tools.
- **Cosmetic note:** On `1440x900-journal.png`, floating `DESK CONCIERGE` pill overlaps `Custom $` button near bottom-right when scrolled.
- **External `BLOCKED`:** Hosted Supabase staging RLS `C1`-`C10`, non-owner live Google Sign-In retest, authenticated live `Ask IFX AI` model response, third-party MCP desktop client handshakes (Claude/ChatGPT/Cursor/Codex), live LinkedIn post delivery confirmation.

## Exact Resume Command
```powershell
git -C "C:\Users\Piyush\kandhogaya-qa-wave5" status
```
