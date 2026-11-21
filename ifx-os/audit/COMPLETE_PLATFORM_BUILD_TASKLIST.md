# IFXTrades Master Implementation Blueprint: Forex Trader Operating System
*Exact File Structure, Component Specifications & Departmental Dependencies*

---

## 1. Unified Information Architecture (`src/App.tsx` & `Navbar.tsx`)

### The 5 Primary Core Pillars in Navbar
```
[ IFXTRADES ]   1. Calendar   •   2. Intelligence   •   3. Journal   •   4. Calculators   •   5. Academy   [ Sign In / Dashboard ]
```

### Route Registration Plan (`src/App.tsx`)
```tsx
<Route path="/calendar" element={<EconomicCalendarPage />} />
<Route path="/intelligence" element={<Intelligence />} />
<Route path="/journal" element={<TradingJournalPage />} />
<Route path="/tradebook" element={<Navigate to="/journal" replace />} />
<Route path="/calculators" element={<CalculatorsHubPage />} />
<Route path="/auditor" element={<Auditor />} />
<Route path="/academy" element={<Academy />} />
<Route path="/community" element={<CommunityPage />} />
```

---

## 2. Phase-by-Phase Technical Implementation Tasks

### PHASE 1: Economic Calendar & Market Intelligence
- **Target Route:** `/calendar` & `/intelligence`
- **Files to Build / Wire:**
  - `src/pages/EconomicCalendar.tsx`: Dedicated calendar page with High/Med/Low impact filters, currency toggles, and official TradingView live embed engine.
  - `src/components/calendar/CalendarHeader.tsx`: Event countdown to next high-impact release, timezone selector (UTC / Local), and impact toggles.
  - `src/components/intelligence/MacroWireFeed.tsx`: Live central bank headline stream connected to Supabase `macro_news`.
- **Dependencies:** React, Lucide-react, Supabase client. (Zero new npm packages).

### PHASE 2: Advanced Trading Journal & Financial Calculation Engine
- **Target Route:** `/journal`
- **Files to Build:**
  - `src/lib/forexMath.ts`: Deterministic calculation engine (Win Rate, Profit Factor, Expectancy, Peak-to-Valley Max Drawdown, Kelly Criterion). Zero AI hallucination.
  - `src/lib/parsers/mt4StatementParser.ts`: Client-side DOMParser for MT4 `.htm` detailed reports. Extracts closed trades, commissions, swaps, open/close prices.
  - `src/lib/parsers/mt5StatementParser.ts`: Parser for MT5 HTML/CSV reports (Deals and Positions).
  - `src/lib/parsers/csvStatementParser.ts`: Universal CSV importer for cTrader/manual logs.
  - `src/pages/TradingJournal.tsx`: Master journal dashboard with 3 tabs:
    - Tab A: `Trade Log & Importer` (Drag-and-drop file upload, duplicate check, execution table).
    - Tab B: `Performance Analytics` (Equity curve chart, drawdown histogram, monthly calendar heatmap).
    - Tab C: `AI Trade Review` (Discipline scoring, session review critique).
- **Dependencies:** Native browser DOMParser, Canvas/SVG chart or existing Recharts.

### PHASE 3: Forex Calculators & Strategy Risk Auditor
- **Target Route:** `/calculators`
- **Files to Build:**
  - `src/pages/CalculatorsHub.tsx`: Unified calculator suite with tabs:
    - Tab 1: `Lot Size & Risk Calculator` (Account balance, % risk, pair, stop loss $\rightarrow$ exact lots).
    - Tab 2: `Pip Value Converter` (Instant conversion across majors, crosses, and XAUUSD).
    - Tab 3: `Margin & Leverage Calculator` (Required margin per lot at 1:30, 1:100, 1:500).
    - Tab 4: `Prop Firm Survival Simulator` (Monte Carlo risk simulator for 4.5% daily drawdown).
- **Dependencies:** `src/lib/forexMath.ts` and Frankfurter API reference rates.

### PHASE 4: Academy, YouTube Live Webinars & Community
- **Target Route:** `/academy`, `/webinars`, `/community`
- **Files to Build:**
  - `src/components/academy/YouTubeWebinarEmbed.tsx`: Responsive 16:9 YouTube live player with fallback replay archive and sponsor disclosure badge.
  - `src/pages/Community.tsx`: Trader discussion board with category filters (`Trade Ideas`, `Prop Firms`, `Macro Discussion`) connected to Supabase.
- **Dependencies:** Existing Supabase `webinars`, `webinar_sponsors`, and new `community_topics` table.

---

## 3. Strict Quality & Verification Protocols
- **Automated Tests:** For every phase, write Vitest unit tests in `src/__tests__/`:
  - `src/__tests__/forexMath.test.ts`: Tests deterministic financial formulas against known hand-calculated test cases.
  - `src/__tests__/statementParsers.test.ts`: Tests MT4/MT5 HTML string fixtures for correct extraction and edge cases.
- **Visual E2E Verification:** Playwright headless smoke tests verifying HTTP 200, zero console errors, and correct visual rendering before committing.
