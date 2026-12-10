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

## 4. Visual Design System (Dual Phone-Adaptive Obsidian Dark & Pearl Light)
The platform automatically follows the visitor's phone/OS `prefers-color-scheme` (`system` default) with manual user override (`Obsidian Dark` or `Pearl Light`):
- **Obsidian Dark Mode (`data-theme="obsidian"`):** Primary canvas `#05070B`, elevated matte slate `#0B101B`, subtle hairlines `rgba(255, 255, 255, 0.08)`, primary champagne CTA `#D4AF37` -> `#E6C25A` (`#05070B` ink), headings `#F8FAFC`, body `#D1D5DB`.
- **Pearl Institutional Light Mode (`data-theme="pearl"`):** Primary canvas `#F5F7FB`, elevated architectural cards `#FFFFFF` with `1px solid rgba(15, 23, 42, 0.09)` borders, high-contrast antique champagne `#9A6F0C` / `#D4AF37` CTAs, headings `#0F172A`, body `#334155`.
- **Telemetry & Typography Hierarchy:** `#38BDF8` / `#0369A1` (Ice Blue telemetry) & `#10B981` / `#047857` (Emerald verified metrics), `Plus Jakarta Sans` UI headings, `tabular-nums` strictly on numeric values, prices, and countdowns. Zero decorative graph-grid noise or low-contrast gray text (`>= 4.5:1` contrast in both modes).

---

## 5. Technical Architecture & Vercel Serverless Parity
- **100% Serverless Parity:** Every API endpoint in `server.ts` MUST also be identically registered and handled in `api/index.ts`.
- **Honest Degradation:** Handle external I/O errors explicitly. Use a truthful unavailable, stale, or empty state when a provider is missing or fails. Never manufacture market data, forecasts, trades, user counts, performance, verification, or success-shaped fallback responses.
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


---

## 6. Product Truth, Engineering Skills & Release Workflow

- Financial, market, calendar, webinar and journal data must identify its source and freshness where relevant. A database readback verifies persistence, not the truth of the financial value.
- Never render risk sizing or a green/safe judgment when an input is invalid or the instrument contract is unsupported. Bind symbol, contract, units and calculation together.
- Use the repo-local `.agents/skills/ifxtrades-product-engineering/SKILL.md` workflow. This repository already has a broad library of focused skills; route to the relevant installed skills rather than adding duplicate skill bundles.
- Use `typescript-pro`, `react-modernization`, `security-auditor`, `better-accessibility`, `e2e-testing-patterns`, `api-design-principles`, and `supabase-postgres-best-practices` for the code paths they cover. Use `customer-research`, `competitor-profiling`, `pricing`, and `seo-audit` for product and market work.
- Work in small branches with a clear issue, acceptance criteria, regression coverage and CI evidence. Keep changes reviewable; do not merge a draft PR or deploy from an audit branch.
