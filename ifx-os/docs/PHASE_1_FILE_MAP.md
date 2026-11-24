# Phase 1: Repository File Map

**Platform**: iFXTrades Institutional Operating System  
**Repository**: `piyushmal13/kandhogaya`  
**Generated**: 2026-09-10  
**Scope**: Complete mapping of major repository directories, controllers, pages, components, scripts, and database migrations to their operational roles.

---

## 1. Root Configuration & Orchestration

| File / Directory | Operational Role | Production Sensitivity |
| :--- | :--- | :--- |
| `server.ts` | Sovereign Express server entry point. Sets up Helmet, CORS, Redis proxy, Vite dev middleware, and static asset delivery. | **CRITICAL** |
| `package.json` | Project manifest declaring dependencies, build scripts (`build:all`, `sitemap`), and dev tooling. | **HIGH** |
| `tsconfig.json` | TypeScript compiler configuration (ESNext target, React JSX, module resolution). | **HIGH** |
| `vite.config.ts` | Vite bundler config with React plugin, Tailwind CSS v4 integration, and env mapping. | **HIGH** |
| `vitest.config.ts` | Vitest configuration utilizing JSDOM environment and `src/setupTests.ts`. | **MEDIUM** |
| `vercel.json` | Vercel deployment configuration: cache headers, proxy rewrites, and SPA routing. | **HIGH** |
| `Dockerfile` | Multi-stage Docker container recipe based on `node:20-alpine` for self-hosted sovereign node. | **MEDIUM** |
| `.env.example` | Template for environment variables (Supabase, Stripe, Razorpay, Gemini, Redis). | **MEDIUM** |
| `CLAUDE.md` | Legacy Vibe Flow & Truthpack protocol instructions. | **LOW (Informational)** |
| `main_supabase.md` | Authoritative reference guide documenting Supabase schemas, RLS policies, and triggers. | **HIGH (Documentation)** |
| `database_connection_audit.md` | Prior audit report detailing table connections and schema alignment fixes. | **MEDIUM (Documentation)** |

---

## 2. Server & Backend API Layer (`/server-api` & `/api`)

| File / Directory | Operational Role | Notes |
| :--- | :--- | :--- |
| `server-api/config.ts` | Centralized backend configuration, Pino logger, and Supabase admin client initialization. | Core backend config |
| `server-api/index.ts` | Express router mounting all controllers and middleware. | Sovereign API router |
| `server-api/controllers/ContentController.ts` | Handles blog/research retrieval, single slug resolution, webinar listings, and product queries with Redis caching. | Content API |
| `server-api/controllers/LicenseController.ts` | Validates bot license keys and execution authorizations for client MT5 instances. | License API |
| `server-api/controllers/PaymentController.ts` | Webhook receiver for Stripe and Razorpay payment fulfillment. | Payments API |
| `server-api/controllers/RequestController.ts` | Handles custom bespoke engineering submissions and AI advisor requests (`/api/ai/advisor`). | Custom Request API |
| `server-api/controllers/AdminController.ts` | Admin-only stats endpoint, agent account discovery, and license generation. | Admin API |
| `server-api/controllers/SystemController.ts` | Health checks (`/api/health`) and public system configuration. | Health API |
| `server-api/services/redisService.ts` | High-frequency caching service using `ioredis` with in-memory fallback. | Cache Layer |
| `server-api/services/contentService.ts` | Supabase data service for querying posts, webinars, and catalog items. | Content Data Service |
| `server-api/services/adminService.ts` | Supabase data service for administrative stats and agent ledgers. | Admin Data Service |
| `server-api/services/licenseService.ts` | Manages creation, verification, and expiration of MT5 software licenses. | License Data Service |
| `server-api/services/requestService.ts` | Integrates with Gemini AI for strategic advisory and deep coding intake. | AI Intake Service |
| `server-api/middleware/auth.ts` | JWT verification middleware for protected routes. | Auth Middleware |
| `server-api/middleware/maintenance.ts` | Guards endpoints against requests during platform maintenance windows. | Maintenance Guard |
| `api/index.ts` | Standalone Vercel serverless function replicating the Express API for serverless deployment. | Vercel API Bridge |

---

## 3. Database & Migrations (`/supabase` & `/database`)

