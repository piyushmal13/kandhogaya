# Milestone 1: Economic Calendar Validation Report
*Forex Economic Calendar Data Ingestion, Licensing & Reliability Analysis*

---

## 1. Evaluation of FRED & ECB Datasets

### A. Federal Reserve Bank of St. Louis (FRED API)
- **Coverage & Capabilities:**
  - Excellent for US historical series: CPI, Core PCE, Non-Farm Payrolls (PAYEMS), Unemployment Rate (UNRATE), GDP, Federal Funds Rate, 10-Year Treasury Yields.
  - **Limitations for Live Forex Trading:**
    - FRED is an **asynchronous economic statistics archive**, not a live institutional release feed.
    - Releases are indexed minutes to hours after official BLS/BEA embargo lifts.
    - **Crucial Gap: FRED does NOT publish consensus/forecast values.** FRED only hosts official historical actuals and historical revisions. It does not license Wall Street consensus estimates.
- **Geographic Scope:** US indicators only. Zero coverage for UK (OPI, BoE, GDP), Japan (BoJ rate, Tokyo CPI), Australia (RBA, CPI), Canada (BoC, employment), or Switzerland (SNB).

### B. European Central Bank (ECB SDMX API & Eurostat)
- **Coverage & Capabilities:**
  - Official Eurozone inflation (HICP), ECB Refinancing Rate, Deposit Facility Rate, M3 Money Supply.
  - Official daily reference exchange rates for EUR against ~30 global currencies (fixed once daily at ~16:00 CET).
  - **Limitations for Live Forex Trading:**
    - Like FRED, ECB SDMX provides **zero consensus/forecast estimates**.
    - Purely backward-looking statistical data; no countdown timers for upcoming releases outside Eurozone press calendars.

### C. Major Missing Forex Events Under FRED + ECB Alone
If relying strictly on FRED + ECB, the platform would be missing:
1. **UK:** BoE Bank Rate decisions, UK CPI, UK Employment/Wage Growth, UK Retail Sales.
2. **Japan:** Bank of Japan Policy Rate Decisions, National/Tokyo CPI, Tankan Survey.
3. **Australia & New Zealand:** RBA Cash Rate, NZD RBNZ Official Cash Rate, Employment Changes.
4. **Canada & Switzerland:** BoC Overnight Rate, SNB Policy Rate.
5. **Global S&P Global / ISM Manufacturing & Services PMIs** (Privately owned by S&P Global and ISM; strictly paywalled).
6. **Consensus Forecast Figures** across all 8 major currencies.

---

## 2. Licensing, Redistribution Rights & Legal Permissions

| Source / Provider | Data Type | Commercial Redistribution License | Public Web Display Allowed? | Storage & Caching Rights | Free Tier Limitations |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Federal Reserve (FRED API)** | US Government Historical Actuals | Public Domain / US Govt. Open License | **YES** (with FRED attribution) | Permitted (No cache expiry limits) | 120 req/min with free API key |
| **European Central Bank (ECB SDMX)** | Eurozone Statistics & Daily Reference Rates | Creative Commons Attribution 4.0 (CC BY 4.0) | **YES** (Attribution required: "Source: European Central Bank") | Permitted | Free, subject to reasonable bandwidth fair use |
| **ForexLive / FXStreet (RSS)** | Breaking Headlines & Macro Recaps | Standard RSS Fair Use (Syndication) | **YES** (Must link to canonical source URL) | Transient cache permitted; no raw DB cloning | Standard RSS polling intervals (5–15 min) |
| **TradingView Economic Calendar Widget** | Comprehensive Global Live Calendar (Actual, Forecast, Previous) | Free Embeddable License (TradingView TOS Section 8) | **YES** (Must retain TradingView logo/link back) | Client-side iframe/script only (Zero raw DB storage) | Free, unlimited pageviews on embed |
| **Twelve Data** | Live Economic Calendar API | Commercial License Required | **NO on Free Tier** (Free tier is strictly personal non-commercial) | Strictly prohibited on free tier | 8 calls/min, 800 calls/day |
| **Finnhub** | Economic Calendar API | Commercial License Required | **NO on Free Tier** (Non-commercial attribution only) | Caching restricted to 24 hrs | 60 calls/min |

> [!IMPORTANT]
> **Licensing Reality Check:** There is **NO 100% free, unauthenticated API** that legally permits raw database extraction and public commercial redistribution of proprietary Wall Street consensus/forecast values. Consensuses are created by survey desks (Bloomberg, Reuters, Dow Jones) and aggressively protected.

---

## 3. Recommended Hybrid Architecture for Calendar (Phase 1)

To deliver an institutional-grade trader experience legally and without monthly enterprise data costs:
1. **Native Client UI (Embedded View):** Use the official **TradingView Economic Calendar Embed Widget**, customized with the IFXTrades `#06080D` obsidian theme and filtered for High-Impact currency events. This legally gives users real-time actuals, consensus forecasts, previous numbers, and countdown timers across all 8 currencies.
2. **Backend Ingest & Alerting (`ifx-os` + Supabase):**
   - Ingest official central bank schedules (Fed FOMC, ECB meeting dates, BoE, BoJ) into `ifx_economic_calendar`.
   - Store official release schedules in UTC.
3. **Data Freshness & Transparency Standards:**
   - **Labeling Rule:** Any daily ECB exchange rate must be explicitly labeled: `ECB Daily Reference Rate (Updated 16:00 CET) — Not For Live Execution`.
   - When an event is scheduled, display `Scheduled (UTC)`. When released via RSS, display `Released at [Timestamp]`.

---

## 4. Fallback & Resilience Protocol
1. **Primary Ingestion Failure:** If the backend calendar sync times out, the frontend automatically falls back to the client-side TradingView widget engine.
2. **Widget Blocked / Adblocker Triggered:** If the user has strict privacy shields blocking iframe widgets, the UI gracefully renders the static Supabase `ifx_economic_calendar` table containing official scheduled central bank meeting dates.
3. **Never Fabricate Data:** If consensus or previous values are missing, display `—` (dash). Never interpolate or invent missing forecast numbers.
