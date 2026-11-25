-- Keep newly ingested source records out of public editorial feeds until reviewed.
-- Unknown classifications remain explicit; no automated sentiment/impact guesses.
ALTER TABLE public.canonical_articles
  ALTER COLUMN published_at DROP NOT NULL,
  ALTER COLUMN impact SET DEFAULT 'UNKNOWN',
  ALTER COLUMN bias SET DEFAULT 'UNKNOWN';

ALTER TABLE public.canonical_articles
  DROP CONSTRAINT IF EXISTS canonical_articles_category_check,
  DROP CONSTRAINT IF EXISTS canonical_articles_impact_check,
  DROP CONSTRAINT IF EXISTS canonical_articles_bias_check;

ALTER TABLE public.canonical_articles
  ADD CONSTRAINT canonical_articles_category_check CHECK (category IN (
    'forex', 'gold', 'commodities', 'crypto', 'economy',
    'indices', 'regulation', 'central_banks', 'macro', 'industry', 'other'
  )),
  ADD CONSTRAINT canonical_articles_impact_check CHECK (impact IN ('HIGH', 'MEDIUM', 'LOW', 'UNKNOWN')),
  ADD CONSTRAINT canonical_articles_bias_check CHECK (bias IN ('BULLISH', 'BEARISH', 'NEUTRAL', 'UNKNOWN'));

CREATE INDEX IF NOT EXISTS idx_canonical_articles_review_queue
  ON public.canonical_articles (editorial_status, first_seen_at DESC);

ALTER TABLE public.article_media
  ALTER COLUMN license_type SET DEFAULT 'unverified';

ALTER TABLE public.article_media
  DROP CONSTRAINT IF EXISTS article_media_license_type_check;

ALTER TABLE public.article_media
  ADD CONSTRAINT article_media_license_type_check CHECK (license_type IN (
    'public_domain', 'cc_by_4_0', 'cc_by_sa_4_0', 'editorial_fair_use', 'proprietary_svg', 'unverified'
  ));

-- New sources are never considered approved merely because they are present in the registry.
ALTER TABLE public.publishers
  ALTER COLUMN status SET DEFAULT 'pending_review',
  ALTER COLUMN allowed_usage SET DEFAULT 'Unverified — review publisher terms before publication',
  ALTER COLUMN credibility_score SET DEFAULT 0;

UPDATE public.publishers
SET credibility_score = 0
WHERE status = 'pending_review';


-- Safe defaults prevent any alternate ingestion path from auto-verifying or publishing.
ALTER TABLE public.canonical_articles
  ALTER COLUMN source_confidence SET DEFAULT 0,
  ALTER COLUMN relevance_score SET DEFAULT 0,
  ALTER COLUMN verification_status SET DEFAULT 'unverified',
  ALTER COLUMN editorial_status SET DEFAULT 'review_required';

ALTER TABLE public.article_media
  ALTER COLUMN rights_verified SET DEFAULT false;

-- Publisher-enclosure images from the old automatic pipeline are candidates, not cleared assets.
UPDATE public.article_media
SET rights_verified = false,
    license_type = 'unverified'
WHERE source_provenance = 'publisher_enclosure';
