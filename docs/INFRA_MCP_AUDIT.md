# IFXTrades Live Infrastructure & MCP Security Audit

**Audit Date:** 2026-11-22  
**Target Project:** `ifxtrades.com` / `piyushmal1301-1816s-projects/kandhogaya`  
**Auditor:** Antigravity DevSecOps & Infrastructure Architecture  
**Isolation Status:** Verified read/audit mode. Zero destructive mutations applied.

---

## 1. Executive Summary

This audit assesses the live database schema, row-level security (RLS) enforcement, and serverless hosting environment for IFXTrades ahead of production cutover. The system demonstrates robust isolation for user identity and authenticated API control, but several critical versioned migrations remain pending and key market-data environment variables must be populated before public live feed activation.

---

## 2. Supabase Live Database Audit

### 2.1 Connection & Environment
- **Database Endpoint:** `fjvuzgkctuwmkhajmgeo.supabase.co:5432`
- **Target Schema:** `public`
- **Migration Tracking Tables:** `public.schema_migrations` and `supabase_migrations.schema_migrations`

### 2.2 Versioned Migration Rollout Status
The live database was queried for applied versions in `public.schema_migrations`. A total of 47 migrations are currently recorded:
- **Latest Applied Migration:** `20261126_ifx_os_phase10_authorization_rls_hardening.sql`
- **Pending Migrations (Not Yet Applied to Production DB):**
  1. `20261122_blog_comments.sql` — **PENDING** (Table `public.blog_comments` does NOT exist in live DB).
  2. `20261122_journal_trades.sql` — **PENDING** (Tables `public.journal_trades` and `public.journal_accounts` do NOT exist in live DB).
  3. `20261122_journal_logbook.sql` — **PENDING** (Table `public.journal_logbook` does NOT exist in live DB).
  4. `20261122_macro_news_provenance.sql` — **PENDING** (Provenance columns pending on `macro_news`).
  5. `20261122_market_quote_cache.sql` — **PENDING** (Table `public.market_quote_cache` and atomic refresh lock pending).
  6. `20261127_ifx_os_phase11_durable_jobs.sql` — **PENDING**.
  7. `20261128_ifx_os_phase11_lease_fencing.sql` — **PENDING**.

> [!IMPORTANT]
> Because `20261122_blog_comments.sql` and `20261122_journal_trades.sql` are pending on the live database, client requests attempting to query `blog_comments` or `journal_trades` will fail until `npx supabase db push` (or `npm run apply-migrations`) is executed by authorized operations staff.

### 2.3 User Profiles & Privilege Escalation Audit
The application stores user profile metadata in `public.users`. The table structure and Postgres RLS policies were directly audited:

- **Row Level Security (RLS):** `ENABLED` (`rowsecurity = true`)
- **Columns Audited:** `id`, `email`, `full_name`, `avatar_url`, `role`, `referred_by`, `is_super_admin`, `created_at`, `updated_at`.
- **Active Policies on `public.users`:**
  1. **`users_basic_access` (SELECT):**
     ```sql
     USING ((SELECT auth.uid() AS uid) = id)
     ```
     *Authenticated users can read only their own profile record.*
  2. **`Admins can update all users` (UPDATE):**
     ```sql
     USING (EXISTS (
       SELECT 1 FROM users admin_user
       WHERE admin_user.id = auth.uid() AND admin_user.role = 'admin'
     ))
     WITH CHECK (EXISTS (
       SELECT 1 FROM users admin_user
       WHERE admin_user.id = auth.uid() AND admin_user.role = 'admin'
     ))
     ```
     *Only users with server-validated `role = 'admin'` can execute UPDATE statements.*
- **Privilege Escalation Assessment:**
  - **Regular Authenticated Users:** Have NO update policy on `public.users`.
  - **Verdict:** Self-elevation of `role`, `is_super_admin`, or subscription flags by standard authenticated users is **IMPOSSIBLE** via direct Supabase client requests. The database schema enforces strict fail-closed authorization.

---

## 3. Vercel Hosting & Environment Variable Audit

### 3.1 Project Association
- **Linked Project:** `piyushmal1301-1816s-projects/kandhogaya`
- **Active Production Domain:** `https://www.ifxtrades.com`
- **Runtime:** Node.js 24.x Serverless Functions + Static CDN distribution

### 3.2 Environment Variable Matrix (Key Names Only — Zero Secret Disclosure)

| Variable Key | Development | Preview | Production | Status / Purpose |
|---|:---:|:---:|:---:|---|
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | ✅ | ✅ | Configured across all environments |
| `VITE_SUPABASE_URL` | ✅ | ✅ | ✅ | Configured across all environments |
| `VITE_SUPABASE_ANON_KEY` | ✅ | ✅ | ✅ | Configured across all environments |
| `SUPABASE_URL` | — | — | ✅ | Production server-side |
| `SUPABASE_ANON_KEY` | — | — | ✅ | Production server-side |
| `SUPABASE_JWT_SECRET` | — | — | ✅ | Production server-side |
| `ADMIN_SECRET_KEY` | — | ❌ | ✅ | Missing in Preview |
| `GROQ_API_KEY` | — | ❌ | ✅ | Missing in Preview |
| `N8N_WEBHOOK_URL` | — | ❌ | ✅ | Missing in Preview |
| `POSTGRES_URL` | — | — | ✅ | Production connection pool |
| `TWELVEDATA_API_KEY` | ❌ | ❌ | ❌ | **BLOCKER:** Missing for live feed |
| `TWELVEDATA_PUBLIC_REDISTRIBUTION_AUTHORIZED` | ❌ | ❌ | ❌ | **BLOCKER:** Must be `true` after contract verification |
| `TWELVEDATA_DELAY_SECONDS` | ❌ | ❌ | ❌ | Optional (defaults to 900) |
| `TWELVEDATA_REFRESH_INTERVAL_SECONDS` | ❌ | ❌ | ❌ | Optional (defaults to 900) |
| `TWELVEDATA_MAX_SYMBOLS_PER_REFRESH` | ❌ | ❌ | ❌ | Optional (defaults to 8) |

### 3.3 Infrastructure Recommendations for Vercel Release
1. **TwelveData Feed Configuration:** Before activating live ticker feeds, add `TWELVEDATA_API_KEY` and `TWELVEDATA_PUBLIC_REDISTRIBUTION_AUTHORIZED=true` to Vercel production and preview. Until configured, the application strictly and safely falls back to `unconfigured` state with null prices, preventing hallucinated market numbers.
2. **Preview Parity for Admin Routes:** Add `ADMIN_SECRET_KEY` to Preview so QA automation on PR branches can test protected `/admin` endpoints without requiring production access.

---

## 4. Verification Checkoffs

- [x] Live DB queried without destructive writes.
- [x] Zero secret values logged or committed.
- [x] Pending migrations identified and documented.
- [x] RLS self-escalation risk audited and verified secure.
- [x] Vercel environment readiness evaluated.
