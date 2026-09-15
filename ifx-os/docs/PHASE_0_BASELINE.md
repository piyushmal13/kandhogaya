# Phase 0: Baseline Safety & Environment Inspection Report

**Date**: 2026-09-10  
**Repository**: `piyushmal13/kandhogaya`  
**Execution Objective**: Verify repository baseline, runtime integrity, dependency tree, deployment vectors, and safety boundaries without altering application behavior.

---

## 1. Git & Version Control Status

- **Current Branch**: `main`
- **Upstream Tracking**: `origin/main` (upstream remote has been cleaned or disconnected locally).
- **Working Tree Pre-Existing State**:
  - Unstaged modifications were detected prior to inspection:
    - `.codebuddy/codebase_analysis.db`, `.codebuddy/vector_store.db` (local vector indexing files)
    - `server-api/controllers/PaymentController.ts`, `server-api/services/adminService.ts`
    - `src/components/dashboard/BloombergTerminal.tsx`, `src/components/home/StatsSection.tsx`
    - `src/components/institutional/MarketIntelligencePanel.tsx`
    - `src/config/designTokens.ts`, `src/lib/designTokens.ts`
    - `src/modules/admin/AgentSystem.tsx`, `src/modules/admin/BannerManager.tsx`, `src/modules/admin/CEOPanel.tsx`
    - `src/modules/admin/customizer/TelemetryMonitor.tsx`
    - `src/pages/Webinars.tsx`, `src/services/crm/revenueSystem.ts`
  - Untracked file: `supabase/migrations/20261118_bdm_integration.sql`
- **Safety Directive**: All modifications in the current working copy were left intact and preserved. No `git checkout`, `git reset`, or destructive git commands were executed.

---

## 2. Runtime, Package Manager & Build System

| Property | Value / Target | Notes |
| :--- | :--- | :--- |
| **Node.js Local** | `v24.14.1` | Local environment runtime |
| **Node.js Production Target** | `20.x` | Declared in Dockerfile & GitHub Actions CI (`matrix.node-version: [20.x]`) |
| **npm Version** | `11.2.0` | Uses `package-lock.json` lockfile v3 |
| **Build Tooling** | Vite `6.2.0` + esbuild `0.19.0` | Client built via `vite build`, server bundled via `esbuild server.ts` |
| **Styling Engine** | Tailwind CSS `v4.1.14` | Configured via `@tailwindcss/vite` plugin and `src/index.css` |
| **TypeScript** | `~5.8.2` | Configured with `tsconfig.json` |
| **Unit Test Framework** | Vitest `4.0.18` | Environment: `jsdom` (3 test suites passed) |

### Key Scripts in `package.json`
- `npm run dev`: `cross-env NODE_ENV=development tsx server.ts` (starts Express dev server with Vite middleware)
- `npm run build`: `vite build` (outputs client SPA to `dist/`)
- `npm run build:server`: `esbuild ./server.ts --bundle --packages=external --platform=node --target=node20 --format=esm --outfile=dist/server.js`
- `npm run build:all`: `npm run build && npm run build:server`
- `npm run apply-migrations`: `node scripts/apply-migrations.js` (checksummed schema runner)
- `npm run lint` / `npm run type-check`: `tsc --noEmit`
- `npm run alt-check`: `node scripts/altCheck.js` (validates image accessibility)
- `npm run sitemap`: `node scripts/gen-sitemap.js && node scripts/gen-robots.js`

---

## 3. Deployment Configuration & Infrastructure

### 1. Dual Deployment Vectors
1. **Containerized Sovereign Node (Self-Hosted / VPS / Docker)**:
   - Run via `server.ts` / `dist/server.js`.
   - Listens on `0.0.0.0:${PORT || 3000}`.
   - Embeds Express router, Helmet, Gzip compression, Redis cache layer, and Vite SSR/SPA middleware.
   - `Dockerfile`: Multi-stage Alpine container targeting `node:20-alpine`.
2. **Serverless Static + Edge (Vercel)**:
   - Configured via `vercel.json`.
   - `rewrites`:
     - `/api/(.*)` -> `/api` (routes to `api/index.ts` serverless function).
     - `/supabase-proxy/:path*` -> `https://fjvuzgkctuwmkhajmgeo.supabase.co/:path*`.
     - Static assets cached for 1 year (`max-age=31536000, immutable`).
     - SPA fallback: `/((?!api/).*)` -> `/index.html`.

### 2. Security Headers (Helmet & Vercel)
- Strict Content Security Policy (CSP) allowing Supabase (`*.supabase.co`), Google Fonts (`fonts.gstatic.com`), Google Analytics (`*.google-analytics.com`, `googletagmanager.com`), Unsplash imagery, and Sentry.
- Strict-Transport-Security (`max-age=63072000; includeSubDomains; preload`).
- X-Frame-Options: `SAMEORIGIN`.
- X-Content-Type-Options: `nosniff`.
- Permissions-Policy: camera, microphone, geolocation disabled.

---

