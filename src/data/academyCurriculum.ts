import { pickHqCategoryPhoto } from "../utils/hqEditorialPhotos";

const usedAcademyBannerKeys = new Set<string>();

export interface AcademyMcqQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface AcademyReference {
  title: string;
  source: string;
  url: string;
}

export interface AcademyCaseStudy {
  pair: string;
  assetClass: "FX" | "Crypto" | "Metals" | "Rates" | "Systems";
  session: string;
  setup: string;
  entry: string;
  stopLoss: string;
  target: string;
  rr: string;
  walkthrough: string;
  visualLevels: number[];
}

export interface AcademyLesson {
  id: string;
  courseCode: string;
  facultyChair: string;
  title: string;
  duration: string;
  summary: string;
  visualBannerUrl?: string;
  keyTakeaways?: string[];
  caseStudy?: AcademyCaseStudy;
  content: string;
  qaPrompt: string;
  qaAnswer: string;
  references: AcademyReference[];
  mcqs: AcademyMcqQuestion[];
}

export interface AcademyTrack {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  visualBannerUrl?: string;
  badgeText?: string;
  isFree: boolean;
  level: string;
  duration: string;
  lessons: AcademyLesson[];
}

export interface InstitutionalGlossaryTerm {
  term: string;
  category: "FX" | "Crypto" | "Macro" | "Quant" | "Execution";
  definition: string;
  formula?: string;
}

export const INSTITUTIONAL_GLOSSARY_FLASHCARDS: InstitutionalGlossaryTerm[] = [
  { term: "8h Perpetual Funding Rate", category: "Crypto", definition: "Periodic cash-flow transferred between long and short crypto perp holders based on perp mark vs spot index basis, keeping perps anchored without expiry.", formula: "Carry = Notional × Σ Funding(8h)" },
  { term: "BTIC (Basis Trade at Index Close)", category: "Crypto", definition: "CME benchmark mechanism executing regulated BTC/ETH futures relative to the daily CF Bitcoin Reference Rate (BRR) spot index close." },
  { term: "SOFR / OIS Forward Curve", category: "Macro", definition: "Overnight Index Swap pricing reflecting exact basis-point probabilities for upcoming FOMC and ECB policy meetings." },
  { term: "TIPS Real Yield (10Y)", category: "Macro", definition: "Inflation-adjusted US sovereign bond return driving multi-week capital rotation into or out of non-yielding XAU/USD and high-beta Crypto.", formula: "r_real = y_10Y − π_breakeven" },
  { term: "Liquidity Sweep vs. BOS", category: "FX", definition: "Stop-absorption wicks pierce equal highs/lows and snap back inside range; genuine Break of Structure requires full candle-body acceptance beyond swing levels." },
  { term: "Fair Value Gap (FVG)", category: "FX", definition: "Three-candle displacement inefficiency where Candle 1 wick and Candle 3 wick fail to overlap, marking thin orderbook zones targeted on pullbacks." },
  { term: "CFTC TFF Managed Money Index", category: "Macro", definition: "Weekly CFTC Futures percentile normalizing leveraged CTA/hedge-fund net positioning against 3-year open interest to spot crowded unwind extremes." },
  { term: "Fractional Kelly (0.25x f*)", category: "Quant", definition: "Sizing at one-quarter optimal geometric Kelly fraction cuts equity drawdown volatility over 90% under real-world win-rate uncertainty.", formula: "f* = W − (1 − W) / R" },
  { term: "Van Tharp SQN", category: "Quant", definition: "System Quality Number measuring expectancy divided by R-multiple standard deviation scaled by sqrt(N). Above 2.2 signals repeatable institutional edge.", formula: "SQN = √N × (μ_R / σ_R)" },
  { term: "MAE / MFE Capture Ratio", category: "Execution", definition: "Measures how deeply trades dipped against stop-loss (MAE) versus peak unrealized gain (MFE) vs final realized capture inside Tradebook Pro.", formula: "Capture = Realized Pips / MFE Pips" },
  { term: "Zero-Password IPC Webhook", category: "Execution", definition: "Scoped read-only outbound push from MT5 OnTradeTransaction() or Python bridge sending executed deal fills without exposing broker master passwords." },
  { term: "Calendar T-15m Kill-Switch", category: "Execution", definition: "Deterministic pre-event lockout halting new tight-stop market entries 15 minutes before CPI/NFP/FOMC to dodge 3x-10x spread explosions." },
];

export interface TraderReview {
  name: string;
  focus: string;
  quote: string;
}

export const FACULTY_CHAIRS_15: string[] = [
  "FX Spot Microstructure Chair",
  "Crypto Spot & Orderbook Chair",
  "Perpetual Futures & Funding Chair",
  "Bullion & Real Yield Chair",
  "Sovereign G10 Rates Chair",
  "Central Bank OIS Curve Chair",
  "Session Liquidity Geometry Chair",
  "Auction Market Equilibrium Chair",
  "Non-Gaussian Position Sizing Chair",
  "Prop Drawdown & Ruin Calculus Chair",
  "Statistical Expectancy Chair",
  "CFTC COT Flow Chair",
  "ECN Spread & Latency Chair",
  "Monte Carlo Dispersion Chair",
  "MQL5 & Zero-Password IPC Chair",
];

