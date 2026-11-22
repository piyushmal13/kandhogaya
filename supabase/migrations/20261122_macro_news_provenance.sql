-- Preserve canonical provenance and idempotency for the macro news collector.
-- Existing records remain valid; new source records can be safely upserted by canonical URL.
DO $$
BEGIN
  IF to_regclass('public.macro_news') IS NOT NULL THEN
    ALTER TABLE public.macro_news ADD COLUMN IF NOT EXISTS external_id TEXT;
    ALTER TABLE public.macro_news ADD COLUMN IF NOT EXISTS source_url TEXT;
    ALTER TABLE public.macro_news ADD COLUMN IF NOT EXISTS image_candidate_url TEXT;
    ALTER TABLE public.macro_news ADD COLUMN IF NOT EXISTS image_rights_status TEXT NOT NULL DEFAULT 'unverified';
    CREATE UNIQUE INDEX IF NOT EXISTS idx_macro_news_external_id
      ON public.macro_news (external_id);
  END IF;
END
$$;
