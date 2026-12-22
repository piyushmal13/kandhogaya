# IFXTrades Unified Product Graph

Machine-readable integration schemas live in `docs/engineering/FEATURE_CONTRACTS.json`.

```mermaid
flowchart LR
  Auth["Auth / Identity"] --> Tradebook["Tradebook Pro"]
  Market["Market Data (liveOhlcvService)"] --> Studio["Algo Studio / Charts"]
  Composer["Home LiveStrategyComposer"] --> Coach["StrategyCoach"]
  Coach --> SpecV2["Spec V2 Engine"]
  Market --> SpecV2
  SpecV2 --> Paper["Paper Trading"]
  SpecV2 --> Compare["Tradebook Diff"]
  Tradebook --> Compare
  Auditor["Risk Auditor (Static Rules)"] --> MCP["IFX MCP (/api/mcp)"]
  Cal["Economic Calendar"] --> Tradebook
  Cal --> Studio
  News["Macro Wire / News"] --> Li["LinkedIn Company Publishing"]
```

## Non-Negotiable Separation Boundaries
- Never mix `ACTUAL_CUSTOMER_LEDGER`, `HISTORICAL_SIMULATION`, `PAPER_TRADING`, and `MANUAL_SUMMARY`.
- Never assign legacy unscoped guest trades to an authenticated user automatically (`guestDraftQuarantine.ts`).
- Never connect modules via implicit global state when a typed contract exists in `shared/contracts/` or `src/lib/`.
