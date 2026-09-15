-- ============================================================================
-- iFXTrades OS — Editorial & Content Variants Schema Migration (Phase 6 Additive Layer)
-- Version: 20261121_ifx_os_editorial_schema.sql
-- Description: Creates persistent store for canonical editorial objects and channel variants.
-- Production Safety: STRICTLY ADDITIVE. Does NOT alter or drop existing tables.
-- Public Access: INTERNAL ONLY. Service role only. No public client-side read policies.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.ifx_editorial_content (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.ifx_events(id) ON DELETE CASCADE,
    research_id UUID NOT NULL REFERENCES public.ifx_event_intelligence(id) ON DELETE CASCADE,
    editorial_key TEXT NOT NULL UNIQUE,
    editorial JSONB NOT NULL,
    headline TEXT NOT NULL,
    content_type VARCHAR(50) NOT NULL,
    priority VARCHAR(20) NOT NULL,
    editorial_status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
    schema_version VARCHAR(50) NOT NULL,
    prompt_version VARCHAR(50) NOT NULL,
    policy_version VARCHAR(50) NOT NULL,
    input_hash CHAR(64) NOT NULL,
    quality_status VARCHAR(30) NOT NULL,
    validation_report JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_ifx_editorial_priority CHECK (priority IN ('BREAKING', 'HIGH', 'NORMAL', 'LOW')),
    CONSTRAINT chk_ifx_editorial_status CHECK (editorial_status IN ('DRAFT', 'VALIDATING', 'APPROVED', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED', 'REJECTED', 'FAILED')),
    CONSTRAINT chk_ifx_editorial_quality CHECK (quality_status IN ('PASS', 'PASS_WITH_WARNINGS', 'FAIL'))
);

-- Indexes for ifx_editorial_content
CREATE INDEX IF NOT EXISTS idx_ifx_editorial_event_id ON public.ifx_editorial_content (event_id);
CREATE INDEX IF NOT EXISTS idx_ifx_editorial_research_id ON public.ifx_editorial_content (research_id);
CREATE INDEX IF NOT EXISTS idx_ifx_editorial_key ON public.ifx_editorial_content (editorial_key);
CREATE INDEX IF NOT EXISTS idx_ifx_editorial_status ON public.ifx_editorial_content (editorial_status);
CREATE INDEX IF NOT EXISTS idx_ifx_editorial_content_type ON public.ifx_editorial_content (content_type);
CREATE INDEX IF NOT EXISTS idx_ifx_editorial_created_at ON public.ifx_editorial_content (created_at DESC);

-- ----------------------------------------------------------------------------
-- Channel Variants Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ifx_content_variants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    editorial_id UUID NOT NULL REFERENCES public.ifx_editorial_content(id) ON DELETE CASCADE,
    variant_key TEXT NOT NULL UNIQUE,
    channel VARCHAR(30) NOT NULL,
    variant JSONB NOT NULL,
    headline TEXT NOT NULL,
    character_count INT NOT NULL,
    word_count INT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
    quality_status VARCHAR(30) NOT NULL,
    validation_report JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_ifx_variant_channel CHECK (channel IN ('WEBSITE', 'TELEGRAM', 'WHATSAPP', 'LINKEDIN', 'INSTAGRAM', 'EMAIL')),
    CONSTRAINT chk_ifx_variant_status CHECK (status IN ('DRAFT', 'VALIDATING', 'APPROVED', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED', 'REJECTED', 'FAILED')),
    CONSTRAINT chk_ifx_variant_quality CHECK (quality_status IN ('PASS', 'PASS_WITH_WARNINGS', 'FAIL'))
);

-- Indexes for ifx_content_variants
CREATE INDEX IF NOT EXISTS idx_ifx_variant_editorial_id ON public.ifx_content_variants (editorial_id);
CREATE INDEX IF NOT EXISTS idx_ifx_variant_key ON public.ifx_content_variants (variant_key);
CREATE INDEX IF NOT EXISTS idx_ifx_variant_channel ON public.ifx_content_variants (channel);
CREATE INDEX IF NOT EXISTS idx_ifx_variant_status ON public.ifx_content_variants (status);
CREATE INDEX IF NOT EXISTS idx_ifx_variant_created_at ON public.ifx_content_variants (created_at DESC);

-- ----------------------------------------------------------------------------
-- Row Level Security (RLS) Configuration
-- ----------------------------------------------------------------------------
ALTER TABLE public.ifx_editorial_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ifx_content_variants ENABLE ROW LEVEL SECURITY;

-- Service Role Policies (Full read/write for internal background editorial orchestrators)
DROP POLICY IF EXISTS "service_role_all_ifx_editorial_content" ON public.ifx_editorial_content;
CREATE POLICY "service_role_all_ifx_editorial_content"
    ON public.ifx_editorial_content
    TO service_role
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_all_ifx_content_variants" ON public.ifx_content_variants;
CREATE POLICY "service_role_all_ifx_content_variants"
    ON public.ifx_content_variants
    TO service_role
    USING (true)
    WITH CHECK (true);

-- Explicitly NO public/anon policies created in Phase 6.
-- All content variants remain un-published and internal until explicit publishing execution in Phase 7.
