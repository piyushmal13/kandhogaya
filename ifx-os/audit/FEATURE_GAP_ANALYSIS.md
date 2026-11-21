# IFXTrades Feature Gap Analysis
*Comparison of Current Codebase Against B2C Vision*

---

## 1. Feature-by-Feature Matrix

| Feature | Desired B2C Capability | Current Implementation Status | Existing Reusable Modules | Missing Components / Technical Debt | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Forex Economic Calendar** | Live macroeconomic event filter, impact ranking (High/Med/Low), consensus vs. actual, currency filters (USD, EUR, GBP, JPY), countdown clocks. | **PARTIAL** | `src/components/intelligence/EconomicCalendarWidget.tsx`, `ifx_economic_calendar` table in Supabase. | Needs automated scheduled ingest worker; needs live actual/consensus synchronization; needs timezone selector. | **P0 (Acquisition)** |
| **2. Forex News & Global Intelligence** | Automated real-time macro wire, central bank policy sentiment, currency pair tagging, breaking news push. | **HIGH (Ready)** | `ifx-os/engine/ingest/` (ECB, Fed, ForexLive parsers), `src/pages/Intelligence.tsx`, `macro_news` Supabase table. | Connect frontend polling/WebSocket directly to live `macro_news` table; polish category filtering on frontend. | **P0 (Acquisition)** |
| **3. Advanced Trading Journal** | Daily trade entry, MT4/MT5 HTML/CSV statement parser, Myfxbook/cTrader CSV import, equity curve tracking, tagging (setup, session, mistakes). | **SKELETON** | `tradebook_accounts` table, basic `/tradebook` page. | Missing client-side file upload & parser for MT4/MT5 `.htm`/`.csv` statement files; missing trade log grid; missing tag management. | **P0 (Core Retention)** |
| **4. AI Trade Review & Analytics** | Deterministic win-rate, profit factor, drawdown %, Kelly criterion, expectancy, paired with AI post-session critique and risk behavior audit. | **PARTIAL** | `src/services/aiService.ts`, `server-api/controllers/StrategyAuditorController.ts`, Groq/Gemini router. | Missing trade-by-trade prompt chain; needs deterministic financial math library isolated from AI hallucination. | **P1 (Core Retention)** |
| **5. AI Risk Auditor & Calculators** | Lot size / risk calculator, margin requirement, pip value calculator, prop firm challenge survival simulator (<4.5% drawdown). | **HIGH (Auditor)** / **PARTIAL (Calculators)** | `src/pages/Auditor.tsx`, `server-api/controllers/StrategyAuditorController.ts`. | Standalone lot size / pip value / risk-of-ruin calculator UI widget needs to be mounted on a dedicated `/tools` or `/calculators` hub. | **P1 (Core Retention)** |
| **6. Forex Academy & Playbooks** | Structured video/text modules, institutional order flow playbooks, ICT/SMC vs. Systematic concepts, progress tracking. | **PARTIAL** | `src/pages/Academy.tsx`, `src/pages/Courses.tsx`, `src/pages/CourseDetail.tsx`, `webinars` table. | Needs structured course curriculum tree and interactive playbook checklist; remove obsolete non-Forex courses. | **P1 (Education)** |
| **7. Trader Community & Live Q&A** | Trader discussion board, question upvoting, trade idea sharing, weekly sentiment polls, real-time desk chat. | **PLANNED** | Supabase real-time channels, `contact_messages`, `reviews` tables. | Dedicated `/community` forum with thread creation, comment replies, and strict moderation filters. | **P2 (Community)** |
| **8. Free Sunday Live Webinars** | Weekly countdown timer, live streaming embed (YouTube/Twitch/Vimeo), sponsor disclosure banner, attendance registration. | **HIGH (Ready)** | `src/pages/WebinarDetail.tsx`, `src/components/home/v2/ConversionSplitBanner.tsx`, `webinar_sponsors` table. | Add live YouTube embed player and verified sponsor badge rendering. | **P1 (Monetization)** |

---

## 2. Deprioritized Out-of-Scope Modules
The following modules exist in `src/pages/` but belong to legacy B2B/institutional services and will be removed or moved to secondary footer links:
- `src/pages/Hiring.tsx` & `/hiring` (Broker hiring - Out of scope)
- `src/pages/BrokerTalent.tsx` (Executive headhunting - Out of scope)
- `src/pages/B2BLiquidity.tsx` & `B2BWhiteLabel.tsx` (Deprioritize from primary navigation)