| File / Directory | Operational Role | Status |
| :--- | :--- | :--- |
| `supabase/migrations/` | 39 incremental migration files tracking schema evolution since platform inception. | Tracked in `schema_migrations` |
| `supabase/migrations/20261023_core_identity_crm.sql` | Establishes core `users`, `leads`, `content_posts`, and `agent_accounts` tables. | Foundation migration |
| `supabase/migrations/20261030_algo_intelligence.sql` | Establishes `market_data` and `performance_results` tables with dummy data. | Flagged: Contains simulated data |
| `supabase/migrations/20261103_production_hardening.sql` | Applies comprehensive RLS policies across all active tables. | Security migration |
| `supabase/migrations/20261108_database_cleanup.sql` | Cleanup migration that dropped `agent_accounts` and legacy payment tables. | Cause of code reference gaps |
| `supabase/migrations/20261118_bdm_integration.sql` | Untracked migration adding BDM helper functions and referral triggers. | Pending verification |
| `database/migrations.sql` | Consolidated legacy SQL schema dump. | Historical reference |
| `scripts/apply-migrations.js` | Migration execution script with SHA-256 checksums and Postgres advisory locks. | Safe migration runner |

---

## 4. Frontend Application Layer (`/src`)

### 4.1 Routing & Core
| File | Role |
| :--- | :--- |
| `src/main.tsx` | Client mounting point; wraps app in providers (Helmet, QueryClient, Auth, Language). |
| `src/App.tsx` | Primary router declaring public, protected, and feature-guarded routes with page transition animations. |
| `src/index.css` | Design system CSS: typography, custom utility classes, animations, and color palettes. |
| `src/core/systemLoader.ts` | Verifies and logs system initialization status on client launch. |

### 4.2 Client Pages (`/src/pages`)
| Page Component | Path / Route | Purpose |
| :--- | :--- | :--- |
| `Home.tsx` | `/` | Homepage showcasing hero matrix, partner authority, social proof, and pillars. |
| `Marketplace.tsx` | `/marketplace` | Algorithm and EA catalog with Stripe/Razorpay purchase flows (Feature Guarded). |
| `Webinars.tsx` & `WebinarDetail.tsx`| `/webinars`, `/webinars/:id` | Institutional webinar schedule and registration details. |
| `Blog.tsx` & `BlogDetail.tsx` | `/blog`, `/blog/:slug` | Public research archive, intelligence posts, and market analysis articles. |
| `Solutions.tsx` | `/solutions` | Quantitative infrastructure solutions (latency bridges, bespoke engineering). |
| `QuantX.tsx` | `/quantx` | Quantitative trading models showcase. |
| `CustomRequestTerminal.tsx` | `/solutions/custom` | Interactive intake terminal for custom institutional engineering requests. |
| `SeoAgent.tsx` | `/solutions/seo-agent` | Interactive AI advisor powered by Google Gemini. |
| `AffiliateHub.tsx` | `/affiliate` | BDM / Partner affiliate dashboard tracking link clicks, signups, and commissions. |
| `AgentDashboard.tsx` | `/agent` | Dedicated internal dashboard for institutional sales agents. |
| `Dashboard.tsx` | `/dashboard` | Protected user portal displaying purchased licenses and active entitlements. |
| `Admin.tsx` | `/admin` | Master administrative command console (Leads, Products, Content, CEO Panel). |
| `Consultation.tsx` & `Contact.tsx` | `/consultation`, `/contact` | Client consultation intake forms and contact channels. |
| `Hiring.tsx` & `BrokerTalent.tsx` | `/hiring`, `/broker-talent` | Institutional talent recruiting and broker partnership ingestion. |
| `legal/*` | `/privacy`, `/terms`, `/risk`, `/cookies` | Legal compliance documents, risk disclosures, and terms of service. |

