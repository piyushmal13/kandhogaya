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
