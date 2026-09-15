-- ============================================================================
-- iFXTrades OS — Core Schema Migration (Phase 4 Additive Intelligence Layer)
-- Version: 20261119_ifx_os_core_schema.sql
-- Description: Creates canonical events, source provenance, scoring, and economic calendar tables.
-- Production Safety: STRICTLY ADDITIVE. Does NOT modify or drop any existing tables.
-- ============================================================================

-- Ensure pgcrypto extension is available for gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Table: ifx_events (Canonical Master Events)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ifx_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_key TEXT NOT NULL UNIQUE,
    canonical_url TEXT,
    headline TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    event_type VARCHAR(50) NOT NULL,
    category VARCHAR(50) NOT NULL,
    country CHAR(2),
    currency CHAR(3),
    currencies TEXT[] NOT NULL DEFAULT '{}',
    asset VARCHAR(50),
    assets TEXT[] NOT NULL DEFAULT '{}',
    instrument VARCHAR(50),
    instruments TEXT[] NOT NULL DEFAULT '{}',
    published_at TIMESTAMPTZ NOT NULL,
    detected_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    facts JSONB NOT NULL DEFAULT '[]'::jsonb,
    interpretation TEXT,
    market_context TEXT,
    trader_focus TEXT,
    scenarios JSONB,
    impact_score NUMERIC(3,1) NOT NULL DEFAULT 1.0,
    confidence_score NUMERIC(3,2) NOT NULL DEFAULT 1.00,
    processing_status VARCHAR(30) NOT NULL DEFAULT 'discovered',
    content_status VARCHAR(30) NOT NULL DEFAULT 'draft',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_ifx_events_impact_score CHECK (impact_score >= 1.0 AND impact_score <= 10.0),
    CONSTRAINT chk_ifx_events_confidence_score CHECK (confidence_score >= 0.00 AND confidence_score <= 1.00)
);

-- Indexes for ifx_events
CREATE INDEX IF NOT EXISTS idx_ifx_events_published_at ON public.ifx_events (published_at DESC);
CREATE INDEX IF NOT EXISTS idx_ifx_events_detected_at ON public.ifx_events (detected_at DESC);
CREATE INDEX IF NOT EXISTS idx_ifx_events_canonical_url ON public.ifx_events (canonical_url) WHERE canonical_url IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ifx_events_type_cat ON public.ifx_events (event_type, category);
CREATE INDEX IF NOT EXISTS idx_ifx_events_country_curr ON public.ifx_events (country, currency);
CREATE INDEX IF NOT EXISTS idx_ifx_events_currencies ON public.ifx_events USING GIN (currencies);
CREATE INDEX IF NOT EXISTS idx_ifx_events_assets ON public.ifx_events USING GIN (assets);
CREATE INDEX IF NOT EXISTS idx_ifx_events_instruments ON public.ifx_events USING GIN (instruments);
CREATE INDEX IF NOT EXISTS idx_ifx_events_status ON public.ifx_events (processing_status, content_status);
CREATE INDEX IF NOT EXISTS idx_ifx_events_impact_score ON public.ifx_events (impact_score DESC);

-- ----------------------------------------------------------------------------
-- 2. Table: ifx_event_sources (Source Lineage & Provenance)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ifx_event_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.ifx_events(id) ON DELETE CASCADE,
    source_id VARCHAR(100) NOT NULL,
    source_name VARCHAR(100) NOT NULL,
    source_type VARCHAR(50) NOT NULL,
    source_tier SMALLINT NOT NULL,
    source_url TEXT NOT NULL,
    external_id VARCHAR(255),
    headline TEXT NOT NULL,
    raw_excerpt TEXT,
    raw_payload JSONB,
    payload_hash CHAR(64) NOT NULL,
    published_at TIMESTAMPTZ,
    discovered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    raw_checksum CHAR(64) NOT NULL,
    is_primary BOOLEAN NOT NULL DEFAULT false,
    confidence NUMERIC(3,2) NOT NULL DEFAULT 1.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_ifx_event_sources_event_source UNIQUE (event_id, source_id, source_url),
    CONSTRAINT chk_ifx_event_sources_tier CHECK (source_tier IN (1, 2, 3)),
    CONSTRAINT chk_ifx_event_sources_confidence CHECK (confidence >= 0.00 AND confidence <= 1.00)
);

-- Indexes for ifx_event_sources
CREATE INDEX IF NOT EXISTS idx_ifx_event_sources_event_id ON public.ifx_event_sources (event_id);
CREATE INDEX IF NOT EXISTS idx_ifx_event_sources_source_ext ON public.ifx_event_sources (source_id, external_id) WHERE external_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ifx_event_sources_payload_hash ON public.ifx_event_sources (payload_hash);
CREATE INDEX IF NOT EXISTS idx_ifx_event_sources_raw_checksum ON public.ifx_event_sources (raw_checksum);
CREATE INDEX IF NOT EXISTS idx_ifx_event_sources_published_at ON public.ifx_event_sources (published_at DESC);

