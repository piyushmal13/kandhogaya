# IFXTrades Architectural & Brand Guardrails (AGENTS.md)
*Universal Source of Truth for Autonomous AI Agents & Developers*

## 1. Core Corporate Identity
IFXTrades (Est. 2018) is an **Institutional Forex Intelligence, Quantitative Software & B2B Broker Growth Infrastructure** firm.
- Digital Desk Credibility: **Est. 2018** (Keep natural, understated credibility — NEVER display fake city hub banners, fake server pings, or fabricated physical street/Equinix office addresses).
- Non-Broker Status: We do **NOT** act as a retail broker, financial advisor, fund manager, or signal seller.
- Permanent Compliance Disclaimer (Must appear cleanly on layouts & footers):
  > *"IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer."*

---

## 2. Strict Public Anonymity (Zero Founder Identity)
- **Zero Personal Names or Individual Bios:** Never name any founder, CEO, or individual team member on public pages, metadata, or JSON-LD schema.
- **Zero Founder Photos:** Never include `founder-expo.jpg` or any personal portrait photo.
- **Identity Representation:** All visual authority is conveyed via the **Institutional Operations & Telemetry Matrix** (showing live execution metrics, global desk nodes, and zero-custody IPC architecture).

---

## 3. Zero Proprietary Black-Box Bots Rule
Never market or mention "get-rich-quick" black-box proprietary trading bots:
- **FORBIDDEN TERMS:** `CHIMERA`, `CHIMERA EA`, `ifxBTCBOT`, `QuantX`, pre-made retail bot sales, fake datacenter/ping claims (`Equinix`, `NY4/LD4`, `sub-millisecond`, `Sub-12ms`), or any claim of "guaranteed returns".
- **AUTHORIZED COMMERCIAL OFFERINGS ONLY:**
  1. **Automated Tradebook & Execution Diary** (`/journal`, Free Starter + `$10/mo` Pro Pass): Systematic risk logging, non-Gaussian position sizing formulas, quant diagnostics, AI debriefs (30/mo), MT5 risk guardrails (`.mq5`/`.ex5`), and economic calendar access.
  2. **Bespoke White-Box Algo Engineering** (`/algorithms`): Custom client-specified MQL4, MQL5/MT5, Python, TradingView PineScript, and cTrader cBot / FIX execution algorithms built to transparent client specifications.
  3. **Free AI Strategy Risk Auditor** (`/auditor`): Automated code analysis auditing algorithms for prop firm survival (<4.5% drawdown), slippage tolerance, and macro event filters.
  4. **Institutional Macro Wire & SEO Desk Briefings** (`/intelligence`): Autonomous RSS + AI macro analysis, central bank policy sentiment, and long-form research briefings.
  5. **Sponsored Sunday Live Webinars** (`/academy`, `/webinars`): Institutional market breakdowns co-branded with vetted session sponsors.
  6. **Vetted Master-IB Execution Partners** (`/partners`, `/brokers`): Tier-1 regulated broker counterparties with raw ECN spreads and volume rebate tiers.
  7. **B2B Broker Growth & Liquidity Pilots** (`/brokers`): High-volume corridor acquisition and IB network infrastructure.

---

## 4. Visual Design System (Sovereign Carbon Obsidian & Champagne Gold)
- **Primary Canvas:** `#05070B` (Deep Carbon Obsidian — calm, glare-free institutional matte backdrop with zero noisy graph-grid clutter)
- **Elevated Architectural Surfaces:** `#0B101B` (Matte Slate Vault) with crisp `1px solid rgba(255, 255, 255, 0.08)` hairline separation and interactive `rgba(212, 175, 55, 0.45)` champagne focus states
- **Primary Accent / CTAs:** `#D4AF37` to `#E6C25A` (Satin Champagne Gold) with `#05070B` high-contrast ink on primary buttons
- **Telemetry / Data Accents:** `#38BDF8` (Crisp Ice Blue) & `#10B981` (Emerald for verified telemetry), with `tabular-nums` reserved strictly for numeric data, pricing, and countdowns
- **Typography Hierarchy:** `#F8FAFC` (Alabaster White) headings (`Plus Jakarta Sans`), `#D1D5DB` (High-Contrast Platinum Silver) body copy (`>= 4.5:1` contrast). Clean human scannability without decorative uppercase monospace noise or empty box clutter.

---

## 5. Technical Architecture & Vercel Serverless Parity
- **100% Serverless Parity:** Every API endpoint in `server.ts` MUST also be identically registered and handled in `api/index.ts`.
- **Zero Unhandled Errors:** All external I/O (Supabase, Groq AI, n8n webhooks) must be wrapped in `try/catch` with deterministic fallbacks so missing environment variables never cause 500 runtime crashes.
- **Standard JSON API Response Envelope:**
  ```json
  {
    "success": true,
    "data": {},
    "error": null,
    "meta": {}
  }
  ```
- **Attribution Engine:** `src/lib/attribution.ts` captures `?ref=`, `?campaign=`, `?channel=`, `?sponsor=` on initial landing and attaches it to every lead submission.
- **Admin Control Plane (`/admin`):** Protected by `x-admin-key` matching `process.env.ADMIN_SECRET_KEY`. Never exposed in public navigation menus or sitemaps.
- **Secret Hygiene:** `.env` and `.env.local` are strictly `.gitignore`'d and must never be committed.
