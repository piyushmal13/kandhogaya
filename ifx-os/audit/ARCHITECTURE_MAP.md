# IFXTrades Architecture Map
*Universal Systems Blueprint — Microservices, Serverless Edge & Data Flow*

---

## 1. System Layering

### Layer 1: Client Experience & Headless Web Application
- **Runtime:** React 19 / 18 SPA bundled via Vite with code splitting by route.
- **Styling:** Tailwind CSS + Obsidian/Champagne Gold Design System (`#06080D` base, `#0D121D` bento cards, `#D4AF37` gold accents).
- **Telemetry:** Live NY4 Matching Engine tick simulation, live latency counter (<0.85ms), and economic event kill-switch indicator.
- **Routing:** React Router v6 with lazy-loaded route chunks (`WebinarDetail`, `CustomRequestTerminal`, `AgentDashboard`, etc.).

### Layer 2: API Gateway & Serverless Parity Layer
- **Local / Container Development:** `server.ts` (Express server mounted with helmet, rate-limit, and JSON parsers).
- **Vercel Edge Serverless:** `api/index.ts` mirroring 100% of endpoints from `server.ts`.
- **Response Format Standard:**
  ```json
  {
    "success": true,
    "data": {},
    "error": null,
    "meta": { "timestamp": "ISO8601" }
  }
  ```

### Layer 3: Control Plane & Autonomous Database
- **Database Engine:** Supabase PostgreSQL 15+ with pg_stat_statements and connection pooling.
- **RLS Architecture:** Public read access on approved macro news, active partners, and public webinar announcements; strict admin-only write access via `x-admin-key`.
- **Key Tables:**
  - `macro_news`: Real-time central bank feeds and geopolitical impact scores.
  - `execution_partners`: Vetted broker counterparties with raw ECN spreads and rebate rates.
  - `webinar_sponsors`: Session sponsors with verified corporate disclosures.
  - `campaigns`: Traffic attribution tracking (`?ref=`, `?campaign=`).
  - `leads`: Attributed customer requests with automated n8n webhook sync.
  - `tradebook_accounts`: Systematic execution logging and risk parameters.
  - `custom_bot_orders`: White-box MQL5/MT4 client development requests.

### Layer 4: Autonomous Operations (`ifx-os`)
- **Ingest Engine:** RSS and financial news collectors (ECB, Fed, ForexLive) running idempotently.
- **Editorial Quality Gate:** Prohibited language compliance filter, anti-black-box bot guard, and factual evidence validation.
- **Distribution Engine:** Multi-stage safety latch ensuring zero unapproved live broadcasts.
