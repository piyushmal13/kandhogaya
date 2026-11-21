# Next Implementation Priority: Road to Production Launch
*Prioritized Sequencing for Remaining Modules*

---

## 1. Status of Current Batches

| Batch | Scope | Quality Gate Status | Classification |
| :--- | :--- | :--- | :--- |
| **Batch 1** | **Forex Economic Calendar** (`/calendar`) | Live embed widget active, responsive, wired to header. | **VERIFIED (Embed)** |
| **Batch 2** | **Trading Journal & Deterministic Math** (`/journal`) | Math engine passed 100% test vectors; MT4/CSV parsers built. | **VERIFIED (Math & Client Parser)** |
| **Batch 3** | **Forex Calculators Hub** (`/calculators`) | Lot size, pip value, margin, prop simulator built. | **VERIFIED** |
| **Batch 4** | **Community & YouTube Webinars** (`/community`, `/academy`) | Moderated forum and 16:9 YouTube live embed built. | **VERIFIED** |

---

## 2. Immediate Next Implementation Priority (Batch 5: Database Persistence & Full User Journeys)

To transition from client-side state into a permanent production ecosystem:
1. **Trading Journal Supabase Persistence:**
   - Connect `TradingJournal.tsx` file uploads to Supabase `journal_trades` and `journal_accounts` using the authenticated user ID (`useAuth()`).
   - Store executions in PostgreSQL so trades persist across browser refreshes and sessions.
2. **Interactive Charting Integration:**
   - Render visual equity curve line graphs and drawdown histograms using SVG/Recharts directly from the deterministic `equityCurve` data points.
3. **Reality-First Copy Clean-Up:**
   - Polish `About.tsx` and `Platforms.tsx` to align with the truth audit, removing remaining unverified server claims.
