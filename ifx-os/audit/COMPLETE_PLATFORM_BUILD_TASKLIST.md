# IFXTrades Master Implementation Tasklist: Forex Trader Operating System
*Revised Strictly from Direct Production Audit of `https://www.ifxtrades.com`*

---

## 1. Primary Navigation Restructuring (`src/components/layout/Navbar.tsx`)

Replace the legacy B2B navbar (`Algorithms`, `Partners`, `Brokers`) with the 5 core trader pillars:
1. **Economic Calendar** (`/calendar`) — High/Medium/Low macro catalysts with live countdown.
2. **Intelligence Wire** (`/intelligence`) — Live central bank policy wire & currency regime matrix.
3. **Trading Journal** (`/journal`) — Statement import, equity curves, and performance metrics.
4. **Calculators & Auditor** (`/calculators`) — Pip, lot size, margin, and prop firm risk tools.
5. **Academy & Webinars** (`/academy`) — Sunday live market desk & trading playbooks.
*(Note: `/partners`, `/brokers`, and `/algorithms` remain accessible via secondary footer links).*

---

## 2. Phase-by-Phase Implementation Specifications

### PHASE 1: Complete Forex Economic Calendar (`/calendar`)
- **Objective:** Give retail traders an institutional-grade macroeconomic event calendar directly on `www.ifxtrades.com/calendar`.
- **Files to Create / Modify:**
  - `src/pages/EconomicCalendar.tsx`: Dedicated calendar page with event impact filter buttons (High/Med/Low), currency toggles (USD, EUR, GBP, JPY, AUD, CAD, CHF), and localized timezone selector.
  - `src/components/calendar/CalendarWidget.tsx`: Clean, dark-mode TradingView embed engine rendering real-time global consensus, previous, and actual numbers with zero licensing liability.
  - `src/App.tsx`: Register `<Route path="/calendar" element={<EconomicCalendar />} />`.
  - `src/components/layout/Navbar.tsx`: Mount `Economic Calendar` in top header.

### PHASE 2: Advanced Trading Journal, Statement Importer & Deterministic Math Engine (`/journal`)
- **Objective:** Allow traders to upload MT4/MT5 statements or CSVs to track win-rate, profit factor, expectancy, and peak-to-valley drawdown without AI hallucination.
- **Files to Create / Modify:**
  - `src/lib/forexMath.ts`: Deterministic calculation library implementing mathematical formulas verified in `FINANCIAL_CALCULATION_TEST_SPEC.md`.
  - `src/lib/parsers/mt4StatementParser.ts`: Browser DOMParser for `.htm` detailed statements.
  - `src/lib/parsers/mt5StatementParser.ts`: Parser for MT5 HTML/CSV reports.
  - `src/lib/parsers/csvStatementParser.ts`: Universal CSV importer.
  - `src/pages/TradingJournal.tsx`: Master journal dashboard with:
    - Tab 1: Statement Importer & Trade Log Table.
    - Tab 2: Performance Analytics (Equity curve, monthly calendar heatmap, drawdown chart).
    - Tab 3: AI Trade Review (Behavioral leakage analysis, discipline scoring).
  - `src/App.tsx`: Register `/journal` and redirect `/tradebook` $\rightarrow$ `/journal`.

### PHASE 3: Dedicated Forex Calculators Hub & Risk Tools (`/calculators`)
- **Objective:** Standalone trader utility suite for position sizing and prop-firm challenge risk analysis.
- **Files to Create / Modify:**
  - `src/pages/CalculatorsHub.tsx`: Unified tabbed calculator suite:
    - `Lot Size & Risk Calculator`: Balance + % Risk + Stop Pips $\rightarrow$ Exact Lot Size.
    - `Pip Value Calculator`: Converts tick sizes for EURUSD, GBPUSD, USDJPY, XAUUSD.
    - `Margin & Leverage Calculator`: Calculates required margin per lot across leverage tiers.
    - `Risk-Reward & Expectancy Calculator`: Visual R:R projection before entering trades.
    - `Prop Firm Survival Simulator`: Monte Carlo simulation checking if strategy survives 4.5% daily drawdown.
  - `src/App.tsx`: Register `<Route path="/calculators" element={<CalculatorsHub />} />`.

### PHASE 4: Academy, YouTube Live Webinars & Community
- **Objective:** Convert Sunday webinars into an interactive, high-retention live event with community discussions.
- **Files to Create / Modify:**
  - `src/components/academy/YouTubeWebinarEmbed.tsx`: Responsive 16:9 YouTube live stream player with chat embed and sponsor disclosures.
  - `src/pages/Community.tsx`: Trader discussion board with category tags (`Trade Ideas`, `Prop Firms`, `Macro Discussion`) and upvoting.
  - `src/App.tsx`: Register `<Route path="/community" element={<Community />} />`.
