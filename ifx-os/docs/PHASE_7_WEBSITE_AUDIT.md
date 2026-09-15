# iFXTrades OS — Phase 7 Website Audit
**Document**: `/ifx-os/docs/PHASE_7_WEBSITE_AUDIT.md`  
**Phase**: Phase 7 — Website Intelligence Integration, Real Data Experience & iFXTrades Product Reconstruction  
**Timestamp**: 2026-09-15T11:06:00Z  
**Status**: Comprehensive Pre-Work Completed — Production Baseline Audited  

---

## 1. Executive Summary & Audit Scope

Phase 7 connects the preceding phases:
- **Phase 3**: Real-source ingestion (Federal Reserve, ECB, ForexLive, macro RSS)
- **Phase 4**: Deterministic canonical events, provenance graph, classification, economic indicator extraction, deterministic composite scoring
- **Phase 5 & 5.1**: Validated AI intelligence, scenario modeling, evidence bounds, Gemini provider abstraction
- **Phase 6**: Canonical editorial content, channel-ready packaging, strict quality gates

to the public-facing **iFXTrades website**.

Before modifying production UI code, this audit was conducted to exhaustively catalog every active route, homepage section, market data call, simulated element, hardcoded statistic, testimonial, terminal component, and API dependency.

### Core Audit Finding
The existing website UI possesses high visual craft and responsive fluidity, but is heavily burdened with **theatrical simulations, synthetic jitter, fabricated win rates, and unverified social proof**:
1. `src/services/marketService.ts` injects `(Math.random() - 0.5) * jitter` into market prices and manufactures synthetic percentage changes.
2. `src/components/home/TerminalShowcase.tsx` simulates an active MT5 workstation with fake account numbers (`7800123`), fake balance (`$258,495.12`), and simulated profit ticks.
3. `src/components/home/PerformanceHistory.tsx` calculates algorithmic win rates (92.0%, 78.9%, 81.2%) and generates synthetic win rates dynamically via character-code hashing (`(75 + (charCodeSum % 15))`).
4. `src/components/home/StatsSection.tsx` displays unsupported metrics: *"12,400+ Global Clients"*, *"94% Success Probability"*, *"2,800+ Daily Logic Validations"*.
5. `src/components/institutional/EliteSocialProof.tsx` displays 8 static testimonials claiming unverified sub-2ms cross-border latency and LD4 co-location.
6. `src/components/home/LatencyTelemetryGrid.tsx` and `src/components/dashboard/BloombergTerminal.tsx` simulate Equinix server ping jitter and random order matching executions via `Math.random()`.

**The Mission of Phase 7**: Replace these simulated and unsupported elements with genuine, high-trust macro intelligence, deterministic event scoring, canonical economic calendar releases, verified research reading, and truthful market data states (`LIVE`, `DELAYED`, `LAST_KNOWN`, `UNAVAILABLE`) backed by strict feature flags.

---

## 2. Active Routes & Boundaries Audit

