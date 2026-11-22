# iFXTrades OS — Market Data Provider Evaluation
**Document**: `/ifx-os/docs/MARKET_DATA_PROVIDER_EVALUATION.md`  
**Phase**: Phase 7 — Website Intelligence Integration & Real Data Experience  
**Timestamp**: 2026-09-15T11:20:00Z  
**Status**: Authoritative Provider Evaluation & Public Display Compliance  

---

## 1. Executive Summary & Policy

Under Phase 7 Directive #1 and #2, **no simulated or synthetic market behavior may remain on the iFXTrades website**:
- Zero `Math.random()` price jitter.
- Zero synthetic percentages or randomized price ticks.
- Zero fabricated order fills or execution latency values.
- All market prices must originate from a configured, real, authoritative market data provider.
- Every quote displayed publicly must specify its truthful state:
  ```text
  LIVE
  DELAYED
  LAST_KNOWN
  UNAVAILABLE
  ```
- If a feed fails or is unavailable, the UI must display `"Data temporarily unavailable"` or the last known state with an explicit UTC timestamp e.g. `"Updated 14:32 UTC (Delayed)"`.
- Before connecting any provider, its commercial licensing, redistribution restrictions, attribution requirements, and public display permission must be evaluated and documented.

---

## 2. Market Data Providers Evaluated

### 2.1 Twelve Data (Primary Configured Provider)
- **Status**: **CONDITIONAL — PAID COMMERCIAL REDISTRIBUTION RIGHTS REQUIRED FOR THE PUBLIC WEBSITE**
- **Instruments Supported**:
  - Major Forex pairs (`EUR/USD`, `GBP/USD`, `USD/JPY`, `USD/CHF`, `AUD/USD`, `USD/CAD`, `NZD/USD`)
  - Spot Precious Metals (`XAU/USD`, `XAG/USD`)
  - Major Cryptocurrencies (`BTC/USD`, `ETH/USD`)
  - Major Equity Indices (`SPX`, `IXIC`, `DJI`)
- **API Endpoint**:
  - Rest Quote: `https://api.twelvedata.com/price?symbol={SYMBOLS}&apikey={API_KEY}`
  - Rest Batch: `https://api.twelvedata.com/quote?symbol={SYMBOLS}&apikey={API_KEY}`
- **Update Frequency**:
  - Basic Tier: 1-minute to 15-minute polling interval depending on subscription.
  - Pro / Enterprise Tier: Real-time WebSocket streaming.
- **Timestamp Behavior**:
  - Returns UNIX epoch integer `timestamp` on every quote response.
  - Converted deterministically to ISO 8601 UTC in the iFX OS normalization layer.
- **Rate Limits**:
  - Free/Developer Tier: 8 API credits/minute, 800 credits/day.
  - Growth Tier: 800 credits/minute.
- **Outage Behavior**:
  - HTTP 429 (Too Many Requests), HTTP 500, or JSON error payload `{"code": 429, "message": "You have reached your API limit"}`.
  - Adapter response: Gracefully marks status as `'last_known'` (if cached quote exists within 60 minutes) or `'unavailable'`. Zero synthetic price generation.
- **Commercial / Redistribution Restrictions**:
  - The repository's stricter licensing audit records the free/developer tier as personal or development use only. Do not use a free-tier key for commercial public redistribution. Public ticker use requires a paid plan or written redistribution authorization, truthful delay labeling, and visible provider attribution.
- **Attribution Requirements**:
  - Visible attribution in UI: *"Market data provided by Twelve Data (delayed 15m where required)"*.
- **Public Display Permission**: **ONLY AFTER COMMERCIAL REDISTRIBUTION RIGHTS ARE CONFIRMED**. Attribution alone does not upgrade free-tier rights. Production must set `TWELVEDATA_PUBLIC_REDISTRIBUTION_AUTHORIZED=true` only after that confirmation and provide the server-only `TWELVEDATA_API_KEY`; never expose the key through a `VITE_` variable.
- **Historical Data Availability**: Daily, hourly, minute OHLCV time series available via `/time_series`.
- **Geographic Availability**: Global (Cloudflare CDN / Multi-region edge).
- **Authentication Requirements**: Header or Query parameter `apikey={KEY}`.

---

