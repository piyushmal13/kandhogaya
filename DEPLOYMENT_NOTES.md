# IFXTrades v2 Institutional Hub — Deployment & Operations Guide

## Overview
**IFXTrades (`www.ifxtrades.com`)**, established in 2018, has been successfully transformed into an **Institutional Forex Intelligence, Algorithmic Technology & B2B Broker Growth Infrastructure** platform.

All retail broker-clone artifacts (fake wallet balances, 1:500 deposit claims, retail trading accounts) have been completely purged and replaced with institutional quantitative tooling, zero master-password MQL5 token bridge architecture, and B2B broker acquisition funnels.

---

## 1. Verified Route Inventory
The production build compiles with zero errors and serves the following primary institutional routes:

| Route | Functionality | Status |
|---|---|---|
| `/` | Split Authority Homepage (Founder & Expo authority card, live CHIMERA EA telemetry, 5 Pillars, competitive comparison, liquidity matrix, Sunday webinar / $10 manual conversion split) | Verified |
| `/intelligence` | Live Macro Wire & Regime Terminal with interactive category filter pills (`All`, `Gold`, `Majors`, `Crypto`, `High Impact`) & kill-switch status | Verified |
| `/algorithms` | CHIMERA EA v2.0 flagship page with interactive mode toggle (Prop Challenge Mode `<4.2% Max DD` vs. Institutional Compounding Mode), Named-Pipe zero-password architecture, 3-step activation | Verified |
| `/auditor` | Free AI Pine Script & MQL5 Strategy Risk Auditor (Prop-firm survival score, spread fragility, news spike exposure, AST vulnerability scan & copyable code fixes) | Verified |
| `/academy` | Institutional Trading Academy: 1-click Sunday Live Webinar reservation + $10 Survival Manual & App Pass checkout drawer (USDT TRC20/BEP20) | Verified |
| `/partners` | Global Influencer & Master-IB Portal with interactive Sub-IB & Creator Revenue Calculator (active traders, lots/mo, rebate tier sliders) | Verified |
| `/brokers` | B2B Broker Growth Desk (Zero-Upfront Performance Pilot model, 3.4x depositor retention metrics, white-label MT5 gateway licensing) | Verified |
| `/marketplace` | Vetted Tier-1 Execution Partners (Vantage, IC Markets, FXTM raw spreads, <12ms execution, $0/mo subsidized algo access) | Verified |
| `/pricing` | Transparent Institutional Tracks (Free Intelligence vs. Pro Desk vs. QuantX & Bridge Licensing) | Verified |
| `/solutions` | B2B Broker Growth Agency (Client Acquisition, IB Onboarding, KOL & Social Ops) | Verified |
| `/solutions/bridge` | MT4/MT5 Liquidity Bridge Documentation & Architecture | Verified |

---

## 2. Server API Endpoints
All backend endpoints are implemented in both `server.ts` (Express dev & production server) and `api/index.ts` (Vercel Serverless):

- **`GET /api/news`**: Returns curated institutional macro news items with category filtering (`gold`, `majors`, `crypto`, `high_impact`) and volatility bias. Checks Supabase `macro_news` with resilient fallback.
- **`POST /api/audit-strategy`**: Evaluates MQL5, Pine Script, and Python trading code. Uses Groq AI (`GROQ_API_KEY`) when available, and falls back to a deterministic quantitative static rules engine checking for Martingale multipliers, missing hard StopLoss, news kill-switches, and spread bounds.
- **`POST /api/leads`**: Centralized institutional lead ingestion for webinars, manual purchases, partner IB applications, and broker pilots. Integrates with Supabase `leads`/`consultations` and relays to `N8N_WEBHOOK_URL` if set.

---

## 3. Environment Variables (`.env.local`)

```env
# Supabase Configuration
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# AI Intelligence & Auditor
GROQ_API_KEY=gsk_your_groq_api_key_here

# Automation & CRM Webhook
N8N_WEBHOOK_URL=https://your-n8n-instance.com/webhook/ifx-leads

# Server
PORT=3000
NODE_ENV=production
```

> **Note:** The entire platform has been designed with **graceful degradation**. If any environment key is missing or invalid, the application executes with deterministic fallback data without crashing or throwing unhandled exceptions.

---

## 4. Media & Asset Setup
- **Founder & Expo Authority Card (`src/components/home/v2/InstitutionalHero.tsx`)**:
  - Image path: `public/images/founder-expo.jpg`
  - When the real high-res photograph is placed at `public/images/founder-expo.jpg`, the hero card automatically displays it with a gold ambient glow. If absent, a graceful institutional SVG graphic is displayed.

---

## 5. Architectural Guardrails & Compliance
1. **Permanent Compliance Disclaimer:** Included in `src/components/layout/Footer.tsx`:
   > *"IFXTrades is a financial technology, quantitative market research, and broker growth firm. We do not hold client funds, execute retail orders, or act as a broker-dealer."*
2. **Forbidden Broker Clones:** Hard architectural lock in `.antigravity/rules.md`. Prohibits any fake deposit forms, withdrawal screens, or retail broker claims.
3. **Zero Master-Password Sharing:** The firm operates exclusively via `IFXTradesGateway.mq5` local IPC token bridges; traders are never asked to surrender MT5 credentials.
