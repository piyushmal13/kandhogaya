-- IFXTrades autonomous news durable ingestion
-- Additive migration only. Review and apply to production with explicit approval.

ALTER TABLE public.macro_news
  ADD COLUMN IF NOT EXISTS source_id TEXT,
  ADD COLUMN IF NOT EXISTS external_id TEXT,
  ADD COLUMN IF NOT EXISTS canonical_url TEXT,
  ADD COLUMN IF NOT EXISTS source_url TEXT,
  ADD COLUMN IF NOT EXISTS publisher_url TEXT,
  ADD COLUMN IF NOT EXISTS permitted_excerpt TEXT,
  ADD COLUMN IF NOT EXISTS fetched_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS checksum TEXT,
  ADD COLUMN IF NOT EXISTS language TEXT DEFAULT 'en',
  ADD COLUMN IF NOT EXISTS processing_status TEXT NOT NULL DEFAULT 'verified',
  ADD COLUMN IF NOT EXISTS source_name TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS uq_macro_news_source_external
  ON public.macro_news(source_id, external_id)
  WHERE source_id IS NOT NULL AND external_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_macro_news_canonical_url
  ON public.macro_news(canonical_url)
  WHERE canonical_url IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_macro_news_published_at
  ON public.macro_news(published_at DESC);

CREATE TABLE IF NOT EXISTS public.ifx_source_health (
  source_id TEXT PRIMARY KEY,
  enabled BOOLEAN NOT NULL DEFAULT true,
  etag TEXT,
  last_modified TEXT,
  content_checksum TEXT,
  last_checked_at TIMESTAMPTZ,
  last_success_at TIMESTAMPTZ,
  last_failure_at TIMESTAMPTZ,
  consecutive_failures INTEGER NOT NULL DEFAULT 0,
  last_http_status INTEGER,
  latency_ms INTEGER,
  items_last_run INTEGER NOT NULL DEFAULT 0,
  health_state TEXT NOT NULL DEFAULT 'UNKNOWN',
  last_error TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.ifx_source_health ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ifx_source_health FROM public, anon, authenticated;

CREATE POLICY "macro_news_public_verified_read"
ON public.macro_news
FOR SELECT
TO anon, authenticated
USING (processing_status = 'verified');

CREATE OR REPLACE FUNCTION public.ifx_claim_job_by_id(p_job_id UUID)
RETURNS SETOF public.ifx_jobs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_lease_token UUID := gen_random_uuid();
BEGIN
  RETURN QUERY
  UPDATE public.ifx_jobs
  SET status = 'CLAIMED',
      claimed_at = now(),
      lease_expires_at = now() + interval '5 minutes',
      lease_token = v_lease_token,
      attempt_count = attempt_count + 1,
      updated_at = now()
  WHERE job_id = p_job_id
    AND status IN ('QUEUED', 'RETRYING')
    AND available_at <= now()
  RETURNING *;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.ifx_claim_job_by_id(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ifx_claim_job_by_id(UUID) TO service_role;

-- Rollback:
-- DROP FUNCTION IF EXISTS public.ifx_claim_job_by_id(UUID);
-- DROP POLICY IF EXISTS macro_news_public_verified_read ON public.macro_news;
-- DROP TABLE IF EXISTS public.ifx_source_health;
-- DROP INDEX IF EXISTS public.uq_macro_news_source_external;
-- DROP INDEX IF EXISTS public.uq_macro_news_canonical_url;
-- DROP INDEX IF EXISTS public.idx_macro_news_published_at;
-- ALTER TABLE public.macro_news DROP COLUMN IF EXISTS source_id, external_id, canonical_url, source_url, publisher_url, permitted_excerpt, fetched_at, checksum, language, processing_status, source_name;