## 4. Environment Variables & Secret Topology

Inspected from `.env.example` and live codebase consumers:

| Variable | Scope | Required / Optional | Purpose |
| :--- | :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Public / Client | **Required** | Supabase project URL (`https://fjvuzgkctuwmkhajmgeo.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | Public / Client | **Required** | Client-side anon public token for RLS queries |
| `SUPABASE_SERVICE_ROLE_KEY` | Server Only | **Required** | Admin bypass token for automated backend operations |
| `DATABASE_URL` | Server Only | **Required for Migrations** | Direct PostgreSQL connection string |
| `JWT_SECRET` | Server Only | **Required** | Signing auth tokens and webhook payloads |
| `GEMINI_API_KEY` | Server / Vite | **Required for AI** | Google Gemini API key (`gemini-2.5-pro`, `gemini-2.5-flash`) |
| `REDIS_URL` | Server Only | Optional (Fallback to memory) | Distributed cache for API responses and Supabase proxy |
| `STRIPE_SECRET_KEY` | Server Only | Optional (Payment flow) | Stripe payment intent processing |
| `STRIPE_WEBHOOK_SECRET` | Server Only | Optional (Payment flow) | Validates Stripe webhooks |
| `RAZORPAY_KEY_ID` / `_SECRET`| Server Only | Optional (Payment flow) | Razorpay payment integration |
| `SENTRY_DSN` | Client / Server | Optional | Error tracking and telemetry |

---

## 5. Supabase & Database Usage Baseline

1. **Client Setup**:
   - Client-side: `src/lib/supabase.ts` instantiates `@supabase/supabase-js` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
   - Server-side: `server-api/config.ts` creates `supabaseAdmin` using `SUPABASE_SERVICE_ROLE_KEY`.
2. **Migrations Directory (`supabase/migrations/`)**:
   - Contains 39 incremental migration files spanning `20260610085231` through `20261118_bdm_integration.sql`.
   - Automated runner `scripts/apply-migrations.js` manages table `public.schema_migrations` with SHA-256 checksums and Postgres advisory locking (`LOCK_ID = 6012026`).
3. **Active Tables Audited**:
   - `content_posts`: Blogs, research articles, SEO content.
   - `market_data`: Symbol, asset class, price, 24h change, 24h volume.
   - `leads`: Newsletter signups, exit intent, webinar leads with `crm_metadata` JSONB.
   - `users`: Core profile data (`role`, `full_name`, `email`, `referred_by`).
   - `affiliate_codes` & `commissions`: BDM/agent referral tracking.
   - `manual_payment_receipts`: Payment receipts, WhatsApp confirmations.
   - `products`, `algo_bots`, `bot_licenses`: Marketplace catalog and execution keys.
   - `webinars` & `webinar_registrations`: Live event scheduling.
   - `feature_flags`: Live configuration toggles.
   - `system_logs` & `analytics_events`: Operational logs and telemetry.

---

## 6. Existing Redis & Caching Subsystem

- Handled in `server-api/services/redisService.ts` via `ioredis`.
- If `REDIS_URL` is undefined or connection fails, it falls back gracefully to an in-memory `Map` with TTL expiry, avoiding hard process crashes in local development.
- Active cache keys:
  - `proxy_cache:${destination}` (15-second TTL on `/supabase-proxy/*` GET requests)
  - `content_posts:${type}:page_${p}:limit_${l}:search_${s}` (60-second TTL on content feeds)
  - `content_slug:${slug}` (900-second / 15-minute TTL on single article reads)

---

## 7. Existing AI & Automation Baseline

1. **Gemini SDK (`@google/genai` v1.29.0)**:
   - Configured in `src/lib/gemini.ts`.
   - Exposes `generate<T>()` for structured JSON output (`gemini-2.5-pro`) and `generateText()` (`gemini-2.5-flash`).
   - Active consumers:
     - `src/pages/SeoAgent.tsx` (interactive SEO strategist dialog)
     - `server-api/services/requestService.ts` (AI advisor endpoint `/api/ai/advisor`)
2. **n8n Automation Workflows (`n8n/`)**:
   - `n8n/n8n_blogs.json`: Agentic blog generation pipeline triggering every 2 hours, querying ForexLive RSS (`forexlive.com/feed/news`), using local Ollama (`llama3:latest`), and inserting into `content_posts`.
   - `n8n/n8n_crm_onboarding.json`: Webhook-triggered CRM lead notification workflow.
3. **Dangerous / Simulated Pipeline Flag**:
   - `scripts/seed-news-pipeline.ts`: Destructively deletes posts with null `author_id`, fetches 3 RSS items, and synthesizes 500 fake variations with random volume strings and hardcoded affiliate ads. **Marked for permanent decommissioning.**

---

## 8. Safety Verification & Phase 0 Conclusion

- **Baseline verification complete**.
- No production source files or user schemas were altered.
- All dependencies, build tools, migration runners, and runtime paths are documented.
- **Phase 0 is complete and verified.**