| Route | Page Component | Loading | Auth Boundary | Purpose | Audit Assessment |
|---|---|---|---|---|---|
| `/` | `src/pages/Home.tsx` | Eager (Static) | Public | Main homepage | **RECONSTRUCT**: Replace simulated terminal/win-rate sections with Intelligence Pulse, Top Macro Event, Economic Calendar, and Verified Research Desk. |
| `/blog` | `src/pages/Blog.tsx` | Lazy | Public | Market insights & research | **ADAPT**: Enhance with Phase 6 validated editorial content, canonical tags, and structured facts. |
| `/blog/:slug` | `src/pages/BlogDetail.tsx` | Lazy | Public | Research article reading | **ADAPT**: Premium reading experience consuming canonical editorial object with source attribution, conditional scenarios, and facts. |
| `/solutions` | `src/pages/Solutions.tsx` | Lazy | Public | Algorithmic solutions overview | **KEEP**: Educational overview of quantitative engineering. |
| `/solutions/bridge` | `src/pages/MT4MT5Bridge.tsx` | Lazy | Public | Bridge architecture specs | **ADAPT**: Remove unverified latency/broker claims; preserve educational bridge diagrams. |
| `/solutions/custom` | `src/pages/CustomRequestTerminal.tsx` | Lazy | Public | Bespoke code intake | **KEEP**: Functional intake form for quantitative logic requests. |
| `/solutions/seo-agent`| `src/pages/SeoAgent.tsx` | Lazy | Public | AI SEO product | **KEEP**: Product showcase. |
| `/marketplace` | `src/pages/Marketplace.tsx` | Lazy | FeatureGuard (`marketplace`) | Algorithm catalog | **ADAPT**: Sanitize product performance badges to avoid fabricated win-rates. |
| `/quantx` | `src/pages/QuantX.tsx` | Lazy | Public | Quantitative ecosystem | **KEEP**: High-level platform architecture. |
| `/webinars` | `src/pages/Webinars.tsx` | Lazy | FeatureGuard (`webinars`) | Educational sessions | **KEEP**: Educational schedule. |
| `/webinars/:id` | `src/pages/WebinarDetail.tsx` | Lazy | Public | Session details | **KEEP**: Detail view. |
| `/results` | `src/pages/Results.tsx` | Lazy | Public | Performance analytics | **ADAPT/QUARANTINE**: Refactor from claiming guaranteed win rates to institutional strategy framework analytics. |
| `/pricing` | `src/pages/Pricing.tsx` | Lazy | Public | Tiered pricing | **KEEP**: Transparent pricing tiers. |
| `/consultation` | `src/pages/Consultation.tsx` | Lazy | Public | Consultation intake | **KEEP**: Lead capture form. |
| `/contact` | `src/pages/Contact.tsx` | Lazy | Public | Desk contact | **KEEP**: Contact details and form. |
| `/about` | `src/pages/About.tsx` | Lazy | Public | Desk philosophy | **KEEP**: Company positioning. |
| `/login` | `src/pages/Login.tsx` | Lazy | Public | Auth entry | **KEEP**: Supabase auth. |
| `/dashboard` | `src/pages/Dashboard.tsx` | Lazy | ProtectedRoute (User) | Client portal | **ADAPT**: Sanitize BloombergTerminal simulation within client dashboard. |
| `/admin` | `src/pages/Admin.tsx` | Lazy | ProtectedRoute (Admin) | Platform administration | **ADAPT**: Add Phase 7 intelligence preview inspection. |
| `/legal/*` | Privacy, Terms, Risk, Cookie | Lazy | Public | Regulatory compliance | **KEEP**: Crucial disclaimers ("Not a Broker", education/research only). |

---

## 3. Homepage Component-by-Component Deep Dive

### 3.1 `FortressHero.tsx` (`src/components/home/FortressHero.tsx`)
- **Existing Behavior**: WebGL anti-gravity matrix background, centered hero title, CTA buttons, and top ticker bar.
- **Dependencies**: `AntiGravityMatrix.tsx`, `useFeatureFlag('market_ticker_active')`, `supabase.from('market_data')`.
- **Issues Identified**:
  - Fallback ticker uses hardcoded string array: `"XAUUSD · +2.4%", "EURUSD · +0.8%", "GBPUSD · -0.3%"` without timestamps or status indicators.
  - Ticker animation runs an infinite RAF loop with `noise = Math.sin(Date.now() * 0.001) * 0.1`.
- **Classification**: `ADAPT`
- **Action**: Keep WebGL visual craft and positioning, but feed ticker from genuine market data adapter with explicit timestamps and status (`LIVE`, `DELAYED`, `LAST_KNOWN`, `UNAVAILABLE`). Reframe copy around genuine Macro & Quantitative Intelligence.
- **Risk Level**: Low.

### 3.2 `BrandAuthority.tsx` (`src/components/home/BrandAuthority.tsx`)
- **Existing Behavior**: Integration partner logos (MetaTrader 5, MetaTrader 4, TradingView, cTrader, Binance) and scrolling media marquee (`Bloomberg Terminal, Reuters Finance, Financial Times, Nasdaq Institutional, Business Insider`).
- **Dependencies**: Supabase `banners` table with fallback.
- **Issues Identified**:
  - The `PRESS` marquee implies official institutional press coverage from Bloomberg, Reuters, Financial Times without verifiable article references.
- **Classification**: `ADAPT`
- **Action**: Preserve integration partner technology badges (MT5, TradingView, FIX API); remove or reframe unverified press claims into genuine data source attributions (e.g., Federal Reserve, European Central Bank, Bureau of Labor Statistics, ForexLive).
- **Risk Level**: Low.

### 3.3 `EliteSocialProof.tsx` (`src/components/institutional/EliteSocialProof.tsx`)
- **Existing Behavior**: 8 testimonial cards from "Rahul Sharma (Mumbai)", "Somchai Sukhum (Thailand)", "Omar Al-Fayed (Dubai)" claiming sub-2ms latency, zero slippage, LD4 co-location.
- **Dependencies**: `useFeatureFlag('institutional_reviews_live', true)`.
- **Issues Identified**:
  - Static fabricated testimonials. No verifiable customer record exists for these personas or technical telemetry claims.