### 4.3 Key Components (`/src/components`)
| Component | Location | Role |
| :--- | :--- | :--- |
| `FortressHero.tsx` | `src/components/home/` | Homepage hero with 3D WebGL AntiGravityMatrix and ticker tape. |
| `BrandAuthority.tsx` | `src/components/home/` | Institutional partner logo matrix (Equinix, LMAX, MetaQuotes). |
| `EliteSocialProof.tsx` | `src/components/institutional/` | Client review cards with star ratings (Currently uses static array). |
| `TerminalShowcase.tsx` | `src/components/home/` | Interactive workstation emulator demonstrating low-latency execution. |
| `BloombergTerminal.tsx` | `src/components/dashboard/` | Full-screen Bloomberg terminal emulator with simulated order matching and latency metrics. |
| `BloombergCommandConsole.tsx` | `src/components/site/` | Quick-navigation command modal triggered via `Cmd + K`. |
| `MarketIntelligencePanel.tsx` | `src/components/institutional/` | Real-time market ticker panel displaying FX pairs and Alpha mode analysis. |
| `StatsSection.tsx` | `src/components/home/` | Count-up animated statistics section (Global Clients, Success Probability). |
| `CartSlideover.tsx` | `src/components/payments/` | Slide-over drawer for algorithm checkout and order review. |
| `FeatureGuard.tsx` | `src/components/ui/` | Dynamic route protector driven by Supabase `feature_flags`. |

### 4.4 Admin Modules (`/src/modules/admin`)
| Module | Role |
| :--- | :--- |
| `CEOPanel.tsx` | Executive command dashboard displaying revenue, sales, active flags, and system telemetry. |
| `ContentManager.tsx` | Editorial CMS for creating, editing, and deleting articles in `content_posts`. |
| `LeadManager.tsx` | CRM console for filtering, scoring, and exporting client and newsletter leads. |
| `ProductManager.tsx` | Product catalog CRUD management (prices, algorithms, risk parameters). |
| `FulfillmentManager.tsx` | Manages manual payment approvals (WhatsApp receipts) and license dispatch. |
| `AgentSystem.tsx` | BDM and partner incentive configuration, authorization, and commission tracking. |
| `AgentManager.tsx` | Partner orchestration interface querying agent performance. |
| `WebinarManager.tsx` | Event scheduler, speaker management, and attendee roster auditor. |
| `FeatureFlagManager.tsx` | Zero-code toggles for enabling/disabling site features in real time. |
| `ErrorViewer.tsx` | Audits system exceptions and critical application logs stored in `system_logs`. |

---

## 5. Scripts & Automation (`/scripts` & `/n8n`)

| Script / Workflow | Purpose | Status / Risk |
| :--- | :--- | :--- |
| `scripts/apply-migrations.js` | Applies SQL migrations sequentially with SHA-256 checksum tracking and advisory locking. | **Production Safe** |
| `scripts/gen-sitemap.js` | Generates dynamic `sitemap.xml` fetching live published posts from `content_posts`. | **Production Safe** |
| `scripts/gen-robots.js` | Generates `robots.txt` referencing production domain and sitemap. | **Production Safe** |
| `scripts/google-indexing.js` | Submits published URLs to Google Indexing API via service account credentials. | **Production Safe** |
| `scripts/indexnow.js` | Pings IndexNow API (Bing, Yandex) with updated routes. | **Production Safe** |
| `scripts/altCheck.js` | Linter script verifying that all image tags possess descriptive `alt` attributes. | **Test Tool** |
| `scripts/seed-news-pipeline.ts` | Destructive legacy news seeder; physically removed under ADR-007 after confirming no package-script or CI entry point. | **DECOMMISSIONED** |
| `scripts/execute-cleanup.js` | Decommissioned: its wrapper directly executed a destructive database cleanup migration. The SQL migration remains preserved for migration-history integrity and requires independent schema review and backup before any application. | **REMOVED — DO NOT RESTORE** |
| `n8n/n8n_blogs.json` | 2-hour cron workflow parsing ForexLive RSS, using local Ollama (`llama3`), and inserting to Supabase. | **Legacy Pipeline** |
| `n8n/n8n_crm_onboarding.json` | Webhook workflow sending instant Telegram alerts when high-intent leads register. | **Operational** |

---

## 6. Target Isolated Operating System (`/ifx-os`)

| Directory / Subsystem | Intended Role |
| :--- | :--- |
| `/ifx-os/docs/` | Authoritative master documents, baseline audits, architecture specifications, and runbooks. |
| `/ifx-os/engine/` | Core event engine: ingestion, normalization, deduplication, impact scoring, and structured analysis. |
| `/ifx-os/channels/` | Channel-specific renderers for Website, Telegram, WhatsApp, LinkedIn, and Instagram. |
| `/ifx-os/orchestration/` | Autonomous job queue, retry policies, failure handling, and operational ledgers. |
| `/ifx-os/dashboard/` | Unified internal command center and system observability interface. |
