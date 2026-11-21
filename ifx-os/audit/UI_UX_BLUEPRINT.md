# IFXTrades Page-by-Page UI/UX Blueprint
*B2C Information Architecture & Navigation Strategy*

---

## 1. Information Architecture & Navigation Redesign

To align with the B2C Forex trader platform vision and eliminate distracting B2B clutter, the primary navigation is streamlined into five clear intuitive sections:

```
[ LOGO: IFXTrades ]   Intelligence   •   Economic Calendar   •   Trading Journal   •   Calculators   •   Academy & Webinars   [ Sign In / Dashboard ]
```

### Navigation Hierarchy
- **Primary Top Navigation:**
  1. **Intelligence** (`/intelligence`) — Live Macro Wire, Central Bank Bias, Currency Pair Heatmaps.
  2. **Economic Calendar** (`/calendar`) — Live High-Impact Macro Schedule, Countdown Timer, Event Filters.
  3. **Trading Journal** (`/journal` or `/tradebook`) — MT4/MT5 CSV Statement Importer, Daily Trade Log, Equity Curve, AI Trade Review.
  4. **Calculators & Auditor** (`/calculators`) — Pip Value, Lot Sizing, Prop Firm Challenge Auditor, Risk-of-Ruin Simulator.
  5. **Academy & Community** (`/academy`) — Trading Playbooks, Free Sunday Live Webinars, Trader Discussions.
- **Header Action:** `Sign In` / `Launch Free Journal` (High-contrast Champagne Gold `#D4AF37` CTA).
- **Secondary Footer Links:**
  - Vetted Broker Execution Partners (`/partners`) with full rebate transparency.
  - Bespoke White-Box Algo Engineering (`/algorithms`).
  - Legal, Risk Disclosures, Terms & Privacy.

---

## 2. Page-by-Page Specifications

### Page 1: Homepage (`/`) — High-Converting B2C Intelligence Hub
- **Hero Section:**
  - Headline: *"Institutional Forex Intelligence & Performance Platform for Systematic Traders."*
  - Subhead: *"Track your edge with our advanced trading journal, monitor live macroeconomic catalysts, and audit your strategy before risking capital."*
  - Primary CTAs: `[ Launch Free Journal ]` (Champagne Gold `#D4AF37`) & `[ View Economic Calendar ]` (Obsidian Outline).
  - Telemetry Bar: Live NY4 match engine direct latency ticker (`0.84ms`), live currency bid/ask spreads.
- **Pillars Bento Grid:**
  - Card 1: Live Forex Economic Calendar with countdown to next High-Impact event (e.g. US CPI / NFP).
  - Card 2: 1-Click MT4/MT5 Statement Importer with automated win-rate & equity curve generation.
  - Card 3: Free AI Risk & Prop Firm Challenge Auditor.
  - Card 4: Autonomous Central Bank Macro Sentiment Wire.
- **Social Proof & Verification:** Institutional telemetry metrics, zero-custody token verification, and broker spread comparison.

### Page 2: Forex Economic Calendar (`/calendar`)
- **Header Filters:**
  - Impact Filters: `High Impact (Red)` / `Medium Impact (Orange)` / `Low Impact (Gray)`.
  - Currency Toggles: `USD`, `EUR`, `GBP`, `JPY`, `AUD`, `CAD`, `CHF`.
  - Date Navigator: `Today` / `Tomorrow` / `This Week` / `Next Week`.
- **Event List View:**
  - Columns: Time (Localized to user's timezone) • Currency • Volatility Impact • Event Title • Actual • Forecast • Previous.
  - Interactive Modal: Clicking any event opens historical release charts, past volatility ranges, and central bank commentary.

### Page 3: Market Intelligence & News Wire (`/intelligence`)
- **Top Macro Driver:** Breaking central bank policy statement with instant AI hawkish/dovish sentiment tag.
- **Macro Sentiment Matrix:** 8 Major currencies ranked by net central bank bias (e.g. Fed Neutral, ECB Dovish, BoJ Hawkish).
- **Live Stream Feed:** Chronological cards with timestamp, source, affected currency pairs, and automated risk impact summary.

### Page 4: Advanced Trading Journal (`/journal` / `/tradebook`)
- **Import Hub:**
  - Drag-and-drop zone supporting `.htm` / `.html` (MT4/MT5 Detailed Statement export) and `.csv` files.
  - Auto-parsing of symbol, buy/sell direction, lots, open/close price, net PnL, open/close timestamps.
- **Analytics Dashboard:**
  - Cumulative Net PnL curve & Drawdown chart (Recharts interactive graph).
  - Key Performance Indicators: Win Rate %, Profit Factor, Expectancy ($ / trade), Average Risk-Reward Ratio, Best/Worst Trade.
  - Calendar Heatmap: Trading days colored green/red by daily PnL.
- **AI Performance Review Tab:**
  - Discipline Score (0–100).
  - Behavioral Leakage Badges (e.g., *"Detected: Overleveraged during Asian Session"*, *"Detected: Stopped out on Friday news release"*).
  - Concrete Action Plan generated from deterministic trade data.

### Page 5: Free AI Strategy Auditor & Calculators (`/calculators` & `/auditor`)
- **Lot Size & Risk Calculator:** Instant calculation of lot size given account balance, % risk, currency pair, and stop-loss pips.
- **Prop Firm Survival Simulator:** Monte Carlo simulation assessing the probability of hitting a 4.5% daily drawdown or 8% max loss constraint over 100 simulated trades.
- **Code Strategy Auditor:** Paste Pine Script or MQL5 code to check for catastrophic risk patterns (martingale, grid trading without stop losses).

### Page 6: Academy, Playbooks & Sunday Live Webinars (`/academy`)
- **Sunday Live Webinar Banner:** Countdown to Sunday's live institutional market breakdown with YouTube stream embed and sponsor disclosures.
- **Core Curriculum Modules:**
  - Module 1: Market Structure & Institutional Liquidity Pools.
  - Module 2: Macroeconomic Catalysts & Central Bank Mechanics.
  - Module 3: Quantitative Risk Management & Journal Optimization.
- **Downloadable Playbooks:** PDF trade checklists and risk rules.