- **Classification**: `REPLACE` / `QUARANTINE`
- **Action**: Quarantine under feature flag `institutional_reviews_live=false`. Replace with authentic institutional research methodology, provenance graph principles, and transparent verification architecture.
- **Risk Level**: Medium.

### 3.4 `TerminalShowcase.tsx` (`src/components/home/TerminalShowcase.tsx`)
- **Existing Behavior**: Interactive desktop terminal mock showing MT5 interface, account #7800123, balance $258,495.12, dynamic profit calculation on EURUSD, and simulated buy/sell actions.
- **Dependencies**: Motion/React, Lucide icons.
- **Issues Identified**:
  - Fabricated live trading simulation presented with real balance and order matching visuals. Direct violation of safety principles against simulated trading.
- **Classification**: `REPLACE`
- **Action**: Replace with **iFX Intelligence Workstation (Intelligence Pulse & Top Macro Driver)** showing real-time macro events from Phase 4 & Phase 5, impact scoring (0-100), affected currency heatmaps, and verified analytical summaries.
- **Risk Level**: Medium.

### 3.5 `OperationalPillars.tsx` (`src/components/home/OperationalPillars.tsx`)
- **Existing Behavior**: 4 cards explaining what iFXTrades does: Quantitative Strategy Architecture, Sub-Millisecond Bridge Engineering, Algorithmic Compilers, Institutional Research & Analysis.
- **Dependencies**: Motion/React, MatrixButton.
- **Issues Identified**:
  - Sub-millisecond claims need truthful framing (education & architecture rather than proprietary proprietary exchange co-location).
- **Classification**: `ADAPT`
- **Action**: Reframe towards: 1) Macro Intelligence Engine, 2) Quantitative Strategy Frameworks, 3) Verified Research & Scenario Modeling, 4) Institutional Education.
- **Risk Level**: Low.

### 3.6 `PaymentGateways.tsx` (`src/components/home/PaymentGateways.tsx`)
- **Existing Behavior**: Displays accepted payment rails (USDT/USDC, Stripe, Razorpay, Bank Transfer) for licensing and courses.
- **Dependencies**: Static SVG logos.
- **Classification**: `KEEP`
- **Risk Level**: None.

### 3.7 `PerformanceHistory.tsx` (`src/components/home/PerformanceHistory.tsx`)
- **Existing Behavior**: Algorithm product cards showing win rates (92.0%, 78.9%, 81.2%, 86.5%) and dynamically generating win rates via `product.id` character code sum.
- **Dependencies**: `useQuery(['algo_products'])`, `productService.getProducts()`.
- **Issues Identified**:
  - Synthesized win rates and profit factors. Directly violates "no fabricated performance data" policy.
- **Classification**: `REPLACE`
- **Action**: Replace with **Quantitative Strategy Frameworks & Macro Backtesting Methodology** registry. Show model parameters, asset coverage, macro sensitivity, and risk guidelines rather than fake win-rate badges.
- **Risk Level**: Medium.

### 3.8 `JourneySection.tsx` (`src/components/home/JourneySection.tsx`)
- **Existing Behavior**: Founder journey timeline from 2018 to 2026 detailing transition from manual trading to quantitative research desk.
- **Classification**: `KEEP`
- **Risk Level**: Low.

### 3.9 `ConsultationSection.tsx` (`src/components/home/ConsultationSection.tsx`)
- **Existing Behavior**: Institutional intake form for consultations and strategy discussions.
- **Classification**: `KEEP`
- **Risk Level**: Low.

---

## 4. Cross-Cutting Simulated & Theatrical Elements

### 4.1 `src/services/marketService.ts`
- **Lines 26-28**:
  ```ts
  const jitter = (Math.random() - 0.5) * (price * 0.0001);
  const finalPrice = price + jitter;
  change: (Math.random() > 0.5 ? "+" : "-") + (Math.random() * 0.5).toFixed(2) + "%",
  up: Math.random() > 0.4
  ```
- **Lines 58-71**: Injects synthetic jitter into Supabase fallback data.
- **Lines 84-93**: Static fallback with `Math.random()` jitter.
- **Audit Verdict**: **MUST ELIMINATE ALL JITTER**. Replace with `/ifx-os/website/market/` provider abstraction.
  - If TwelveData or OANDA is configured and returns data: return price, true 24h change, exact ISO timestamp, and `status: 'live' | 'delayed'`.
  - If feed is unavailable or rate-limited: return `status: 'unavailable'` or `status: 'last_known'` with exact UTC timestamp.
  - Zero `Math.random()`.

