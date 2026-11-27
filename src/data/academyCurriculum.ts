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
    title: "Foundations of Institutional Market Structure & Risk",
    subtitle: "100% Free Open-Access Track — Start immediately with full lessons & risk math.",
    isFree: true,
    level: "Foundation",
    duration: "4 Lessons · 3.5 hrs",
    lessons: [
      {
        id: "t1-l1",
        title: "Non-Gaussian Position Sizing & Prop Drawdown Limits",
        duration: "45 min",
        summary: "Why fixed-lot sizing fails during volatility clustering and how to size per trade using ATR and equity-at-risk.",
        content: `Retail traders blow prop firm evaluations because they size positions with static lots while FX volatility clusters in fat-tailed regimes.\n\nUse dynamic risk sizing:\n\n$$\\text{Lots} = \\frac{\\text{Account Equity} \\times r}{\\text{Stop Loss (pips)} \\times \\text{Pip Value}}$$\n\nKeep per-trade risk $r \\le 0.5\\%$ so a 6-loss streak stays well inside a $4.5\\%$ daily drawdown ceiling.`,
        qaPrompt: "What happens to drawdown if you keep static 1.00 lot sizing when XAUUSD ATR doubles?",
        qaAnswer: "Your realized dollar risk doubles overnight, turning a normal 4-loss cluster into an immediate daily drawdown breach."
      },
      {
        id: "t1-l2",
        title: "London & New York Session Liquidity Hand-Offs",
        duration: "50 min",
        summary: "Mapping Asian range sweeps, London fix flows, and NY overlap volume expansion.",
        content: `Institutional order books concentrate around session opens. The Asian session builds an equilibrium range; London often sweeps one boundary to source liquidity before establishing the true intraday direction.\n\nTrack the London Open (08:00 GMT) and NY Overlap (13:00–16:00 GMT) to avoid mid-session chop.`,
        qaPrompt: "Why should discretionary entries avoid the final 90 minutes before rollover (21:30–23:00 GMT)?",
        qaAnswer: "Liquidity thins and spreads widen sharply at bank rollover, distorting stop placement and increasing slippage."
      },
      {
        id: "t1-l3",
        title: "Expectancy, Profit Factor & Sample Size Discipline",
        duration: "55 min",
        summary: "Evaluating a strategy over 100+ trades rather than reacting to a single week.",
        content: `A strategy's edge is measured by mathematical expectancy:\n\n$$E = (W \\times \\bar{R}_{\\text{win}}) - ((1 - W) \\times \\bar{R}_{\\text{loss}})$$\n\nWhere $W$ is win rate and $\\bar{R}$ is average R-multiple. Never judge a system on fewer than 50 executed trades.`,
        qaPrompt: "Can a 38% win-rate system be profitable?",
        qaAnswer: "Yes, if average winners exceed 2.2R while losers are capped strictly at 1.0R, yielding positive expectancy."
      },
      {
        id: "t1-l4",
        title: "Pre-News Risk Protocol & Execution Journaling",
        duration: "60 min",
        summary: "Structuring Tradebook logs around Tier-1 CPI, FOMC, and NFP releases.",
        content: `High-impact macro releases widen raw ECN spreads and trigger stop slippage. Either flatten discretionary exposure 15 minutes prior or size down by 50% with hard invalidation levels logged in your Tradebook.`,
        qaPrompt: "What should every Tradebook entry capture after a macro release?",
        qaAnswer: "Planned vs. realized fill price (slippage), spread at entry, invalidation thesis, and post-event volatility regime."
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
    duration: "3 Lessons · 4.0 hrs",
    lessons: [
      {
        id: "t2-l1",
        title: "Real Yields, US10Y & XAUUSD Macro Correlation",
        duration: "75 min",
        summary: "How TIPS real yields and Fed dot-plot repricing drive multi-week Gold trends.",
        content: "Gold prices respond inversely to US 10-year real yields ($r_{\\text{real}} = y_{10Y} - \\pi_{e}$). Tracking Fed Funds futures repricing gives early directional context before technical breakouts."
        ,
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
    duration: "3 Lessons · 4.5 hrs",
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
        qaAnswer: "Marked-up spreads (1.2–1.8 pips) erode scalping and intraday expectancy far more than transparent $6–$7/lot raw commissions."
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
    duration: "3 Lessons · 3.5 hrs",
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
    duration: "3 Lessons · 5.0 hrs",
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
  { name: "Karan Kapoor", focus: "Intraday FX", quote: "Simple, grounded lessons. The Q&A prompts test whether you actually understood it." },
  { name: "Hannah Brooks", focus: "Swing Trader", quote: "COT positioning extremes helped me avoid buying late into crowded USD moves." },
  { name: "Omar Farooq", focus: "Gold Specialist", quote: "Liquidity sweep vs. real breakout criteria cleaned up half my false entries." },
  { name: "Devansh Joshi", focus: "Quant Student", quote: "Seeing the actual Kelly and expectancy formulas in proper math notation helps a lot." },
  { name: "Matteo Rossi", focus: "EURUSD", quote: "Zero fluff. Every module goes straight to execution mechanics and risk." },
  { name: "Ayesha Khan", focus: "Prop Trader", quote: "The 4.5% drawdown survival math is the clearest explanation I have read." },
  { name: "Benjamin Cole", focus: "Multi-Pair", quote: "Sunday briefings plus the structured tracks keep my weekly prep under an hour." },
  { name: "Siddharth Rao", focus: "MQL5 / MT5", quote: "MaxSpread and rollover filters from Track 5 prevented several bad fills." },
  { name: "Chloe Martin", focus: "Macro FX", quote: "Central bank policy cycle lessons made FOMC statements far easier to trade." },
  { name: "Yusuf Ibrahim", focus: "XAUUSD", quote: "Unlocked the full curriculum via partner account — smooth onboarding and solid content." },
  { name: "Nikhil Verma", focus: "Indices / US500", quote: "Expectancy math shifted my focus from win rate to R-multiple consistency." },
  { name: "Liam O'Connor", focus: "GBPUSD", quote: "London open liquidity sweeps make much more sense now." },
  { name: "Ananya Iyer", focus: "Risk Analyst", quote: "Refreshing to see an academy that leads with risk of ruin instead of lambos." },
  { name: "Carlos Mendez", focus: "Systematic", quote: "Progress tracker and certificate made finishing all 5 tracks feel structured." },
  { name: "Zainab Ali", focus: "FX Majors", quote: "Short, dense lessons I can review between sessions without wasting 3 hours." },
  { name: "Aditya Kulkarni", focus: "Prop Evaluation", quote: "Daily loss circuit breaker rule saved my funded account during CPI volatility." },
  { name: "Sophie Laurent", focus: "Commodities", quote: "Clear explanation of TIPS real yields vs. spot Gold." },
  { name: "Hassan Raza", focus: "Intraday", quote: "Rollover spread awareness alone paid for the time spent here." },
  { name: "Ethan Wright", focus: "MQL5", quote: "Clean separation of strategy rules and risk guardrails." },
  { name: "Meera Krishnan", focus: "Swing FX", quote: "No hype, no fake screenshots, just solid institutional desk habits." },
  { name: "Jonas Berg", focus: "EURUSD / DXY", quote: "Yield curve and OIS repricing notes are practical for directional bias." },
  { name: "Ritesh Agarwal", focus: "Gold & Oil", quote: "Pre-news protocol stopped me from getting wicked out on NFP Fridays." },
  { name: "Olivia Grant", focus: "Prop Trader", quote: "Sample size discipline (50+ trades) stopped me from tweaking rules every week." },
  { name: "Faisal Al-Harbi", focus: "FX Desk", quote: "Partner account unlock option is great for active traders." },
  { name: "Kabir Malhotra", focus: "Algorithmic", quote: "Automated news kill-switch pattern is straightforward to implement." },
  { name: "Claire Dubois", focus: "Macro", quote: "Well-organized curriculum from foundations all the way to MQL5." },
  { name: "Suresh Nair", focus: "XAUUSD", quote: "Fair Value Gap invalidation rules are objective and testable." },
  { name: "David Kim", focus: "USDJPY", quote: "BoJ yield curve context helped me navigate JPY intervention weeks." },
  { name: "Neha Bansal", focus: "Tradebook User", quote: "Pairing the lessons with the Tradebook journal makes mistakes obvious fast." },
  { name: "Arthur Pendelton", focus: "Systematic", quote: "Quarter-Kelly sizing keeps equity curves smooth without sacrificing growth." },
  { name: "Imran Siddiqui", focus: "Prop Funded", quote: "Best structured FX education on the platform — practical from lesson one." }
];
