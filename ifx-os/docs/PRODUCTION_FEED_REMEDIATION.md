# Production feed remediation — market data, news and editorial

**Date:** 2026-11-22  
**Repository baseline:** `main` at `484940ca7be81fcfe38a666dda1ba7b819088e6a`.

## Market data findings

The repository's provider evaluation (`ifx-os/docs/MARKET_DATA_PROVIDER_EVALUATION.md`, dated 2026-09-15) records the Twelve Data free tier as 8 credits/minute and 800 credits/day, with each requested instrument consuming credits. The public ticker asks for ten instruments and the browser refreshes every 60 seconds. The Vercel route had a per-process cache and made a ten-symbol request; the shared website adapter also called its provider on every request and had no refresh interval. A serverless in-memory cache is not a durable cross-instance quota controller.

The existing provider evaluation records a 15-minute delay for non-realtime access and requires visible Twelve Data attribution and an accurate delayed-data label. These are repository-recorded terms, not a fresh legal or plan review of the provider's current November 2026 contract. Before relying on public redistribution, re-confirm the exact account tier, permitted instruments, display rights, attribution, and delay terms in the live Twelve Data account/contract.

## Implemented market guardrails

- Default provider refresh interval is 15 minutes; it can be increased with `TWELVEDATA_REFRESH_INTERVAL_SECONDS`.
- The public ticker is limited to eight supported symbols so one provider refresh covers every displayed instrument. Extra symbols are intentionally omitted on the free tier rather than leaving part of the ticker permanently blank.
- Cached source quotes retain their original source timestamps. Provider failure never creates a replacement price; valid cache is marked `LAST_KNOWN`, otherwise `UNAVAILABLE`.
- Public API/CDN cache headers now align with the provider refresh interval.
- The ticker displays Twelve Data attribution and a delayed-data notice.

**Quota arithmetic:** one eight-symbol refresh every 15 minutes is 8 × 4 × 24 = 768 credits/day for a single shared refresh stream, below the repository's documented 800/day ceiling. This is not a hard global guarantee: Vercel instances/regions have separate process memory and cache misses can duplicate provider calls. A strict global cap requires a single scheduled worker plus a durable Supabase/Postgres quota lock and persisted market snapshots. Do not shorten the refresh interval on the free tier without checking the account's actual allowance.

## News feed integrity

The public news endpoints previously returned hardcoded sample headlines with fabricated relative timestamps when the source table was empty or failed. Those entries are removed. The endpoint now returns an empty list and an explicit feed status when no recent source records can be retrieved; it never invents current news.

The existing n8n macro collector reads the ForexLive RSS feed and stores feed metadata in `macro_news`. It must be activated and configured in the actual n8n instance for those rows to appear. The separate `n8n/n8n_blogs.json` workflow is not suitable for production as currently exported: it fetches full publisher article bodies through a third-party reader, calls an Ollama service at `127.0.0.1:11434` (not a portable cloud endpoint), and writes directly to `content_posts` with `status: published`. Do not activate that workflow in its current form.

## Compliant institutional blog workflow

1. Ingest only registered RSS feeds, official public releases, and APIs whose terms permit the intended use.
2. Preserve source URL, publisher, publication timestamp, retrieval timestamp, source tier, and a checksum.
3. Store only RSS metadata and permitted short excerpts. Do not bypass paywalls, scrape full copyrighted article text, or republish publisher copy.
4. Corroborate material claims against primary sources; separate sourced facts, analyst interpretation, and conditional scenarios.
5. Generate original copy from the verified evidence pack, with numeric/source consistency checks and an editorial quality gate.
6. Select imagery only from public-domain or commercially reusable sources with verifiable license metadata (e.g. CC0, Public Domain, CC BY, CC BY-SA); persist image URL, creator, license, and source page. Never assume an RSS enclosure image is licensed for republication.
7. Save the article as a draft/approval candidate. A human editor approves publication to the existing blog table. AI-generated content is not auto-published.
8. Publish canonical source references and a financial-risk disclaimer with the article.

## Activation dependencies

- Confirm `TWELVEDATA_API_KEY` is set as a server-side Vercel environment variable; do not expose it through a `VITE_*` variable in client code.
- Confirm the actual Twelve Data plan and redistribution rights. The provider evaluation in the repo is dated September 2026.
- Activate/configure the RSS collector in the deployed n8n instance. A JSON file in GitHub does not import or activate a workflow in n8n.
- Replace the unsafe blog workflow in the n8n instance with a draft-only pipeline using licensed media and the existing approval queue. The current repo does not prove that the job worker, AI editorial provider, image licensing step, and website publication bridge are all running in production.
- For a strict global market-data quota, deploy one scheduled refresh worker with a durable shared lock/snapshot store; CDN caching and per-process memory alone are best-effort controls.


## Website comments and brand display

- The standard site shell uses `src/components/layout/Navbar.tsx` and `src/components/layout/Footer.tsx`. Their logo containers now preserve the existing source image's intrinsic proportions, remove circular clipping, and do not apply image filters or crop the mark.
- Blog detail pages now provide a public client discussion form. New comments are stored as `pending`, are not visible to other visitors until approved, and can be approved/rejected from the admin Blog Publisher queue.
- Apply `supabase/migrations/20261122_blog_comments.sql` to the connected Supabase project before enabling the comments UI in production. The migration restricts public writes to pending comments and public reads to approved comments; editor moderation requires an authenticated profile whose `public.users.role` is `admin`.
- A browser-side 30-second cooldown and honeypot reduce casual spam. They are not a substitute for server-side IP-based rate limiting or CAPTCHA if the public comment volume attracts abuse.