-- ----------------------------------------------------------------------------
-- 3. Table: ifx_event_scores (Versioned Impact Scoring Records)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ifx_event_scores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.ifx_events(id) ON DELETE CASCADE,
    impact_score NUMERIC(3,1) NOT NULL,
    source_confidence NUMERIC(3,2) NOT NULL DEFAULT 1.00,
    market_relevance NUMERIC(3,2) NOT NULL DEFAULT 1.00,
    currency_relevance NUMERIC(3,2) NOT NULL DEFAULT 1.00,
    surprise_factor NUMERIC(3,2) NOT NULL DEFAULT 0.00,
    central_bank_factor NUMERIC(3,2) NOT NULL DEFAULT 0.00,
    cross_market_factor NUMERIC(3,2) NOT NULL DEFAULT 0.00,
    scoring_version VARCHAR(20) NOT NULL DEFAULT 'v1.0.0',
    calculation_notes TEXT,
    calculated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_ifx_event_scores_impact CHECK (impact_score >= 1.0 AND impact_score <= 10.0),
    CONSTRAINT chk_ifx_event_scores_components CHECK (
        source_confidence >= 0.00 AND source_confidence <= 1.00 AND
        market_relevance >= 0.00 AND market_relevance <= 1.00 AND
        currency_relevance >= 0.00 AND currency_relevance <= 1.00 AND
        surprise_factor >= 0.00 AND surprise_factor <= 1.00 AND
        central_bank_factor >= 0.00 AND central_bank_factor <= 1.00 AND
        cross_market_factor >= 0.00 AND cross_market_factor <= 1.00
    )
);

-- Indexes for ifx_event_scores
CREATE INDEX IF NOT EXISTS idx_ifx_event_scores_event_id ON public.ifx_event_scores (event_id);
CREATE INDEX IF NOT EXISTS idx_ifx_event_scores_version ON public.ifx_event_scores (event_id, scoring_version);
CREATE INDEX IF NOT EXISTS idx_ifx_event_scores_impact ON public.ifx_event_scores (impact_score DESC);

-- ----------------------------------------------------------------------------
-- 4. Table: ifx_economic_calendar (Macroeconomic Release Tracking)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ifx_economic_calendar (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_name VARCHAR(255) NOT NULL,
    country CHAR(2) NOT NULL,
    currency CHAR(3) NOT NULL,
    scheduled_at TIMESTAMPTZ NOT NULL,
    actual NUMERIC(12,4),
    forecast NUMERIC(12,4),
    previous NUMERIC(12,4),
    revised_previous NUMERIC(12,4),
    unit VARCHAR(30),
    impact VARCHAR(20) NOT NULL DEFAULT 'medium',
    source_id VARCHAR(100),
    source_url TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'scheduled',
    is_released BOOLEAN NOT NULL DEFAULT false,
    released_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_ifx_calendar_status CHECK (status IN ('scheduled', 'released', 'revised', 'cancelled', 'unknown')),
    CONSTRAINT chk_ifx_calendar_impact CHECK (impact IN ('low', 'medium', 'high', 'extreme'))
);

-- Indexes for ifx_economic_calendar
CREATE INDEX IF NOT EXISTS idx_ifx_calendar_country_curr ON public.ifx_economic_calendar (country, currency);
CREATE INDEX IF NOT EXISTS idx_ifx_calendar_scheduled_at ON public.ifx_economic_calendar (scheduled_at DESC);
CREATE INDEX IF NOT EXISTS idx_ifx_calendar_status ON public.ifx_economic_calendar (status);
CREATE INDEX IF NOT EXISTS idx_ifx_calendar_is_released ON public.ifx_economic_calendar (is_released);

-- ----------------------------------------------------------------------------
-- 5. Row Level Security (RLS) Configuration
-- ----------------------------------------------------------------------------
ALTER TABLE public.ifx_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ifx_event_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ifx_event_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ifx_economic_calendar ENABLE ROW LEVEL SECURITY;

-- 5.1 Service Role Policies (Full read/write access for internal background workers)
DROP POLICY IF EXISTS "service_role_all_ifx_events" ON public.ifx_events;
CREATE POLICY "service_role_all_ifx_events"
    ON public.ifx_events
    TO service_role
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_all_ifx_event_sources" ON public.ifx_event_sources;
CREATE POLICY "service_role_all_ifx_event_sources"
    ON public.ifx_event_sources
    TO service_role
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_all_ifx_event_scores" ON public.ifx_event_scores;
CREATE POLICY "service_role_all_ifx_event_scores"
    ON public.ifx_event_scores
    TO service_role
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_all_ifx_economic_calendar" ON public.ifx_economic_calendar;
CREATE POLICY "service_role_all_ifx_economic_calendar"
    ON public.ifx_economic_calendar
    TO service_role
    USING (true)
    WITH CHECK (true);

-- 5.2 Public / Authenticated Read Policies (Strict read-only for verified events)
DROP POLICY IF EXISTS "public_select_verified_ifx_events" ON public.ifx_events;
CREATE POLICY "public_select_verified_ifx_events"
    ON public.ifx_events
    FOR SELECT
    TO anon, authenticated
    USING (processing_status IN ('scored', 'analyzed', 'published'));

DROP POLICY IF EXISTS "public_select_ifx_event_sources" ON public.ifx_event_sources;
CREATE POLICY "public_select_ifx_event_sources"
    ON public.ifx_event_sources
    FOR SELECT
    TO anon, authenticated
    USING (true);

DROP POLICY IF EXISTS "public_select_ifx_event_scores" ON public.ifx_event_scores;
CREATE POLICY "public_select_ifx_event_scores"
    ON public.ifx_event_scores
    FOR SELECT
    TO anon, authenticated
    USING (true);

DROP POLICY IF EXISTS "public_select_ifx_economic_calendar" ON public.ifx_economic_calendar;
CREATE POLICY "public_select_ifx_economic_calendar"
    ON public.ifx_economic_calendar
    FOR SELECT
    TO anon, authenticated
    USING (true);

-- ============================================================================
-- End of Migration
-- ============================================================================
