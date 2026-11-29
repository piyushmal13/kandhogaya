export interface AcademyLesson {
  id: string;
  title: string;
  duration: string;
  summary: string;
  content: string;
  qaPrompt: string;
  qaAnswer: string;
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

export const ACADEMY_TRACKS: AcademyTrack[] = [
  {
    id: "track-01",
    number: "Track 01",
    title: "Complete Zero-to-Mastery Trading Manual",
    subtitle: "100% Free Open-Access Track  -  6 structured 1-hour lessons taking you from core market mechanics to systematic execution mastery.",
    isFree: true,
    level: "Zero to Mastery",
    duration: "6 Lessons • 6.0 hrs",
    lessons: [
      {
        id: "t1-l1",
        title: "Lesson 01 • Currency Mechanics, Pips, Lots, Leverage & True Spread Cost",
        duration: "60 min",
        summary: "Start from zero: how FX quotes work, exact pip math, contract sizing, leverage vs. risk, and why ECN spreads matter.",
        content: `### 1. How a Currency Pair Is Quoted & Priced
Every forex quote compares a **base currency** against a **quote currency**. In \`EUR/USD = 1.08500\`, 1 Euro costs 1.08500 US Dollars. If the price moves to \`1.08600\`, the Euro gained \`10.0 pips\`.

- **Standard Pip Definition:** For USD, EUR, GBP, AUD pairs quoted to 5 decimals, \`1 pip = 0.0001\` (4th decimal). The 5th decimal is a \`pipette\` (0.1 pip). For \`USD/JPY\` and JPY crosses, \`1 pip = 0.01\` (2nd decimal). For \`XAU/USD\` (Spot Gold), a \`$1.00\` move equals \`10 pips\` (or \`100 points\` on MT5).
- **Contract Sizing (Lots):**
  - **Standard Lot (1.00):** \`100,000\` units of base currency (~\\$10.00 per pip on EUR/USD).
  - **Mini Lot (0.10):** \`10,000\` units (~\\$1.00 per pip on EUR/USD).
  - **Micro Lot (0.01):** \`1,000\` units (~\\$0.10 per pip on EUR/USD).

### 2. Margin vs. True Risk (The First Beginner Trap)
High leverage (e.g., \`1:500\`) only lowers the **margin deposit** required to open a trade; it does **not** force higher risk unless you oversize your lot volume. Always calculate lot size from your **Stop Loss distance**, never from available margin.

$$\\text{Round-Turn Cost} = \\text{Spread (pips)} + \\frac{\\text{Commission (\\$/lot)}}{\\text{Pip Value}} + \\text{Realized Slippage}$$

### 3. Execution Checklist Before Lesson 02
1. Check contract specification on your MT5 terminal (\`Tick Size\`, \`Contract Size\`, and \`Swap Triple Day\`).
2. Benchmark your broker's all-in EUR/USD and XAU/USD cost during London Open vs. Bank Rollover.
3. Never enter a trade without knowing exact dollar loss at your stop price before clicking Buy/Sell.`,
        qaPrompt: "If you trade a 1.00 standard lot on EUR/USD with a 15-pip stop loss and $7 round-turn commission, what is your total risk before slippage?",
        qaAnswer: "15 pips × $10/pip = $150 price risk + $7 commission = $157 total realized risk."
      },
      {
        id: "t1-l2",
        title: "Lesson 02 • Price Action Structure, Equilibrium & Multi-Timeframe Context",
        duration: "60 min",
        summary: "Reading swing highs/lows, structural breaks (BOS), trend vs. range regimes, and top-down bias mapping.",
        content: `### 1. Defining Objective Market Structure
Forget cluttered indicators. Price moves between **liquidity pools** through alternating phases of **expansion** and **consolidation**:
- **Bullish Trend Structure:** Ascending Higher Highs (HH) and Higher Lows (HL). Bullish bias holds while the most recent protected HL remains unbroken on a candle close.
- **Bearish Trend Structure:** Descending Lower Lows (LL) and Lower Highs (LH). Bearish bias holds until a Lower High breaks decisively.
- **Structural Shift vs. Sweep:** A wick spiking briefly above a prior high followed by an immediate close back inside the range is a **liquidity sweep**, not a confirmed trend reversal. Wait for a body close beyond structural swings.

### 2. Top-Down Desk Workflow (HTF to LTF)
1. **Daily / Weekly Chart:** Identify major external high/low liquidity levels and multi-day trend bias.
2. **4H Chart:** Map intraday dealing ranges (equilibrium = 50% midpoint, discount < 50%, premium > 50%).
3. **15m / 5m Execution Chart:** Time entries only after price reaches an H4 level during active session volume - never buy deep inside a premium zone after three consecutive green expansion candles.

### 3. Worked Rule Example
If Daily \`EUR/USD\` is trending higher after holding support at \`1.0800\`, wait for price to pull back into the H4 discount zone (\`1.0825-1.0840\`) during London Open rather than chasing \`1.0895\`.`,
        qaPrompt: "What distinguishes a valid structural Break of Structure (BOS) from a liquidity stop-hunt wick?",
        qaAnswer: "A decisive candle body close beyond the swing level followed by sustained displacement, rather than an isolated wick snapping immediately back inside the prior range."
      },
      {
        id: "t1-l3",
        title: "Lesson 03 • Session Liquidity Hand-Offs: Asia, London, NY & Rollover",
        duration: "60 min",
        summary: "When institutional order flow enters the market, how session ranges form, and why mid-session chop destroys win rates.",
        content: `### 1. The 24-Hour Global Liquidity Clock (GMT / UTC)
Currency volatility is strongly time-of-day dependent because institutional clearing desks operate on regional banking hours:

| Session Window | Core Time (GMT) | Typical Behavior | Desk Playbook |
| :--- | :--- | :--- | :--- |
| **Asian Range** | \`00:00 - 06:00\` | Lower FX volume, mean-reverting range formation (exception: JPY/AUD news) | Mark High & Low of Asian Box; avoid forced trend entries |
| **London Open** | \`07:00 - 10:30\` | Institutional sweep of Asian extreme followed by true daily expansion | Wait for initial sweep + reclaim before committing |
| **NY Overlap** | \`13:00 - 16:30\` | Highest combined liquidity, US macro data (\`13:30 GMT\`), Gold volatility peak | Primary execution window for EUR/USD, XAU/USD, US Indices |
| **Bank Rollover** | \`21:30 - 23:00\` | Thin order books, widening spreads (\`3x-10x\`), swap accounting | Hard No-Trade Gate; avoid tight intraday stops |

### 2. Why Overtrading Fails Between Sessions
Most losing discretionary trades occur during **dead liquidity hours** (\`10:30-12:30 GMT\` London lunch or after \`17:00 GMT\` NY close). Restricting your execution to just 2-3 high-liquidity hours daily raises signal-to-noise ratio without changing your strategy indicators.`,
        qaPrompt: "Why should intraday traders enforce a hard 'No-New-Entry' gate between 21:30 and 23:00 GMT?",
        qaAnswer: "Interbank liquidity thins dramatically around daily rollover settlement, widening spreads and triggering unnecessary stop-outs from transient quote gaps."
      },
      {
        id: "t1-l4",
        title: "Lesson 04 • Non-Gaussian Position Sizing, Expectancy & Prop Drawdown Survival",
        duration: "60 min",
        summary: "Dynamic lot math, R-multiples, fat-tailed losing streaks, and engineering risk to stay safely inside a <4.5% prop drawdown limit.",
        content: `### 1. Why Fixed-Lot Sizing Blows Funded Accounts
Financial returns exhibit **fat tails** and **volatility clustering**: losing streaks of 6 to 9 trades happen far more frequently than a normal bell curve predicts. Static lot sizing magnifies drawdowns whenever ATR expands.

Use **equity-fractional dynamic sizing** on every ticket:

$$\\text{Lots} = \\frac{\\text{Account Equity} \\times r}{\\text{Stop Loss (pips)} \\times \\text{Pip Value per Standard Lot}}$$

- **Recommended Prop Evaluation Risk:** Keep per-trade risk $r \\in [0.25\\%, 0.50\\%]$. Even a worst-case 7-loss sequence at $0.4\\%$ per trade draws equity down only $-2.8\\%$, keeping a safe buffer inside $-4.5\\%$ daily and $-8\\%$ / $-10\\%$ trailing drawdown limits.

### 2. Expectancy & Sample Size Discipline
Edge is not judged on last Tuesday's win; it is defined over $50$ to $100$ trades by mathematical **Expectancy ($E$)**:

$$E = (W \\times \\bar{R}_{\\text{win}}) - ((1 - W) \\times \\bar{R}_{\\text{loss}})$$

- A \`40%\` win rate with \`+2.5R\` average winners and \`-1.0R\` strict stops produces: $E = (0.40 \\times 2.5) - (0.60 \\times 1.0) = +0.40\\text{R}$ per trade.
- **Daily Circuit Breaker Rule:** Enforce a hard personal lock after \`-1.5%\` or \`-2.0%\` realized daily loss so emotional revenge ("tilt") never turns a normal red day into a breached account.`,
        qaPrompt: "If a system has a 45% win rate, 2.0R average win, and 1.0R average loss, what is its mathematical expectancy per trade?",
        qaAnswer: "(0.45 × 2.0) - (0.55 × 1.0) = 0.90 - 0.55 = +0.35R expected gain per trade over a large sample."
      },
      {
        id: "t1-l5",
        title: "Lesson 05 • Central Bank Policy, Real Yields & Macro News Risk Protocol",
        duration: "60 min",
        summary: "How Fed/ECB/BoE policy cycles, US 10Y real yields, CPI, FOMC, and NFP drive multi-week currency & Gold trends.",
        content: `### 1. What Actually Drives Multi-Week FX & Gold Trends
Technical levels dictate *where* to execute, but **interest-rate differentials** and **real yields** dictate *why* institutional capital flows across weeks:
- **G10 FX & 2Y Yield Spreads:** When market pricing expects the Federal Reserve to stay tighter than the ECB, the US-Germany 2-Year yield spread widens, creating sustained tailwinds for USD over EUR.
- **Spot Gold (XAU/USD) & Real Yields:** Non-yielding Gold trades inversely to US 10-Year TIPS **real yields** ($r_{\\text{real}} = y_{\\text{nominal}} - \\pi_{\\text{expected}}$). Rising real yields pressure Gold lower; falling real yields or dovish Fed pivots accelerate Gold upward.

### 2. Pre-News Risk Protocol Around CPI, FOMC & NFP
1. Check the **IFXTrades Economic Calendar** every Sunday and each morning before London Open.
2. Mark Tier-1 USD catalysts (\`CPI\`, \`Core PCE\`, \`NFP\`, \`FOMC Rate Decision\`).
3. **15 Minutes Before Release:** Flatten tight-stop intraday positions or halve lot risk if holding an active swing buffer, because spreads spike and stop orders fill at slippage during release seconds.
4. **Post-Release Rule:** Let the initial 5-to-15 minute liquidity spike settle; look for directional continuation only once spread normalizes.`,
        qaPrompt: "Why can XAU/USD drop sharply on a hot US CPI print even though inflation itself is technically higher?",
        qaAnswer: "A hotter-than-expected CPI print forces markets to reprice higher terminal Fed policy rates, driving nominal and real Treasury yields upward immediately."
      },
      {
        id: "t1-l6",
        title: "Lesson 06 • Mastery Playbook: White-Box Rules, MT5 Execution & Tradebook Loop",
        duration: "60 min",
        summary: "Assembling your single written trading plan, automating discipline checks, auditing slippage, and running weekly Tradebook forensics.",
        content: `### 1. From Knowledge to Repeatable Execution
Profitable desks do not improvise mid-candle. Every setup in your written playbook must define **four non-negotiable parameters** before clicking Buy or Sell:
1. **Context Trigger:** HTF bias + active session (\`London\` / \`NY Overlap\`) + calendar check clear.
2. **Entry Invalidation (Hard Stop Loss):** Exact price where the setup is structurally wrong - placed *before* entry, never widened later.
3. **Profit Architecture:** Primary partial scale (\`1.5R-2.0R\`) + runner target at next opposing liquidity pool.
4. **No-Trade Disqualifiers:** Max spread threshold exceeded, daily loss circuit breaker hit, or Tier-1 news < 15 minutes away.

### 2. The Continuous Tradebook Feedback Loop
Open the **IFXTrades Tradebook** after every session:
- Log every ticket immediately via the **MT5 Quick Ticket** (or auto-sync via MT5 statement/webhook) tagging setup setup-type, stop placement, and macro catalyst window.
- Review your **Weekly Expectancy, Drawdown Curve & Profit Factor** every Sunday: cut the single worst-performing setup/session window first before trying to tweak winning setups.
- Once rules are 100% deterministic with zero ambiguity, you are ready to verify them algorithmically using the **Strategy Risk Auditor** or commission white-box MQL5 automation.`,
        qaPrompt: "What single weekly Tradebook audit action usually improves net P&L faster than hunting for new entry indicators?",
        qaAnswer: "Filtering out your worst-performing session hour or violating-discipline trade category (e.g., rollover trades or pre-CPI impulses) immediately removes negative-expectancy drag."
      }
    ]
  },
  {
    id: "track-02",
    number: "Track 02",
    title: "Central Bank Policy, Yield Curves & Macro Regimes",
    subtitle: "Unlock via Partner Broker Account or Course Pass",
    isFree: false,
    level: "Intermediate",
    duration: "3 Lessons • 4.0 hrs",
    lessons: [
      {
        id: "t2-l1",
        title: "Real Yields, US10Y & XAUUSD Macro Correlation",
        duration: "75 min",
        summary: "How TIPS real yields and Fed dot-plot repricing drive multi-week Gold trends.",
        content: "Gold prices respond inversely to US 10-year real yields ($r_{\\text{real}} = y_{10Y} - \\pi_{e}$). Tracking Fed Funds futures repricing gives early directional context before technical breakouts.",
        qaPrompt: "Why does Gold often sell off when nominal yields rise faster than inflation expectations?",
        qaAnswer: "Rising real yields increase the opportunity cost of holding non-yielding bullion."
      },
      {
        id: "t2-l2",
        title: "Rate Differentials & G8 Carry Flows",
        duration: "80 min",
        summary: "Reading 2-year sovereign yield spreads across USD, EUR, GBP, and JPY.",
        content: "2-year yield differentials lead spot FX pairs like EURUSD and USDJPY over multi-week horizons, filtering out counter-trend noise.",
        qaPrompt: "Which tenor best reflects near-term central bank policy expectations?",
        qaAnswer: "The 2-year sovereign yield and overnight index swap (OIS) forward curve."
      },
      {
        id: "t2-l3",
        title: "COT Positioning & Commercial Hedger Extremes",
        duration: "85 min",
        summary: "Identifying crowded speculative positioning before major macro reversals.",
        content: "Weekly CFTC Commitments of Traders data reveals when leveraged funds hit 90th-percentile net positioning, warning of squeeze risk.",
        qaPrompt: "When does extreme speculative net-long positioning become a risk?",
        qaAnswer: "When a hawkish or dovish macro surprise forces crowded longs to unwind simultaneously."
      }
    ]
  },
  {
    id: "track-03",
    number: "Track 03",
    title: "Liquidity Engineering, Order Flow & Session Mechanics",
    subtitle: "Unlock via Partner Broker Account or Course Pass",
    isFree: false,
    level: "Advanced",
    duration: "3 Lessons • 4.5 hrs",
    lessons: [
      {
        id: "t3-l1",
        title: "Buy-Side & Sell-Side Liquidity Sweeps",
        duration: "90 min",
        summary: "How large orders absorb retail stop clusters above equal highs and lows.",
        content: "Institutional desks require resting liquidity to fill size without excessive market impact. Equal highs and lows act as magnets for stop runs before true displacement.",
        qaPrompt: "What confirms a sweep vs. a genuine breakout?",
        qaAnswer: "Immediate displacement back inside the prior range accompanied by a structural break on the lower timeframe."
      },
      {
        id: "t3-l2",
        title: "Fair Value Gaps & Imbalance Repricing",
        duration: "90 min",
        summary: "Identifying three-candle displacement inefficiencies and mean-reversion entries.",
        content: "Rapid repricing leaves thin liquidity pockets (Fair Value Gaps) that price frequently retests before continuing the primary trend.",
        qaPrompt: "When is an FVG invalidated?",
        qaAnswer: "When a full candle body closes decisively beyond the far boundary of the imbalance."
      },
      {
        id: "t3-l3",
        title: "Raw ECN Spreads, Slippage & Broker Execution Quality",
        duration: "90 min",
        summary: "Auditing A-book vs. B-book execution latency and commission structures.",
        content: "Measure all-in round-turn cost (spread + commission + average slippage) across London and NY sessions to protect strategy expectancy.",
        qaPrompt: "Why can a zero-commission account cost more than a raw ECN account?",
        qaAnswer: "Marked-up spreads (1.2-1.8 pips) erode scalping and intraday expectancy far more than transparent $6-$7/lot raw commissions."
      }
    ]
  },
  {
    id: "track-04",
    number: "Track 04",
    title: "Prop Firm Survival Mathematics & Drawdown Control",
    subtitle: "Unlock via Partner Broker Account or Course Pass",
    isFree: false,
    level: "Quantitative",
    duration: "3 Lessons • 3.5 hrs",
    lessons: [
      {
        id: "t4-l1",
        title: "Fractional Kelly & Risk-of-Ruin Calibration",
        duration: "70 min",
        summary: "Sizing below full Kelly to survive 99th-percentile losing streaks.",
        content: "Full Kelly maximizes geometric growth but produces unacceptable drawdowns. Quarter-Kelly ($0.25 f^*$) preserves ~75% of growth while cutting drawdown variance dramatically.",
        qaPrompt: "Why do institutional desks use Quarter-Kelly instead of Full Kelly?",
        qaAnswer: "To protect against parameter estimation error and fat-tailed drawdown clusters."
      },
      {
        id: "t4-l2",
        title: "Daily Loss Limit Circuit Breakers",
        duration: "70 min",
        summary: "Hard-coded equity locks at -2.0% daily to protect -5.0% prop limits.",
        content: "Never trade manually after hitting a -2.0% daily threshold. Automated circuit breakers prevent tilt-driven over-leveraging.",
        qaPrompt: "Why set a personal daily stop at 2% when a prop firm allows 5%?",
        qaAnswer: "It leaves a 3% buffer for overnight gap risk, slippage, or accidental execution errors."
      },
      {
        id: "t4-l3",
        title: "Monte Carlo Stress Testing Before Capital Allocation",
        duration: "70 min",
        summary: "Shuffling trade sequences 1,000+ times to estimate worst-case drawdown.",
        content: "Run Monte Carlo reshuffling on your backtest or Tradebook history to see the 95th-percentile maximum drawdown before risking live capital.",
        qaPrompt: "What does Monte Carlo simulation reveal that a single equity curve hides?",
        qaAnswer: "How severe drawdowns can become solely from unfavorable trade ordering."
      }
    ]
  },
  {
    id: "track-05",
    number: "Track 05",
    title: "White-Box MQL5 / Python Execution & IPC Architecture",
    subtitle: "Unlock via Partner Broker Account or Course Pass",
    isFree: false,
    level: "Engineering",
    duration: "3 Lessons • 5.0 hrs",
    lessons: [
      {
        id: "t5-l1",
        title: "Deterministic MQL5 Order Execution & Magic Numbers",
        duration: "100 min",
        summary: "Structuring idempotent CTrade execution with slippage guards and spread filters.",
        content: "Every white-box EA must check MaxSpread, MarginFree, and MagicNumber isolation before sending an order to the broker server.",
        qaPrompt: "Why must every EA enforce a hard MaxSpread check?",
        qaAnswer: "To prevent filling market orders during rollover or thin-liquidity spikes."
      },
      {
        id: "t5-l2",
        title: "Zero-Password Named-Pipe & Webhook Tradebook Sync",
        duration: "100 min",
        summary: "Pushing closed deal telemetry from MT5 to your IFXTrades Tradebook securely.",
        content: "Use read-only signed webhook tokens (`X-IFX-Token`) to stream realized trades without ever exposing investor or master broker passwords.",
        qaPrompt: "Why is token-based outbound push safer than sharing broker passwords?",
        qaAnswer: "The server never holds account credentials and cannot place or modify orders on your broker account."
      },
      {
        id: "t5-l3",
        title: "Automated Macro Kill-Switch Integration",
        duration: "100 min",
        summary: "Pausing algorithmic entries 15 minutes before high-impact economic releases.",
        content: "Poll `/api/intelligence/calendar` for high-impact events matching the chart currency and suspend new entries during the volatility window.",
        qaPrompt: "Should open positions always be closed before news, or only new entries paused?",
        qaAnswer: "That depends on whether the strategy is swing-based with wide ATR stops or intraday scalping; both rules must be explicit in the spec."
      }
    ]
  }
];

export const ACADEMY_TRADER_REVIEWS: TraderReview[] = [
  { name: "Rohan Mehta", focus: "XAUUSD Intraday", quote: "Track 1 alone fixed my position sizing before FOMC. Clean math without hype." },
  { name: "Daniel K.", focus: "Prop Evaluation", quote: "Passed my 100k evaluation after adopting the 0.5% ATR risk cap and daily 2% lock." },
  { name: "Arjun Nair", focus: "EURUSD / GBPUSD", quote: "The London-NY session handoff lesson stopped me from overtrading Asian chop." },
  { name: "Marcus Vance", focus: "MQL5 Developer", quote: "White-box execution checklists are practical and easy to audit in code." },
  { name: "Elena Petrova", focus: "Macro Swing", quote: "Connecting 2-year yield spreads to FX pairs gave my weekly bias real structure." },
  { name: "Vikram Singh", focus: "Gold & Indices", quote: "No signal-selling nonsense. Just clear frameworks and repeatable risk rules." },
  { name: "Tariq Al-Mansoor", focus: "ECN Execution", quote: "Spread + slippage breakdown saved me over 0.4 pips per round turn on scalps." },
  { name: "Lucas Weber", focus: "Systematic FX", quote: "Monte Carlo drawdown testing humbled my backtest assumptions immediately." },
  { name: "Priya Sharma", focus: "Prop Desk", quote: "The Tradebook integration with pre-news logging keeps my discipline consistent." },
  { name: "Samir Patel", focus: "USDJPY / Macro", quote: "Real-yield correlation notes on XAUUSD and JPY are concise and actionable." },
  { name: "Noah Lindqvist", focus: "Algorithmic", quote: "Named-pipe & webhook Tradebook sync works cleanly without sharing passwords." },
  { name: "Karan Kapoor", focus: "Intraday FX", quote: "Simple, grounded lessons. The Q&A prompts test whether you actually understood it." }
];
