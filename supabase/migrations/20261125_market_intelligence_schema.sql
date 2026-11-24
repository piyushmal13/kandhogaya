-- ============================================================================
-- iFXTrades OS — Market Intelligence, Source Registry & Media Persistence
-- Version: 20261125_market_intelligence_schema.sql
-- Description: Creates persistent store for multi-source publishers, raw intake,
--              canonical articles, media metadata, and durable ingestion jobs.
-- Production Safety: STRICTLY ADDITIVE. Does NOT drop existing tables.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Table: public.publishers (Source Registry & Ingestion Health)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.publishers (
    id TEXT PRIMARY KEY, -- e.g. 'SRC-T1-FED-PRESS'
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    tier SMALLINT NOT NULL DEFAULT 2 CHECK (tier IN (1, 2, 3)),
    category TEXT NOT NULL CHECK (category IN (
        'central_bank', 'regulatory', 'forex', 'gold', 'commodities',
        'crypto', 'indices', 'economy', 'calendar', 'industry'
    )),
    country TEXT NOT NULL DEFAULT 'GLOBAL',
    website_url TEXT NOT NULL,
    feed_url TEXT NOT NULL,
    feed_type TEXT NOT NULL DEFAULT 'rss' CHECK (feed_type IN ('rss', 'atom', 'json', 'sitemap')),
    credibility_score NUMERIC(5,2) NOT NULL DEFAULT 85.00 CHECK (credibility_score >= 0 AND credibility_score <= 100),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pending_review', 'suspended', 'rejected')),
    allowed_usage TEXT NOT NULL DEFAULT 'Public informational excerpting with attribution',
    attribution_text TEXT NOT NULL,
    polling_interval_seconds INT NOT NULL DEFAULT 300,
    rate_limit_per_minute INT NOT NULL DEFAULT 4,
    supports_conditional_requests BOOLEAN NOT NULL DEFAULT true,
    etag TEXT,
    last_modified_header TEXT,
    last_success_at TIMESTAMPTZ,
    last_attempt_at TIMESTAMPTZ,
    consecutive_failures INT NOT NULL DEFAULT 0,
    circuit_breaker_tripped BOOLEAN NOT NULL DEFAULT false,
    last_error TEXT,
    total_items_ingested INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_publishers_status ON public.publishers (status);
CREATE INDEX IF NOT EXISTS idx_publishers_category ON public.publishers (category);
CREATE INDEX IF NOT EXISTS idx_publishers_tier ON public.publishers (tier);

-- ----------------------------------------------------------------------------
-- 2. Table: public.raw_source_items (Raw Immutable Ingestion Inbound Log)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.raw_source_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    publisher_id TEXT NOT NULL REFERENCES public.publishers(id) ON DELETE CASCADE,
    external_id TEXT,
    guid TEXT,
    raw_title TEXT NOT NULL,
    raw_link TEXT NOT NULL,
    raw_pub_date TIMESTAMPTZ,
    raw_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    content_checksum CHAR(64) NOT NULL,
    ingested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_raw_source_item_checksum UNIQUE (publisher_id, content_checksum),
    CONSTRAINT uq_raw_source_item_link UNIQUE (publisher_id, raw_link)
);

CREATE INDEX IF NOT EXISTS idx_raw_source_items_pub_ingested ON public.raw_source_items (publisher_id, ingested_at DESC);
CREATE INDEX IF NOT EXISTS idx_raw_source_items_checksum ON public.raw_source_items (content_checksum);

