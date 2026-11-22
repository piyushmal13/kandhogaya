# IFXTrades Operations: Pending Tasks

- [x] **GitHub Actions CI/CD Enhancement:** Run Playwright smoke tests against the local production preview on pull requests and scheduled CI runs.
- [x] **Vercel Serverless Parity Gate:** Compare HTTP method/path pairs between `server.ts` and `api/index.ts` on every CI run.
- [ ] **Technical Debt Cleanup:** Bump non-breaking minor dependencies to silence deprecated package notices during install.
- [ ] **Scheduled Autonomous Audits:** Configure GitHub Actions scheduled cron workflow to run daily repo health, secret scanning, and link integrity audits.

- [ ] **Production Blog Comments:** Apply `supabase/migrations/20261122_blog_comments.sql` to the production Supabase project, then verify public pending inserts, approved-only reads, and admin approve/reject flows. The UI and moderation queue are in the repo, but production database activation is not verified.
- [ ] **Market Data Authorization:** Confirm Twelve Data public redistribution rights and configure the server-only `TWELVEDATA_API_KEY` plus `TWELVEDATA_PUBLIC_REDISTRIBUTION_AUTHORIZED=true` only after authorization. Until then, keep forex/metals prices unavailable rather than fabricating quotes.
- [ ] **Dependency Security Remediation:** CI `npm ci` reported 50 dependency advisories (1 low, 17 moderate, 27 high, 5 critical). Triage and upgrade affected packages with compatibility tests; do not use an unreviewed force-upgrade.
- [ ] **Batch 5 — Journal Persistence & Analytics:** Persist authenticated users' trades in Supabase `journal_trades`/`journal_accounts`, add equity/drawdown charts, and complete MT5 XML/multi-table statement support.
