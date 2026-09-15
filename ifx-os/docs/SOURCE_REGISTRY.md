# iFXTrades OS — Source Registry & Ingestion Hierarchy

**Document Version**: 1.0.0  
**Status**: APPROVED SPECIFICATION  
**Phase**: Phase 2 — Architecture Specification & Data Contracts  
**Location**: `/ifx-os/docs/SOURCE_REGISTRY.md`  

---

## 1. Provenance Hierarchy & Source Classification

iFXTrades OS operates on a strict three-tier verification hierarchy. Unverified social chatter or speculative market blogs are never treated with the same evidentiary weight as official central bank statements or statistical agency prints.

```
┌────────────────────────────────────────────────────────────────────────┐
│                        TIER 1: OFFICIAL SOURCES                        │
│ - Central Banks (Federal Reserve, ECB, Bank of England, Bank of Japan) │
│ - National Statistical Bureaus (BLS, BEA, Eurostat, ONS)               │
│ - Sovereign Regulatory Filings & Official Gazettes                     │
│ Confidence Weight: 1.00  |  Supersedes all lower tiers in conflicts   │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│               TIER 2: REPUTABLE FINANCIAL NEWS & FEEDS                 │
│ - Verified Financial RSS Feeds (ForexLive, Reuters Public, WSJ Markets)│
│ - Licensed Market Data Providers (Twelve Data, Finnhub, Alpha Vantage) │
│ - Exchange Corporate Announcements                                     │
│ Confidence Weight: 0.80  |  Requires cross-source confirmation         │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                     TIER 3: SECONDARY COMMENTARY                       │
│ - Institutional Research Blogs, Academic Commentary, Macro Analysts    │
│ Confidence Weight: 0.50  |  Used for contextual commentary only        │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Source Registry Entries

### 2.1 Tier 1: Official Central Banks & Statistical Agencies

#### `SRC-T1-FED-PRESS`
- **Name**: Federal Reserve Board of Governors Press Releases
- **Type**: `central_bank`
- **Tier**: `1`
- **Feed URL / Endpoint**: `https://www.federalreserve.gov/feeds/press_all.xml`
- **Enabled**: `true`
- **Polling Interval**: 5 minutes (300s)
- **Rate Limit**: Max 1 request per 60s
- **Allowed Use**: Official US Government Public Domain
- **License / Usage Notes**: Public domain under 17 U.S.C. § 105. Fully reproducible with attribution.
- **Parser**: `FedRssParser` (Extracts FOMC statements, discount rate updates, speeches).
- **Priority**: 10 (Highest)
- **Failure Threshold**: 3 consecutive failures before alerting operations.

#### `SRC-T1-ECB-PRESS`
- **Name**: European Central Bank Press Releases & Monetary Decisions
- **Type**: `central_bank`
- **Tier**: `1`
- **Feed URL / Endpoint**: `https://www.ecb.europa.eu/rss/press.html`
- **Enabled**: `true`
- **Polling Interval**: 5 minutes (300s)
- **Rate Limit**: Max 1 request per 60s
- **Allowed Use**: Open access with European Central Bank copyright attribution.
- **License / Usage Notes**: Permitted for informational reproduction with clear source identification.
- **Parser**: `EcbRssParser` (Extracts policy rate changes, PEPP/APP updates, Lagarde press conferences).
- **Priority**: 10
- **Failure Threshold**: 3 failures.

#### `SRC-T1-BOE-NEWS`
- **Name**: Bank of England News Releases
- **Type**: `central_bank`
- **Tier**: `1`
- **Feed URL / Endpoint**: `https://www.bankofengland.co.uk/rss/news`
- **Enabled**: `true`
- **Polling Interval**: 10 minutes (600s)
- **Rate Limit**: Max 1 request per 60s
- **Allowed Use**: UK Open Government Licence v3.0
- **License / Usage Notes**: Freely reusable under OGL v3.0 with attribution.
- **Parser**: `BoeRssParser` (Monetary Policy Committee votes, interest rate decisions, financial stability reports).
- **Priority**: 9
- **Failure Threshold**: 3 failures.

#### `SRC-T1-BLS-RELEASES`
- **Name**: US Bureau of Labor Statistics (BLS)
- **Type**: `government_agency`
- **Tier**: `1`
- **Feed URL / Endpoint**: `https://www.bls.gov/feed/bls_latest.rss`
- **Enabled**: `true`
- **Polling Interval**: 2 minutes around 08:30 ET scheduled windows; 15 minutes otherwise.
- **Rate Limit**: Max 1 request per 30s
- **Allowed Use**: US Government Public Domain
- **License / Usage Notes**: Public domain. CPI, NFP, PPI, and Unemployment claims.
- **Parser**: `BlsRssParser`
- **Priority**: 10
- **Failure Threshold**: 2 failures during release windows.

---

### 2.2 Tier 2: Reputable Financial Media & Permitted Public Feeds

