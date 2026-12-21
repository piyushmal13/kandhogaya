# IFXTrades Wave 4.1 — Production Correctness Hotfix

- **Prior Baseline:** `ff47efa59d90c619a51e6525f9a5aac2cd114a8d`
- **Fixed Defects (Reproduced by Owner on Live Production):**
  1. **Tradebook Lossless Idempotent Quarantine (`src/lib/journal/guestDraftQuarantine.ts`, `src/pages/TradingJournal.tsx`):**
     - Eliminated data-loss risk where pre-existing `ifx_tradebook_quarantined_drafts_v1` caused new `ifx_tradebook_local_trades_v1` drafts to be removed without being saved.
     - V2 envelope preserves all prior batches, upgrades V1 envelopes losslessly, deduplicates exact row fingerprints, preserves malformed existing/incoming payloads verbatim in `corruptBackups`, verifies exact read-back persistence before removing source, and preserves source untouched on `QuotaExceededError`.
     - Verified with `guestDraftQuarantine.test.ts` (`4/4`).
  2. **Canonical Strategy Handoff & Spec V2 Execution (`conversationState.ts`, `LiveStrategyComposer.tsx`, `StrategyCoach.tsx`, `strategySpecV2.ts`, `ResearchStudio.tsx`):**
     - Exact prompt `"On GBPUSD hourly, go long when EMA 9 crosses above EMA 21. Use a 1.5% stop. Exit on the opposite cross."` now transfers canonical structured state (`GBPUSD`, `1h`, `EMA 9 / EMA 21`, `1.5% SL`, `exitOnOppositeCross: true`) via `sessionStorage` (no prompts in URLs/analytics).
     - `ResearchStudio.tsx` reads handoff **before** initial fetch so the VERY FIRST request is `?symbol=GBPUSD&tf=1h&limit=240` (never `EURUSD 1d`).
     - Added dataset-vs-strategy mismatch guard blocking simulation if loaded history differs from selected market/timeframe.
     - Wired `runStrategySpecV2AsBacktestResult` with real `equityCurve`, `quantity`, `fees`, `openPosition`, and `exitBreakdown`.
     - Single-field revision (`"Change only the fast EMA to 12"`) preserves `GBPUSD`, `1h`, `EMA 21`, and `SL 1.5%`.
  3. **Authenticated IFX AI Gateway on Homepage Composer (`LiveStrategyComposer.tsx`):**
     - Added opt-in `"Ask IFX AI"` button calling `POST /api/ai/strategy-draft` with Supabase Bearer token, abort + sequence guard, explicit `MODEL_ASSISTED` vs deterministic local labeling, and graceful signed-out/unavailable fallback.
- **Playwright Multi-Viewport E2E (Fresh Local `dist/` with Synthetic Candle Stub):**
  - `desktop-1440x900`: `firstCandleRequest=?symbol=GBPUSD&tf=1h&limit=240`, `marketVal=GBPUSD`, `tfVal=1h`, `hasRevised=true`, `canvasCount=28`, `overflow=0px`, `pageErrors=[]`.
  - `mobile-390x844`: identical pass, `overflow=0px`, `pageErrors=[]`.
  - `narrow-360x800`: identical pass, `overflow=0px`, `pageErrors=[]`.
  - Visual PNG review confirmed clean Pearl theme contrast, aligned fields, candlesticks, and responsive mobile bottom nav.
- **Remaining External Gates:**
  - Live signed-in Google OAuth retest on non-owner Gmail account.
  - Isolated Supabase staging RLS `C1`-`C10`.
  - External MCP desktop client handshakes (Claude/ChatGPT/Cursor/Codex).
