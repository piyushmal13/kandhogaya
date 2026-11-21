# IFXTrades v2 Institutional Hub — Autonomous Execution Pipeline

Tracking autonomous execution of Stages 1 through 7 for **IFXTrades (`www.ifxtrades.com`)**.

- [x] **Stage 1: Repository Audit, Rules Lock & Broker-Clone Purge**
  - Create `.antigravity/rules.md` encoding Hard Architectural & Brand Guardrails.
  - Purge any legacy broker-clone artifacts, routes, and dead boilerplate.
  - Verification & commit.

- [ ] **Stage 2: Global Design System, Typography & SEO/GEO Foundation**
  - Implement Quiet Luxury tokens (`#06080D` Deep Obsidian, `#0D121D` Deep Navy Slate, `#D4AF37` Metallic Champagne Gold, `#38BDF8` Ice Blue, `#10B981` Emerald).
  - Update `index.html` and metadata with institutional SEO/GEO and `Organization` + `SoftwareApplication` JSON-LD schema.
  - Verification & commit.

- [ ] **Stage 3: Shared Institutional Shell (`Ticker`, `Navbar`, `Footer`)**
  - Build `LiveMacroTicker.tsx` with live/simulated market telemetry and Macro Event Shield countdown.
  - Build institutional `Navbar.tsx` (`IFXTRADES EST. 2018`, 6 core links, `$10 Pass` CTA, responsive drawer).
  - Build institutional `Footer.tsx` with 5-pillar navigation, global presence (`Dubai • Bangkok • London • Mumbai`), and non-broker compliance disclosures.
  - Verification & commit.

- [ ] **Stage 4: High-Converting Homepage (`/`)**
  - Split Authority Hero: Bold headline, dual CTAs (`Sunday Live Webinar` + `$10 Survival Manual & App`), trust bar, Founder & Expo Authority Card (`/images/founder-expo.jpg` placeholder/fallback), Live CHIMERA EA v2.0 Telemetry Widget.
  - 5 Institutional Pillars Grid with gold borders.
  - Competitive Comparison Matrix ("Why Elite Traders Leave $500/mo SaaS Bots").
  - Execution Partners Matrix with raw spreads and $<12ms$ execution.
  - Conversion Split Banner with webinar countdown & $10 Survival Manual showcase.
  - Verification & commit.

- [ ] **Stage 5: Core Product & Viral Lead-Magnet Routes (`/intelligence`, `/algorithms`, `/auditor`)**
  - `/intelligence`: Live Macro & News Terminal + `/api/news` handler (Supabase + fallback).
  - `/algorithms`: CHIMERA EA v2.0, Prop Challenge Mode vs Institutional Compounding, Zero-Password Named-Pipe Gateway.
  - `/auditor`: Free AI Pine Script & MQL5 Strategy Risk Auditor + `/api/audit-strategy` Groq AI integration with deterministic fallback.
  - Verification & commit.

- [ ] **Stage 6: Monetization & B2B Ecosystem Routes (`/academy`, `/partners`, `/brokers`)**
  - `/academy`: Sunday Live Webinars 1-click registration + $10 Survival Manual & App Pass checkout drawer (USDT / Webhook).
  - `/partners`: Global Influencer & Master-IB Portal with interactive Sub-IB & Creator Revenue Calculator.
  - `/brokers`: B2B Enterprise & Liquidity Desk (Zero-Upfront Pilot model, B2B pilot request form).
  - Wire `/api/leads` route.
  - Verification & commit.

- [ ] **Stage 7: Full End-to-End Verification, Build Gate & Final Push**
  - Run `npx tsc --noEmit` with zero errors.
  - Run `npm run lint` and `npm run build` production compilation.
  - Verify all 7 routes (`/`, `/intelligence`, `/algorithms`, `/auditor`, `/academy`, `/partners`, `/brokers`) return HTTP 200 without exceptions.
  - Create `DEPLOYMENT_NOTES.md` with environment keys and image paths.
  - Final git commit and push to `origin feat/v2-institutional-hub`.
