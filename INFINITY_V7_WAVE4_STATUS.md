# IFXTrades Project Infinity — Wave 4 Status & Handover

- **Prior Verified Baseline:** `b24f073b6c002fa8d8e6d3a808813473a3b71d04` (Wave 3 — all 3 CI workflows green: `50777511329`, `50777511199`, `50777511129`)
- **API Parity:** `292 == 292`

## Wave 4 Shipped Changes

| Feature | Files | Classification |
|---|---|---|
| Removed scripted `GuidedExampleWalkthrough` from `Home.tsx`; replaced with real free-text `LiveStrategyComposer` (multi-turn parsing, single-field edits, undo, `sessionStorage` handoff) | `src/components/home/LiveStrategyComposer.tsx`, `src/pages/Home.tsx`, `LiveStrategyComposer.test.tsx` | `LOCAL PASS` (pending live deploy check) |
| Quarantined legacy unscoped guest trades on login (stopped silent auto-import & invented prices/lots/timestamps) | `src/pages/TradingJournal.tsx` | `LOCAL PASS` |
| Fixed `tradebookCompare` provenance bug (defaults manual summary to `MANUAL_SUMMARY`, reserves `ACTUAL_CUSTOMER_LEDGER` for explicit verified ledger callers) | `src/lib/research/tradebookCompare.ts`, `tradebookCompare.test.ts` | `LOCAL PASS` |
| Wired read-only Tradebook Intelligence panel (worst setup, London vs NY keeping overlap separate, post-loss sizing bias, high-impact event windows) | `src/pages/TradingJournal.tsx` | `LOCAL PASS` |
| Multi-turn `conversationState.ts` (`hourly` + `% stop` support, confirmed-field chips, undo, `sessionStorage` handoff) wired into `StrategyCoach.tsx` | `shared/contracts/research/conversationState.ts`, `src/features/research/StrategyCoach.tsx` | `LOCAL PASS` |
| Searchable 30-indicator verified library drawer (`Indicators (30)`) in `ResearchStudio.tsx` | `src/components/research/IndicatorLibraryDrawer.tsx`, `src/features/research/ResearchStudio.tsx` | `LOCAL PASS` |
| `/developer` MCP Hub page & footer link (loads live `GET /api/mcp`, zero fake connected badges) | `src/pages/Developer.tsx`, `src/App.tsx`, `src/components/layout/Footer.tsx` | `LOCAL PASS` |
| MCP Streamable HTTP `notifications/initialized` returns `202 Accepted` empty body | `server-api/mcp/handler.ts`, `server-api/mcp/handler.test.ts` | `LOCAL PASS` |
| Auditor UI now displays `coverage` counts/%, `redactionsApplied` notice, `ruleId`, `line`, redacted `evidence`, `fix`, and `NOTICE` severity badge | `src/pages/Auditor.tsx` | `LOCAL PASS` |

## Remaining External Gates (`BLOCKED`)
- Hosted Supabase staging RLS `C1`-`C10` verification with synthetic User A / User B / `anon`.
- Live Google Sign-In retest across non-owner Gmail account.
- External third-party MCP desktop client handshake testing (Claude Desktop, ChatGPT, Cursor, Codex).
- Owner live smoke confirming CRM coupon apply/activate on `www.ifxtrades.com` (hotfix shipped in `71c395bb`).
- Manual desktop/mobile screenshot visual review (Chrome DevTools MCP screenshot tool unavailable in this session).
