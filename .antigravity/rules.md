# IFXTrades Architectural & Brand Guardrails (v2 Institutional Hub)

## 1. Core Corporate Identity
IFXTrades (Est. 2018) is an **Institutional Forex Intelligence, Algorithmic Technology & B2B Broker Growth Infrastructure** firm — NOT a retail forex broker, financial advisor, fund manager, or signal seller.

## 2. Forbidden Broker-Clone Artifacts
Never introduce or restore any pages, components, navigation links, or copy resembling a retail brokerage:
- NO `/deposit`, `/withdraw`, `/kyc`, `/client-portal`, `/account-types`.
- NO fake wallet balances, leverage claims (e.g. 1:500), proprietary spread claims, or "Open Live Trading Account" broker-clone forms.
- Always include the clear non-broker disclaimer:
  *"IFXTrades is a financial technology, quantitative market research, and broker growth firm. We do not hold client funds, execute retail orders, or act as a broker-dealer."*

## 3. Strict Public Anonymity Rule
**NEVER introduce on any public page, metadata, or JSON-LD schema:**
- Personal founder names, photos, or individual bios.
- `/images/founder-expo.jpg` or any personal portrait photo reference.
- Any copy attributing IFXTrades' operations to a named individual.
- All visual authority is anchored in the **Institutional Operations & Telemetry Matrix** (showing live execution metrics, global desk nodes across Dubai • Bangkok • London • Singapore, and zero-custody IPC architecture).

## 4. Zero Proprietary Black-Box Bots Rule
Never market or mention "get-rich-quick" black-box proprietary trading bots:
- **FORBIDDEN TERMS:** `CHIMERA`, `CHIMERA EA`, `ifxBTCBOT`, or claims of guaranteed daily/monthly profits.
- **AUTHORIZED COMMERCIAL OFFERINGS ONLY:**
  1. **Automated Tradebook & Execution Diary** (`/tradebook`, `$10 Starter Pass`): Systematic risk logging, non-Gaussian position sizing formulas, and economic calendar web app access.
  2. **Bespoke White-Box Algo Engineering** (`/algorithms`): Custom client-specified MQL5/MT5, MT4, and Python execution algorithms built to transparent client specifications.
  3. **Free AI Strategy Risk Auditor** (`/auditor`): Automated code analysis auditing algorithms for prop firm survival (<4.5% drawdown), slippage tolerance, and macro event filters.
  4. **Institutional Macro Wire & Desk Briefings** (`/intelligence`): Autonomous RSS + AI macro analysis and central bank policy sentiment.
  5. **Sponsored Sunday Live Webinars** (`/academy`): Institutional market breakdowns co-branded with vetted session sponsors.
  6. **Vetted Master-IB Execution Partners** (`/partners`, `/marketplace`): Tier-1 regulated broker counterparties with raw ECN spreads and volume rebate tiers.
  7. **B2B Broker Growth & Liquidity Pilots** (`/brokers`, `/solutions`): High-volume corridor acquisition and IB network infrastructure.

## 5. Visual Design System (Quiet Luxury Obsidian & Champagne Gold)
- **Primary Background:** `#06080D` (Deep Obsidian Black)
- **Elevated Surfaces / Bento Cards:** `#0D121D` (Deep Navy Slate) with `1px solid rgba(212, 175, 55, 0.25)` borders and subtle champagne gold glow.
- **Primary Accent / CTAs:** `#D4AF37` (Metallic Champagne Gold) with `#06080D` high-contrast dark text on primary buttons.
- **Telemetry / Data Accents:** `#38BDF8` (Crisp Ice Blue) & `#10B981` (Emerald for verified/safe telemetry).
- **Typography:** `#F8FAFC` (Pure Alabaster White) for headings, `#CBD5E1` (Crisp Silver) for body text. Zero low-contrast gray text.

## 6. Technical Architecture & Vercel Serverless Parity
- **100% Serverless Parity:** Every API endpoint in `server.ts` MUST also be identically registered and handled in `api/index.ts`.
- **Zero Unhandled Errors:** All external I/O (Supabase, Groq AI, n8n webhooks) must be wrapped in `try/catch` with deterministic fallbacks so missing environment variables never cause 500 runtime crashes.
- **Attribution Engine:** `src/lib/attribution.ts` captures `?ref=`, `?campaign=`, `?channel=`, `?sponsor=` on initial landing and attaches it to every lead submission.
- **Admin Control Plane (`/admin`):** Protected by `x-admin-key` matching `process.env.ADMIN_SECRET_KEY`. Never exposed in public navigation menus or sitemaps.
- **Secret Hygiene:** `.env` and `.env.local` are strictly `.gitignore`'d and must never be committed.