### 2.2 OANDA Developer API (Institutional Forex Benchmark)
- **Status**: **APPROVED FOR BACKOFFICE & PRIVATE TERMINAL ONLY (NOT FOR UNRESTRICTED PUBLIC REDISTRIBUTION)**
- **Instruments Supported**: 70+ Forex currency pairs, CFD indices, commodities.
- **API Endpoint**: `https://api-fxtrade.oanda.com/v3/instruments/{INSTRUMENT}/candles`
- **Update Frequency**: Tick-by-tick streaming via chunked HTTP stream.
- **Timestamp Behavior**: Microsecond RFC3339 UTC timestamps.
- **Commercial / Redistribution Restrictions**:
  - OANDA Developer terms strictly prohibit redistribution of live bid/ask pricing to the general public without an institutional market data redistribution license.
- **Public Display Permission**: **NOT APPROVED FOR PUBLIC DISPLAY**.
- **Verdict**: Reserved strictly for internal risk modeling, historical backtesting, and private client execution. Not mounted to the public website ticker.

---

### 2.3 Binance Public Market Data API (Crypto Pairs Benchmark)
- **Status**: **APPROVED FOR PUBLIC DISPLAY (CRYPTO ONLY)**
- **Instruments Supported**: `BTCUSDT`, `ETHUSDT`, `SOLUSDT`.
- **API Endpoint**: `https://api.binance.com/api/v3/ticker/24hr?symbol=BTCUSDT`
- **Update Frequency**: Real-time (1s ticker, WebSocket streams).
- **Timestamp Behavior**: Millisecond epoch `closeTime`.
- **Commercial / Redistribution Restrictions**:
  - Publicly accessible endpoint, permissible for non-commercial and commercial application reference under standard open API fair-use terms.
- **Public Display Permission**: **YES** for crypto assets only.

---

### 2.4 Alpha Vantage
- **Status**: **EVALUATED — SECONDARY BACKUP ONLY**
- **Rate Limits**: 25 requests/day (Free tier) or 75 requests/minute (Premium).
- **Update Frequency**: Delayed 15 minutes.
- **Public Display Permission**: Allowed with attribution; strict rate limits make it unsuitable for high-frequency public tickers.

---

## 3. Approved Website Data Provider Architecture

```text
+-------------------------------------------------------------------------+
|                        iFX OS Market Data Layer                         |
|                      (/ifx-os/website/market/)                          |
+------------------------------------+------------------------------------+
                                     |
             +-----------------------+-----------------------+
             |                                               |
             v                                               v
+-----------------------------+               +-----------------------------+
|    Twelve Data Provider     |               |    Last-Known Cache Layer   |
|   (Primary Approved Feed)   |               |   (Supabase / In-Memory)    |
| - REST batch query          |               | - ISO UTC timestamped       |
| - Rate limit budget tracker |               | - Max TTL: 60 minutes       |
| - Normalized status mapping |               | - Labeled 'LAST_KNOWN'      |
+--------------+--------------+               +--------------+--------------+
               |                                             |
               +----------------------+----------------------+
                                      |
                                      v
                      +-------------------------------+
                      |   Truthful Fallback Engine    |
                      |   - Live -> 'LIVE'            |
                      |   - Delayed -> 'DELAYED'      |
                      |   - Stale/Offline ->          |
                      |     'LAST_KNOWN'              |
                      |   - Empty -> 'UNAVAILABLE'    |
                      |   - Jitter: ZERO TOLERANCE    |
                      +---------------+---------------+
                                      |
                                      v
                      +-------------------------------+
                      |   Normalized Market Quote     |
                      |      Website Read Model       |
                      +-------------------------------+
```

---

## 4. Truthful Status Mapping Rules

| Condition | Status String | UI Visual Indicator | UI Timestamp Text |
|---|---|---|---|
| Provider returned quote with delay = 0s | `LIVE` | Green pulse dot | `"Updated 11:20:05 UTC (Live)"` |
| Provider returned quote with delay > 0s (e.g. 900s) | `DELAYED` | Amber solid dot | `"Updated 11:05:00 UTC (15m Delayed)"` |
| Provider failed/rate-limited, quote from cache < 60m old | `LAST_KNOWN` | Blue/Gray muted dot | `"Last available 10:45 UTC"` |
| Provider failed, cache empty or > 60m old | `UNAVAILABLE` | Gray outline | `"Data temporarily unavailable"` |

### Absolute Zero-Tolerance Rules:
1. **No synthetic jitter**: Calling `Math.random()` or adding simulated tick noise to price or change is strictly prohibited.
2. **No fabricated fallback quotes**: In the event of network failure or API exhaustion, the price field must be `null` or the authentic cached number, never a hardcoded mock like `1.0942 + Math.random()`.
3. **No stale data as live**: Any quote older than its refresh threshold must never be displayed with a `"LIVE"` badge.
