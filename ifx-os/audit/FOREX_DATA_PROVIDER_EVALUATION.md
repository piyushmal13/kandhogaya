# IFXTrades Forex Data Provider Evaluation
*Forex Economic Calendar & Market Intelligence Feed Architecture*

---

## 1. Data Requirements
To maintain a high-converting, professional Forex portal without incurring prohibitive monthly enterprise fees ($5,000+/mo for Bloomberg/Reuters terminals), the system requires:
1. **Economic Calendar:** Release date/time, country/currency, event title, volatility impact (Low, Medium, High), forecast/consensus, previous value, actual value upon release.
2. **Forex Market News & Central Bank Wire:** Real-time headlines and statements from the Federal Reserve, ECB, Bank of England, Bank of Japan, and financial wires.
3. **End-of-Day / Live FX Reference Rates:** Reference pricing for majors (EURUSD, GBPUSD, USDJPY, AUDUSD, USDCAD, USDCHF, XAUUSD).

---

## 2. Comprehensive Provider Analysis

| Provider | Data Coverage | License & Redistribution | Free Tier Limits | Production Viability | Recommended Role |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Federal Reserve (FRED API)** | US Macroeconomic indicators (CPI, NFP, GDP, Interest Rates). | Public Domain (U.S. Government). Free redistribution. | 120 requests/minute. Unlimited free API key. | **EXCELLENT** | **Primary Macro Historical & Indicator Anchor** |
| **European Central Bank (ECB SDMX API)** | Eurozone macro statistics, daily EUR reference rates, rate decisions. | Free open data with attribution. | Free, no hard rate cap (reasonable fair use). | **EXCELLENT** | **Primary Eurozone Source & Reference Ingest** |
| **ForexLive / FXStreet Public RSS** | High-speed Forex breaking news, technical commentary, session recaps. | Standard RSS syndication with canonical link attribution. | Polling every 5–15 minutes is compliant with RSS norms. | **EXCELLENT** | **Breaking News Wire Feed (Already built in `ifx-os`)** |
| **Frankfurter API (European Central Bank data)** | 30+ currency exchange rates, historical rates. | Open-source (MIT), zero API key required. | Free, highly reliable CDN-backed. | **EXCELLENT** | **Currency Conversion & Calculator Reference Rates** |
| **Twelve Data** | Real-time & delayed Forex pairs, economic calendar API. | Commercial license required for public display; free tier for dev/personal. | 8 calls/minute, 800 calls/day. | **MODERATE** | **Supplemental Calendar / Rate Check** |
| **Alpha Vantage** | Daily & Intraday Forex rates, technical indicators. | Free tier personal use only. | 25 requests/day on free tier. | **LOW** | **Fallback only due to strict 25/day cap** |
| **TradingView Widget Engine** | Embeddable real-time charts and economic calendar widgets. | Free embed with mandatory TradingView attribution branding. | Unlimited client-side rendering under standard embed terms. | **HIGH (Fallback)** | **Embeddable Interactive Backup Widget** |

---

## 3. Recommended Hybrid Ingestion Architecture

```mermaid
flowchart TD
    subgraph DataSources["External Data Providers (100% Free & Compliant)"]
        FRED[Federal Reserve FRED API]
        ECB[ECB SDMX & Frankfurter API]
        RSS[Financial RSS: ForexLive, ECB, Fed Wire]
    end

    subgraph IFXIngest["IFX Ingest & Normalization Engine (ifx-os)"]
        IngestCron["Scheduled Ingest Worker (GitHub Actions / Serverless Cron)"]
        Parser["Source Parsers (ecb.ts, federalReserve.ts, forexLive.ts)"]
        Dedupe["Hash Deduplication & Impact Scorer"]
        QualityGate["Editorial & Compliance Quality Gate"]
    end

    subgraph Database["Supabase PostgreSQL"]
        CalTable[(ifx_economic_calendar)]
        NewsTable[(macro_news)]
    end

    subgraph ClientApp["Frontend (React 19 / Vite SPA)"]
        CalendarView["/calendar (Live Event Table & Countdown)"]
        NewsView["/intelligence (Breaking Macro Wire)"]
        CalculatorEngine["/calculators (Pip & Lot Calculators)"]
    end

    FRED --> IngestCron
    ECB --> IngestCron
    RSS --> IngestCron
    IngestCron --> Parser
    Parser --> Dedupe
    Dedupe --> QualityGate
    QualityGate --> CalTable
    QualityGate --> NewsTable
    CalTable --> CalendarView
    NewsTable --> NewsView
    ECB --> CalculatorEngine
```

### Ingestion Cadence & Caching Strategy
- **Economic Calendar:** Ingest weekly schedule every Sunday night; run hourly differential updates for actual released values. Cached in Supabase with client-side TanStack Query `staleTime: 5 minutes`.
- **Breaking News:** Polled every 10 minutes via serverless ingest. Cached in Supabase `macro_news` with real-time websocket broadcasts on High-Impact events.
- **Reference FX Rates:** Polled once every 4 hours from Frankfurter API and cached in memory to power client-side pip and lot size calculators with zero latency.
