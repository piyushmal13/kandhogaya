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

export interface AcademyLesson {
  id: string;
  courseCode: string;
  facultyChair: string;
  title: string;
  duration: string;
  summary: string;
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
  isFree: boolean;
  level: string;
  duration: string;
  lessons: AcademyLesson[];
}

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
    subtitle: "100% Free Open-Access Syllabus — 6 university-grade lectures covering FX mechanics, Crypto perpetuals & funding, market structure, drawdown survival, macro catalysts, and systematic execution.",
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
        title: "Lesson 03 | 24h Liquidity Clock: Asia, London, NY ETF Overlap & Bank Rollover",
        duration: "60 min",
        summary: "Synchronizing FX, Gold, and Crypto ETF liquidity hand-offs while avoiding mid-session chop and 22:00 GMT rollover spread explosions.",
        content: `### 1. Time-of-Day Institutional Flow (UTC / GMT)
Intraday volatility and spread efficiency cluster tightly around regional clearing windows:

| Window | Core Hours (GMT) | Market Behavior | Execution Policy |
| :--- | :--- | :--- | :--- |
| **Asian Range** | \`00:00 - 06:00\` | Range compression in EUR/GBP; active for JPY/AUD/Asia crypto | Plot Asian High & Low boundaries; avoid forced trend breakout buys |
| **London Open** | \`07:00 - 10:30\` | Institutional sweep of Asian extreme into true daily trend | Execute post-sweep reclaim on EUR/USD, GBP/USD, XAU/USD |
| **NY + Spot ETF Overlap** | \`13:00 - 16:30\` | Peak G10 FX + XAU + US equities & Spot BTC/ETH ETF creations | Highest follow-through window; US CPI/NFP drops at \`13:30 GMT\` |
| **Bank Rollover Gate** | \`21:30 - 23:00\` | Thin interbank depth, \`3x-10x\` spreads, daily swap charges | Mandatory no-new-entry lock for intraday stops |

### 2. Why Crypto Also Tracks NY Cash Hours
Although spot crypto never closes, institutional basis arbitrage, US spot ETF creation/redemption flows, and macro dollar correlations concentrate real volume between \`13:00 - 17:00 GMT\`. Filtering entries to the two highest-volume windows daily raises signal-to-noise ratio immediately without changing indicators.`,
        qaPrompt: "Why does restricting intraday trading to London Open (07:00-10:30 GMT) and NY Overlap (13:00-16:30 GMT) lift win rate without changing entry signals?",
        qaAnswer: "Concentrated institutional volume reduces false breakouts and tightens spreads, whereas dead mid-session hours and 21:30-23:00 GMT rollover punish stops with mean-reverting noise and spread expansion.",
        references: [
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
    subtitle: "Unlock via Partner Broker Account or Course Pass — Institutional rates modeling, sovereign carry, and CFTC positioning extremes.",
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
        summary: "How TIPS real yields and Fed dot-plot repricing drive multi-week Gold and Dollar liquidity trends.",
        content: `### 1. Real Yield Equilibrium on Spot Gold
Gold behaves primarily as a real-rate duration asset. When US 10-Year TIPS yields decline while Fed Funds futures steepen dovishly, real opportunity cost falls and institutional macro funds rotate capital into Spot Gold (\`XAU/USD\`).

$$r_{\\text{real}} = y_{10\\text{Y Nominal}} - \\text{Breakeven Inflation}_{10\\text{Y}}$$

Track SOFR implied rate probabilities alongside real-yield daily divergences to distinguish transient intraday squeezes from genuine multi-week macro accumulation.`,
        qaPrompt: "Why does Gold often sell off when nominal yields rise faster than inflation expectations?",
        qaAnswer: "Rising real yields increase the opportunity cost of holding non-yielding bullion.",
        references: [
          {
            title: "FOMC Monetary Policy Reports & Projections",
            source: "Federal Reserve Board",
            url: "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm",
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
        title: "Rate Differentials & G10 Carry Flows",
        duration: "80 min",
        summary: "Reading 2-year sovereign yield spreads across USD, EUR, GBP, and JPY to anchor multi-week directional bias.",
        content: `### 1. Short-End Sovereign Spreads Lead Spot FX
Institutional G10 desks price spot \`EUR/USD\`, \`GBP/USD\`, and \`USD/JPY\` directly off \`2-Year\` sovereign yield spreads (\`US02Y - DE02Y\`, \`US02Y - JP02Y\`). When policy paths diverge—such as an extended BoJ hold against elevated US rates—carry positioning reinforces trend persistence across pullbacks.`,
        qaPrompt: "Which tenor best reflects near-term central bank policy expectations?",
        qaAnswer: "The 2-year sovereign yield and overnight index swap (OIS) forward curve.",
        references: [
          {
            title: "BIS OTC Derivatives & Interest Rate Markets",
            source: "Bank for International Settlements",
            url: "https://data.bis.org/topics/DER",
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
        title: "COT Positioning & Commercial Hedger Extremes",
        duration: "85 min",
        summary: "Identifying crowded speculative positioning via weekly CFTC futures reports before asymmetric squeeze reversals.",
        content: `### 1. Reading Institutional Positioning Extremes
Every Friday, the U.S. CFTC publishes **Commitments of Traders (COT)** net positions split across **Asset Managers / Leveraged Funds** vs. **Commercial Hedgers / Dealers**. When leveraged funds push above the 90th-percentile 3-year net long extreme while commercials heavily hedge short, crowding creates asymmetric unwind risk on any contrary catalyst.`,
        qaPrompt: "When does extreme speculative net-long positioning become a risk?",
        qaAnswer: "When a hawkish or dovish macro surprise forces crowded longs to unwind simultaneously.",
        references: [
          {
            title: "Explanatory Notes on CFTC Commitments of Traders Reports",
            source: "Commodity Futures Trading Commission (CFTC)",
            url: "https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm",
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
    subtitle: "Unlock via Partner Broker Account or Course Pass — Institutional order absorption, Fair Value Gaps, and raw ECN slippage control.",
    isFree: false,
    level: "Advanced",
    duration: "3 Lectures | 4.5 hrs",
    lessons: [
      {
        id: "t3-l1",
        courseCode: "FIN-301",
        facultyChair: "Session Liquidity Geometry Chair",
        title: "Buy-Side & Sell-Side Liquidity Sweeps",
        duration: "90 min",
        summary: "How institutional block flow uses retail stop clusters above equal highs and lows to source counterpart liquidity.",
        content: `### 1. Stop Clusters as Institutional Counterparty Liquidity
Large execution blocks cannot fill at market without heavy price impact unless counterparty resting orders exist. Retail trailing stops and breakout buy-stops clustered around obvious equal highs and lows supply concentrated resting liquidity for institutional fills before structural reversal.`,
        qaPrompt: "What confirms a sweep vs. a genuine breakout?",
        qaAnswer: "Immediate displacement back inside the prior range accompanied by a structural break on the lower timeframe.",
        references: [
          {
            title: "MIT OCW 18.642 Market Microstructure & Limit Order Books",
            source: "MIT OpenCourseWare",
            url: "https://ocw.mit.edu/courses/18-642-topics-in-mathematics-with-applications-in-finance-fall-2024/",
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
        title: "Fair Value Gaps & Imbalance Repricing",
        duration: "90 min",
        summary: "Identifying three-candle displacement inefficiencies, orderbook thinning, and institutional mean-reversion fills.",
        content: `### 1. Three-Candle Inefficiency & Liquidity Rebalance
Rapid institutional repricing leaves three-candle gaps where upper/lower wicks fail to overlap cleanly across candles 1 and 3—creating **Fair Value Gaps (FVGs)**. When aligned inside an H4 Discount/Premium zone with HTF trend flow, FVG retests offer tight structural stop placement and high asymmetric payoff.`,
        qaPrompt: "When is an FVG invalidated?",
        qaAnswer: "When a full candle body closes decisively beyond the far boundary of the imbalance.",
        references: [
          {
            title: "BIS Study on Electronic FX Execution & Repricing Dynamics",
            source: "Bank for International Settlements",
            url: "https://data.bis.org/topics/DER",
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
        title: "Raw ECN Spreads, Slippage & Execution Audits",
        duration: "90 min",
        summary: "Auditing A-book ECN depth, hidden retail spread markups, and slippage impact on intraday profit factor.",
        content: `### 1. Measuring True Execution Alpha
Even a positive-expectancy setup loses money if round-turn execution cost consumes half the average winning R-multiple. Log realized fill slippage (\`requested_price - actual_fill_price\`) inside IFX Tradebook Pro to compare partner ECN venues empirically during London and NY peak overlap.`,
        qaPrompt: "Why can a zero-commission account cost more than a raw ECN account?",
        qaAnswer: "Marked-up spreads (1.2-1.8 pips) erode scalping and intraday expectancy far more than transparent $6-$7/lot raw commissions.",
        references: [
          {
            title: "IFXTrades Vetted Execution Partner Infrastructure & Spread Benchmarks",
            source: "IFXTrades Desk Research",
            url: "https://www.ifxtrades.com/partners",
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
    subtitle: "Unlock via Partner Broker Account or Course Pass — Fractional Kelly growth, daily loss locks, and Monte Carlo stress simulations.",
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
        summary: "Sizing systematically at 0.25x Kelly to preserve long-run compounding while cutting drawdown variance dramatically.",
        content: `### 1. Geometric Growth vs. Estimation Uncertainty
While Full Kelly ($f^*$) maximizes asymptotic geometric log wealth given exact future probabilities, true win rates fluctuate by regime. Sizing at **Quarter-Kelly ($0.25 f^*$)** retains ~44%-56% of ideal geometric yield while reducing equity volatility variance by **>90%**, virtually eliminating funded prop account ruin from sample noise.`,
        qaPrompt: "Why do institutional desks use Quarter-Kelly instead of Full Kelly?",
        qaAnswer: "To protect against parameter estimation error and fat-tailed drawdown clusters.",
        references: [
          {
            title: "MIT OCW 15.401 Mean-Variance & Kelly Geometric Compounding",
            source: "MIT OpenCourseWare",
            url: "https://ocw.mit.edu/courses/15-401-finance-theory-i-fall-2008/",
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
        title: "Daily Loss Limit Circuit Breakers",
        duration: "70 min",
        summary: "Hard-coded -2.0% daily equity cutoffs preserving cushion below -4.5%/-5.0% firm evaluation rules.",
        content: `### 1. Removing Tilt via Automated Equity Gates
Revenge trading begins precisely when a trader overrides their written stop limit after two consecutive red tickets. Setting a hard **-2.0% Daily Realized + Floating Lockout** enforces cool-down discipline while preserving a \`3.0%\` shock buffer inside standard \`5.0%\` prop firm limits.`,
        qaPrompt: "Why set a personal daily stop at 2% when a prop firm allows 5%?",
        qaAnswer: "It leaves a 3% buffer for overnight gap risk, slippage, or accidental execution errors.",
        references: [
          {
            title: "IFXTrades AI Prop Risk Auditor (<4.5% Survival Guard)",
            source: "IFXTrades Desk Tools",
            url: "https://www.ifxtrades.com/auditor",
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
        title: "Monte Carlo Stress Testing Before Capital Allocation",
        duration: "70 min",
        summary: "Shuffling realized trade distributions 1,000+ times to inspect 95th-percentile worst-case drawdown paths.",
        content: `### 1. Revealing Hidden Sequence Risk
A single historical backtest displays just **one chronological ordering** of wins and losses. Running **1,000+ Monte Carlo permutations** with injected spread/slippage shocks reveals the 95th- and 99th-percentile maximum drawdown envelopes so position size is calibrated before real capital faces cold streaks.`,
        qaPrompt: "What does Monte Carlo simulation reveal that a single equity curve hides?",
        qaAnswer: "How severe drawdowns can become solely from unfavorable trade ordering.",
        references: [
          {
            title: "MIT OCW 18.642 Monte Carlo Methods in Financial Risk",
            source: "MIT OpenCourseWare",
            url: "https://ocw.mit.edu/courses/18-642-topics-in-mathematics-with-applications-in-finance-fall-2024/",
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
    subtitle: "Unlock via Partner Broker Account or Course Pass — Deterministic CTrade specs, zero-password webhook sync, and macro kill-switches.",
    isFree: false,
    level: "Engineering",
    duration: "3 Lectures | 5.0 hrs",
    lessons: [
      {
        id: "t5-l1",
        courseCode: "FIN-501",
        facultyChair: "MQL5 & Zero-Password IPC Chair",
        title: "Deterministic MQL5 Order Execution & Magic Numbers",
        duration: "100 min",
        summary: "Structuring idempotent CTrade order routing with MaxSpread gates, MarginFree checks, and isolated MagicNumbers.",
        content: `### 1. Deterministic White-Box MQL5 Standards
Every custom white-box MQL5 Expert Advisor should enforce deterministic pre-trade guards inside \`OnTick()\` / \`OnTimer()\`: verify \`SymbolInfoInteger(SYMBOL_SPREAD) <= MaxSpreadPoints\`, enforce \`MagicNumber\` strategy isolation, validate stop-level compliance before calling \`CTrade::PositionOpen()\`, and log every rejection reason cleanly.`,
        qaPrompt: "Why must every EA enforce a hard MaxSpread check?",
        qaAnswer: "To prevent filling market orders during rollover or thin-liquidity spikes.",
        references: [
          {
            title: "IFXTrades Bespoke White-Box Algo Engineering Specs",
            source: "IFXTrades Engineering",
            url: "https://www.ifxtrades.com/algorithms",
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
        title: "Zero-Password Named-Pipe & Webhook Tradebook Sync",
        duration: "100 min",
        summary: "Streaming closed deal fills from MT5 or Crypto APIs into IFX Tradebook using scoped read-only tokens without password custody.",
        content: `### 1. Zero-Custody Telemetry Ingestion
Use outbound scoped webhook tokens (\`X-IFX-Token\`) or read-only investor keys inside MT5 \`OnTradeTransaction()\` to stream realized deal telemetry securely into \`/api/journal\`. Neither servers nor dashboards ever need master trading authority or withdrawal rights.`,
        qaPrompt: "Why is token-based outbound push safer than sharing broker passwords?",
        qaAnswer: "The server never holds account credentials and cannot place or modify orders on your broker account.",
        references: [
          {
            title: "IFXTrades Tradebook Pro Read-Only Sync Architecture",
            source: "IFXTrades Engineering",
            url: "https://www.ifxtrades.com/journal",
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
        title: "Automated Macro Kill-Switch Integration",
        duration: "100 min",
        summary: "Polling economic release schedules programmatically to pause new algorithmic entries across CPI, NFP, and FOMC windows.",
        content: `### 1. News-Gate Governance for Live Algos
Poll \`/api/intelligence/calendar\` asynchronously on timer ticks to read upcoming High-Impact USD/EUR/GBP releases. Suspend new market/pending entries \`T-15m\` prior through \`T+10m\` post-release while preserving pre-defined hard stops on existing swing tickets according to your written spec.`,
        qaPrompt: "Should open positions always be closed before news, or only new entries paused?",
        qaAnswer: "That depends on whether the strategy is swing-based with wide ATR stops or intraday scalping; both rules must be explicit in the spec.",
        references: [
          {
            title: "IFXTrades Live Economic Calendar & Release Impact Matrix",
            source: "IFXTrades Market Intelligence",
            url: "https://www.ifxtrades.com/calendar",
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