-- ----------------------------------------------------------------------------
-- 3. Table: public.canonical_articles (Normalized, Verified & Enriched News)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.canonical_articles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    publisher_id TEXT NOT NULL REFERENCES public.publishers(id) ON DELETE CASCADE,
    external_id TEXT,
    canonical_url TEXT NOT NULL UNIQUE,
    original_url TEXT NOT NULL,
    original_title TEXT NOT NULL,
    editorial_headline TEXT NOT NULL,
    editorial_summary TEXT NOT NULL,
    why_it_matters TEXT,
    market_implications TEXT,
    risk_factors TEXT,
    category TEXT NOT NULL CHECK (category IN (
        'forex', 'gold', 'commodities', 'crypto', 'economy',
        'indices', 'regulation', 'central_banks', 'macro', 'industry'
    )),
    currencies TEXT[] NOT NULL DEFAULT '{}',
    instruments TEXT[] NOT NULL DEFAULT '{}',
    entities TEXT[] NOT NULL DEFAULT '{}',
    impact TEXT NOT NULL DEFAULT 'MEDIUM' CHECK (impact IN ('HIGH', 'MEDIUM', 'LOW')),
    bias TEXT NOT NULL DEFAULT 'NEUTRAL' CHECK (bias IN ('BULLISH', 'BEARISH', 'NEUTRAL')),
    source_confidence NUMERIC(5,2) NOT NULL DEFAULT 85.00 CHECK (source_confidence >= 0 AND source_confidence <= 100),
    relevance_score NUMERIC(5,2) NOT NULL DEFAULT 80.00 CHECK (relevance_score >= 0 AND relevance_score <= 100),
    verification_status TEXT NOT NULL DEFAULT 'verified' CHECK (verification_status IN (
        'verified', 'unverified', 'cross_checked', 'flagged_review', 'rejected'
    )),
    editorial_status TEXT NOT NULL DEFAULT 'published' CHECK (editorial_status IN (
        'draft', 'review_required', 'approved', 'published', 'archived'
    )),
    published_at TIMESTAMPTZ NOT NULL,
    first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_checked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    content_checksum CHAR(64) NOT NULL,
    attribution_name TEXT NOT NULL,
    attribution_url TEXT NOT NULL,
    has_disclaimer BOOLEAN NOT NULL DEFAULT true,
    disclaimer_text TEXT NOT NULL DEFAULT 'For institutional market intelligence and quantitative research only. Not financial advice or trade recommendation.',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_canonical_articles_published_at ON public.canonical_articles (published_at DESC);
CREATE INDEX IF NOT EXISTS idx_canonical_articles_category ON public.canonical_articles (category);
CREATE INDEX IF NOT EXISTS idx_canonical_articles_impact ON public.canonical_articles (impact);
CREATE INDEX IF NOT EXISTS idx_canonical_articles_editorial_status ON public.canonical_articles (editorial_status);
CREATE INDEX IF NOT EXISTS idx_canonical_articles_currencies ON public.canonical_articles USING GIN (currencies);
CREATE INDEX IF NOT EXISTS idx_canonical_articles_instruments ON public.canonical_articles USING GIN (instruments);

-- ----------------------------------------------------------------------------
-- 4. Table: public.article_media (Media Metadata & Provenance Tracking)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.article_media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    article_id UUID NOT NULL REFERENCES public.canonical_articles(id) ON DELETE CASCADE,
    media_type TEXT NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'svg_chart', 'diagram')),
    media_url TEXT NOT NULL,
    thumbnail_url TEXT,
    source_provenance TEXT NOT NULL CHECK (source_provenance IN (
        'publisher_enclosure', 'openverse', 'wikimedia_commons', 'category_fallback_svg'
    )),
    license_type TEXT NOT NULL DEFAULT 'editorial_fair_use' CHECK (license_type IN (
        'public_domain', 'cc_by_4_0', 'cc_by_sa_4_0', 'editorial_fair_use', 'proprietary_svg'
    )),
    creator_attribution TEXT,
    rights_verified BOOLEAN NOT NULL DEFAULT true,
    width INT,
    height INT,
    caption TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_article_media_article_id ON public.article_media (article_id);
CREATE INDEX IF NOT EXISTS idx_article_media_provenance ON public.article_media (source_provenance);

