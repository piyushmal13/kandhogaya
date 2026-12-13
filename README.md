# IFXTrades — Trading Intelligence Platform

Established 2018. IFXTrades is a **non-broker** financial technology and market
research company: it publishes research, education, calculators, a broker
directory and verifiable tradebook tooling, and it builds custom algorithm
systems for desks. It does not hold client funds, execute orders or offer
investment advice, and the brand guardrails in [`AGENTS.md`](AGENTS.md) are
enforced in code (`server-api/services/validationPipeline.ts`).

## What is in here

| Surface | Route | Notes |
|---|---|---|
| Home / Tradebook | `/` | Marketing entry point |
| Intelligence | `/intelligence`, `/intelligence/:id` | Wire headlines + macro context |
| Economic calendar | `/calendar`, `/calendar/:currency` | Needs a market-data key to populate |
| Research & blog | `/blog`, `/blog/:slug`, `/research` | Editorial content |
| Tradebook journal | `/journal` | The $10 quant journal app |
| Calculators | `/calculators/:tool` | Ten position/risk tools |
| Brokers & partners | `/brokers`, `/partners`, `/algorithms` | Directory, B2B, bespoke builds |
| Community & webinars | `/community`, `/webinars`, `/academy` | |
| Pricing, about, contact | `/pricing`, `/about`, `/contact` | |
| Legal | `/privacy`, `/terms`, `/risk`, `/cookies` | |
| CRM command center | `/admin`, `/admin/crm` (`/crm` redirects) | Owner + approved seats |

Retired public paths (`/quantx`, `/platforms`, `/marketplace`, `/affiliate`,
`/results`, `/consultation`, …) redirect to their live equivalents, so old
inbound links and search results keep working.

## Architecture

- **Frontend** — React 19, Vite, Tailwind CSS 4, React Router 7, TanStack Query.
- **Frontend delivery** — React/Vite static assets served by Cloudflare Pages at
  `www.ifxtrades.com`.
- **Backend** — Express, deployed as the Render web service `ifxtrades-api` at
  `api.ifxtrades.com`. The local `server.ts` and compatibility adapter
  `api/_index.ts` must register identical routes; the parity check is enforced
  in CI and locally.
- **Canonical store** — Supabase Postgres (`crm_*`, content, webinars, leads).
- **Cache / telemetry / offload** — Turso (LibSQL). Never the source of truth.
- **Payments, mail, messaging** — optional integrations, all env-gated.

## The CRM

One identity layer (`crm_persons`, `crm_organizations`, `crm_memberships`) over
four business pipelines — `retail`, `b2b_sponsor`, `bespoke_algo`, `tradebook` —
with per-stage probability and SLA. Every stage move writes an activity row and
an idempotency event, so the audit trail is complete and replays are safe.
Duplicates are queued for review, never auto-merged.

- Public visitors **cannot** create CRM records. Website, Meta and WhatsApp
  submissions land in the owner-gated `crm_intake` queue.
- Owner and approved employees only, via `ADMIN_SECRET_KEY` or a Supabase seat
  with explicit module permissions. Money fields require the `sponsors` scope.
- SLA enforcement runs on `/api/cron/crm-escalation` (idempotent): breached
  follow-ups escalate, untouched hot leads get a task.

Design and status: [`docs/CRM_V2_MASTER_PLAN.md`](docs/CRM_V2_MASTER_PLAN.md),
[`docs/IFX_BUSINESS_OS_CRM.md`](docs/IFX_BUSINESS_OS_CRM.md),
[`docs/PHASE_ONE_LIVE_CUTOVER.md`](docs/PHASE_ONE_LIVE_CUTOVER.md).

## Running locally

```bash
npm install
cp .env.example .env      # fill in Supabase + ADMIN_SECRET_KEY
npm run dev               # http://localhost:3000
```

`npm run dev` serves the Vite SPA and the Express API from one process.

## Checks

```bash
npx tsc --noEmit                  # types
npx vite build                    # SPA production build
npm run build:api                 # serverless bundle → api/index.js
npm run verify:api-parity         # server.ts ↔ api/_index.ts route equality
npx vitest run                    # unit tests
```

`npm run build` additionally runs `prebuild` (blog images + sitemap), which is
what CI, Cloudflare Pages, and Render use.

## Environment

See [`.env.example`](.env.example). The important ones:

- `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `VITE_SUPABASE_URL`,
  `VITE_SUPABASE_ANON_KEY` — required for any data to load.
- `ADMIN_SECRET_KEY` — required for the CRM; without it every `/api/v2/crm/*`
  call is refused.
- `CRM_OWNER_EMAIL` — owner identity, kept out of the bundle.
- `CRON_SECRET` — authorises `/api/cron/*`.
- `TWELVEDATA_API_KEY` + `TWELVEDATA_PUBLIC_REDISTRIBUTION_AUTHORIZED` — market
  data. Absent, the site states the feed is unavailable instead of inventing it.

## Deployment

Production is split by responsibility:

- **Cloudflare Pages** serves the frontend at `www.ifxtrades.com`. A push to
  `main` calls the `CF_PAGES_DEPLOY_HOOK` and triggers the Pages production
  build.
- **Render** runs the Express API service `ifxtrades-api`; `render.yaml` is
  configured for `autoDeployTrigger: commit`, so every commit merged to `main`
  is built with `npm run build:render` and started with `npm run start:render`.
  `/api/health` is the Render health check.
- **Supabase Postgres** remains the canonical SQL store. **Turso** is used for
  cache/telemetry/offload and is never the source of truth.

`vercel.json` and `api/_index.ts` remain only as a compatibility/serverless
adapter and route-parity surface; Vercel is not the production host.
Autonomous jobs and the external heartbeat live in
`.github/workflows/ifx-autonomous-crons.yml`.

Licence: proprietary.
