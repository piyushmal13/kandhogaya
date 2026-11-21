# IFXTrades Architecture Decisions Record (ADR)

## ADR-001: Hybrid Architecture for Forex Economic Calendar
- **Date:** 2026-11-22
- **Context:** Retail Forex traders require real-time actuals, consensus/forecast figures, and countdown timers across G8 currencies. However, free government APIs (FRED, ECB) lack consensus data and non-US/EU indicators, while commercial redistribution of raw financial consensus data requires expensive enterprise licenses ($5,000+/mo).
- **Decision:** Deploy the official, compliant TradingView Economic Calendar embed widget styled in our `#06080D` obsidian theme for the interactive multi-currency calendar view. In parallel, ingest official central bank announcement dates (FOMC, ECB, BoE, BoJ) into Supabase for background calendar alerts.
- **Consequences:** Eliminates legal liability and data licensing costs while providing users with comprehensive, real-time macro event intelligence.

## ADR-002: Deterministic Financial Calculation Engine vs. AI
- **Date:** 2026-11-22
- **Context:** P&L, Win Rate, Profit Factor, Expectancy, and Maximum Drawdown are mission-critical financial figures. LLMs frequently hallucinate or produce non-reproducible arithmetic.
- **Decision:** Strictly isolate all financial mathematics in a pure, deterministic TypeScript library (`src/lib/forexMath.ts`). AI models are used only for qualitative post-trade behavioral coaching, reading strictly from verified deterministic metrics.
- **Consequences:** 100% mathematical accuracy, zero financial calculation hallucinations, and complete auditability.

## ADR-003: Client-Side DOM Parsing for MT4/MT5 Statements
- **Date:** 2026-11-22
- **Context:** Traders upload proprietary `.htm` / `.html` and `.csv` statement exports containing sensitive account numbers and server details.
- **Decision:** Parse statements completely in client-side browser memory via `DOMParser`. Strip investor passwords and broker account IDs before transmitting normalized trade rows to Supabase.
- **Consequences:** Maximum privacy, zero raw file storage on servers, and reduced serverless processing overhead.
