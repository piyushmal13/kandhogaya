# IFXTrades Data Provenance

Every displayed dataset, metric, chart, and API response must carry one of these explicit classifications:

| Classification | Meaning |
|---|---|
| `LIVE_MARKET` | Real-time authorized feed with timestamp |
| `DELAYED_MARKET` | Delayed feed with explicit delay notice |
| `HISTORICAL_MARKET` | Closed historical bars (e.g., Yahoo Finance via `liveOhlcvService.ts`) |
| `ACTUAL_CUSTOMER_LEDGER` | Authenticated user's persisted Tradebook entries |
| `HISTORICAL_SIMULATION` | Deterministic backtest output (never labeled actual returns) |
| `PAPER_TRADING` | Virtual execution simulator strictly isolated from real accounts |
| `MANUAL_SUMMARY` | User-entered summary values for comparison |
| `SYNTHETIC_DEMO` | Isolated test/QA fixtures only |
| `UNAVAILABLE` | Missing quote/data state — never fabricate a fallback price |

## Enforced Rules
- Incomplete 1h–3h buckets are dropped from historical `4h` aggregation (`liveOhlcvService.ts`).
- Empty `candles: []` responses return `Cache-Control: no-store`.
- Open item (`D-02-02`): Futures/index proxy tickers (`GC=F`, `SI=F`, `CL=F`, `^IXIC`, `BTCUSDT`) require owner decision on explicit proxy badge/labeling.
- Open item (`D-06-04` partial): Never divide `EURJPY` pip value by `EURJPY` itself; only use `USDJPY` or `EURJPY / EURUSD`.
