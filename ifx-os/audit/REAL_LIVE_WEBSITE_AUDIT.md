# Real Live Website Audit & Production Gap Matrix
*Forensic Headless Browser Inspection of `https://kandhogaya.vercel.app` & `https://www.ifxtrades.com`*
*Date: 2026-11-22 | Target: Unified Forex Trader Operating System*

---

## 1. Executive Forensic Summary: The Reality of the Live Site
A real-time headless Playwright inspection of the live deployed application reveals a major gap between the intended B2C Trader Operating System and the actual live user-facing pages:

1. **Routes Returning 404 Institutional Error:**
   - `/calendar` $\rightarrow$ **404 LOST** (Page does not exist in `App.tsx`)
   - `/tradebook` $\rightarrow$ **404 LOST** (Page does not exist in `App.tsx`)
   - `/journal` $\rightarrow$ **404 LOST** (Page does not exist in `App.tsx`)
   - `/calculators` $\rightarrow$ **404 LOST** (Page does not exist in `App.tsx`)
   - `/community` $\rightarrow$ **404 LOST** (Page does not exist in `App.tsx`)
2. **Navbar Isolation:**
   - The primary navigation in `Navbar.tsx` exposes: `Intelligence`, `Algorithms`, `Risk Auditor`, `Partners`, `Brokers`, `Academy`.
   - **Zero trader acquisition or retention tools are present in the top navigation** (No Economic Calendar, No Trading Journal, No Calculators).
3. **What is Actually Working:**
   - `/intelligence`: Renders macro headlines and sentiment from Supabase `macro_news`.
   - `/auditor`: Renders code analysis tool for MQL5/Pine Script.
   - `/academy`: Renders live Sunday desk countdown and institutional syllabus.
   - `/courses`: Renders curriculum list.
   - `/partners` & `/brokers`: Renders institutional broker corridors.

---

## 2. Feature-by-Feature Truth Classification

| # | Requested Module | Live Website Status | Technical Reality in Local Code | Status Classification |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **Forex Economic Calendar** | **404 LOST** on `/calendar` | Widget exists in `src/components/intelligence/EconomicCalendarWidget.tsx` but is NOT mounted on any dedicated standalone route. | **3. Present in code but not integrated** |
| **2** | **Forex News & Market Intelligence** | **Working** on `/intelligence` | Live headlines rendering from Supabase `macro_news`; filters active. | **1. Fully working on live website** |
| **3** | **Advanced Trading Journal** | **404 LOST** on `/journal` & `/tradebook` | DB table `tradebook_accounts` exists, but there is NO UI for trade entry, log viewing, or statement uploading. | **4. Not implemented** |
| **4** | **MT4/MT5 Statement Import** | **Non-existent** | Zero HTML or CSV statement parser files exist in the codebase. | **4. Not implemented** |
| **5** | **Excel/CSV Trade History Import** | **Non-existent** | Zero file parsing logic exists in `src/` or `server-api/`. | **4. Not implemented** |
| **6** | **Lot Size, Pip Value & Margin Calculators** | **404 LOST** on `/calculators` | Fragmented calculation snippets exist inside `Auditor.tsx`, but no dedicated trader calculator hub exists. | **4. Not implemented** |
| **7** | **AI Risk Auditor** | **Working** on `/auditor` | Pine Script / MQL5 code paste terminal is live, connected to backend controller. | **1. Fully working on live website** |
| **8** | **Trading Performance Analytics** | **Non-existent** | No equity curve or drawdown charting component linked to user trades. | **4. Not implemented** |
| **9** | **AI Trade Review & Coaching** | **Non-existent** | No trade review prompt pipeline exists; only code auditing. | **4. Not implemented** |
| **10**| **Forex Academy & Playbooks** | **Partial** on `/academy` | Live countdown works, syllabus renders, but lacks video player and interactive playbooks. | **2. Partially implemented** |
| **11**| **YouTube Live & Recorded Webinars** | **Static Mockup** on `/webinars` | Registration modal works; streaming URL is null; no embedded YouTube player. | **2. Partially implemented** |
| **12**| **Trader Community & Discussion Feeds** | **404 LOST** on `/community` | Zero forum or thread components exist. | **4. Not implemented** |

---

## 3. Root Cause of Missing Features
- The codebase had accumulated backend contracts (`ifx-os/contracts/market.ts`), database migrations, and partial internal widgets, but **none were wired into React Router (`src/App.tsx`) or exposed in the primary header (`src/components/layout/Navbar.tsx`)**.
- The platform remained framed as a B2B institutional technology provider rather than a unified B2C Forex Trader Operating System.