### 4.2 `src/components/home/LatencyTelemetryGrid.tsx`
- **Behavior**: Equinix NY4, LD4, SG1, TY3 latency ping with `(Math.random() - 0.5) * 0.04`.
- **Audit Verdict**: **DEPRECATE / REMOVE FROM HOMEPAGE**. Not currently embedded in `Home.tsx` but exists in repo. Quarantine so it cannot be imported.

### 4.3 `src/components/home/LiveAlgoTerminal.tsx`
- **Behavior**: Uses seeded pseudo-random arithmetic to generate 36 months of fake trading results with ~85% positive months.
- **Audit Verdict**: **DEPRECATE / QUARANTINE**. Remove from active rendering.

### 4.4 `src/components/dashboard/BloombergTerminal.tsx`
- **Behavior**: Simulates order matching notifications (`BUY 12.5 Lots EURUSD matched @ 1.0942`) and random network latency jitter every 1500ms.
- **Audit Verdict**: **ADAPT**. Strip the simulated order execution generator. Reframe as an institutional telemetry & system status console.

### 4.5 `src/components/home/StatsSection.tsx`
- **Behavior**: Displays 12,400+ clients, 94% win rate, 2,800 daily logic validations.
- **Audit Verdict**: **DEPRECATE / REMOVE**. Not currently mounted on `Home.tsx`.

---

## 5. Market Data Source Policy & Architecture

The website needs market figures for:
1. Top bar ticker (major pairs: EUR/USD, GBP/USD, USD/JPY, XAU/USD, BTC/USD).
2. Macro event context cards (asset impact indicators).

### Market Data Adapter Architecture
```text
React Components (Ticker, Workstation)
      ↓
useMarketData Hook
      ↓
Website Market Data Adapter (/ifx-os/website/market/adapter.ts)
      ↓
MarketDataProvider Interface
   ├── TwelveDataProvider (Primary Real Provider)
   └── LastKnownCacheProvider (Truthful Cached State)
```

### Truthful State Contract
```ts
export type MarketDataStatus = 'live' | 'delayed' | 'last_known' | 'unavailable';

export interface WebsiteMarketQuote {
  symbol: string;
  price: number | null;
  change_24h_pct: number | null;
  status: MarketDataStatus;
  timestamp: string; // ISO 8601 UTC
  source: string;
  delay_seconds: number;
}
```

Rules:
1. When TwelveData succeeds: status is `'live'` (or `'delayed'` based on tier) with provider timestamp.
2. When TwelveData fails: attempt Supabase cached quote with status `'last_known'` and explicit timestamp e.g. `"Updated 14:32 UTC (Cached)"`.
3. If no cache exists: status is `'unavailable'`, price is `null`, UI displays `"Data temporarily unavailable"`.
4. Never randomize. Never inject synthetic jitter.

---

## 6. Website Intelligence Integration Contract

The website should never directly import internal database repository classes or expose raw AI diagnostics.

### Strict Public Read Models (`/ifx-os/website/contracts/`)
1. **`HomepageIntelligence`**:
   - `top_driver`: Top current macro event with highest composite score and freshness.
   - `live_pulse`: Array of 5-10 recent validated intelligence briefs.
   - `upcoming_releases`: Economic calendar indicators for the week.
   - `featured_research`: Latest approved/published canonical editorial articles.
2. **`LatestEvent`**:
   - `id`, `title`, `category`, `impact_score` (0-100), `impact_tier` ('HIGH' | 'MEDIUM' | 'LOW'), `affected_currencies`, `summary`, `source_name`, `timestamp`.
3. **`EconomicRelease`**:
   - `id`, `event_name`, `country`, `currency`, `scheduled_time`, `actual`, `forecast`, `previous`, `revised_previous`, `impact`, `is_released`.
4. **`EditorialStory`**:
   - `editorial_id`, `headline`, `subheadline`, `summary`, `why_it_matters`, `key_facts`, `scenarios` (with condition, expectation, and invalidation criteria), `source_references` (canonical URLs), `published_at`, `reading_time`.

### Forbidden Public Fields (Information Leak Prevention)
- `internal_prompts`
- `model_name` / `gemini_version`
- `raw_provider_diagnostics`
- `database_keys` / `connection_strings`
- `private_research_payloads`
- `unapproved_editorial_drafts`

---

## 7. Component Classification & Action Matrix

