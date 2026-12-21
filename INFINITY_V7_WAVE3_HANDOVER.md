# IFXTrades Project Infinity V7.1 — Wave 3 Handover

- **P0 Coupon Fix Live Commit:** `71c395bbb0cec27a975f370d754b0958048b1e44` (`ERR-MXX3VS59` resolved + Turso `usedCount` sync + `useProStatus` `unlocked` fix).
- **Wave 3 Modules Delivered:**
  - `server-api/services/strategyStaticRules.ts` (secret redaction + line-numbered MQL4/MQL5/Pine/Python rules, wired into `StrategyAuditorController.ts`)
  - `src/lib/journal/tradebookIntelligence.ts` (worst setup, London vs NY keeping overlap separate, post-loss lot escalation, event-window stats)
  - `src/lib/research/indicatorsExtended.ts` (24 zero-lookahead indicators -> **30 verified total**)
  - `shared/contracts/mcp/protocol.ts`, `server-api/mcp/tools.ts`, `server-api/mcp/handler.ts` (`GET/POST /api/mcp`, 7 tools, `292/292` parity)
  - `shared/contracts/research/conversationState.ts` (multi-turn NL strategy state machine)
  - `src/lib/research/strategySpecV2.ts` (SL/TP/trailing/UTC session/daily DD, conservative SL-before-TP)
  - `src/components/home/GuidedExampleWalkthrough.tsx` (lazy-loaded on `Home.tsx`, clearly labeled `Not Live AI`, `prefers-reduced-motion` safe)
- **Next Smallest Executable Milestones:**
  1. Wire `conversationState.ts` and `strategySpecV2.ts` directly into `StrategyCoach.tsx` / `ResearchStudio.tsx` UI controls.
  2. Wire `tradebookIntelligence.ts` panel into `TradingJournal.tsx` (strictly read-only, with sample-size disclosures).
  3. Add `/developer` page documenting `GET/POST /api/mcp` tools and test interoperability with an actual MCP client.
  4. Verify live coupon apply/redeem on `www.ifxtrades.com` and complete staging Supabase RLS `C1`-`C10`.
