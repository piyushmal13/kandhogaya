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

## Defects Verified Fixed by Candidate `C` (`030c7483`, PR `#68`)
- `D-04-01`, `D-04-02`, `D-04-03`, `D-04-06`, `D-04-09`, `D-04-10`: `strategySpecV2.ts` ordered fills, entry-bar SL, open-peak trailing stop, prior-day daily guard, `openPosition: false` (`11/11` tests pass).
- `D-08-01..03`: Community placed in honest maintenance mode (`Community.test.tsx` pass).
- `0bb5e4ca`: Missing `/api/*` and `/assets/*` return `404` (`assets.test.ts` `4/4` pass).
- `dfcd3ba3`: `calculateLotSize` loss-budget enforcement (`forexMath.test.ts` `5/5` pass).
- `2da4369f`: LinkedIn delivery diagnostics (`linkedinDeliveryDiagnostics.test.ts` `17/17` pass).

## Remaining Unfixed Defects / External Gates (For Wave 5 Integration Lead)
- **D-06-01 [P0]** Shared-device `localStorage` & React state bleed across logins in `AuthContext.tsx` / `TradingJournal.tsx` / `AccountProfilesBar.tsx` — requires owner decision on user-scoped key migration so existing single-user browser drafts remain recoverable.
- **D-06-02 [P1]** `TradingJournal.tsx` `handleSelectAccount` stale-request epoch guard.
- **D-06-04 [P1]** `CalculatorsHub.tsx` / `calculatorSpecs.ts` `EURJPY` margin/pip USD conversion when live quotes are absent.
- **D-02-01..04 [P1]** `liveOhlcvService.ts` partial 4h historical bars, futures-vs-spot proxy labeling (`GC=F`/`SI=F`/`CL=F`), cold-cache `candles:[]` with `s-maxage=60`.
- **D-03-01..05 [P0/P1]** `StrategyCoach.tsx` / `ResearchStudio.tsx` stale-result invalidation, `applyRevision` textarea sync, Undo abort, `429`/`Retry-After` UI handling.
- **D-08-04..08 [P1/P2]** `BroadcastController.ts` / `socialMemoryService.ts` concurrent double-post race, `isDuplicateSocialHeadline` ignoring `linkedin_sent`, kill-switch bypass when `BROADCAST_AUTO_LIVE` unset, timeout-after-acceptance reconciliation, `run-autonomous-crons.ts --strict`.
- **D-09-02 [P1]** `POST /api/mcp` explicit `Origin` rejection & `authenticate` middleware wiring when authenticated tools are added.
- **External `BLOCKED`:** Hosted Supabase staging RLS `C1`-`C10`, non-owner live Google Sign-In retest, authenticated live `Ask IFX AI` model response, third-party MCP desktop client handshakes (Claude/ChatGPT/Cursor/Codex).

## Exact Resume Command
```powershell
git -C "C:\Users\Piyush\kandhogaya-qa-wave5" status
```
