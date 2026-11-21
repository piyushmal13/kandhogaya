# IFXTrades v2 Institutional Hub — Deployment & Operations Guide
*Stage 11 Codebase Standardization, Serverless Parity & Zero-Subscription AI Architecture*

## Overview
**IFXTrades (`www.ifxtrades.com`)**, established in 2018, is an **Institutional Forex Intelligence, Algorithmic Technology & B2B Broker Growth Infrastructure** firm.

All retail broker-clone artifacts have been purged and replaced with institutional quantitative tooling, zero master-password MQL5 token bridge architecture, and B2B broker acquisition funnels.

---

## 1. Verified Route Inventory
The production build compiles with zero errors and serves the following primary institutional routes:

| Route | Functionality | Status |
|---|---|---|
| `/` | Institutional Split Authority Homepage (Live Operations & Telemetry Matrix, 5 Pillars, Vetted Execution Partners, Sunday webinar / $10 Tradebook pass conversion split) | Verified |
| `/intelligence` | Live Macro Wire & Regime Terminal with interactive category filter pills (`All`, `Gold`, `Majors`, `Crypto`, `High Impact`) & volatility shields | Verified |
| `/algorithms` | White-Box Algo Suite with interactive mode toggle (Prop Challenge Mode `<4.2% Max DD` vs. Institutional Compounding Mode), Named-Pipe zero-password architecture, 3-step activation | Verified |
| `/auditor` | Free AI Pine Script & MQL5 Strategy Risk Auditor (Prop-firm survival score, spread fragility, news spike exposure, AST vulnerability scan & copyable code fixes) | Verified |
| `/academy` | Institutional Trading Academy: 1-click Sunday Live Webinar reservation + $10 Tradebook Manual & App Pass checkout drawer (USDT TRC20/BEP20) | Verified |
| `/partners` | Global Influencer & Master-IB Portal with interactive Sub-IB & Creator Revenue Calculator (active traders, lots/mo, rebate tier sliders) | Verified |
| `/brokers` | B2B Broker Growth Desk (Zero-Upfront Performance Pilot model, 3.4x depositor retention metrics, white-label MT5 gateway licensing) | Verified |
| `/marketplace` | Vetted Tier-1 Execution Partners (Vantage, IC Markets, FXTM raw spreads, <12ms execution, $0/mo subsidized algo access) | Verified |
| `/pricing` | Transparent Institutional Tracks (Free Intelligence vs. Pro Desk vs. White-Box Algo & Bridge Licensing) | Verified |
| `/solutions` | B2B Broker Growth Agency (Client Acquisition, IB Onboarding, KOL & Social Ops) | Verified |
| `/solutions/bridge` | MT4/MT5 Liquidity Bridge Documentation & Architecture | Verified |
| `/admin` | Private Single-Control-Plane Dashboard (`x-admin-key` protected; live sponsor, partner, campaign, and lead management) | Verified |
| `/go/:slug` | Universal Campaign Attribution & Smart Redirect Link Engine | Verified |

---

## 2. Server API Endpoints (100% Serverless Parity)
All backend endpoints are identically implemented and validated across both `server.ts` (Node.js runtime) and `api/index.ts` (Vercel Serverless Function):

- **`GET /api/news`**: Curated institutional macro news items with category filtering (`gold`, `majors`, `crypto`, `high_impact`) and volatility bias. Reads Supabase `macro_news` with resilient fallback.
- **`POST /api/audit-strategy`**: Evaluates MQL5, Pine Script, and Python trading code. Uses Groq AI (`openai/gpt-oss-120b` or `llama-3.3-70b-versatile`) when available, and falls back to a deterministic quantitative static rules engine checking for Martingale multipliers, missing hard StopLoss, news volatility shields, and spread bounds.
- **`POST /api/leads`**: Centralized multi-channel lead ingestion (`lead_type`, `source_channel`, `campaign_slug`, `sponsor_id`, `tx_hash`, `metadata`). Saves to Supabase `leads`/`consultations`, forwards to `N8N_WEBHOOK_URL` and sponsor `webhook_forward_url`.
- **`GET /api/config/public`**: Serves active Sunday Webinar sponsor, live execution partners, and campaigns with resilient static fallbacks.
- **`GET/POST/PATCH/DELETE /api/admin/manage/*`**: Single-control-plane endpoints (`dashboard`, `sponsors`, `partners`, `campaigns`, `leads`) validated via `x-admin-key` header.
- **`GET /go/:slug`**: Server-side redirect engine that increments clicks and forwards attribution query parameters.
- **`POST /api/tradebook/analyze`**: Quantitative trade analysis engine computing Win Rate, Profit Factor, Expectancy, Max Drawdown, and prop-firm compliance.
- **`POST /api/custom-orders`**: Bespoke white-box algorithmic engineering intake pipeline for client-specified bot architecture.

---

## 3. Environment Variables (`.env.local` & Vercel Dashboard)

```env
# Database (Supabase)
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Single-Control-Plane Admin Key (Stealth Access)
ADMIN_SECRET_KEY=your-strong-passphrase-here

# Free AI Endpoints (Groq Cloud Free Tier)
# Models used: openai/gpt-oss-120b (Auditor) & openai/gpt-oss-20b (Macro News)
GROQ_API_KEY=gsk_your_free_groq_api_key

# 24/7 Automation & CRM Webhook (Self-Hosted n8n)
N8N_WEBHOOK_URL=https://your-n8n-instance.com/webhook/ifx-leads

# Application
PORT=3000
NODE_ENV=production
```

> **Note:** The entire platform has been engineered with **deterministic graceful degradation**. If any environment key is missing or invalid, the application executes with high-fidelity fallback data without crashing or throwing unhandled 500 exceptions.

---

## 4. Running with the 100% Free AI & Automation Stack

1. **Groq Cloud (Free Tier):**
   - Sign up at [console.groq.com](https://console.groq.com) and generate a free API key.
   - Set `GROQ_API_KEY` in `.env.local` and in Vercel Environment Variables.
   - Automatically provides zero-latency Pine Script/MQL5 audits via `openai/gpt-oss-120b` and rapid macro classification via `openai/gpt-oss-20b`.

2. **Self-Hosted n8n (Docker / Local):**
   - Run n8n locally or on a VPS:
     ```bash
     docker run -d --name n8n -p 5678:5678 -v ~/.n8n:/home/node/.n8n n8nio/n8n
     ```
   - Connect `N8N_WEBHOOK_URL` to receive all incoming leads, $10 Tradebook Passes, and custom engineering orders for automated Telegram & email fulfillment.

3. **Supabase Free Database:**
   - Run `database/migrations_v2_control_plane.sql` once in your Supabase SQL Editor to provision all 7 control-plane tables with Row-Level Security (RLS) and performance indexes.

---

## 5. Architectural Guardrails & Compliance
1. **Permanent Compliance Disclaimer:** Included in `src/components/layout/Footer.tsx`:
   > *"IFXTrades is a financial technology, quantitative market research, and broker growth firm. We do not hold client funds, execute retail orders, or act as a broker-dealer."*
2. **Strict Public Anonymity:** Zero personal names, founder photos, or individual bios on public routes or schema.
3. **Zero Black-Box Bots:** Zero marketing of proprietary black-box bots (`CHIMERA`, `ifxBTCBOT`). We exclusively offer the **Automated Tradebook & Execution Diary**, **Bespoke White-Box Algo Engineering**, and **Free AI Strategy Audits**.
4. **Zero Master-Password Sharing:** The firm operates exclusively via `IFXTradesGateway.mq5` local IPC token bridges; traders are never asked to surrender MT5 credentials.
