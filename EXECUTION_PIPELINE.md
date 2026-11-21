# IFXTrades v2 Institutional Hub — Autonomous Execution Pipeline

Tracking autonomous execution of Stages 1 through 7 for **IFXTrades (`www.ifxtrades.com`)**.

- [x] **Stage 1: Repository Audit, Rules Lock & Broker-Clone Purge**
  - Create `.antigravity/rules.md` encoding Hard Architectural & Brand Guardrails.
  - Purge any legacy broker-clone artifacts, routes, and dead boilerplate.
  - Verification & commit.

- [x] **Stage 2: Global Design System, Typography & SEO/GEO Foundation**
  - Configure `tailwind.config.ts` (or CSS variables in `globals.css` / `index.css`) with the exact Obsidian (`#06080D`), Navy Slate (`#0D121D`), Champagne Gold (`#D4AF37`), and Ice Blue (`#38BDF8`) tokens.
  - Update `layout.tsx` (or `index.html` & standard layout/meta) with institutional metadata (`IFXTrades | Institutional Forex Intelligence & Algorithmic Infrastructure Since 2018`), OpenGraph tags, and structured `Organization` + `SoftwareApplication` JSON-LD schema for SEO/GEO.
  - Verification & commit.

- [x] **Stage 3: Shared Institutional Shell (`Ticker`, `Navbar`, `Footer`)**
  - Build `LiveMacroTicker.tsx` with live/simulated market telemetry and Macro Event Shield countdown.
  - Build institutional `Navbar.tsx` (`IFXTRADES EST. 2018`, 6 core links, `$10 Pass` CTA, responsive drawer).
  - Build institutional `Footer.tsx` with 5-pillar navigation, global presence (`Dubai • Bangkok • London • Mumbai`), and non-broker compliance disclosures.
  - Verification & commit.

- [x] **Stage 4: High-Converting Homepage (`/`)**
  - Split Authority Hero: Bold headline, dual CTAs (`Sunday Live Webinar` + `$10 Survival Manual & App`), trust bar, Founder & Expo Authority Card (`/images/founder-expo.jpg` placeholder/fallback), Live CHIMERA EA v2.0 Telemetry Widget.
  - 5 Institutional Pillars Grid with gold borders.
  - Competitive Comparison Matrix ("Why Elite Traders Leave $500/mo SaaS Bots").
  - Execution Partners Matrix with raw spreads and $<12ms$ execution.
  - Conversion Split Banner with webinar countdown & $10 Survival Manual showcase.
  - Verification & commit.

- [x] **Stage 5: Core Product & Viral Lead-Magnet Routes (`/intelligence`, `/algorithms`, `/auditor`)**
  - `/intelligence`: Live Macro & News Terminal + `/api/news` handler (Supabase + fallback).
  - `/algorithms`: CHIMERA EA v2.0, Prop Challenge Mode vs Institutional Compounding, Zero-Password Named-Pipe Gateway.
  - `/auditor`: Free AI Pine Script & MQL5 Strategy Risk Auditor + `/api/audit-strategy` Groq AI integration with deterministic fallback.
  - Verification & commit.

- [x] **Stage 6: Monetization & B2B Ecosystem Routes (`/academy`, `/partners`, `/brokers`)**
  - `/academy`: Sunday Live Webinars 1-click registration + $10 Survival Manual & App Pass checkout drawer (USDT / Webhook).
  - `/partners`: Global Influencer & Master-IB Portal with interactive Sub-IB & Creator Revenue Calculator.
  - `/brokers`: B2B Enterprise & Liquidity Desk (Zero-Upfront Pilot model, B2B pilot request form).
  - Wire `/api/leads` route.
  - Verification & commit.

- [x] **Stage 7: Full End-to-End Verification, Build Gate & Final Push**
  - Run `npx tsc --noEmit` with zero errors.
  - Run `npm run lint` and `npm run build` production compilation.
  - Verify all 7 routes (`/`, `/intelligence`, `/algorithms`, `/auditor`, `/academy`, `/partners`, `/brokers`) return HTTP 200 without exceptions.
  - Create `DEPLOYMENT_NOTES.md` with environment keys and image paths.
  - Final git commit and push to `origin feat/v2-institutional-hub`.

- [x] **Stage 8: Strict Anonymity Lock, Dynamic Sponsor Engine & Admin Control Plane**
  - Removed founder portrait references; replaced right hero column with Institutional Operations & Telemetry Matrix.
  - Built single-control-plane admin dashboard (`/admin`) for live sponsor, partner, campaign, and lead management.
  - Implemented `/api/config/public` and `/go/:slug` attribution redirect engine.
  - Verification & commit.

- [x] **Stage 11: Codebase Standardization, JSDoc Documentation, Vercel Serverless Parity & Rule Consolidation**
  - Consolidated multi-IDE rules into single source of truth (`AGENTS.md` & synced `.antigravity/rules.md`).
  - Purged all references to black-box proprietary bots (`CHIMERA`, `ifxBTCBOT`) across all components, pages, and metadata.
  - Standardized `api/index.ts` with 100% serverless parity for all endpoints (`/api/news`, `/api/audit-strategy`, `/api/leads`, `/api/config/public`, `/api/admin/manage/*`, `/go/:slug`, `/api/tradebook/analyze`, `/api/custom-orders`).
  - Created `database/migrations_v2_control_plane.sql` covering all 7 v2 tables with RLS policies, indexes, and RPC function.
  - Updated `DEPLOYMENT_NOTES.md` with instructions for running with free Groq models, Supabase, and self-hosted n8n.
  - Verification with `npx tsc --noEmit` and `npm run build`.