export const ACADEMY_TRACKS: AcademyTrack[] = [
  {
    id: "track-01",
    number: "Track 01",
    title: "Complete Zero-to-Mastery FX & Crypto Manual",
    subtitle: "100% Free Open-Access Cohort Foundation — 6 institutional lectures covering Spot FX mechanics, Crypto perpetuals & CME futures, liquidity structure, drawdown math, macro catalysts, and systematic execution.",
    visualBannerUrl: pickHqCategoryPhoto("academy", "track-01-fx-crypto-manual", usedAcademyBannerKeys, 1400, "webp"),
    badgeText: "Free Open Cohort Track",
    isFree: true,
    level: "Zero to Mastery",
    duration: "6 Lectures | 6.0 hrs",
    lessons: [
      {
        id: "t1-l1",
        courseCode: "FIN-101",
        facultyChair: "FX Spot Microstructure & Crypto Perpetuals Chairs",
        title: "Lesson 01 | FX Quotes, Crypto Spot vs. Perps, Pips, Funding & True Execution Cost",
        duration: "60 min",
        summary: "From zero to precision: FX quote conventions, contract lots, Crypto perpetual funding settlement, mark-price liquidation buffers, and true round-turn cost.",
        visualBannerUrl: pickHqCategoryPhoto("majors", "t1-l1-quote-conventions", usedAcademyBannerKeys, 1400, "webp"),
        keyTakeaways: [
          "Raw ECN ($7/lot + 0.1p spread) cuts execution drag ~50% vs zero-commission 1.8-pip retail markups.",
          "Crypto Perp liquidation engines trigger off smoothed Mark Price index—never set stops past liquidation margin.",
          "Both 8h Crypto funding carry and Wednesday 3x FX bank swaps must be audited prior to swing holds.",
        ],
        caseStudy: {
          pair: "BTCUSDT Perp & EUR/USD Spot",
          assetClass: "Crypto",
          session: "NY ETF Overlap (13:30-16:30 UTC)",
          setup: "ECN / Maker Cost Compression vs Retail Spread Tax",
          entry: "EUR/USD 1.08500 (1.0 lot) | BTCUSDT $92,400 (0.5 BTC)",
          stopLoss: "EUR 1.08350 (-15p) | BTC $91,500 (-$900)",
          target: "EUR 1.08950 (+45p) | BTC $95,100 (+$2,700)",
          rr: "1 : 3.0",
          walkthrough: "Switching EUR/USD execution from 1.8p retail markup ($18) to Raw ECN ($9 all-in) saves $900 per 100 tickets. On BTCUSDT, posting Maker Limit entry + exit (0.02% each) saves $28 in round-turn taker fees per trade before 8h funding carry.",
          visualLevels: [18, 22, 19, 25, 21, 30, 34, 42],
        },
        content: `### 1. How Institutional FX Quotes & Crypto Contracts Are Priced
Every spot FX quote compares a **base currency** against a **quote currency**. In \`EUR/USD = 1.08500\`, 1 Euro costs 1.08500 US Dollars. When the rate moves to \`1.08600\`, EUR gained \`10.0 pips\`.

- **FX & Metals Tick Conventions:** For non-JPY pairs quoted to 5 decimals, \`1 pip = 0.0001\` (the 5th digit is a \`0.1 pip\` pipette). For \`USD/JPY\`, \`1 pip = 0.01\`. For Spot Gold (\`XAU/USD\`), a \`$1.00\` nominal move equals \`10 standard pips\` (or \`100 MT5 points\`).
- **Contract Sizing (FX):** **Standard Lot (1.00)** = \`100,000\` units (~\\$10/pip on EUR/USD); **Mini (0.10)** = \`10,000\` (~\\$1/pip); **Micro (0.01)** = \`1,000\` (~\\$0.10/pip).
- **Crypto Spot vs. Perpetual Swaps (\`BTC/USDT\`, \`ETH/USD\`, \`SOL/USD\`):** Spot trades convey full coin ownership without expiry or funding charges. **Perpetual futures** have no settlement date and anchor index tracking via an **8-hour Funding Rate** paid between longs and shorts whenever mark price diverges from spot index.

### 2. Leverage vs. Liquidation & True All-In Cost
High nominal leverage lowers initial **margin deposit**, never stop-loss risk—except in leveraged crypto perpetuals, where exchange auto-liquidation uses **Mark Price** (smoothed index) rather than noisy Last Price wicks. Never set a stop loss beyond your liquidation threshold.

$$\\text{Round-Turn Cost}_{\\text{FX}} = \\text{Spread (pips)} + \\frac{\\text{Commission (\\$/lot)}}{\\text{Pip Value}} + \\text{Slippage}$$

$$\\text{Perp Carry Cost} = \\text{Notional Size} \\times \\left(\\text{Entry/Exit Taker Fees} + \\sum \\text{Funding Rate}_{8h}\\right)$$

### 3. Pre-Lesson 02 Practical Verification
1. Inspect your MT5 Contract Specification (\`Tick Size\`, \`Contract Size\`, \`3-Day Swap Day\`) alongside your crypto perpetual venue's Maker vs. Taker fee schedule.
2. Benchmark London Open ECN raw spreads against off-hours rollover pricing before placing any live limit or market order.
3. Verify both your invalidation dollar loss and crypto liquidation margin buffer mathematically prior to entry.`,
        qaPrompt: "If you execute 1.00 lot EUR/USD with a 15-pip stop loss and $7 round-turn ECN commission, or enter $50,000 BTCUSDT Perp with a 0.05% taker fee on entry and exit before funding, what are your base costs?",
        qaAnswer: "EUR/USD risk before slippage is $157 ($150 stop distance + $7 commission). The $50,000 BTCUSDT perp pays $50 in round-turn taker fees ($25 entry + $25 exit) before 8-hour funding settlements.",
        references: [
          {
            title: "Triennial Central Bank Survey of FX & OTC Derivatives Markets",
            source: "Bank for International Settlements (BIS)",
            url: "https://data.bis.org/topics/DER",
          },
          {
            title: "MIT OCW 15.401 Finance Theory I — Forward & Derivative Pricing",
            source: "MIT OpenCourseWare",
            url: "https://ocw.mit.edu/courses/15-401-finance-theory-i-fall-2008/",
          },
        ],
        mcqs: [
          {
            id: "t1-l1-q1",
            question: "Which mechanism keeps a Crypto Perpetual Futures contract anchored near its underlying Spot Index price without a calendar expiry date?",
            options: [
              "Quarterly triple-witching physical delivery",
              "Periodic 8-hour Funding Rate payments exchanged between longs and shorts",
              "Fixed overnight central bank swap windows at 22:00 GMT",
              "Widening taker bid-ask spreads above 1.5%",
            ],
            correctIndex: 1,
            explanation: "Perpetual futures lack a maturity date and instead transfer periodic funding payments (typically every 8 hours) between long and short positions based on the premium over spot index.",
          },
          {
            id: "t1-l1-q2",
            question: "Trading 1.00 standard lot EUR/USD with a 20-pip stop loss, $7 round-turn commission, and 0.3 pips slippage costs what total realized dollar loss if stopped out?",
            options: ["$200.00", "$207.00", "$210.00", "$230.00"],
            correctIndex: 2,
            explanation: "20 pips × $10/pip = $200 price distance, plus $7 commission and $3 slippage (0.3 × $10) = $210.00 total realized loss.",
          },
          {
            id: "t1-l1-q3",
            question: "Why can a 'zero-commission' retail FX spread of 1.8 pips cost more over 100 standard-lot tickets than a 0.2-pip raw ECN account charging $7/lot?",
            options: [
              "Raw ECN accounts forbid stop-loss orders during London Open",
              "Zero-commission retail accounts carry $1,800 spread cost vs. $900 ($200 spread + $700 commission) on raw ECN",
              "Slippage only occurs on fixed-spread commission accounts",
              "1.8 pips is always mathematically identical to $7 round-turn",
            ],
            correctIndex: 1,
            explanation: "On EUR/USD, 1.8 pips equals $18 per standard lot ($1,800 per 100 trades), whereas 0.2 pips ($2) plus $7 commission totals $9 per lot ($900), cutting drag in half.",
          },
        ],
      },
      {
        id: "t1-l2",
        courseCode: "FIN-102",
        facultyChair: "Auction Market Equilibrium & Orderbook Chairs",
        title: "Lesson 02 | Market Structure, Liquidity Sweeps & Multi-Timeframe Context",
        duration: "60 min",
        summary: "Distinguishing objective structural breaks (BOS) from stop-run sweeps, mapping 50% dealing-range equilibrium across FX and Crypto.",
        visualBannerUrl: pickHqCategoryPhoto("academy", "t1-l2-market-structure-sweeps", usedAcademyBannerKeys, 1400, "webp"),
        content: `### 1. Objective Market Structure vs. Retail Noise
Institutional flows oscillate between **liquidity accumulation** and **directional repricing**:
- **Bullish Regime:** Protected Higher Lows (HL) drive successive Higher Highs (HH). Structural integrity holds until an active HL breaks on a decisive candle body close.
- **Bearish Regime:** Protected Lower Highs (LH) suppress price into Lower Lows (LL).
- **Liquidity Sweep vs. Break of Structure (BOS):** In both \`XAU/USD\` and \`BTC/USDT\`, stop clusters rest immediately above obvious double tops and below equal lows. A rapid wick beyond a level followed by an immediate close back inside the prior range signals **stop absorption (liquidity sweep)**—not structural continuation. Wait for full candle-body acceptance beyond the level.

### 2. Top-Down Dealing Range Workflow (Weekly -> H4 -> 15m)
1. **Daily / Weekly:** Plot primary external swing liquidity pools and macro bias.
2. **4-Hour Dealing Range:** Anchor recent Swing Low ($0\\%$) to Swing High ($100\\%$). Levels below the **$50\\%$ Equilibrium** form Discount; levels above form Premium.
3. **15m / 5m Execution Chart:** Restrict long entries to H4 Discount after a local sweep + lower-timeframe shift during active session volume. Never initiate longs at upper H4 Premium after consecutive extended candles.

### 3. Crypto & Weekend Gap Discipline
Because crypto exchanges trade \`24/7\` while CME Bitcoin Futures and FX Interbank desks close Friday evenings, CME weekend price gaps often attract Monday mean-reversion fills around the London/NY open overlap.`,
        qaPrompt: "How does an institutional desk separate a valid Break of Structure (BOS) from a stop-hunt wick in EUR/USD or BTC/USDT?",
        qaAnswer: "A genuine BOS requires a full candle body close and follow-through displacement beyond the swing high/low, whereas a liquidity sweep pierces the extreme with a wick and snaps back inside the range.",
        references: [
          {
            title: "MIT OCW 18.642 Topics in Mathematics with Applications in Finance",
            source: "MIT OpenCourseWare",
            url: "https://ocw.mit.edu/courses/18-642-topics-in-mathematics-with-applications-in-finance-fall-2024/",
          },
          {
            title: "Foreign Exchange Market Structure & Execution Liquidity",
            source: "Bank for International Settlements (BIS)",
            url: "https://data.bis.org/topics/DER",
          },
        ],
        mcqs: [
          {
            id: "t1-l2-q1",
            question: "In an uptrending 4H dealing range spanning 1.0800 (low) to 1.0900 (high), where does the 50% equilibrium threshold sit?",
            options: ["1.0825", "1.0850", "1.0875", "1.0900"],
            correctIndex: 1,
            explanation: "The 50% equilibrium midpoint is (1.0800 + 1.0900) / 2 = 1.0850; prices below 1.0850 sit in Discount for asymmetric long risk-reward.",
          },
          {
            id: "t1-l2-q2",
            question: "Price spikes 12 pips above equal Daily highs during thin volume and immediately closes the H1 candle back below those highs. What occurred?",
            options: [
              "Confirmed multi-week bullish expansion",
              "Buy-side liquidity sweep absorbing resting buy stops",
              "Zero-slippage institutional breakout",
              "Bank rollover swap adjustment",
            ],
            correctIndex: 1,
            explanation: "Triggering stops above equal highs without holding a candle-body close above them indicates liquidity absorption (sweep) rather than genuine continuation.",
          },
          {
            id: "t1-l2-q3",
            question: "When top-down mapping Daily, H4, and 15m charts, what is the role of the 15m chart?",
            options: [
              "Overriding the Weekly central bank bias",
              "Precision entry timing after price tests an H4 Discount or Premium zone during an active session",
              "Calculating annual sovereign swap rates",
              "Ignoring higher-timeframe stop placement",
            ],
            correctIndex: 1,
            explanation: "Higher timeframes define bias and key structural zones; lower timeframes refine stop distance and entry timing only once HTF levels engage.",
          },
        ],
      },
      {
        id: "t1-l3",
        courseCode: "FIN-103",
        facultyChair: "Session Liquidity Geometry Chair",
        title: "Lesson 03 | Venue-Aware 24h Liquidity Clock: Asia, London, NY ETF Overlap & Bank Rollover",
        duration: "60 min",
        summary: "Synchronizing spot FX, exchange-traded FX futures, Gold, and Crypto ETF liquidity hand-offs with venue-specific sessions, benchmark windows, and rollover controls.",
        visualBannerUrl: pickHqCategoryPhoto("central_banks", "t1-l3-session-liquidity-clock", usedAcademyBannerKeys, 1400, "webp"),
        content: `### 1. Time-of-Day Institutional Flow (UTC / GMT)
Intraday volatility and spread efficiency cluster tightly around regional clearing windows:

| Window | Core Hours (GMT) | Market Behavior | Execution Policy |
| :--- | :--- | :--- | :--- |
| **Asian Range** | \`00:00 - 06:00\` | Range compression in EUR/GBP; active for JPY/AUD/Asia crypto | Plot Asian High & Low boundaries; avoid forced trend breakout buys |
| **London Open** | \`07:00 - 10:30\` | Institutional sweep of Asian extreme into true daily trend | Execute post-sweep reclaim on EUR/USD, GBP/USD, XAU/USD |
| **NY + Spot ETF Overlap** | \`13:00 - 16:30\` | Peak G10 FX + XAU + US equities & Spot BTC/ETH ETF creations | Highest follow-through window; US CPI/NFP drops at \`13:30 GMT\` |
| **Bank Rollover Gate** | \`21:30 - 23:00\` | Thin interbank depth, \`3x-10x\` spreads, daily swap charges | Mandatory no-new-entry lock for intraday stops |

### 2. Why Crypto Also Tracks NY Cash Hours
Although spot crypto never closes, institutional basis arbitrage, US spot ETF creation/redemption flows, and macro dollar correlations concentrate real volume between \`13:00 - 17:00 GMT\`. Filtering entries to the two highest-volume windows daily raises signal-to-noise ratio immediately without changing indicators.

### 3. 2026 Venue-Clock Addendum — OSE FX Futures
**Edition:** \`FIN-103-2026.12\` · **Revision:** \`2\` · **Facts reviewed:** \`2026-12-21\`

Osaka Exchange (OSE) opened cash-settled **USD/JPY, CNH/JPY, and EUR/JPY futures** on **13 April 2026**. The auction market has a day session of **08:45-15:45 JST** and a night session of **17:00-06:00 JST the following day**. The contracts use WMR FX benchmarks; the final settlement price is based on the 17:00 JST intraday spot mid-rate on the last trading day. Contract units are USD 10,000, CNH 100,000, and EUR 10,000 respectively.

| Source fact | Publisher | Publication date | Effective date | Venue | Instrument |
| :--- | :--- | :--- | :--- | :--- | :--- |
| FX-futures rule revision and sessions | Osaka Exchange, Inc. / Japan Exchange Group | 28 Jan 2026 | 13 Apr 2026 | OSE (J-GATE) | USD/JPY, CNH/JPY, EUR/JPY futures |
| Live contract specification and controls | Japan Exchange Group | Current specification, reviewed 12 Dec 2026 | 13 Apr 2026 opening date | OSE | Same contracts; WMR benchmark, price limits and circuit breaker |

**Execution implication:** Do not label all \`00:00-06:00 UTC\` price action as a uniformly quiet 'Asian range.' OSE's day session maps to **23:45-06:45 UTC** and its night session to **08:00-21:00 UTC** while Japan is on JST (UTC+9). A USD/JPY or CNH/JPY setup must record whether OSE is in day, night, pre-open, or closed state, and whether the 17:00 JST WMR benchmark window is approaching.

**Worked example:** A trader sees USD/JPY break the overnight high at 00:10 UTC. Under the old generic rule this may be tagged simply 'Asian breakout.' Under the venue-aware rule, 00:10 UTC is 09:10 JST, inside the OSE day session. The trader records OSE as open, waits for cash-market follow-through instead of fading automatically, sizes from the spot invalidation, and separately notes any futures premium or discount rather than treating the futures quote as spot.

**Tradebook journaling exercise:** For five USD/JPY or CNH/JPY observations, record \`UTC timestamp\`, \`JST timestamp\`, \`OSE state (day/night/pre-open/closed)\`, \`spot pair\`, \`front futures contract\`, \`spot-futures basis\`, \`distance to 17:00 JST WMR window\`, \`spread\`, \`slippage\`, \`MAE\`, \`MFE\`, and whether the setup would have been misclassified by the old generic Asian-range tag. After five observations, compare median spread and false-break rate by OSE state.

### 4. CME Public-Website Data Freshness Control
From **12 December 2026**, a logged-out visitor to cmegroup.com or the CME Group app no longer receives continuously refreshed 10-minute-delayed futures and options prices. Last-trade prices refresh as an **hourly snapshot**: CME captures one snapshot at 05 minutes past the hour, publishes it no earlier than 15 minutes past, and leaves it static until the next hourly publication. End-of-day settlement, volume, open-interest, and OHLC statistics remain at the prior trading day's values until 07:00 CT on the next business day. By **18 December 2026**, fixing prices, markers, final settlements, and named analytics require complimentary site registration. From **1 January 2027**, the consolidated Daily Bulletin schedule moves to preliminary reports at approximately 07:00 CT and final reports at 10:00 CT.

| Source fact | Publisher | Publication date | Effective date | Venue / data surface | Instrument |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Logged-out hourly snapshots, next-day statistics, registered reference tools, and revised Daily Bulletin schedule | CME Group | 04 Dec 2026 | 12 Dec 2026; by 18 Dec 2026; 01 Jan 2027 | cmegroup.com and CME Group app | CME futures and options, including FX; settlement/reference data and analytics |

**Execution implication:** An unchanged logged-out CME quote does **not** prove that the market is flat. Treat the public page as a timestamped research snapshot, not an executable or trade-timestamp-quality price. Use a logged-in CME view, licensed real-time API/DataMine feed, or authorised market-data vendor when the playbook requires current basis, slippage, or execution-quality measurements.

**Worked freshness example:** A CME FX futures snapshot captured at **10:05 CT** publishes no earlier than **10:15 CT** and remains visible until the next snapshot publishes after **11:15 CT**. If a trader observes that page at **10:52 CT**, the journal must store \`source_captured_at=10:05 CT\`, \`observed_at=10:52 CT\`, and \`staleness_at_observation=47m\`. The value may support context, but it must be excluded from live spot-futures basis, slippage, and fill-quality calculations.

**Tradebook journaling exercise:** For five CME-linked FX observations, record \`provider\`, \`access mode (logged-out/logged-in/licensed vendor)\`, \`instrument\`, \`source captured at\`, \`observed at\`, \`stated delay\`, \`calculated staleness\`, \`freshness class (live/delayed/hourly/prior-day)\`, \`settlement availability\`, and \`authorised substitute source\`. Then identify every metric that would be invalid if the hourly or prior-day value were mistaken for a live quote.

### 5. WMR VND Trade-Based Local-Close Control
On **23 October 2026**, FTSE Russell concluded its VND consultation and confirmed that WMR would introduce **LSEG Matching trade and order data** for onshore VND spot rates, make VND a **local-close currency for both Spot and Forward rates**, and publish the trade-currency spot service on a half-hourly basis. The VND market window is **02:00-10:00 GMT**, and the methodology became effective on **9 November 2026**.

| Source fact | Publisher | Publication date | Effective date | Venue / benchmark | Instrument |
| :--- | :--- | :--- | :--- | :--- | :--- |
| VND changed from a quoted non-trade input to onshore LSEG Matching trade/order data; local-close window 02:00-10:00 GMT; half-hourly trade-currency RICs | FTSE Russell / FTSE International Limited | 23 Oct 2026 | 9 Nov 2026 | LSEG Matching / WMR FX Benchmarks | Onshore VND Spot and Forward benchmark rates |

**Execution implication:** Do not treat every USD/VND reference as interchangeable. For benchmark-relative analysis, record whether the observation is the WMR trade-based rate, the 10:00 GMT local close, a half-hourly WMR publication, or another quoted/data-vendor rate. Keep onshore VND distinct from offshore or indicative proxies, and never compare observations without matching timestamp, market window, and data rights.

**Worked example:** A treasury trader reviews USD/VND at **09:50 GMT**, ten minutes before the WMR VND local close. The playbook tags \`benchmark=WMR\`, \`venue=LSEG Matching\`, \`market=onshore\`, \`window_state=pre-close\`, and \`effective_methodology=2026-11-09\`. A separate vendor quote observed at 10:05 GMT is retained as context but is not substituted for the WMR local-close value when measuring benchmark slippage.

**Tradebook journaling exercise:** For five VND observations spanning at least two days, record \`pair\`, \`onshore/offshore status\`, \`provider\`, \`venue/input type\`, \`observation GMT\`, \`WMR window state (pre-open/open/pre-close/closed)\`, \`publication frequency\`, \`distance to 10:00 GMT local close\`, \`benchmark value\`, \`execution value\`, and \`benchmark slippage\`. Then flag any comparison that mixed an indicative quote with the trade-based WMR rate or mismatched timestamps.

### 6. CME Micro FX Tick-Size Migration Control
CME Group published this change on **14 December 2026**. Effective **Sunday, 31 January 2027** for trade date **Monday, 1 February 2027**, CME will halve the MDP 3.0 minimum price increment for five Micro FX futures: M6E, M6A, MCD, and MSF from **0.000100000 to 0.000050000**, and MJY from **0.000001000 to 0.000000500**. Customer testing opened in New Release on **20 December 2026**. Until the effective trade date, retain the current production increment.

| Source fact | Publisher | Publication date | Effective date | Venue | Instrument |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Tag 969 minimum price increment is halved; New Release testing opened 20 Dec 2026 | CME Group | 14 Dec 2026 | 31 Jan 2027 (trade date 1 Feb 2027) | CME Globex; contracts subject to CME rules | Micro EUR/USD (M6E), AUD/USD (M6A), CAD/USD (MCD), CHF/USD (MSF), and JPY/USD (MJY) futures |

**Execution implication:** Make tick size a dated venue attribute, not a permanent symbol constant. Before the 1 February 2027 trade date, validate production orders with the current increment; after cutover, load the new increment from the CME security definition and recalculate stop distance, target distance, slippage, and replay ladders. Reject an order or journal import whose price grid conflicts with the increment effective for its trade date.

**Worked example:** For M6E, an entry at **1.10000** with a stop at **1.09950** spans **0.00050**. Under the current 0.00010 increment that is **5 ticks**; from trade date 1 February 2027, under the 0.00005 increment, the same price distance is **10 ticks**. The economic price distance is unchanged, but tick-count analytics and order-grid validation must use the date-correct increment.

**Tradebook journaling exercise:** Record five Micro FX orders across test and production contexts with \`trade date\`, \`symbol\`, \`venue\`, \`environment (New Release/production)\`, \`security-definition timestamp\`, \`effective tick size\`, \`entry\`, \`stop\`, \`target\`, \`stop ticks\`, \`target ticks\`, and \`grid-valid yes/no\`. Recalculate each order under both increments, then flag any pre-cutover production order priced on the new grid or post-cutover replay still using the old grid.`,
        qaPrompt: "Why does restricting intraday trading to London Open (07:00-10:30 GMT) and NY Overlap (13:00-16:30 GMT) lift win rate without changing entry signals?",
        qaAnswer: "Concentrated institutional volume reduces false breakouts and tightens spreads, whereas dead mid-session hours and 21:30-23:00 GMT rollover punish stops with mean-reverting noise and spread expansion.",
        references: [
          {
            title: "Update to Our Market Data Online Access Policy",
            source: "CME Group (published 2026-12-04; effective 2026-12-12, 2026-12-18 and 2027-01-01)",
            url: "https://www.cmegroup.com/articles/2026/update-to-our-market-data-online-access-policy.html",
          },
          {
            title: "Revisions to Business Regulations — Listing of FX Futures",
            source: "Osaka Exchange, Inc. / Japan Exchange Group (published 2026-01-28; effective 2026-04-13)",
            url: "https://www.jpx.co.jp/english/rules-participants/rules/revise/vk0khi000000qu1k-att/Outline.pdf",
          },
          {
            title: "FX Futures Contract Specifications",
            source: "Japan Exchange Group (opening date 2026-04-13; reviewed 2026-12-12)",
            url: "https://www.jpx.co.jp/english/derivatives/products/fx/fx-futures/01.html",
          },
          {
            title: "WMR Spot Rate VND as Trade Currency Market Consultation — Conclusion",
            source: "FTSE Russell / FTSE International Limited (published 2026-10-23; effective 2026-11-09)",
            url: "https://research.ftserussell.com/products/index-notices/home/getnotice/?id=2622298",
          },
          {
            title: "CME Globex Notice: Change to Minimum Price Increment for Select Micro FX Futures",
            source: "CME Group (published 2026-12-14; effective 2027-01-31 for trade date 2027-02-01)",
            url: "https://www.cmegroup.com/notices/electronic-trading/2026/12/20261214.html#change-to-minimum-price-increment-for-select-micro-fx-futures-january-31",
          },
          {
            title: "FX Execution & Time-of-Day Liquidity Clustering",
            source: "Bank for International Settlements (BIS)",
            url: "https://data.bis.org/topics/DER",
          },
          {
            title: "FOMC Calendar & Scheduled US Macro Release Hours",
            source: "Board of Governors of the Federal Reserve System",
            url: "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm",
          },
        ],
        mcqs: [
          {
            id: "t1-l3-q1",
            question: "During which UTC/GMT window do G10 FX spreads widen 3x-10x while daily overnight swap accounting settles?",
            options: ["07:30-09:00 GMT", "13:30-15:00 GMT", "21:30-23:00 GMT", "03:00-05:00 GMT"],
            correctIndex: 2,
            explanation: "Interbank order books thin sharply around NY close/rollover (21:30-23:00 GMT), creating transient spread spikes that frequently clip tight intraday stops.",
          },
          {
            id: "t1-l3-q2",
            question: "Why does BTC/USD volatility spike sharply around 13:30-16:30 GMT despite trading 24/7?",
            options: [
              "Binance shuts down matching engines before London Open",
              "US macroeconomic data (13:30 GMT) and US Spot ETF / Nasdaq liquidity flows dominate institutional order routing",
              "Crypto funding only calculates once per week on Tuesday",
              "Miners stop producing blocks outside NY hours",
            ],
            correctIndex: 1,
            explanation: "Since spot ETFs and US macro Treasuries trade during New York hours, institutional BTC allocation and dollar-liquidity hedging peak in the NY window.",
          },
          {
            id: "t1-l3-q3",
            question: "What is the standard institutional use for the 00:00-06:00 GMT Asian Range on EUR/USD and XAU/USD?",
            options: [
              "Escalating lot size 3x during flat consolidation",
              "Marking Asian High/Low boundaries to watch for a London Open liquidity sweep",
              "Holding zero stop-loss positions overnight without swaps",
              "Disabling economic calendar filters",
            ],
            correctIndex: 1,
            explanation: "London desks frequently sweep one extreme of the tight Asian consolidation range before establishing directional daily displacement.",
          },
        ],
      },
      {
        id: "t1-l4",
        courseCode: "FIN-104",
        facultyChair: "Non-Gaussian Sizing & Prop Drawdown Calculus Chairs",
        title: "Lesson 04 | Fat-Tailed Risk Math, Expectancy & <4.5% Prop Drawdown Survival",
        duration: "60 min",
        summary: "Dynamic equity-fractional lot equations, Kelly decay under estimation error, and surviving 7-loss volatility clusters inside funded prop limits.",
        visualBannerUrl: pickHqCategoryPhoto("regulation", "t1-l4-fat-tailed-risk-math", usedAcademyBannerKeys, 1400, "webp"),
        content: `### 1. Fat Tails Destroy Static-Lot Sizing
Financial return distributions exhibit **leptokurtosis (fat tails)** and **volatility clustering**: losing streaks of \`6 to 9\` consecutive stopped tickets occur far more often than Gaussian coin-toss assumptions suggest. Always compute contract quantity dynamically from **current equity** and **stop distance**:

$$\\text{Lots}_{\\text{FX}} = \\frac{\\text{Account Equity} \\times r}{\\text{Stop Loss (pips)} \\times \\text{Pip Value per 1.0 Lot}}$$

$$\\text{Units}_{\\text{Crypto}} = \\frac{\\text{Account Equity} \\times r}{|\\text{Entry} - \\text{Stop}| + (\\text{Fee}_{\\text{rt}} \\times \\text{Entry})}$$

- **Prop Evaluation Risk Rule:** Keep per-ticket risk $r \\in [0.25\\%, 0.50\\%]$. Under compounded sizing at $r = 0.40\\%$, seven consecutive losses draw equity down only \`-2.77%\`, keeping a safety buffer well inside \`-4.5%\` daily and \`-8%\` overall prop drawdown rules.

### 2. Mathematical Expectancy ($E$) & Daily Circuit Breakers
$$E = (W \\times \\bar{R}_{\\text{win}}) - ((1 - W) \\times \\bar{R}_{\\text{loss}})$$

With a \`40%\` win rate, \`+2.5R\` winners, and strictly enforced \`-1.0R\` stops: $E = (0.40 \\times 2.5) - (0.60 \\times 1.0) = +0.40\\text{R}$ per ticket over a large sample. Enforce a hard **-1.5% to -2.0% Daily Loss Circuit Breaker** so tilt never transforms a controlled losing afternoon into an account breach.`,
        qaPrompt: "At 0.40% compounded equity risk per trade, what is the cumulative drawdown after 7 consecutive stop-outs, and why is that vital for a 5% daily prop cap?",
        qaAnswer: "1 - (0.996)^7 = 2.77% drawdown, preserving more than 2.2% of buffer below a 5% daily drawdown breach limit.",
        references: [
          {
            title: "MIT OCW 18.642 Stochastic Risk & Portfolio Drawdown Variance",
            source: "MIT OpenCourseWare",
            url: "https://ocw.mit.edu/courses/18-642-topics-in-mathematics-with-applications-in-finance-fall-2024/",
          },
          {
            title: "CFTC Risk Disclosure & Leverage Concentration Advisory",
            source: "Commodity Futures Trading Commission (CFTC)",
            url: "https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm",
          },
        ],
        mcqs: [
          {
            id: "t1-l4-q1",
            question: "A strategy achieves a 45% win rate with +2.0R average winners and -1.0R strict losers. What is its per-trade mathematical expectancy (E)?",
            options: ["+0.15R", "+0.35R", "+0.55R", "-0.10R"],
            correctIndex: 1,
            explanation: "E = (0.45 × 2.0) - (0.55 × 1.0) = 0.90 - 0.55 = +0.35R expected gain per trade across a valid sample.",
          },
          {
            id: "t1-l4-q2",
            question: "On a $100,000 funded prop account risking 0.50% ($500) on a 25-pip EUR/USD stop ($10/pip per lot), what exact lot size should be executed?",
            options: ["0.50 lots", "1.00 lot", "2.00 lots", "5.00 lots"],
            correctIndex: 2,
            explanation: "Lots = $500 / (25 pips × $10) = $500 / $250 = 2.00 standard lots.",
          },
          {
            id: "t1-l4-q3",
            question: "Why do systematic desks cap personal daily loss at -1.5% to -2.0% even when a prop evaluation allows -5.0% daily drawdown?",
            options: [
              "Brokers refuse to close losing positions below -2.0%",
              "To prevent emotional tilt and preserve cushion for unexpected news slippage or overnight gaps",
              "To ensure Kelly Criterion growth stays above 200% monthly",
              "Because swaps equal 3% every single day",
            ],
            correctIndex: 1,
            explanation: "Stopping new risk at -2.0% preserves a 3.0% safety margin for open slippage, rollover widenings, or partial close execution delays.",
          },
        ],
      },
      {
        id: "t1-l5",
        courseCode: "FIN-105",
        facultyChair: "Central Bank OIS & Sovereign Rates Chairs",
        title: "Lesson 05 | Central Bank Policy Cycles, US 10Y Real Yields & Event Risk Protocol",
        duration: "60 min",
        summary: "Decoding how Federal Reserve/ECB OIS repricing, US 10Y TIPS real yields, and Tier-1 macro catalysts drive FX, Gold, and Crypto liquidity.",
        visualBannerUrl: pickHqCategoryPhoto("gold", "t1-l5-central-bank-real-yields", usedAcademyBannerKeys, 1400, "webp"),
        content: `### 1. Why Real Yields Rule Gold, FX & High-Beta Crypto
While price action governs entry timing, **central bank forward guidance** and **US real yields** steer multi-week capital allocation:
- **G10 FX Yield Differentials:** Spot \`EUR/USD\` and \`USD/JPY\` track spreads between 2-year sovereign notes (\`US02Y - DE02Y\`, \`US02Y - JP02Y\`). When US data forces markets to strip Fed rate cuts from SOFR/OIS curves, short-end USD yields jump and carry inflows strengthen USD.
- **Gold (\`XAU/USD\`) & Real Interest Rates:** Non-yielding gold moves inversely to US 10-Year TIPS **real yields** ($r_{\\text{real}} = y_{10\\text{Y}} - \\pi_{\\text{breakeven}}$). Even when inflation rises, a hawkish central bank response lifting nominal yields faster than inflation compresses Gold.
- **Crypto Dollar Liquidity Regimes:** High real yields tighten global USD liquidity and compress high-beta crypto risk appetite; falling real yields and central bank balance-sheet easing expand liquidity.

### 2. Deterministic T-15m Tier-1 Catalyst Protocol
1. Audit the **IFXTrades Economic Calendar** before Monday London Open for \`CPI\`, \`Core PCE\`, \`NFP\`, and \`FOMC / ECB\`.
2. **T-15 Minutes Pre-Release:** Halt tight-stop scalps and avoid holding unbuffered stops directly across scheduled headline algorithms.
3. **Post-Release Rule:** Allow initial spread normalization (\`5-15 mins\`) and read rate-path repricing before entering continuation setups.`,
        qaPrompt: "Why can Spot Gold (XAU/USD) sell off abruptly immediately after a hotter-than-expected US CPI inflation report?",
        qaAnswer: "A hot CPI print pushes traders to reprice higher terminal Federal Reserve rates, driving nominal Treasury yields up faster than inflation breakevens and lifting real yields immediately.",
        references: [
          {
            title: "Federal Reserve FOMC Calendars, Minutes & Summary of Economic Projections",
            source: "Federal Reserve Board",
            url: "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm",
          },
          {
            title: "Commitment of Traders (COT) Futures Market Reports",
            source: "U.S. CFTC",
            url: "https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm",
          },
        ],
        mcqs: [
          {
            id: "t1-l5-q1",
            question: "Under the Fisher equation for real yields (r_real = y_nominal - pi_expected), which scenario typically acts as the strongest headwind against Spot Gold (XAU/USD)?",
            options: [
              "Nominal US 10Y yields falling rapidly while inflation expectations surge",
              "Nominal US 10Y yields surging higher while inflation expectations remain anchored or fall",
              "Asian session bank holidays",
              "EUR/USD spreads tightening to 0.1 pips",
            ],
            correctIndex: 1,
            explanation: "Higher nominal yields with steady/lower inflation expectations raise TIPS real yields, increasing the opportunity cost of holding non-yielding Gold.",
          },
          {
            id: "t1-l5-q2",
            question: "Which sovereign bond maturity acts as the cleanest leading gauge of 6-to-18-month central bank interest rate expectations for EUR/USD?",
            options: ["1-day overnight repo", "2-Year Sovereign Yield Spread (US02Y - DE02Y)", "30-Year mortgage issuance", "Municipal bond tax rebates"],
            correctIndex: 1,
            explanation: "The 2-year sovereign yield directly embeds market pricing for near-term Federal Reserve and ECB policy rate paths.",
          },
          {
            id: "t1-l5-q3",
            question: "What operational step should an intraday trader execute 15 minutes before Tier-1 US CPI or NFP data drops?",
            options: [
              "Double lot size and remove stop-losses to avoid wicks",
              "Pause new tight-stop entries and let post-release spread spikes settle 5-15 minutes after headline parsing",
              "Hold naked 1:500 crypto perp leverage with stops inside 0.1%",
              "Close Tradebook logging for the month",
            ],
            correctIndex: 1,
            explanation: "Interbank liquidity thins fractions of a second prior to CPI/NFP, causing slippage on resting stops; pausing new tight-stop exposure protects realized R-expectancy.",
          },
        ],
      },
      {
        id: "t1-l6",
        courseCode: "FIN-106",
        facultyChair: "Statistical Expectancy & Execution Systems Chairs",
        title: "Lesson 06 | White-Box Spec, MT5 / Crypto Execution & Tradebook Forensics Loop",
        duration: "60 min",
        summary: "Synthesizing a non-negotiable ruleset, running weekly IFX Tradebook expectancy forensics, and preparing logic for white-box verification.",
        visualBannerUrl: pickHqCategoryPhoto("indices", "t1-l6-white-box-mt5-forensics", usedAcademyBannerKeys, 1400, "webp"),
        content: `### 1. The Four-Clause Deterministic Execution Rulebook
Professional desks never improvise mid-candle. Every rule in your written specification must settle four criteria *before* order transmission:
1. **Regime & Session Gate:** Weekly/H4 structure + active London or NY session + \`T-15m\` calendar filter satisfied.
2. **Hard Structural Invalidation:** Stop price defined pre-entry on MT5 or Perp Reduce-Only order—never widened after execution.
3. **Scaling & R-Multiple Target:** Explicit partial take-profit threshold (\`1.5R-2.0R\`) and external liquidity runner target.
4. **Hard Kill-Switches:** Spread exceeds \`MaxSpread\`, daily loss hits \`-2.0%\`, or broker latency degrades.

### 2. Closed-Loop Forensics Inside IFX Tradebook Pro
After each session, sync fills via **MT5 Statement Import**, **Read-Only Investor Bridge**, or signed **Webhook Token** into \`/journal\`:
- Tag every ticket by **Setup Code**, **Session Window**, and **Macro Event Proximity**.
- Run Sunday **Weekly Expectancy Audit**: isolate and eliminate your lowest-expectancy hour or undisciplined setup category before altering entry indicators.
- Once rules leave zero human ambiguity, benchmark your EA or PineScript spec via the **Strategy Risk Auditor** (\`/auditor\`).`,
        qaPrompt: "What single weekly IFX Tradebook diagnostic usually unlocks net return gains faster than adding new entry indicators?",
        qaAnswer: "Isolating and eliminating the worst-performing session hour or rule-violation category removes negative-expectancy drag immediately.",
        references: [
          {
            title: "IFXTrades Quantitative Risk Calculators & Crypto Perp Lab",
            source: "IFXTrades Desk Infrastructure",
            url: "https://www.ifxtrades.com/calculators",
          },
          {
            title: "MIT OCW 15.401 Portfolio Performance Attribution & Risk Diagnostics",
            source: "MIT OpenCourseWare",
            url: "https://ocw.mit.edu/courses/15-401-finance-theory-i-fall-2008/",
          },
        ],
        mcqs: [
          {
            id: "t1-l6-q1",
            question: "Which four components must be settled in writing BEFORE clicking Buy or Sell in a deterministic white-box playbook?",
            options: [
              "Social media sentiment, rounded lot size, wide margin, and intuition",
              "HTF/Session context gate, pre-set hard Stop Loss invalidation, R-multiple target logic, and explicit no-trade kill-switches",
              "Martingale multiplier table and zero stop-loss buffer",
              "24/7 random entries across all Asian and rollover hours",
            ],
            correctIndex: 1,
            explanation: "Zero ambiguity requires verified regime/session timing, non-widening invalidation, pre-planned exit structure, and hard spread/daily drawdown gates.",
          },
          {
            id: "t1-l6-q2",
            question: "During a Sunday Tradebook Pro review, your London Open setups earn +0.48R expectancy while Bank Rollover entries lose -0.82R. What is the optimal immediate improvement?",
            options: [
              "Triple lot size during Bank Rollover to recover losses",
              "Enforce a hard session block eliminating Bank Rollover trades cleanly",
              "Remove stop-losses on London Open setups",
              "Switch chart colors and indicators only",
            ],
            correctIndex: 1,
            explanation: "Subtractive optimization—pruning proven negative-expectancy hours or rule violations—raises portfolio Profit Factor instantly without curve-fitting.",
          },
          {
            id: "t1-l6-q3",
            question: "Why should a strategy audit confirm <4.5% historical drawdown and spread tolerance before deploying live automated MQL5 capital?",
            options: [
              "Prop firms and live ECN feeds penalize tight scalpers whenever real spreads and slippage widen under volatility",
              "MQL5 compilers reject code with profits over $500",
              "Because MT5 cannot execute stop-losses automatically",
              "Drawdown metrics only affect stock options",
            ],
            correctIndex: 0,
            explanation: "Backtests with idealized zero spread collapse in live ECN feeds unless stress-tested against widened spreads, slippage, and cluster drawdown limits.",
          },
        ],
      },
    ],
  },
  {
    id: "track-02",
    number: "Track 02",
    title: "Central Bank Policy, Yield Curves & Macro Regimes",
    subtitle: "Unlock via Partner Broker Account or Cohort Pass — Institutional sovereign rates modeling, TIPS real-yield Gold dynamics, and CFTC TFF positioning extremes.",
    visualBannerUrl: pickHqCategoryPhoto("central_banks", "track-02-central-bank-yield-curves", usedAcademyBannerKeys, 1400, "webp"),
    badgeText: "Macro & Rates Cohort",
    isFree: false,
    level: "Intermediate",
    duration: "3 Lectures | 4.0 hrs",
    lessons: [
      {
        id: "t2-l1",
        courseCode: "FIN-201",
        facultyChair: "Bullion & Real Yield Chair",
        title: "Real Yields, US10Y & XAUUSD Macro Correlation",
        duration: "75 min",
        summary: "How TIPS real yields, SOFR forward curves, and Fed dot-plot repricing drive multi-week Spot Gold and Crypto Dollar-liquidity trends.",
        visualBannerUrl: pickHqCategoryPhoto("gold", "t2-l1-tips-real-yields-gold", usedAcademyBannerKeys, 1400, "webp"),
        keyTakeaways: [
          "Spot Gold (XAU/USD) prices inversely off 10-Year US TIPS Real Yields, not raw headline inflation alone.",
          "Hot CPI + hawkish Fed pricing lifts nominal yields faster than breakevens, causing sharp Gold selloffs.",
          "Track SOFR/OIS implied cut probabilities alongside DXY 2-year differentials before London Open.",
        ],
        caseStudy: {
          pair: "XAU/USD vs. US 10Y TIPS Real Yield",
          assetClass: "Metals",
          session: "NY Cash & Treasury Open (13:30-16:00 UTC)",
          setup: "Dovish FOMC Repricing + Real-Yield Breakdown Long",
          entry: "$2,642.50 (H1 FVG Mitigation post-Powell press conference)",
          stopLoss: "$2,630.00 (-125 pips beneath NFP sweep low)",
          target: "$2,680.00 (+375 pips at Weekly EQH liquidity)",
          rr: "1 : 3.0",
          walkthrough: "When US 10Y Real Yields rolled off 2.15% down toward 1.94% (-21 bps) while 10Y breakevens stayed firm, sovereign bullion allocation expanded. Entering at the 15m post-news H1 FVG reclaim preserved a tight $12.50 stop for 3.0R capture.",
          visualLevels: [38, 32, 26, 30, 44, 52, 61, 68],
        },
        content: `### 1. Real Yield Equilibrium on Spot Gold & High-Beta Macro
Institutional bullion desks price Spot Gold (\`XAU/USD\`) primarily as a **zero-coupon, infinite-duration real-rate asset** rather than a simple CPI inflation hedge. Whenever US 10-Year Treasury Inflation-Protected Securities (**TIPS real yields**) fall, the opportunity cost of holding non-yielding bullion declines and macro funds rotate long.

$$r_{\\text{real}} = y_{10\\text{Y Nominal}} - \\text{Breakeven Inflation}_{10\\text{Y}}$$

- **Why Hot Inflation Can Crash Gold:** If US Core CPI beats hot and forces SOFR futures to strip out 50 bps of Fed rate cuts, nominal 10Y Treasury yields surge faster than inflation expectations. Real yields spike upward, triggering rapid institutional Gold liquidations.
- **Crypto Dollar Liquidity Transmission:** High real yields tighten global USD reserve liquidity, raising funding costs and compressing high-beta Crypto (\`BTC/USD\`, \`ETH/USD\`) upside until OIS curves price dovish relief.

### 2. Daily Institutional Pre-Market Macro Stack
| Feed | Signal | Bullish Gold / EUR Regime | Bearish Gold / EUR Regime |
| :--- | :--- | :--- | :--- |
| **US 10Y TIPS Yield** | Opportunity cost of capital | Breaking below 20D low (-10+ bps) | Expanding above 20D high (+10+ bps) |
| **SOFR / Fed Funds Curve** | Market-implied Fed policy | Additional cuts priced in across next 4 meetings | Cuts stripped / terminal rate repriced higher |
| **Gold Spot vs CME OI** | Institutional participation | Rising Open Interest on up-closes | Short-covering spike with falling OI |

### 3. Execution Checkpoint
Always log whether your Gold or Crypto swing execution is **Rate-Aligned** (moving with US10Y TIPS / SOFR direction) or **Counter-Macro Scalp** (requiring half risk \`0.25%\` and tighter \`1.5R\` profit targets) inside Tradebook Pro.`,
        qaPrompt: "Why does Gold often sell off violently immediately after an unexpectedly hot US CPI report?",
        qaAnswer: "Hot CPI triggers hawkish Federal Reserve rate-path repricing in SOFR futures, driving nominal 10Y yields up faster than inflation breakevens and pushing US real yields higher.",
        references: [
          {
            title: "FOMC Monetary Policy Reports & Projections",
            source: "Federal Reserve Board",
            url: "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm",
          },
          {
            title: "MIT OCW 15.401 Fixed Income, Yield Curves & Duration",
            source: "MIT OpenCourseWare",
            url: "https://ocw.mit.edu/courses/15-401-finance-theory-i-fall-2008/",
          },
        ],
        mcqs: [
          {
            id: "t2-l1-q1",
            question: "If US 10Y nominal yields drop 20 bps while 10Y inflation breakevens stay unchanged, how do real yields move?",
            options: ["Real yields rise 20 bps", "Real yields fall 20 bps, generally supporting XAU/USD", "Real yields become undefined", "Gold becomes a bond-paying coupon asset"],
            correctIndex: 1,
            explanation: "r_real = nominal - breakeven; when nominal yields drop faster than inflation expectations, real yields fall, lifting Gold bias.",
          },
          {
            id: "t2-l1-q2",
            question: "Which futures strip reflects live institutional Fed policy expectations most accurately?",
            options: ["3-month copper forwards", "SOFR / Fed Funds futures curve", "Crude oil contango only", "Retail CFD sentiment"],
            correctIndex: 1,
            explanation: "SOFR and Fed Funds futures price exact basis points of anticipated FOMC policy moves across upcoming meeting dates.",
          },
          {
            id: "t2-l1-q3",
            question: "Why check bond market closing yields alongside intraday XAU/USD charts?",
            options: ["Confirm whether Gold price breaks align with underlying sovereign rates flow", "Predict cryptocurrency mining difficulty", "Bypass ECN broker commissions", "Calculate MT5 lot tick digits"],
            correctIndex: 0,
            explanation: "Cross-asset alignment between falling real yields and bullish XAU/USD structure filters false intraday moves.",
          },
        ],
      },
      {
        id: "t2-l2",
        courseCode: "FIN-202",
        facultyChair: "Sovereign G10 Rates Chair",
        title: "Rate Differentials, OIS Curves & G10 Carry Flows",
        duration: "80 min",
        summary: "Reading 2-year sovereign yield spreads (US02Y - DE02Y, US02Y - JP02Y) and FX Forward carry across USD, EUR, GBP, and JPY.",
        visualBannerUrl: pickHqCategoryPhoto("central_banks", "t2-l2-sovereign-yield-spreads", usedAcademyBannerKeys, 1400, "webp"),
        keyTakeaways: [
          "2-Year sovereign yield differentials explain multi-week G10 spot trend persistence better than any lagging oscillator.",
          "Covered Interest Parity anchors forward points and overnight rollover swaps across G10 currency pairs.",
          "Crowded high-carry trades unwind viciously whenever VIX > 25 or BoJ surprise intervention narrows spreads.",
        ],
        caseStudy: {
          pair: "EUR/USD vs. US02Y − DE02Y Yield Spread",
          assetClass: "FX",
          session: "London–NY Cross-Border Clearing (08:00–15:00 UTC)",
          setup: "Policy Divergence Trend Continuation Short",
          entry: "1.09200 (Rejection of Daily Premium FVG while US02Y-DE02Y widened +14 bps)",
          stopLoss: "1.09550 (-35 pips above London session high)",
          target: "1.08050 (+115 pips into Daily external SSL)",
          rr: "1 : 3.28",
          walkthrough: "Strong US retail sales pushed US 2Y yields up 11 bps while ECB speakers signaled upcoming cuts, depressing German 2Y yields by 3 bps. The +14 bps spread widening confirmed sustained capital carry rotation into USD, turning every EUR/USD pullback into high-probability short flow.",
          visualLevels: [72, 68, 60, 64, 52, 46, 38, 31],
        },
        content: `### 1. Short-End Sovereign Spreads Lead Spot FX
Institutional G10 FX desks price spot \`EUR/USD\`, \`GBP/USD\`, and \`USD/JPY\` directly off **2-Year sovereign yield differentials** (\`US02Y - DE02Y\`, \`US02Y - JP02Y\`) and **Overnight Index Swap (OIS)** forward pricing:

$$\\Delta \\text{Spot Bias}_{\\text{A/B}} \\propto (y_{2\\text{Y},A} - y_{2\\text{Y},B})_{\\text{actual}} - (y_{2\\text{Y},A} - y_{2\\text{Y},B})_{\\text{priced}}$$

- **Why Policy Divergence Compresses Pullbacks:** When Fed policy stays restrictive against an easing ECB or dovish BoJ, sovereign asset managers earn positive overnight swap carry while holding USD. Shallow intraday dips attract institutional accumulation.
- **FX Forward & Swap Tie-In:** Positive interest rate differentials generate positive Wednesday \`3-day\` rollover carry on long high-yield / short low-yield positions, directly lowering net holding drag over multi-day swings.

### 2. Recognizing Abrupt Carry Unwinds
| Carry Regime | Typical Behavior | Catalyst Trigger | Required Desk Action |
| :--- | :--- | :--- | :--- |
| **Low-Vol Carry Trend** | Slow, orderly trends along H4 EMA/FVG pullbacks | Steady G10 central bank divergence; VIX \`< 16\` | Hold runners toward HTF targets; scale cleanly |
| **Violent Carry Unwind** | Multi-hundred-pip \`USD/JPY\` air pockets in hours | Equity panic / VIX spike \`> 25\` or surprise BoJ hawkish shift | Cut leverage immediately; avoid catching falling knives |`,
        qaPrompt: "Which sovereign bond tenor best reflects near-term central bank policy expectations, and what ends a crowded carry trend?",
        qaAnswer: "The 2-year sovereign yield and OIS forward curve track central bank policy paths; crowded carry unwinds violently during VIX risk-off volatility shocks or sudden central bank intervention.",
        references: [
          {
            title: "BIS OTC Derivatives & Interest Rate Markets",
            source: "Bank for International Settlements",
            url: "https://data.bis.org/topics/DER",
          },
          {
            title: "Federal Reserve H.15 Selected Interest Rates",
            source: "Federal Reserve Board",
            url: "https://www.federalreserve.gov/releases/h15/",
          },
        ],
        mcqs: [
          {
            id: "t2-l2-q1",
            question: "If US02Y - DE02Y widens sharply upward due to a hawkish Fed shock, what macro pressure is exerted on EUR/USD?",
            options: ["Sustained upside pressure on EUR/USD", "Sustained downside USD-strength pressure on EUR/USD", "Zero effect on FX flows", "Automatic USD/JPY collapse"],
            correctIndex: 1,
            explanation: "Widening short-term US yields relative to Germany boosts capital carry inflows into USD, weighting on EUR/USD.",
          },
          {
            id: "t2-l2-q2",
            question: "What triggers abrupt unwinds in crowded G10 carry pairs like USD/JPY?",
            options: ["Stable yields with low volatility", "VIX spikes paired with hawkish domestic central bank intervention or surprise cuts abroad", "Regular Tuesday settlement", "Reduced retail lot sizes"],
            correctIndex: 1,
            explanation: "Carry trades unwind aggressively during risk-off volatility shocks or sudden yield-differential compression.",
          },
          {
            id: "t2-l2-q3",
            question: "What does OIS stand for in central bank policy swaps?",
            options: ["Open Interbank Spread", "Overnight Index Swap", "Order Imbalance System", "Option Implied Strike"],
            correctIndex: 1,
            explanation: "Overnight Index Swaps track market-implied overnight central bank policy expectations cleanly across meeting dates.",
          },
        ],
      },
      {
        id: "t2-l3",
        courseCode: "FIN-203",
        facultyChair: "CFTC COT Flow Chair",
        title: "CFTC COT Positioning, CME Open Interest & Squeeze Extremes",
        duration: "85 min",
        summary: "Normalizing CFTC TFF Leveraged Money percentiles and CME Crypto/FX Open Interest before asymmetric short/long squeezes.",
        visualBannerUrl: pickHqCategoryPhoto("macro", "t2-l3-cftc-tff-positioning", usedAcademyBannerKeys, 1400, "webp"),
        keyTakeaways: [
          "Commercial Hedgers / Dealers sell into strength and buy into weakness to lock industrial or bank inventory costs.",
          "Normalize Managed/Leveraged Money net futures over a 3-year rolling percentile (0-100%) to spot true crowding.",
          "Never fade COT crowding blindly; wait for H4/Daily structural Break of Structure + macro catalyst inflection.",
        ],
        caseStudy: {
          pair: "CME GBP Futures & BTC CME OI Extreme",
          assetClass: "Crypto",
          session: "Weekly Positioning Review (Sunday 20:00 GMT Desk Prep)",
          setup: "95th-Pct Speculative Long Crowding Squeeze Alert",
          entry: "Wait for Daily lower-low candle close after 96th-pct COT Leveraged Money extreme",
          stopLoss: "Above prior weekly sweep wick high (+1.0 ATR)",
          target: "Midpoint 50% of prior 4-week expansion leg",
          rr: "1 : 3.5",
          walkthrough: "In both G10 CME FX futures and CME Bitcoin Futures, once Leveraged Funds surpass the 90th-percentile 3-year net long index alongside elevated perp funding (+0.04%/8h), marginal fresh buyers dry up. Any mild negative catalyst triggers cascading stop liquidations.",
          visualLevels: [40, 55, 68, 79, 86, 84, 58, 42],
        },
        content: `### 1. Reading Institutional Positioning Extremes Every Friday
Every Friday at \`15:30 EST\`, the U.S. **Commodity Futures Trading Commission (CFTC)** releases Tuesday's **Commitments of Traders (COT)** futures holdings across CME currency and digital asset contracts:
- **Commercials / Dealers:** Corporate treasuries, bullion refiners, and primary dealers hedging physical exposure.
- **Asset Managers & Leveraged Funds (Speculators):** Momentum CTAs, macro hedge funds, and directional capital driving trends until positioning saturates.

### 2. The 3-Year COT Percentile Normalization Formula
Raw net contract figures distort over multi-year cycles as Open Interest shifts. Compute a rolling 156-week percentile index:

$$\\text{COT Index}_{156w} = \\frac{\\text{Net}_{t} - \\min(\\text{Net}_{156w})}{\\max(\\text{Net}_{156w}) - \\min(\\text{Net}_{156w})} \\times 100\\%$$

- **> 85%–95% Speculative Long Extreme:** Long trend is structurally mature; do NOT blindly market-short, instead reduce long target size and watch for a sweep-and-BOS reversal trigger.
- **< 5%–15% Speculative Short Extreme:** Maximum pessimism crowding; tighten trailing stops on shorts and look for dovish/bullish catalyst squeeze reversals.`,
        qaPrompt: "When does extreme speculative net-long COT positioning turn into an actionable risk warning?",
        qaAnswer: "When the 3-year normalized COT Index exceeds 90% and pairs with an objective higher-timeframe liquidity sweep + BOS or sovereign yield divergence trigger.",
        references: [
          {
            title: "Explanatory Notes on CFTC Commitments of Traders Reports",
            source: "Commodity Futures Trading Commission (CFTC)",
            url: "https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm",
          },
          {
            title: "CME Group FX & Bitcoin Futures Reference Rates (BRR / BTIC)",
            source: "CME Group Education",
            url: "https://www.cmegroup.com/education.html",
          },
        ],
        mcqs: [
          {
            id: "t2-l3-q1",
            question: "Who are the 'Leveraged Money / Managed Money' participants in CFTC Disaggregated & TFF COT reports?",
            options: ["Physical miners only", "CTAs, hedge funds, and speculative directional capital", "Central bank reserve printers", "Retail micro-lot ECN brokers"],
            correctIndex: 1,
            explanation: "Managed/Leveraged Money tracks trend-following CTAs and directional hedge funds whose crowded extremes frequently fuel sharp squeeze reversals.",
          },
          {
            id: "t2-l3-q2",
            question: "Why use a 3-year percentile COT index rather than raw net contract counts alone?",
            options: ["Open interest changes over time; normalizing against multi-year range exposes true crowding extremes", "Raw numbers are confidential", "Centuries-old gold mines manipulate timestamps", "CFTC publishes raw counts only in Japanese Yen"],
            correctIndex: 0,
            explanation: "Normalizing net non-commercial positioning against recent rolling open interest highlights historically stretched crowding reliably.",
          },
          {
            id: "t2-l3-q3",
            question: "Does extreme COT bullish crowding alone give an immediate timing signal to short blindly?",
            options: [
              "Yes, sell immediately without stop loss",
              "No—crowding can persist weeks; pair COT warning with structural BOS and rate-spread reversal confirmation",
              "COT only updates once per decade",
              "Only apply COT during Bank Rollover",
            ],
            correctIndex: 1,
            explanation: "COT reflects multi-week sentiment conditioning; execution still demands technical shift and rate-path trigger confirmation.",
          },
        ],
      },
    ],
  },
  {
    id: "track-03",
    number: "Track 03",
    title: "Liquidity Engineering, Order Flow & Execution Quality",
    subtitle: "Unlock via Partner Broker Account or Cohort Pass — Institutional stop-cluster absorption, Fair Value Gaps (FVG), Crypto Depth-of-Book, and raw ECN slippage audits.",
    visualBannerUrl: pickHqCategoryPhoto("majors", "track-03-liquidity-orderflow", usedAcademyBannerKeys, 1400, "webp"),
    badgeText: "Order Flow Cohort",
    isFree: false,
    level: "Advanced",
    duration: "3 Lectures | 4.5 hrs",
    lessons: [
      {
        id: "t3-l1",
        courseCode: "FIN-301",
        facultyChair: "Session Liquidity Geometry Chair",
        title: "Buy-Side & Sell-Side Liquidity Sweeps & DOM Absorption",
        duration: "90 min",
        summary: "How institutional block orders source resting stop liquidity above equal highs/lows on EUR/USD, XAU/USD, and Crypto orderbooks.",
        visualBannerUrl: pickHqCategoryPhoto("majors", "t3-l1-stop-liquidity-pools", usedAcademyBannerKeys, 1400, "webp"),
        keyTakeaways: [
          "Institutional blocks absorb clustered resting stops (BSL above double tops, SSL below equal lows) to fill large size with low slippage.",
          "Wait for H1 wick rejection back inside the swept level PLUS lower-timeframe (5m/15m) BOS before initiating a reversal.",
          "If consecutive full candle bodies accept outside equal highs, cancel any fade bias immediately.",
        ],
        caseStudy: {
          pair: "GBP/USD London Open Asian-High Purge",
          assetClass: "FX",
          session: "London Open (07:30-09:30 UTC)",
          setup: "Asian High BSL Sweep -> M5 MSS Short",
          entry: "1.27180 (Re-test of M5 bearish Fair Value Gap after sweep of 1.2724 Asian High)",
          stopLoss: "1.27310 (-13 pips above purge wick peak)",
          target: "1.26650 (+53 pips into prior-day Asian Low SSL)",
          rr: "1 : 4.08",
          walkthrough: "London open spiked 6 pips above flat Asian equal highs, triggering retail breakout buy-stops, then snapped immediately back under 1.2720 with heavy downward displacement. Entry on the M5 imbalance kept risk tiny for 4.08R.",
          visualLevels: [44, 48, 52, 50, 74, 46, 32, 22],
        },
        content: `### 1. Stop Clusters as Institutional Counterparty Liquidity
A sovereign bank or $500M systematic fund cannot dump 500 lots onto a shallow retail orderbook without suffering massive adverse price impact. Large flow requires concentrated **counterparty resting orders**:
- **Buy-Side Liquidity (BSL):** Retail breakout buy-stops AND active short-seller protective stop-losses clustered symmetrically above clear Equal Highs (\`EQH\`), Previous Day High (\`PDH\`), or Asian High.
- **Sell-Side Liquidity (SSL):** Breakout sell-stops and long-holder stop-losses stacked below Equal Lows (\`EQL\`), Previous Day Low (\`PDL\`), or Asian Low.

### 2. Three-Step Anti-Fakeout Sweep Validation Checklist
1. **Liquidity Map:** Mark untouched \`Asia High/Low\` or clean \`H4 EQH/EQL\` ahead of London (\`07:00 UTC\`) or NY Overlap (\`13:00 UTC\`).
2. **Stop Purge & Snapping Wick:** Price spikes past the level without sustaining strong candle-body closures beyond it.
3. **Lower-Timeframe Shift (MSS / BOS):** Wait for a decisive \`15m\` or \`5m\` candle body close in the opposite direction breaking the minor pivot swing that drove the sweep—confirming real absorption before pulling the trigger.`,
        qaPrompt: "What separates an actionable stop-hunt sweep from an authentic continuation breakout?",
        qaAnswer: "Immediate H1 wick snap-back inside the swept boundary paired with opposite-direction displacement and candle-body Break of Structure on the 5m/15m execution chart.",
        references: [
          {
            title: "MIT OCW 18.642 Market Microstructure & Limit Order Books",
            source: "MIT OpenCourseWare",
            url: "https://ocw.mit.edu/courses/18-642-topics-in-mathematics-with-applications-in-finance-fall-2024/",
          },
          {
            title: "CME Group Institutional Depth of Market (DOM) Guide",
            source: "CME Group Education",
            url: "https://www.cmegroup.com/education.html",
          },
        ],
        mcqs: [
          {
            id: "t3-l1-q1",
            question: "Why do resting buy-stop orders sit directly above prominent equal highs on FX and Crypto charts?",
            options: ["Breakout traders place entries there and short sellers cluster protective stop-losses there", "Central banks mandate equal highs weekly", "Spread calculators require rounded numbers", "ECN liquidity only exists at odd digits"],
            correctIndex: 0,
            explanation: "Both triggered breakout buys and short-covering stops concentrate market-buy liquidity directly beyond obvious double tops.",
          },
          {
            id: "t3-l1-q2",
            question: "What validates an actionable liquidity sweep short setup after an Asian High probe at London Open?",
            options: ["Entering blindly mid-candle without confirmation", "H1 wick rejection back inside range paired with 15m structural shift downward", "Waiting 5 days without a stop", "Trading during 22:00 GMT rollover"],
            correctIndex: 1,
            explanation: "Rejection back inside the swept level plus lower-timeframe displacement ensures supply actually absorbed the stop cluster.",
          },
          {
            id: "t3-l1-q3",
            question: "If price drives steadily above equal highs and prints consecutive strong candle-body closes above the level, what should a disciplined trader do?",
            options: ["Fade aggressively with no stop", "Respect breakout acceptance and cancel counter-trend fade bias", "Increase leverage 4x", "Turn off chart feeds"],
            correctIndex: 1,
            explanation: "Sustained body acceptance above structural highs invalidates a sweep fade hypothesis immediately.",
          },
        ],
      },
      {
        id: "t3-l2",
        courseCode: "FIN-302",
        facultyChair: "Auction Market Equilibrium Chair",
        title: "Fair Value Gaps (FVG), Orderblocks & Crypto Imbalance Repricing",
        duration: "90 min",
        summary: "Identifying three-candle displacement inefficiencies, orderbook thinning, and Consequent Encroachment (50% FVG) institutional limit entries.",
        visualBannerUrl: pickHqCategoryPhoto("academy", "t3-l2-fvg-displacement", usedAcademyBannerKeys, 1400, "webp"),
        keyTakeaways: [
          "A valid FVG reflects aggressive directional order imbalance leaving zero wick overlap between Candle 1 and Candle 3.",
          "Highest-probability FVGs sit inside H4 Discount (<50%) for longs or Premium (>50%) for shorts after a liquidity sweep.",
          "Full candle-body closure past the far side of an FVG invalidates it into an Inversion Fair Value Gap (IFVG).",
        ],
        caseStudy: {
          pair: "BTC/USDT Perp CME Gap + H1 Bullish FVG",
          assetClass: "Crypto",
          session: "US Spot Open Rebalance (14:30 UTC)",
          setup: "H4 Discount FVG 50% Midpoint Entry",
          entry: "$91,850 (Consequent Encroachment midpoint of H1 bullish FVG + positive spot CVD)",
          stopLoss: "$91,050 (-$800 below Candle 1 origin swing low)",
          target: "$94,650 (+$2,800 external Weekly High)",
          rr: "1 : 3.5",
          walkthrough: "After sweeping Sunday Asia lows and flushing over-leveraged late shorts, BTC displaced vertically leaving a $700-wide unmitigated H1 FVG. Setting a Maker Limit bid at the 50% FVG midpoint avoided chasing the candle top while achieving 3.5R asymmetric payoff.",
          visualLevels: [30, 22, 48, 62, 45, 58, 72, 84],
        },
        content: `### 1. Anatomy of a Three-Candle Imbalance (Fair Value Gap)
During rapid institutional repricing, resting opposite liquidity thins temporarily, producing a three-candle **Fair Value Gap (FVG)** between Candle 1's extreme and Candle 3's opposite extreme:
- **Bullish FVG:** \`Low(Candle 3) > High(Candle 1)\`. Price ran upward too fast for sell orders to fill efficiently.
- **Bearish FVG:** \`High(Candle 3) < Low(Candle 1)\`. Aggressive distribution swept bids before passive buys could absorb.

### 2. Filtering Low-Quality Gaps (Checklist)
Not every FVG is tradeable. Grade every gap inside your **Tradebook Playbook** against three criteria:
1. **Structural Origin:** Did the displacement candle break prior market structure (\`BOS\`) or sweep liquidity first? Gaps forming mid-range chop fail ~65% of the time.
2. **Equilibrium Location:** Execute bullish FVGs strictly inside **H4 Discount (<50%)** and bearish FVGs strictly inside **H4 Premium (>50%)**.
3. **Consequent Encroachment (\`50%\` Midpoint):** Tight-spread entries trigger at the \`50%\` midpoint of the FVG with hard invalidation beneath Candle 1's swing origin.`,
        qaPrompt: "When does an unmitigated Fair Value Gap become strictly invalidated?",
        qaAnswer: "When a decisive full candle body closes cleanly beyond the far boundary of the imbalance, flipping supply/demand control.",
        references: [
          {
            title: "BIS Study on Electronic FX Execution & Repricing Dynamics",
            source: "Bank for International Settlements",
            url: "https://data.bis.org/topics/DER",
          },
          {
            title: "IFXTrades Tradebook Pro Strategy Playbook Guide",
            source: "IFXTrades Quant Desk",
            url: "https://www.ifxtrades.com/journal",
          },
        ],
        mcqs: [
          {
            id: "t3-l2-q1",
            question: "What defines a bullish three-candle Fair Value Gap structurally?",
            options: ["Candle 3 low remains strictly above Candle 1 high after strong upward displacement", "Three overlapping doji bars during rollover", "A weekend bank holiday", "RSI crossing 50 alone"],
            correctIndex: 0,
            explanation: "When aggressive buying skips resting offers, the gap between Candle 1 high and Candle 3 low leaves an unmitigated imbalance zone.",
          },
          {
            id: "t3-l2-q2",
            question: "When should an imbalance zone be ignored for execution?",
            options: ["When aligned with HTF discount and London Open volume", "When a full candle body closes decisively past its far boundary or it conflicts with imminent Tier-1 CPI/FOMC risk", "Whenever spread is 0.1 pips", "When R:R exceeds 3:1"],
            correctIndex: 1,
            explanation: "Full-body closure through the far edge proves counterparty flow neutralized the imbalance cleanly.",
          },
          {
            id: "t3-l2-q3",
            question: "Where does optimal stop-loss invalidation reside when entering on a bullish Discount FVG retest?",
            options: ["0.5 pips inside the spread", "Beneath the structural swing low anchoring the displacement impulse", "Without any stop loss", "10% above current spot price"],
            correctIndex: 1,
            explanation: "Placing invalidation beneath the originating swing protects against minor FVG wicks while falsifying the thesis if structure breaks.",
          },
        ],
      },
      {
        id: "t3-l3",
        courseCode: "FIN-303",
        facultyChair: "ECN Spread & Latency Chair",
        title: "Raw ECN Depth, Slippage Math & Broker Execution Audits",
        duration: "90 min",
        summary: "Auditing A-book ECN depth, positive vs asymmetric negative slippage, and multi-venue cost drag before scaling lot size.",
        visualBannerUrl: pickHqCategoryPhoto("macro", "t3-l3-ecn-slippage-audit", usedAcademyBannerKeys, 1400, "webp"),
        keyTakeaways: [
          "Hidden 1.5-pip retail markups silently invert +1.2 Profit Factor intraday strategies into losing accounts.",
          "Symmetric ECN slippage delivers positive price improvement on Limit fills during directional spikes.",
          "Inspect MAE/MFE Capture Ratio in Tradebook Pro before increasing size past 1.00 standard lot.",
        ],
        caseStudy: {
          pair: "EUR/USD & XAU/USD Raw ECN Benchmark",
          assetClass: "Execution" as unknown as "FX",
          session: "London–NY 100-Ticket Execution Cost Study",
          setup: "ECN Depth & Slippage Scaling Audit",
          entry: "Measure fill delta (requested_price − actual_fill_price) over 50 consecutive London tickets",
          stopLoss: "Reject venue or pause strategy if all-in cost > 12% of average winning stop distance",
          target: "Keep total round-turn drag under 0.90 pips eq. on EUR/USD",
          rr: "+$900 Saved / 100 Lots",
          walkthrough: "Auditing two counterparties across 100 standard-lot EUR/USD tickets showed Raw ECN averaged 0.15 pip spread + $7 commission + 0.1p slippage (~$9.50/lot), whereas 'Zero-Commission' Retail averaged 1.85 pips + asymmetric negative news slippage (~$22/lot)—a $1,250 drag difference per 100 tickets.",
          visualLevels: [80, 78, 75, 65, 58, 45, 34, 24],
        },
        content: `### 1. Measuring True Execution Alpha Before Scaling
Most unprofitable intraday traders blame their entry indicator when **execution drag** is mathematically choking their edge:

$$\\text{Break-Even Win Rate} = \\frac{1 + \\text{Cost}_{\\text{R}}}{1 + \\text{Reward}_{\\text{R}}}$$

If you scalp a tight 10-pip target with a 5-pip stop on a \`1.8-pip\` retail spread, friction instantly consumes **36%** of your stop budget before price moves a single tick! Shifting to a vetted Tier-1 Raw ECN counterparty with \`0.1–0.2\` pip spreads and transparent commission shrinks friction drag below \`15%\`, restoring positive compounding immediately.

### 2. Detecting Asymmetric Broker Slippage
Every **Tradebook Pro** Webhook & MT5 Bridge execution audit compares **Requested Price vs Actual Fill Price**:
- **Healthy Raw ECN Liquidity:** Limit take-profits receive **positive slippage** (\`better than limit\`) just as often as market stops experience negative slippage.
- **Red-Flag Asymmetric B-Book:** Stop-losses slip negatively 100% of the time while Limit take-profits never fill above exact limit price.`,
        qaPrompt: "Why can a 'zero-commission' retail account destroy an intraday strategy that thrives on raw ECN pricing?",
        qaAnswer: "Marked-up 1.5-1.8 pip spreads double round-turn drag per ticket and drastically compress the effective risk-reward ratio on tight intraday stops.",
        references: [
          {
            title: "IFXTrades Vetted Execution Partner Infrastructure & Spread Benchmarks",
            source: "IFXTrades Desk Research",
            url: "https://www.ifxtrades.com/partners",
          },
          {
            title: "BIS FX Global Code — Execution & Last Look Standards",
            source: "Bank for International Settlements",
            url: "https://www.globalfxc.org/fx_global_code.htm",
          },
        ],
        mcqs: [
          {
            id: "t3-l3-q1",
            question: "What components sum to true all-in FX execution cost per trade?",
            options: ["Commission only", "Bid-Ask Spread + Commission + Realized Fill Slippage + Swap", "Account password strength", "Chart background theme"],
            correctIndex: 1,
            explanation: "Complete execution accounting tracks spread width, commission fee, negative/positive fill slippage, and overnight carry swaps.",
          },
          {
            id: "t3-l3-q2",
            question: "How does hidden spread widening hurt tight-stop intraday traders disproportionately?",
            options: ["It raises take-profit distance for free", "On a 5-pip stop, 1.5 pips of extra spread shifts effective risk-reward and raises stop-hit probability sharply", "It turns losing trades profitable", "It pauses MetaTrader execution"],
            correctIndex: 1,
            explanation: "Cost as a fraction of stop width explodes on tight intraday stops—requiring ultra-thin raw ECN spreads.",
          },
          {
            id: "t3-l3-q3",
            question: "Why audit historical slippage inside your Tradebook before scaling lot size 5x?",
            options: ["Slippage scales nonlinearly on thin orderbooks at larger notional clip sizes", "Brokers pay bonuses per bug", "Indicators look smoother", "Swaps vanish above 5 lots"],
            correctIndex: 0,
            explanation: "Larger clips sweep deeper into thin top-of-book depth unless staged across raw liquidity pools.",
          },
        ],
      },
    ],
  },
  {
    id: "track-04",
    number: "Track 04",
    title: "Prop Firm Survival Mathematics & Drawdown Control",
    subtitle: "Unlock via Partner Broker Account or Cohort Pass — Fractional Kelly compounding, daily loss circuit breakers, and 300-path Monte Carlo ruin stress tests.",
    visualBannerUrl: pickHqCategoryPhoto("regulation", "track-04-prop-survival-math", usedAcademyBannerKeys, 1400, "webp"),
    badgeText: "Quant Risk Cohort",
    isFree: false,
    level: "Quantitative",
    duration: "3 Lectures | 3.5 hrs",
    lessons: [
      {
        id: "t4-l1",
        courseCode: "FIN-401",
        facultyChair: "Prop Drawdown & Ruin Calculus Chair",
        title: "Fractional Kelly & Risk-of-Ruin Calibration",
        duration: "70 min",
        summary: "Sizing systematically at 0.25x Kelly to preserve long-run compounding while cutting drawdown variance by >90%.",
        visualBannerUrl: pickHqCategoryPhoto("regulation", "t4-l1-fractional-kelly", usedAcademyBannerKeys, 1400, "webp"),
        keyTakeaways: [
          "Real win-rates wobble by macro regime—betting Full Kelly mathematically guarantees severe drawdown crashes.",
          "Quarter-Kelly (0.25x f*) yields ~44-56% of theoretical maximum compounding at less than 1/10th equity variance.",
          "Asymmetric loss math: -50% drawdown requires +100% return just to break even; capping peak DD below 4.5% preserves velocity.",
        ],
        caseStudy: {
          pair: "$100,000 Prop Evaluation Account Calibration",
          assetClass: "Metals",
          session: "20-Day Funded Phase Sizing Spec",
          setup: "0.25x Kelly Dynamic Risk Sizing (0.40% per Ticket)",
          entry: "Risk $400 per ticket (0.40% of live equity) vs aggressive $2,000/ticket",
          stopLoss: "Hard daily halt after -$1,600 (-1.6% personal circuit breaker)",
          target: "+$10,000 Phase 1 Pass (+25R cumulative expectation)",
          rr: "94% Survival Across 7-Loss Clusters",
          walkthrough: "At 2.0% fixed risk per ticket, five ordinary consecutive losses drop equity -9.61%—instantly failing standard 8%-10% funded evaluations. Reducing fractional sizing to 0.40% limits 7 consecutive losses to just -2.77%, passing evaluations reliably over 40-60 disciplined tickets.",
          visualLevels: [50, 48, 45, 51, 58, 63, 70, 79],
        },
        content: `### 1. Geometric Growth vs. Estimation Uncertainty
While Full Kelly ($f^*$) maximizes asymptotic geometric log wealth given exact future probabilities, real FX and Crypto win rates fluctuate across volatility regimes:

$$f^* = W - \\frac{1 - W}{R_{\\text{avg}}}$$

For a strategy winning \`45%\` with \`2.0R\` average winners, $f^* = 0.45 - (0.55 / 2.0) = 17.5\\%$ per ticket. Betting anywhere near \`17.5%\` guarantees rapid ruin during an inevitable 6-loss volatility cluster! Sizing at **Quarter-Kelly ($0.25 f^*$)** or **Prop-Adjusted Risk (\`0.35% - 0.50%\`)** retains upside velocity while cutting drawdown variance by **>90%**.

### 2. Why Asymmetric Recovery Destroys Over-Leveraged Accounts
| Drawdown Depth | Gain Needed to Recover | Funded Prop Status (5% Daily / 10% Max) |
| :--- | :--- | :--- |
| \`-2.5%\` | \`+2.56%\` | Comfortable safety margin |
| \`-5.0%\` | \`+5.26%\` | **Daily Max Breach Threshold** |
| \`-10.0%\` | \`+11.11%\` | **Total Account Termination** |
| \`-25.0%\` | \`+33.33%\` | Unrecoverable on funded evaluation |`,
        qaPrompt: "Why do institutional quantitative desks use Quarter-Kelly or fractional equity risk instead of Full Kelly?",
        qaAnswer: "To absorb parameter estimation drift and fat-tailed losing streaks without suffering lethal 40%+ drawdowns or tripping prop firm breach rules.",
        references: [
          {
            title: "MIT OCW 15.401 Mean-Variance & Kelly Geometric Compounding",
            source: "MIT OpenCourseWare",
            url: "https://ocw.mit.edu/courses/15-401-finance-theory-i-fall-2008/",
          },
          {
            title: "IFXTrades Tradebook Pro Monte Carlo Risk Lab",
            source: "IFXTrades Quant Tools",
            url: "https://www.ifxtrades.com/journal",
          },
        ],
        mcqs: [
          {
            id: "t4-l1-q1",
            question: "In practice, why do professional quantitative desks avoid sizing at Full Kelly (1.0 f*)?",
            options: ["Parameter uncertainty and volatility clustering induce extreme 40%+ drawdowns that breach investor/prop risk tolerances", "Full Kelly violates exchange tax laws", "Quarter-Kelly yields higher losses intentionally", "Stop-losses disable above 0.25%"],
            correctIndex: 0,
            explanation: "Over-betting even slightly past true Kelly reverses growth rate steeply downward while spiking drawdown ruin risk.",
          },
          {
            id: "t4-l1-q2",
            question: "After reducing per-trade risk from 1.0% to 0.5%, how much capital recovery return is needed after 10 consecutive stops?",
            options: ["Roughly 5.1% instead of 10.6%", "100% double-up", "0.01%", "95%"],
            correctIndex: 0,
            explanation: "Half-size losses draw -4.89% (-5.1% to recover) rather than -9.56% (-10.6% to recover), keeping drawdown recovery asymmetric in your favor.",
          },
          {
            id: "t4-l1-q3",
            question: "What happens mathematically when a trader doubles bet size after every loss (Martingale) inside a 5% daily prop cap?",
            options: ["Expectancy improves magically", "Risk of hitting total daily account breach approaches certainty during normal 5-7 loss sequences", "Brokers waive slippage", "Profit Factor reaches infinity"],
            correctIndex: 1,
            explanation: "Exponential doubling hits prop margin and daily loss caps within 4-5 consecutive normal market stops.",
          },
        ],
      },
      {
        id: "t4-l2",
        courseCode: "FIN-402",
        facultyChair: "Non-Gaussian Position Sizing Chair",
        title: "Daily Loss Limit Circuit Breakers & Behavioral Tilt Locks",
        duration: "70 min",
        summary: "Engineering personal -2.0% daily equity cutoffs and Tradebook tilt lockouts that preserve an unbreakable 3.0% cushion below firm breach triggers.",
        visualBannerUrl: pickHqCategoryPhoto("indices", "t4-l2-daily-equity-cutoff", usedAcademyBannerKeys, 1400, "webp"),
        keyTakeaways: [
          "Prop daily drawdown engines mark equity dynamically (realized + floating + swap/commission)—never leave floating losers unchecked.",
          "Revenge sizing spikes almost exclusively after 2 consecutive stops within 30 minutes; automated cool-downs eliminate the leak.",
          "Configure Tradebook Diagnostics Guard Rails + MT5 Gateway DailyLossLimitPct in sync.",
        ],
        caseStudy: {
          pair: "Automated -2.0% Circuit Breaker Guardrail",
          assetClass: "FX",
          session: "Daily NY Overlap Risk Control",
          setup: "Anti-Overtrading & Post-Loss Cooldown Lockout",
          entry: "Max 3 Tickets / Day · Max 2 Consecutive Stops -> 45-Min Mandatory Lockout",
          stopLoss: "-2.0% Personal Daily Stop ($2,000 on $100k account)",
          target: "Preserve +3.0% Gap & Slippage Buffer Below 5% Firm Termination",
          rr: "Saves ~$1,400+/mo in Tilt Bleed",
          walkthrough: "Auditing real funded failures inside Tradebook revealed 72% of busted accounts were compliant until ONE revenge afternoon. Enforcing Tradebook's Bad-Day Pre-Warning + 45-minute post-loss lockout forces traders flat before panic doubling begins.",
          visualLevels: [60, 54, 48, 49, 49, 55, 62, 70],
        },
        content: `### 1. Removing Tilt via Dual Client + Terminal Circuit Breakers
Human willpower collapses immediately after two rapid stop-outs trigger loss aversion. Top proprietary trading desks enforce hard structural rules at TWO layers simultaneously:
1. **Personal Journal Layer ([Tradebook Pro Diagnostics](/journal?tab=diagnostics)):** Trips \`LOCKOUT\` status automatically once \`Max Trades/Day\`, \`2 Consecutive Losses\`, or \`Daily Loss Limit %\` is breached.
2. **Terminal EA Guard ([IFXTradesGateway.mq5](/journal?tab=import)):** Polls \`/api/journal/risk-directive\` and halts new position opening until the next UTC session reset.

### 2. Why -2.0% Daily Beats -4.8% "Close to the Edge"
Remember prop firms measure equity **including floating drawdown + commissions + swaps** at midnight rollover. Stopping new risk at \`-2.0%\` leaves an essential \`3.0%\` shock absorber for unexpected CPI/news slippage or accidental oversized ticket errors.`,
        qaPrompt: "Why enforce a personal daily loss cutoff at -2.0% when a prop firm allows -5.0% daily drawdown?",
        qaAnswer: "It eliminates emotional revenge trading early and preserves a 3.0% safety cushion for open floating drawdown, rollover widening, or unexpected execution slippage.",
        references: [
          {
            title: "IFXTrades AI Prop Risk Auditor (<4.5% Survival Guard)",
            source: "IFXTrades Desk Tools",
            url: "https://www.ifxtrades.com/auditor",
          },
          {
            title: "IFXTrades Tradebook Pre-Warnings & Anti-Overtrading Guard",
            source: "IFXTrades Quant Desk",
            url: "https://www.ifxtrades.com/journal?tab=diagnostics",
          },
        ],
        mcqs: [
          {
            id: "t4-l2-q1",
            question: "Why enforce a -2.0% personal daily loss circuit breaker inside an evaluation allowing -5.0% maximum daily loss?",
            options: ["Reserve a safety cushion against CPI/weekend price gaps and broker slippage while neutralizing emotional tilt", "To stop profitable days at +2.0%", "Because MT5 rounds 2% to 10%", "Prop firms pay cash bonuses for closing losses early"],
            correctIndex: 0,
            explanation: "Leaving a 3% operating cushion prevents volatile slippage from tripping instant hard account termination.",
          },
          {
            id: "t4-l2-q2",
            question: "What should happen inside an algorithmic or manual desk workspace the second daily drawdown hits -2.0%?",
            options: ["Immediately halt new risk until the next UTC trading reset", "Double lot sizes to breakeven before NY close", "Switch to unregulated crypto perps at 50x", "Turn off Stop Loss checks"],
            correctIndex: 0,
            explanation: "Circuit breakers must force flat risk until market context and emotional reset occur next session.",
          },
          {
            id: "t4-l2-q3",
            question: "Does unrealized floating drawdown count toward most institutional prop firm daily breach checks?",
            options: ["Yes—most firms trigger daily breaches dynamically on equity (realized + floating)", "No, open floating loss is ignored indefinitely", "Only on Bitcoin weekends", "Only once per year"],
            correctIndex: 0,
            explanation: "Daily breach engines mark equity dynamically to market, including unrealized open drawdown and swaps/commissions.",
          },
        ],
      },
      {
        id: "t4-l3",
        courseCode: "FIN-403",
        facultyChair: "Monte Carlo Dispersion Chair",
        title: "Monte Carlo Stress Testing & SQN Before Capital Allocation",
        duration: "70 min",
        summary: "Shuffling realized R-multiples 300-1,000 times inside Tradebook Pro to stress-test 95th-percentile drawdowns and Van Tharp SQN.",
        visualBannerUrl: pickHqCategoryPhoto("academy", "t4-l3-monte-carlo-stress", usedAcademyBannerKeys, 1400, "webp"),
        keyTakeaways: [
          "A single historical backtest only displays one lucky permutation of trade ordering—Monte Carlo reveals worst-case cluster drawdowns.",
          "Calibrate risk per trade so your 95th-percentile simulated drawdown stays strictly beneath your prop max-DD threshold.",
          "Track System Quality Number (SQN >= 2.2) alongside Profit Factor inside Tradebook Playbooks.",
        ],
        caseStudy: {
          pair: "300-Path Bootstrap Stress Test (Playbook Audit)",
          assetClass: "Quant" as unknown as "FX",
          session: "Weekly Quant Desk Review",
          setup: "Monte Carlo Variance Stress Calibration",
          entry: "Import 30+ closed trades into IFX Tradebook -> Open Analytics -> Monte Carlo Cone",
          stopLoss: "Trim lot risk if Probability of -10% DD Breach exceeds 10%",
          target: ">75% Probability of +10% Prop Target Pass",
          rr: "95th Pct Risk Validated",
          walkthrough: "Shuffling 35 logged tickets at 0.50% risk across 300 random bootstrap horizons showed median final equity of $11,240 (+12.4%), +10% target probability of 78.3%, and -10% breach probability of only 4.1%—confirming green light for Phase 1 challenge deployment.",
          visualLevels: [50, 56, 52, 64, 68, 76, 82, 91],
        },
        content: `### 1. Revealing Hidden Sequence Risk With Bootstrap Resampling
Every backtest equity curve hides **sequence luck**: put the exact same 50 winning and losing trades in a different chronological order, and peak drawdown can jump from \`3.2%\` to \`9.8%\` without changing a single trade result.

$$\\text{SQN} = \\sqrt{\\min(N, 100)} \\times \\frac{\\mu_R}{\\sigma_R}$$

- **Interpreting Van Tharp SQN in Tradebook Pro:** Below \`1.6\` = fragile; \`2.2–3.0\` = institutional edge; \`> 3.0\` = elite repeatable distribution.
- **Bootstrap Realism:** Run our live **Monte Carlo Prop Evaluation Stress Test** inside Tradebook Analytics to view exact \`5th\`, \`50th\`, and \`95th\` percentile equity cones alongside pass/breach probabilities before risking funded capital.`,
        qaPrompt: "What fatal risk does a Monte Carlo simulation expose that a single historical backtest equity curve conceals?",
        qaAnswer: "Severe sequence-clustering drawdowns (5-9 consecutive losing runs) that can happen purely from randomized trade order even when long-run win rate stays intact.",
        references: [
          {
            title: "MIT OCW 18.642 Monte Carlo Methods in Financial Risk",
            source: "MIT OpenCourseWare",
            url: "https://ocw.mit.edu/courses/18-642-topics-in-mathematics-with-applications-in-finance-fall-2024/",
          },
          {
            title: "IFXTrades Tradebook Pro Monte Carlo Cone Simulator",
            source: "IFXTrades Quant Tools",
            url: "https://www.ifxtrades.com/journal",
          },
        ],
        mcqs: [
          {
            id: "t4-l3-q1",
            question: "Why does reshuffling identical trade R-multiples 1,000 times produce vastly different maximum drawdown figures?",
            options: ["Sequence clustering of red tickets creates severe transient troughs even with unchanged long-run expectancy", "Excel calculates different random wins", "Win rate drops to zero each trial", "MT5 modifies lot digits retroactively"],
            correctIndex: 0,
            explanation: "Sequence ordering determines consecutive losing streaks; sizing must survive the 95th-percentile clustered trough.",
          },
          {
            id: "t4-l3-q2",
            question: "Which Monte Carlo confidence band should calibrate funded prop lot sizing?",
            options: ["Best 1% lucky path", "95th-to-99th percentile worst-case drawdown path remaining inside prop DD limits", "Exact single backtest curve", "Zero-cost median path only"],
            correctIndex: 1,
            explanation: "Designing lot risk so the 95th-99th percentile worst path survives protects funded evaluations against adverse runs.",
          },
          {
            id: "t4-l3-q3",
            question: "What second realism shock should accompany Monte Carlo resampling?",
            options: ["5-10% random missed trades + random slippage / widened spread penalties", "Deleting the 10 worst losing tickets", "Overwriting all stops to breakeven", "Adding fake hindsight exits"],
            correctIndex: 0,
            explanation: "Testing sensitivity to skipped fills and realistic slippage avoids deploying fragile backtest curves.",
          },
        ],
      },
    ],
  },
  {
    id: "track-05",
    number: "Track 05",
    title: "White-Box MQL5 / Python Execution & IPC Architecture",
    subtitle: "Unlock via Partner Broker Account or Cohort Pass — Deterministic CTrade specs, zero-password webhook sync, and T-15m macro news kill-switches.",
    visualBannerUrl: pickHqCategoryPhoto("indices", "track-05-mql5-python-execution", usedAcademyBannerKeys, 1400, "webp"),
    badgeText: "Systems Engineering Cohort",
    isFree: false,
    level: "Engineering",
    duration: "3 Lectures | 5.0 hrs",
    lessons: [
      {
        id: "t5-l1",
        courseCode: "FIN-501",
        facultyChair: "MQL5 & Zero-Password IPC Chair",
        title: "Deterministic MQL5 Order Execution, CTrade & Magic Numbers",
        duration: "100 min",
        summary: "Structuring idempotent CTrade order routing with MaxSpread gates, MarginFree verification, stops-level compliance, and isolated MagicNumbers.",
        visualBannerUrl: pickHqCategoryPhoto("indices", "t5-l1-ctrade-order-routing", usedAcademyBannerKeys, 1400, "webp"),
        keyTakeaways: [
          "Isolate every automated strategy module via unique MagicNumber namespaces so management loops never collide.",
          "Pre-validate SYMBOL_TRADE_STOPS_LEVEL and live MaxSpreadPoints before sending any OrderSend / CTrade request.",
          "Audit every MQL4/MQL5/PineScript algorithm through IFX Risk Auditor (/auditor) for prop survival compliance.",
        ],
        caseStudy: {
          pair: "White-Box CTrade Pre-Order Gate",
          assetClass: "Systems",
          session: "24x5 Automated MQL5 Execution Loop",
          setup: "Multi-Gate Order Routing Architecture",
          entry: "Check Spread <= MaxSpreadPts -> Check StopsLevel -> Check DailyLoss <= 2% -> PositionOpen()",
          stopLoss: "Mandatory non-zero SL attached atomically on every OrderSend packet",
          target: "Deterministic 0% unhandled Error 10016 / 10018 rejections",
          rr: "100% Auditable Source Logic",
          walkthrough: "White-box engineering guarantees you own 100% of transparent rules: every trade opens with explicit MagicNumber, ATR-normalized Stop Loss checked against broker SYMBOL_TRADE_STOPS_LEVEL, and hard equity locks—zero black-box illusions.",
          visualLevels: [25, 35, 45, 55, 65, 75, 85, 95],
        },
        content: `### 1. Deterministic White-Box MQL5 Engineering Standards
Prohibited black-box bots hide unconstrained grid/martingale logic behind compiled binaries. **Bespoke White-Box Algo Engineering** specifies every operational gate clearly in auditable source code before deployment:
- **Strategy Namespacing (\`MagicNumber\`):** Assign each strategy leg a dedicated integer ID so position scans never modify manual tickets or peer Expert Advisors.
- **Stop-Level & Spread Validation:** Validate \`SymbolInfoInteger(_Symbol, SYMBOL_SPREAD) <= InpMaxSpreadPoints\` and confirm Stop Loss / Take Profit distance satisfies \`SYMBOL_TRADE_STOPS_LEVEL\` prior to invoking \`CTrade::PositionOpen()\`.
- **Margin Buffer Check:** Query \`AccountInfoDouble(ACCOUNT_MARGIN_FREE)\` before transmission to avoid off-quotes and partial rejections under high leverage.`,
        qaPrompt: "Why must every automated EA enforce both a unique MagicNumber and pre-order MaxSpread check?",
        qaAnswer: "MagicNumbers prevent EAs from interfering with other strategies or manual trades, while MaxSpread halts fills during illiquid rollover spikes and wide-spread news releases.",
        references: [
          {
            title: "IFXTrades Bespoke White-Box Algo Engineering Specs",
            source: "IFXTrades Engineering",
            url: "https://www.ifxtrades.com/algorithms",
          },
          {
            title: "IFXTrades Automated Strategy Prop Risk Auditor",
            source: "IFXTrades Risk Tools",
            url: "https://www.ifxtrades.com/auditor",
          },
        ],
        mcqs: [
          {
            id: "t5-l1-q1",
            question: "Why assign a unique non-zero MagicNumber to each automated MQL5 strategy module running on one account?",
            options: ["Prevent strategies from accidentally modifying or closing each other's positions", "Bypass broker leverage caps", "Accelerate CPU clock speed", "Hide trade tickets from statements"],
            correctIndex: 0,
            explanation: "MagicNumber namespaces ensure independent position management, trailing stops, and partial scaling logic.",
          },
          {
            id: "t5-l1-q2",
            question: "What critical pre-execution check prevents MT5 'Invalid Stops (10016)' order rejections during volatile spikes?",
            options: ["Confirming stop-loss distance exceeds SYMBOL_TRADE_STOPS_LEVEL and current spread width before order transmission", "Doubling lot size automatically", "Sending 50 orders per millisecond", "Disabling Expert Advisors"],
            correctIndex: 0,
            explanation: "Respecting minimum broker stop-level and dynamic spread constraints avoids unhandled execution rejections.",
          },
          {
            id: "t5-l1-q3",
            question: "What differentiates White-Box Algo Engineering from prohibited black-box bot promises?",
            options: ["Full source code ownership, explicit documented mathematical rules, deterministic risk caps, and zero guaranteed-profit illusions", "Zero stop losses and secret code", "Guaranteed 100% monthly returns", "Mandatory custody of client deposits"],
            correctIndex: 0,
            explanation: "Institutional white-box engineering pairs transparent source logic and explicit drawdown caps with realistic execution governance.",
          },
        ],
      },
      {
        id: "t5-l2",
        courseCode: "FIN-502",
        facultyChair: "MQL5 & Zero-Password IPC Chair",
        title: "Zero-Password Webhook & Python Investor Bridge Architecture",
        duration: "100 min",
        summary: "Streaming closed deal fills from MT5 OnTradeTransaction() or Python scripts into IFX Tradebook using HMAC-signed tokens with zero custody.",
        visualBannerUrl: pickHqCategoryPhoto("crypto", "t5-l2-mt5-hmac-webhook", usedAcademyBannerKeys, 1400, "webp"),
        keyTakeaways: [
          "Outbound scoped sync tokens (X-IFX-Sync-Token) never possess trade execution or fund withdrawal rights.",
          "MT5 OnTradeTransaction() captures DEAL_ENTRY_OUT closes instantaneously with microsecond precision.",
          "Idempotent deduplication keys (user_id, account_id, ticket_number) guarantee network retries never double-count trades.",
        ],
        caseStudy: {
          pair: "Zero-Custody MT5 -> Tradebook Pro Live Pipe",
          assetClass: "Systems",
          session: "Real-Time Closed Deal Streaming",
          setup: "OnTradeTransaction() -> HTTPS POST /api/journal/push-trade",
          entry: "Attach IFXTradesGateway.mq5 -> Insert Personal HMAC Sync Token",
          stopLoss: "Zero Master Broker Password Stored or Transmitted",
          target: "Instant Cloud Equity, MAE/MFE & Playbook Attribution",
          rr: "SHA-256 Tamper-Proof Record",
          walkthrough: "Whenever MT5 records DEAL_ENTRY_OUT inside OnTradeTransaction(), the EA packs symbol, fill price, SL/TP, commission, swap, and MAE/MFE into JSON and sends it via TLS WebRequest to /api/journal/push-trade, creating an auditable ledger automatically.",
          visualLevels: [32, 42, 54, 60, 72, 80, 88, 96],
        },
        content: `### 1. Zero-Custody Telemetry Ingestion Pipeline
Legacy journal services forced traders to hand over raw account credentials or pay monthly VPS fees. Modern institutional desks enforce **Zero-Custody Scoped Ingestion**:
- **Scoped HMAC Tokens:** Generated natively inside [Tradebook Sync & Webhook](/journal?tab=import). Tokens grant write-only analytics ingestion into your ledger—zero ability to open, close, or touch broker funds.
- **Real-Time Deal Hook:** MT5's \`OnTradeTransaction()\` fires automatically on every \`DEAL_ENTRY_OUT\` execution, posting exact spread, slippage, and closed P&L straight into your cloud database with idempotent ticket deduplication.`,
        qaPrompt: "Why is outbound HMAC token webhook streaming vastly safer than handing broker credentials to a cloud platform?",
        qaAnswer: "Scoped webhook tokens operate under strict zero-custody architecture—neither servers nor tokens can open, modify, or withdraw funds from your broker account.",
        references: [
          {
            title: "IFXTrades Tradebook Pro Read-Only Sync Architecture",
            source: "IFXTrades Engineering",
            url: "https://www.ifxtrades.com/journal?tab=import",
          },
          {
            title: "MetaTrader 5 OnTradeTransaction Event Reference",
            source: "MQL5 Documentation",
            url: "https://www.mql5.com/en/docs/eventhandlers/ontradetransaction",
          },
        ],
        mcqs: [
          {
            id: "t5-l2-q1",
            question: "Why use scoped outbound webhook pushes or read-only investor credentials instead of master trading passwords?",
            options: ["Zero order-execution or withdrawal surface—maintaining strict zero-custody architecture", "Webhooks run slower on purpose", "Investor credentials execute market buys faster", "CSV exports delete historical logs"],
            correctIndex: 0,
            explanation: "Separating read-only performance analytics from execution credentials eliminates custodial and credential-compromise risk.",
          },
          {
            id: "t5-l2-q2",
            question: "Which MT5 callback captures executed deal fills and partial closes cleanly in real time?",
            options: ["OnTradeTransaction()", "OnDeinit() only", "OnChartColor()", "Static string comments"],
            correctIndex: 0,
            explanation: "OnTradeTransaction fires natively on deal additions and history fills for deterministic webhook streaming.",
          },
          {
            id: "t5-l2-q3",
            question: "What ensures duplicate retries from network timeouts don't double-count the same ticket in a Tradebook ledger?",
            options: ["Idempotent ticket/deal-ID deduplication keys", "Random delays without IDs", "Clearing database tables daily", "Manual spreadsheet deletion"],
            correctIndex: 0,
            explanation: "Keying ledger rows by unique broker deal/ticket ID guarantees exact-once persistence across retries.",
          },
        ],
      },
      {
        id: "t5-l3",
        courseCode: "FIN-503",
        facultyChair: "MQL5 & Zero-Password IPC Chair",
        title: "Automated Macro Kill-Switch & Calendar Polling Integration",
        duration: "100 min",
        summary: "Polling economic release schedules programmatically via /api/intelligence/calendar to pause algorithmic entries cleanly across CPI, NFP, and FOMC windows.",
        visualBannerUrl: pickHqCategoryPhoto("central_banks", "t5-l3-calendar-killswitch", usedAcademyBannerKeys, 1400, "webp"),
        keyTakeaways: [
          "High-impact Tier-1 news spreads blow through intraday scalping targets within 200ms of headline release.",
          "Explicit strategy specs distinguish between pausing new entries (T-15m to T+10m) vs managing wide-ATR swing positions.",
          "Always fail safe: if the calendar endpoint drops briefly, keep MaxSpread + risk-budget gates armed cleanly.",
        ],
        caseStudy: {
          pair: "Automated USD CPI T-15m Algo Lockout",
          assetClass: "Systems",
          session: "US CPI Release Day (13:15-13:40 UTC Lock Window)",
          setup: "Calendar Feed -> Entry Gate Lockout -> Spread Normalization Resume",
          entry: "EA polls /api/intelligence/calendar every 15 min on OnTimer()",
          stopLoss: "Pause new market/pending orders at 13:15 UTC; keep existing SL untouched",
          target: "Resume once 13:40 UTC passes AND spread < 1.2 pips on EUR/USD",
          rr: "Prevents Multi-Pip Slippage Loss",
          walkthrough: "Instead of gambling intraday scalps into 13:30 UTC CPI spread explosions, polling /api/intelligence/calendar programmatically engages NEWS_LOCKOUT at T-15m and cleanly re-arms strategies 10 minutes after spreads settle back to raw ECN depth.",
          visualLevels: [70, 74, 22, 18, 20, 68, 76, 82],
        },
        content: `### 1. News-Gate Governance for White-Box Systems
Every production strategy tested via **IFX Risk Auditor** (\`/auditor\`) verifies whether the logic respects macro event risk. Integrate live macro lockouts in three crisp clauses:
1. **Asynchronous Polling:** Query \`/api/intelligence/calendar\` every 15 minutes inside \`OnTimer()\` caching upcoming \`HIGH\` impact releases for base & quote currencies.
2. **Pre-Release Blackout (\`T-15m\` to \`T+10m\`):** Halt all new market or pending order entries for intraday systems before \`CPI\`, \`NFP\`, and \`FOMC / ECB / BoE\`.
3. **Fail-Closed Fallbacks:** If network latency delays calendar sync, preserve \`MaxSpread\` caps and personal daily loss locks so algorithms never run exposed blindly.`,
        qaPrompt: "Should open swing positions always be force-closed before Tier-1 news, or just new tight-stop intraday entries paused?",
        qaAnswer: "It depends strictly on the written strategy specification: intraday scalpers halt new entries T-15m before high-impact news, whereas wide-ATR macro swings preserve pre-defined hard stops.",
        references: [
          {
            title: "IFXTrades Live Economic Calendar & Release Impact Matrix",
            source: "IFXTrades Market Intelligence",
            url: "https://www.ifxtrades.com/calendar",
          },
          {
            title: "IFXTrades Custom MQL5 & Python Desk Request",
            source: "IFXTrades Algorithms",
            url: "https://www.ifxtrades.com/algorithms",
          },
        ],
        mcqs: [
          {
            id: "t5-l3-q1",
            question: "What should an intraday scalping algorithm do automatically 15 minutes before High-Impact FOMC or CPI releases?",
            options: ["Activate entry lockout and widen/verify protection rules per explicit strategy specification", "Triple position lots for lottery volatility", "Delete Stop Loss levels", "Disconnect internet deliberately"],
            correctIndex: 0,
            explanation: "High-impact Tier-1 news spreads blow through intraday scalping assumptions; automated lockouts preserve live equity.",
          },
          {
            id: "t5-l3-q2",
            question: "If a broker or calendar API feed is temporarily unreachable during EA runtime, what is the safe fail-closed default?",
            options: ["Keep trading blindly with maximum leverage", "Fall back to safe manual caution flag / stale-data warning and respect MaxSpread hard cap", "Crash MT5 terminal", "Reset MagicNumber to 0"],
            correctIndex: 1,
            explanation: "Failing safe with MaxSpread and risk-budget caps protects capital when external endpoints experience brief packet loss.",
          },
          {
            id: "t5-l3-q3",
            question: "What makes a news-filter specification auditable by an independent risk desk?",
            options: ["Explicit currency match, T-minus blackout duration, post-release cooldown, and action policy for open vs. pending tickets", "Vague rule saying 'avoid volatile times'", "Hidden binary blobs", "Disabling logging"],
            correctIndex: 0,
            explanation: "Exact parameter boundaries allow reproducible backtests, Strategy Risk Audits, and live monitoring parity.",
          },
        ],
      },
    ],
  },
];

export const TRADER_REVIEWS: TraderReview[] = [
  {
    name: "Institutional Desk Audit",
    focus: "Risk-First Execution",
    quote: "Enforcing 0.4% dynamic lot sizing and a -1.5% daily lockout turned erratic funded attempts into predictable weekly risk discipline.",
  },
  {
    name: "London Session Practitioner",
    focus: "Macro + Session Alignment",
    quote: "Mapping Asian extremes alongside the T-15m calendar gate eliminated mid-day chop and improved realized profit factor.",
  },
  {
    name: "Systems Engineering Cohort",
    focus: "MQL5 + Crypto API Rigor",
    quote: "Separating read-only webhook journaling from deterministic MaxSpread and funding-rate gates prevented live slippage leaks.",
  },
];
