# Data Source, API & Licensing Audit
*Comprehensive Provider Permissions, Attribution Requirements & Free-Tier Boundaries*

---

## 1. Provider-by-Provider Legal & Commercial Matrix

| Provider / Feed | Sourced Data | Redistribution Rights | Free-Tier Boundaries | Attribution Requirement | Production Viability |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TradingView Widget Engine** | Global Economic Calendar & Interactive Events | Permitted for public web display under TradingView TOS (Section 8: Widgets). | Free, unlimited client-side views. Script runs in client DOM. | Mandatory: Must retain TradingView logo and embed link back. | **COMPLIANT FOR EMBED VIEW** |
| **Federal Reserve (FRED API)** | US Historical Macro Series (CPI, GDP, NFP, Fed Funds) | Public Domain (U.S. Federal Government). Commercial redistribution permitted. | 120 requests/minute. Unlimited monthly volume with free API key. | Required: "Source: Federal Reserve Bank of St. Louis". | **COMPLIANT FOR BACKEND ARCHIVE** |
| **European Central Bank (ECB SDMX API)** | Eurozone Macro Statistics & Daily Reference Rates | Creative Commons Attribution 4.0 International (CC BY 4.0). | Free open access subject to fair use network bandwidth. | Required: "Source: European Central Bank". | **COMPLIANT FOR DAILY REFERENCE FX** |
| **Frankfurter API** | Daily ECB Currency Exchange Rates | Open-source (MIT License). Free API hosted on Cloudflare CDN. | Free, unlimited requests under reasonable CDN fair use. | Attribution recommended. | **COMPLIANT FOR REFERENCE RATES** |
| **ForexLive / Financial RSS** | Central Bank Statements & Breaking Macro Wire | Standard RSS syndication fair use. | Standard polling intervals (5–15 minutes). | Mandatory: Must include source title and direct canonical link to original article. | **COMPLIANT (Active in `ifx-os`)** |
| **Twelve Data** | Live Forex / Crypto Streaming API | Commercial redistribution prohibited on free tier. | 8 calls/min, 800 calls/day. | Strict personal/dev only on free tier. | **REQUIRES PAID PLAN FOR PUBLIC STREAM** |

---

## 2. Critical Reality Guidelines for Live Data Display
1. **Never Label Indicative Rates as Executable Quotes:**
   - Any client-side ticker or daily ECB reference conversion must be explicitly marked: `INDICATIVE REFERENCE RATES — NOT FOR EXECUTION`.
2. **Never Claim Raw Data Ownership:**
   - TradingView events are rendered via third-party iframe script; IFXTrades does not host the underlying consensus database.
3. **Data Freshness Indicators:**
   - News items in `macro_news` must render their exact UTC publication timestamp and canonical source link.