-- ----------------------------------------------------------------------------
-- 5. Table: public.ingestion_jobs (Durable Audit Trail & Health Telemetry)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ingestion_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    publisher_id TEXT REFERENCES public.publishers(id) ON DELETE SET NULL,
    trigger_type TEXT NOT NULL DEFAULT 'scheduled' CHECK (trigger_type IN ('scheduled', 'manual', 'cli', 'cron')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'success', 'not_modified', 'failed')),
    items_fetched INT NOT NULL DEFAULT 0,
    items_accepted INT NOT NULL DEFAULT 0,
    items_duplicate INT NOT NULL DEFAULT 0,
    items_rejected INT NOT NULL DEFAULT 0,
    duration_ms INT NOT NULL DEFAULT 0,
    http_status INT,
    error_message TEXT,
    started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_ingestion_jobs_started_at ON public.ingestion_jobs (started_at DESC);
CREATE INDEX IF NOT EXISTS idx_ingestion_jobs_publisher_id ON public.ingestion_jobs (publisher_id);
CREATE INDEX IF NOT EXISTS idx_ingestion_jobs_status ON public.ingestion_jobs (status);

-- ----------------------------------------------------------------------------
-- 6. Extend public.macro_news (Ensure seamless backwards-compatibility)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
    IF to_regclass('public.macro_news') IS NOT NULL THEN
        ALTER TABLE public.macro_news ADD COLUMN IF NOT EXISTS canonical_article_id UUID;
        ALTER TABLE public.macro_news ADD COLUMN IF NOT EXISTS why_it_matters TEXT;
        ALTER TABLE public.macro_news ADD COLUMN IF NOT EXISTS market_implications TEXT;
        ALTER TABLE public.macro_news ADD COLUMN IF NOT EXISTS risk_factors TEXT;
        ALTER TABLE public.macro_news ADD COLUMN IF NOT EXISTS image_url TEXT;
        ALTER TABLE public.macro_news ADD COLUMN IF NOT EXISTS image_attribution TEXT;
        ALTER TABLE public.macro_news ADD COLUMN IF NOT EXISTS attribution_url TEXT;
        ALTER TABLE public.macro_news ADD COLUMN IF NOT EXISTS confidence_score NUMERIC(5,2) DEFAULT 85.00;
    END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 7. Row Level Security (RLS) Configuration
-- ----------------------------------------------------------------------------
ALTER TABLE public.publishers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.raw_source_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canonical_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.article_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingestion_jobs ENABLE ROW LEVEL SECURITY;

-- 7.1 Service Role: Full administrative read/write
DROP POLICY IF EXISTS "service_role_all_publishers" ON public.publishers;
CREATE POLICY "service_role_all_publishers" ON public.publishers TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_all_raw_source_items" ON public.raw_source_items;
CREATE POLICY "service_role_all_raw_source_items" ON public.raw_source_items TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_all_canonical_articles" ON public.canonical_articles;
CREATE POLICY "service_role_all_canonical_articles" ON public.canonical_articles TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_all_article_media" ON public.article_media;
CREATE POLICY "service_role_all_article_media" ON public.article_media TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_all_ingestion_jobs" ON public.ingestion_jobs;
CREATE POLICY "service_role_all_ingestion_jobs" ON public.ingestion_jobs TO service_role USING (true) WITH CHECK (true);

-- 7.2 Public Read: Authenticated and anonymous public access for published articles & media
DROP POLICY IF EXISTS "public_select_active_publishers" ON public.publishers;
CREATE POLICY "public_select_active_publishers" ON public.publishers FOR SELECT TO anon, authenticated
    USING (status = 'active');

DROP POLICY IF EXISTS "public_select_published_articles" ON public.canonical_articles;
CREATE POLICY "public_select_published_articles" ON public.canonical_articles FOR SELECT TO anon, authenticated
    USING (editorial_status = 'published');

DROP POLICY IF EXISTS "public_select_article_media" ON public.article_media;
CREATE POLICY "public_select_article_media" ON public.article_media FOR SELECT TO anon, authenticated
    USING (rights_verified = true);

DROP POLICY IF EXISTS "public_select_ingestion_jobs_health" ON public.ingestion_jobs;
CREATE POLICY "public_select_ingestion_jobs_health" ON public.ingestion_jobs FOR SELECT TO anon, authenticated
    USING (true);
