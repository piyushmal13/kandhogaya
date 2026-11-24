# IFXTrades Independent Market Intelligence & Media Engine
*Universal Architecture Specification, Operational Runbook & Compliance Reference*
*Document Reference: IFX-ENG-INTEL-2026-V1 | Est. 2018*

---

## 1. Executive Summary & Architectural Overview

The **IFXTrades Independent Market Intelligence & Media Engine** is a high-throughput, continuously operating financial intelligence aggregation, verification, enrichment, and publication platform. 

Engineered strictly in compliance with the **Strict Zero-Cost Policy**, the engine operates with **zero paid APIs, zero commercial market subscriptions, zero paid AI services, and zero paid image repositories**. It synthesizes primary-source institutional feeds into structured, actionable intelligence across all major asset classes.

```
+---------------------------------------------------------------------------------------------------+
|                                  INDEPENDENT MULTI-SOURCE FEEDS                                   |
|   +-----------------------+ +-----------------------+ +--------------------+ +----------------+   |
|   | Tier-1 Central Banks  | | Government Regulators | | Commodities & Gold | | Digital Assets |   |
|   | Fed, ECB, BoE, BoJ... | | CFTC, SEC, FCA, ESMA  | | WGC, OilPrice...   | | CoinDesk...    |   |
|   +-----------+-----------+ +-----------+-----------+ +----------+---------+ +--------+-------+   |
+---------------|-------------------------|------------------------|--------------------|-----------+
                |                         |                        |                    |
                +-------------------------+-----------+------------+--------------------+
                                                      |
                                                      v
+---------------------------------------------------------------------------------------------------+
|                                      INGESTION & DEFENSE LAYER                                    |
|   - SSRF & IP Blacklist Shield (RFC 1918, Loopback, Cloud Metadata Protection)                    |
|   - HTTP Conditional Requests (ETag, Last-Modified, 304 Not Modified Caching)                     |
|   - Adaptive Token Bucket Rate Limiter & Circuit Breaker (Fail-Closed on 3 Consecutive Errors)   |
|   - Deterministic XML/Atom/HTML Entity Normalizer & StripHtml Sanitizer                           |
+-----------------------------------------------------+---------------------------------------------+
                                                      |
                                                      v
+---------------------------------------------------------------------------------------------------+
|                                   DEDUPLICATION & PERSISTENCE                                     |
|   - SHA-256 Checksum Invariance: (Publisher ID + GUID + Normalized Title + Timestamp)            |
|   - PostgreSQL Raw Audit Log (`raw_source_items` with Unique Constraint)                          |
|   - Canonical Articles Store (`canonical_articles` with Unique Canonical URL)                     |
|   - Backward-Compatible Telemetry View (`macro_news` Dual-Write Synchronization)                  |
+-----------------------------------------------------+---------------------------------------------+
                                                      |
                                                      v
+---------------------------------------------------------------------------------------------------+
|                                   MEDIA & ASSET PROVENANCE ENGINE                                 |
|   - Publisher Enclosure Validation (MIME Inspection & Reachability Checks)                        |
|   - Wikimedia Commons API (Public Domain & CC BY-SA 4.0 Financial Imagery Resolution)             |
|   - 9 Bespoke Category SVG Visuals (`/assets/images/categories/*`) with Metallic Gold/Obsidian     |
+-----------------------------------------------------+---------------------------------------------+
                                                      |
                                                      v
+---------------------------------------------------------------------------------------------------+
|                                     MARKET PRICE DATA SEPARATION                                  |
|   - European Central Bank (ECB) Euro Reference Rate Fixing (`eurofxref-daily.xml`)                |
|   - Classification: `reference_rate` (Explicitly Designated as Non-Execution Daily Benchmarks)    |
|   - Public Crypto Spot: Binance 24h Ticker (`BTC/USD`, Verified `live` / `delayed`)               |
|   - Truthful Invariant: Unconfigured or Uncovered Instruments Return `null` & `unavailable`       |
+-----------------------------------------------------+---------------------------------------------+
                                                      |
                                                      v
+---------------------------------------------------------------------------------------------------+
|                                 100% SERVERLESS API & WEBSITE READ                                |
|   - Express Gateway (`server.ts`) <---> Vercel Serverless Function (`api/_index.ts`) [94/94]     |
|   - Endpoints: `GET /api/news`, `GET /api/intelligence/market`, `GET /api/intelligence/home`      |
|   - Frontend Terminal UI: `/intelligence` (Category Filters, Image Provenance, Live Telemetry)    |
+---------------------------------------------------------------------------------------------------+
```

---

## 2. Strict Cost & Compliance Invariants

1. **Zero Paid Services**: No NewsAPI, Bloomberg API, Refinitiv, TwelveData paid tiers, AWS/GCP image models, or commercial proxy services.
2. **Zero Hallucination / Mock Telemetry**:
   - Fabricated mock news fallbacks (`FALLBACK_MACRO_NEWS`, `FALLBACK_SERVERLESS_NEWS`) have been completely eradicated.
   - When a feed or database has zero records, endpoints truthfully return:
     ```json
     {
       "success": true,
       "count": 0,
       "category": "gold",
       "status": "unavailable",
       "news": []
     }
     ```
3. **Market Price Truthfulness**:
   - ECB Euro Reference Rates are strictly tagged `status: 'reference_rate'` and display the non-execution disclosure: `"European Central Bank (ECB Official Daily Reference Fixing — Non-execution)"`.
   - Never presented as retail execution prices or tight interbank spreads.
   - Unsupported instruments (e.g. `XAU/USD` without licensed public redistribution) remain `status: 'unavailable'` with `price: null`.
4. **Secret & Key Hygiene**:
   - No API secrets, credentials, or service role tokens are ever committed to git or exposed in client bundles.
   - All serverless endpoints strictly enforce authorization and clean parameter sanitization.

---

## 3. Database Schema Reference

Applied via migration `supabase/migrations/20261125_market_intelligence_schema.sql`:

### `public.publishers`
- Primary source registry tracking source health, consecutive failures, circuit breaker status, ETags, and credibility scores (0–100).

### `public.raw_source_items`
- Immutable inbound payload log.
- Enforces database-level idempotency via unique composite constraint `(publisher_id, content_checksum)`.

### `public.canonical_articles`
- Enriched, normalized market intelligence record.
- Primary key: `id` (UUID). Unique constraint on `canonical_url`.
- Tracks: `editorial_headline`, `editorial_summary`, `category`, `impact` (`HIGH`, `MEDIUM`, `LOW`), `bias` (`BULLISH`, `BEARISH`, `NEUTRAL`), `currencies`, `instruments`, `why_it_matters`, and `published_at`.

### `public.article_media`
- Visual asset catalog tracking media URLs, thumbnails, dimensions, and full legal provenance:
  - `source_provenance`: `publisher_enclosure`, `wikimedia_commons`, `category_fallback_svg`
  - `license_type`: `public_domain`, `cc_by_4_0`, `cc_by_sa_4_0`, `editorial_fair_use`, `proprietary_svg`
  - `creator_attribution`: Author, artist, or publisher copyright string
  - `rights_verified`: Boolean validation flag

### `public.ingestion_jobs`
- Durable operational audit trail recording job trigger (`cli`, `cron`, `scheduled`), items fetched, accepted, duplicate, rejected, HTTP status, and duration in ms.

### `public.macro_news`
- Backward-compatible synchronized store enabling zero-downtime consumption for legacy frontend components.

---

## 4. Multi-Sector Feed Registry

The engine includes 25+ pre-registered institutional feeds across 8 critical sectors (`ifx-os/engine/ingest/registry.ts`):

| Category | Publisher / Node | Feed Type | Credibility | Allowed Usage / Licensing |
|---|---|---|---|---|
| **Central Banks** | Federal Reserve Board of Governors | RSS 2.0 | 98.0 | US Government Public Domain (17 U.S.C. § 105) |
| **Central Banks** | Federal Reserve Monetary Policy | RSS 2.0 | 98.0 | US Government Public Domain |
| **Central Banks** | European Central Bank Press Wire | RSS 2.0 | 98.0 | Open access with ECB attribution |
| **Central Banks** | European Central Bank Monetary Policy | RSS 2.0 | 98.0 | Open access with ECB attribution |
| **Central Banks** | Bank of England News Releases | RSS 2.0 | 98.0 | Open Government Licence v3.0 (UK) |
| **Central Banks** | Bank of Japan Press Releases | RSS 2.0 | 98.0 | Bank of Japan Open Terms |
| **Central Banks** | Reserve Bank of Australia (RBA) | RSS 2.0 | 95.0 | Commonwealth of Australia CC BY 4.0 |
| **Central Banks** | Swiss National Bank (SNB) | RSS 2.0 | 95.0 | Swiss Federal Open Access Terms |
| **Central Banks** | Bank of Canada (BoC) | RSS 2.0 | 95.0 | Government of Canada Open Licence |
| **Central Banks** | Bank for International Settlements (BIS) | RSS 2.0 | 95.0 | BIS Research Open Access Terms |
| **Regulation** | US Commodity Futures Trading Commission | Press RSS | 95.0 | US Government Public Domain |
| **Regulation** | US Securities & Exchange Commission (SEC) | RSS 2.0 | 95.0 | US Government Public Domain |
| **Regulation** | UK Financial Conduct Authority (FCA) | RSS 2.0 | 95.0 | Open Government Licence v3.0 |
| **Regulation** | European Securities and Markets Authority | RSS 2.0 | 95.0 | EU Public Sector Information Directive |
| **Macro / Economy** | US Bureau of Labor Statistics (CPI/NFP) | RSS 2.0 | 95.0 | US Government Public Domain |
| **Macro / Economy** | US Bureau of Economic Analysis (GDP/PCE) | RSS 2.0 | 95.0 | US Government Public Domain |
| **Macro / Economy** | Eurostat European Statistics | RSS 2.0 | 95.0 | Open access with Eurostat attribution |
| **Macro / Economy** | International Monetary Fund (IMF) | RSS 2.0 | 95.0 | IMF Open Data Terms |
| **Macro / Economy** | World Bank Financial News | RSS 2.0 | 90.0 | World Bank Open Data |
| **Forex** | ForexLive Real-Time FX Wire | RSS 2.0 | 85.0 | Public RSS factual excerpting |
| **Forex** | FXStreet Currency Market Wire | RSS 2.0 | 85.0 | Public RSS factual excerpting |
| **Forex** | DailyFX Market Wire | RSS 2.0 | 85.0 | Public RSS with DailyFX attribution |
| **Commodities** | World Gold Council (XAU/USD Research) | RSS 2.0 | 90.0 | Public research with WGC attribution |
| **Commodities** | OilPrice Energy Desk (Brent/WTI) | RSS 2.0 | 85.0 | Public RSS commodity synthesis |
| **Crypto** | CoinDesk Digital Asset Institutional Wire | RSS 2.0 | 85.0 | Public RSS digital asset synthesis |
| **Crypto** | CoinTelegraph News | RSS 2.0 | 80.0 | Public RSS synthesis |
| **Broker Industry** | Finance Magnates B2B Tech Wire | RSS 2.0 | 80.0 | Public RSS B2B broker news |

---

## 5. Media & Visual Provenance Architecture

Articles are enriched with visual assets according to strict priority rules:

1. **Publisher Media Enclosures**: If the RSS/Atom feed contains a valid `<enclosure>` or `<media:content>` tag pointing to an image, the `MediaEngine` verifies reachability via an HTTP HEAD check and assigns `editorial_fair_use` with creator attribution.
2. **Wikimedia Commons Open API**: When no enclosure exists, the engine queries the Wikimedia Commons Search API for high-resolution, CC-licensed financial imagery (e.g., Federal Reserve Eccles Building, gold bullion bars, New York Stock Exchange facade), extracting artist metadata and License Short Names (`CC BY-SA 4.0`, `Public Domain`).
3. **Bespoke Category Vector Graphics**: If neither external candidate is permissible, the engine attaches one of 9 bespoke SVG assets stored locally in `public/assets/images/categories/`:
   - `gold-vault.svg` (Spot Gold & Silver)
   - `forex-currencies.svg` (G10 Currency Pairs)
   - `digital-assets.svg` (Bitcoin, Ethereum, Cryptocurrencies)
   - `energy-commodities.svg` (Crude Oil, Brent, Natural Gas)
   - `central-bank-policy.svg` (Monetary Policy & Interest Rates)
   - `regulatory-compliance.svg` (SEC, CFTC, FCA Compliance)
   - `economic-calendar.svg` (GDP, CPI, Unemployment Telemetry)
   - `global-indices.svg` (S&P 500, Nasdaq, DAX, Nikkei)
   - `macro-intelligence.svg` (Global Macro Intelligence)

---

## 6. Operational Runbook & CLI Commands

### 6.1 Database Schema Initialization
To apply the market intelligence schema to a new PostgreSQL or Supabase environment:
```bash
npm run apply-migrations
```

### 6.2 Manual Ingestion Run (All Active Sources)
Execute full ingestion across all enabled registry feeds:
```bash
npm run ifx:ingest
```

### 6.3 Smoke Test Run (High-Priority Tier 1 Feeds Only)
Quick operational check against Tier-1 authorities (Fed, ECB, ForexLive):
```bash
npm run ifx:ingest:smoke
```

### 6.4 Dry-Run Ingestion (Network & Parsing Test Without Database Writes)
Probe and validate feeds without committing rows to PostgreSQL:
```bash
npm run ifx:ingest:dry-run
```

### 6.5 Ingest Single Source by ID
Target a specific publisher for ad-hoc ingestion or debugging:
```bash
npx tsx ifx-os/engine/ingest/cli.ts --source SRC-T1-FED-PRESS
npx tsx ifx-os/engine/ingest/cli.ts --source SRC-T1-ECB-PRESS
npx tsx ifx-os/engine/ingest/cli.ts --source SRC-T2-FOREXLIVE
```

### 6.6 Discover New Sources Dynamically
Probe an uncatalogued publisher URL to test for RSS/Atom feeds, compute credibility scores, and generate registry-ready configuration:
```bash
npx tsx -e "(async () => {
  const { SourceDiscoveryEngine } = await import('./ifx-os/engine/ingest/discovery');
  const engine = new SourceDiscoveryEngine();
  const res = await engine.discoverFromUrl({ candidateUrl: 'https://www.rba.gov.au/rss/' });
  console.log(JSON.stringify(res, null, 2));
})()"
```

### 6.7 Query Database Ingestion Statistics
Inspect current row counts across intelligence tables:
```bash
npx tsx -e "(async () => {
  const { supabaseAdmin } = await import('./server-api/utils/supabase');
  const { count: c1 } = await supabaseAdmin.from('publishers').select('*', { count: 'exact', head: true });
  const { count: c2 } = await supabaseAdmin.from('raw_source_items').select('*', { count: 'exact', head: true });
  const { count: c3 } = await supabaseAdmin.from('canonical_articles').select('*', { count: 'exact', head: true });
  const { count: c4 } = await supabaseAdmin.from('macro_news').select('*', { count: 'exact', head: true });
  console.log({ publishers: c1, raw_items: c2, canonical: c3, macro_news: c4 });
})()"
```

---

## 7. Verification & Quality Gates

Run the verification suite across all layers:

```bash
# 1. API Route Serverless Parity (Validates 94/94 identical routes between server.ts and api/_index.ts)
npm run verify:api-parity

# 2. Complete TypeScript Type Check
npm run lint

# 3. Market Intelligence Unit & Integration Tests
npx vitest run ifx-os/engine/ingest/__tests__/marketIntelligenceEngine.test.ts

# 4. Ingestion Engine Regression Suite
npx vitest run ifx-os/engine/ingest/__tests__/ingest.test.ts

# 5. Full Repository Test Suite (350+ passing tests across 57 test files)
npx vitest run ifx-os/

# 6. Production Frontend & Serverless Bundle Verification
npm run build
```

---

## 8. Failure Modes & Circuit Breakers

| Failure Condition | Diagnostic Signal | Automated Response | Recovery Mechanism |
|---|---|---|---|
| Publisher feed returns 404 / 500 | `consecutive_failures` increments in `publishers` | Source is retried up to 3 times with exponential backoff | When `consecutive_failures >= 3`, circuit breaker trips; source is paused for 30 minutes |
| Publisher changes URL / format | Feed parser throws parsing error | Ingestion job logs `status: 'failed'`; other sources proceed unaffected | Re-probe source via `SourceDiscoveryEngine`; update `feedUrl` in `registry.ts` |
| Database connection degradation | Transient network exception | `safeQuery` retry handler attempts 3 retries with backoff | System falls back to fail-safe read; zero synthetic records are ever fabricated |
| TwelveData unconfigured / rate-limited | `publicDisplayAuthorized` is false | Currency quotes automatically fall back to ECB Euro Reference Rates (`reference_rate`) | `BTC/USD` continues serving verified Binance spot ticker; unsupported symbols remain `unavailable` |