| Component | Status | Target Action | Risk Level |
|---|---|---|---|
| `FortressHero.tsx` | Active | **ADAPT**: Connect ticker to truthful market adapter. Refresh copy. | Low |
| `BrandAuthority.tsx` | Active | **ADAPT**: Sanitize press marquee to verified data sources. | Low |
| `EliteSocialProof.tsx` | Active | **REPLACE**: Quarantine fake testimonials; replace with Methodology & Provenance section. | Medium |
| `TerminalShowcase.tsx` | Active | **REPLACE**: Replace with `IntelligencePulseWorkstation.tsx` (Phase 4/5 macro data). | Medium |
| `OperationalPillars.tsx`| Active | **ADAPT**: Reframe copy towards Macro Intelligence & Quantitative Research. | Low |
| `PaymentGateways.tsx` | Active | **KEEP**: Preserve payment rails. | None |
| `PerformanceHistory.tsx`| Active | **REPLACE**: Replace with `MacroStrategyMatrix.tsx` (authentic frameworks). | Medium |
| `JourneySection.tsx` | Active | **KEEP**: Preserve company history. | Low |
| `ConsultationSection.tsx`| Active| **KEEP**: Preserve lead intake form. | Low |
| `marketService.ts` | Active | **REPLACE**: Clean provider abstraction with truthful fallback, 0% jitter. | Medium |
| `StatsSection.tsx` | Dormant| **DEPRECATE**: Quarantine unsupported statistics. | Low |
| `LatencyTelemetryGrid.tsx`| Dormant| **DEPRECATE**: Quarantine fake server jitter. | Low |
| `LiveAlgoTerminal.tsx` | Dormant| **DEPRECATE**: Quarantine simulated 36-month PnL. | Low |
| `BloombergTerminal.tsx`| In Dashboard| **ADAPT**: Remove fake order execution simulator. | Low |

---

## 8. Rollout & Safety Control Model (Feature Flags)

Rollback must be possible instantly via environment variables or runtime flags without code rollbacks.

### Feature Flags Specification
```ts
export interface IfxOsFeatureFlags {
  // Master toggle: if false, renders legacy components
  IFX_OS_WEBSITE_ENABLED: boolean;

  // Granular section toggles
  IFX_OS_HOME_INTELLIGENCE_ENABLED: boolean; // Enables Intelligence Pulse & Top Driver
  IFX_OS_ECONOMIC_CALENDAR_ENABLED: boolean; // Enables Canonical Economic Calendar
  IFX_OS_REAL_MARKET_DATA_ENABLED: boolean;  // Enables Real Provider Market Feed (TwelveData)
  IFX_OS_EDITORIAL_RESEARCH_ENABLED: boolean; // Enables Phase 6 Validated Research Feed
  IFX_OS_LEGACY_SIMULATIONS_DISABLED: boolean; // Disables fake MT5, fake win rates, fake testimonials
}
```

Environment variable bindings in Vite:
- `VITE_IFX_OS_WEBSITE` (default: `true`)
- `VITE_IFX_OS_HOME_INTELLIGENCE` (default: `true`)
- `VITE_IFX_OS_ECONOMIC_CALENDAR` (default: `true`)
- `VITE_IFX_OS_REAL_MARKET_DATA` (default: `true`)
- `VITE_IFX_OS_EDITORIAL_RESEARCH` (default: `true`)

If any flag is toggled to `false`, the system falls back safely to clean baseline UI without crashing.

---

## 9. Adversarial Test Cases to Cover in Phase 7

1. **Fake market price fallback check**: Verify no `Math.random()` or random jitter is called anywhere in the market data pathway.
2. **Stale data labeled as live**: Verify that when data exceeds 15 minutes, status is `'delayed'` or `'last_known'`, never `'live'`.
3. **Missing market provider**: Verify that when TwelveData API fails or key is missing, UI renders `"Data temporarily unavailable"` with zero synthetic prices.
4. **Unsupported statistic check**: Verify no ungrounded win rates (>90%) or unverified client counts are displayed on public pages.
5. **Unpublished/rejected article isolation**: Verify that `DRAFT` or `REJECTED` Phase 6 editorial objects are never returned by the website adapter.
6. **Internal AI metadata isolation**: Verify that Gemini prompt strings, reasoning tokens, and quality gate debug logs never leak into website API responses.
7. **Economic calendar null handling**: Verify missing `actual`, `forecast`, or `revised_previous` values render cleanly as `"—"` and are never synthesized.
8. **Scenario conditionality check**: Verify all scenarios display explicit conditions, confidence ratings, and invalidation rules.
