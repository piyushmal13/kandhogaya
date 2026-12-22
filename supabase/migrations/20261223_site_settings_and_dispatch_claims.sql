-- =============================================================================
-- Migration: 20261223_site_settings_and_dispatch_claims.sql
-- Description: Ensures public.site_settings exists with PRIMARY KEY on `key`
--              and JSONB `value` required by atomic social dispatch claims.
-- Safe & Idempotent: Preserves existing rows and table if already present.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.site_settings (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Only the backend manages these settings. RLS does not govern TRUNCATE.
REVOKE ALL ON public.site_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.site_settings TO service_role;

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
