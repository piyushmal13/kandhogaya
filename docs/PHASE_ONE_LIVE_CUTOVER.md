# Phase One — Live Cutover & Hardening

*Track: getting the finished platform onto `www.ifxtrades.com` intact.*
*This is separate from the CRM v2 phases in `CRM_V2_MASTER_PLAN.md`, which are
already implemented.*

---

## 0. Where we actually are

Phase 0 shipped and is verified, not planned:

| Commit | What it did |
|---|---|
| `5a4b0a5` | Public leads land in an owner-gated intake queue, never a pipeline |
| `501d646` | Unified pipelines, identity, audit trail and SLA in one CRM core |
| `b97f7dc` | New Supabase publishable/secret keys, JWT verification |
| `17b5b63` | SLA escalation sweep, sponsor ROI, consent ledger, erasure |
| `78aed3b` | Render MCP server + 22 Render skills registered |

Live database (`fjvuzgkctuwmkhajmgeo`): 63/63 migrations applied, 20 `crm_*`
tables, 4 pipelines, 25 stages, 22 persons backfilled.

**Why the domain used to look unchanged** (now resolved): `www.ifxtrades.com`
and `ifxtrades.com` were attached to a *different* Vercel project, `ifxtrades`
(`prj_0hidbp5U2nS6luOTQ6bFRjItJrlr`) — a Next.js app from a separate repository
last promoted around 8 March 2026, with `QuantX`/`Bridge` nav and the Equinix NY4
registered-office footer. All of the work above was deployed to project
**`kandhogaya`** (`prj_S3g01DNzhF0gZfKsWE68sOlaeZ20`), which only owned
`kandhogaya.vercel.app`.

**Both names are now attached to `kandhogaya`** and verified: `ifxtrades.com`
redirects to `www.ifxtrades.com`, which serves the current build. The old project
`ifxtrades` no longer owns either domain — it keeps only `ifxtrades.vercel.app`
as an archive.

Phase One exists to finish the consequences of that move and leave nothing
embarrassing behind it.

---

## 1. Scope

### P1.1 — Move the domain  ✅ done

`VERCEL_GET_PROJECT_DOMAINS` now reports both names on `kandhogaya`:

| Hostname | Project | Redirect | Verified |
|---|---|---|---|
| `www.ifxtrades.com` | `prj_S3g01DNzhF0gZfKsWE68sOlaeZ20` | — | yes |
| `ifxtrades.com` | `prj_S3g01DNzhF0gZfKsWE68sOlaeZ20` | `www.ifxtrades.com` | yes |

Live verification against the real origin (2026-11-30):

- `https://www.ifxtrades.com/` and `https://kandhogaya.vercel.app/` return the
  **same bytes** (12,699) and the same title — one build, one origin.
- Zero occurrences of `Institutional FX`, `QuantX`, `Equinix`, `Segregated`,
  `Registered Office` in the served HTML; `Tradebook` appears six times.
- `/`, `/pricing`, `/brokers`, `/journal`, `/intelligence`, `/crm`, `/admin/crm`
  all return 200; `/api/health` returns 200.
- The old project is left archived, not deleted. Keep it until the new origin has
  served cleanly for a week.

### P1.2 — Make the deployment answer correctly

- Set `ADMIN_SECRET_KEY` on `kandhogaya` (≥32 random chars) and store the same
  value in the owner's password manager. Every `/api/v2/crm/*` route returns 403
  without it.
- Set `CRM_OWNER_EMAIL` explicitly instead of relying on the code default.
- Set `CRON_SECRET` so `/api/cron/*` is not relying on the dev bypass.
- Decide on market data: either set `TWELVEDATA_API_KEY` +
  `TWELVEDATA_PUBLIC_REDISTRIBUTION_AUTHORIZED=true`, or accept the honest
  "Market Data Feed: UNAVAILABLE" state. Do not fake it.
- Confirm the blocked `TEAM_ACCESS_REQUIRED` deploys stop now that the domain is
  attached to `kandhogaya`. A push to `main` now builds and serves in under a
  minute — the `crm-escalation` route went from 404 to 401 within one deploy
  window, which is the proof the pipeline is unblocked.

### P1.3 — Automation instead of manual clicking  ✅ done in this change

`/api/cron/crm-escalation` (GET + POST, both routers) applies `runEscalation`:
breached follow-ups escalate one level and untouched hot intake gets a task. It
is idempotent, records Turso cron health, and is wired into
`.github/workflows/ifx-autonomous-crons.yml` on the existing 15-minute heartbeat.
Without this, "rush whoever has full interest" depended on someone opening the
dashboard.

### P1.4 — Repo truth  ✅ done in this change

- `README.md` rewritten: it described signals, bots, Stripe/Razorpay and
  `admin@ifxtrades.com`, none of which the product does any more.
- `.env.example` synced with what the server actually reads — `ADMIN_SECRET_KEY`,
  `CRM_OWNER_EMAIL`, `CRON_SECRET`, `TURSO_*`, `TWELVEDATA_*` and the optional
  integrations were all missing.
- `/crm` registered as a redirect to `/admin/crm`; it previously fell through to
  the catch-all error page.

### P1.5 — Remaining cleanup (next commit)

- `api/index.js` is committed build output. Decide one way: keep it generated in
  the Vercel build, or keep committing it — but stop it drifting from
  `api/_index.ts`.
- Consolidate the root planning docs (`ROADMAP.md`, `EXECUTION_PIPELINE.md`,
  `system_blueprint.md`, `research_report.md`, `main_supabase.md`,
  `database_connection_audit.md`) into `docs/`, leaving a single index.
- Delete the tracked `__pycache__` artefacts under
  `.agents/skills/ui-ux-pro-max/scripts/`.

---

## 2. Acceptance criteria

Phase One is done when, from a signed-out browser on a clean profile:

- [x] `https://www.ifxtrades.com` serves the current Tradebook homepage
- [x] `https://ifxtrades.com` permanently redirects to the `www` host
- [x] `/crm` lands on the CRM, `/pricing`, `/brokers`, `/journal` load
- [x] no page contains "Equinix", "Registered Office", "Segregated Funds"
- [x] `/api/cron/crm-escalation` returns 401 unsigned (route exists post-deploy)
- [x] `/api/v2/crm/overview` returns 401 unsigned
- [ ] `/api/cron/crm-escalation` returns 200 with `CRON_SECRET`
- [ ] `/api/v2/crm/overview` returns 200 with `ADMIN_SECRET_KEY`
- [ ] a second run of the escalation sweep reports zero new actions on live data

`ADMIN_SECRET_KEY` is already present on `kandhogaya` for production, and
`/api/v2/crm/overview` refusing an unsigned call confirms the guard is enforced
on the live origin rather than only locally. The three unchecked items need a key
handed to a test caller, so they are deliberately left for the owner's own
sign-in.

## 3. Explicitly not in Phase One

- Consent capture UI and import/export audit rows (Phase Two remainder).
- AI next-best-action with human approval, conversation capture, PWA quick
  capture, public API v2 (Phase Three).
- Any change to pricing, spend or third-party accounts.