#### `SRC-T2-FOREXLIVE`
- **Name**: ForexLive Real-Time FX News
- **Type**: `news_rss`
- **Tier**: `2`
- **Feed URL / Endpoint**: `https://www.forexlive.com/feed/news`
- **Enabled**: `true`
- **Polling Interval**: 3 minutes (180s)
- **Rate Limit**: Max 1 request per 60s
- **Allowed Use**: Public RSS headline and summary extraction.
- **License / Usage Notes**: Headlining and factual reporting extraction. Full body text must be synthesized into original institutional research; never verbatim copied.
- **Parser**: `ForexLiveRssParser`
- **Priority**: 8
- **Failure Threshold**: 5 failures.

#### `SRC-T2-WSJ-MARKETS`
- **Name**: Wall Street Journal Markets RSS
- **Type**: `news_rss`
- **Tier**: `2`
- **Feed URL / Endpoint**: `https://feeds.a.dj.com/rss/RSSMarketsMain.xml`
- **Enabled**: `true`
- **Polling Interval**: 15 minutes (900s)
- **Rate Limit**: Max 1 request per 120s
- **Allowed Use**: Public RSS snippet evaluation.
- **License / Usage Notes**: Fact and headline extraction only. Full articles are paywalled; excerpts must remain under fair-use commentary guidelines.
- **Parser**: `WsjRssParser`
- **Priority**: 7
- **Failure Threshold**: 5 failures.

#### `SRC-T2-CNBC-FINANCE`
- **Name**: CNBC Global Finance RSS
- **Type**: `news_rss`
- **Tier**: `2`
- **Feed URL / Endpoint**: `https://search.cnbc.com/rs/search/combinedcms/view.xml?profile=12000000&id=10000664`
- **Enabled**: `true`
- **Polling Interval**: 15 minutes (900s)
- **Rate Limit**: Max 1 request per 120s
- **Allowed Use**: Public RSS feeds for syndication and factual alert identification.
- **License / Usage Notes**: Snippet indexing and fact-checking only.
- **Parser**: `CnbcRssParser`
- **Priority**: 7
- **Failure Threshold**: 5 failures.

---

### 2.3 Tier 2: Market Data Providers

#### `SRC-T2-TWELVEDATA`
- **Name**: Twelve Data API
- **Type**: `market_data_api`
- **Tier**: `2`
- **Feed URL / Endpoint**: `https://api.twelvedata.com/price`
- **Enabled**: `true` (When `VITE_TWELVEDATA_API_KEY` is configured)
- **Polling Interval**: 15 seconds (Realtime data pulse)
- **Rate Limit**: 8 requests per minute on Free Tier; configurable on Pro Tier.
- **Allowed Use**: Authorized programmatic API consumption.
- **License / Usage Notes**: Commercial API agreement. Used for quotes on G10 currencies (`EUR/USD`, `GBP/USD`, `USD/JPY`) and Gold (`XAU/USD`).
- **Parser**: `TwelveDataPriceParser`
- **Priority**: 9
- **Failure Threshold**: 4 failures before falling back to cached snapshot.

---

## 3. Source Ingestion Rules & Etiquette

1. **Explicit Identification**: All automated polling requests transmit an explicit institutional User-Agent:
   `iFXTrades-Intelligence-Engine/1.0 (+https://ifxtrades.com/bot; research@ifxtrades.com)`
2. **Conditional GET Caching**: Polling engine respects HTTP `ETag` and `If-Modified-Since` headers. If the source returns HTTP `304 Not Modified`, bandwidth and database writes are bypassed.
3. **Payload Checksumming**: Before parsing, an SHA-256 hash of the raw response is checked against `ifx_event_sources.payload_hash`. Identical payloads are acknowledged and skipped without reprocessing.
4. **Legal Compliance**: The ingestion engine strictly forbids scraping private paywalled bodies through browser automation or circumvention. Ingestion is restricted to permitted RSS feeds, government open portals, and authenticated API endpoints.

---

## 4. Phase 3 Executable Runtime Status

The runtime source registry is implemented at `/ifx-os/engine/ingest/registry.ts` (`registry_version: 1`).

| Source ID | Runtime Parser | Live Tested Endpoint | Live Status | Health State | Items / Run | Latency |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`SRC-T1-FED-PRESS`** | `FederalReserveRssParser` | `https://www.federalreserve.gov/feeds/press_all.xml` | **Verified** | **HEALTHY** | ~20 | ~250ms |
| **`SRC-T1-ECB-PRESS`** | `EcbRssParser` | `https://www.ecb.europa.eu/rss/press.html` | **Verified** | **HEALTHY** | ~15 | ~380ms |
| **`SRC-T2-FOREXLIVE`** | `ForexLiveRssParser` | `https://www.forexlive.com/feed/news` | **Verified** | **HEALTHY** | ~25 | ~290ms |

All remaining sources in the registry (`SRC-T1-BOE-NEWS`, `SRC-T1-BLS-RELEASES`, `SRC-T2-WSJ-MARKETS`, `SRC-T2-CNBC-FINANCE`, `SRC-T2-TWELVEDATA`) are queued for subsequent expansion phases and remain disabled by default until dedicated parsers and rate configurations are scheduled.

