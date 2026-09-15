-- ============================================================================
-- iFXTrades OS — Intelligence Schema Migration (Phase 5 Additive Layer)
-- Version: 20261120_ifx_os_intelligence_schema.sql
-- Description: Creates persistent store for validated research, context, and scenario intelligence.
-- Production Safety: STRICTLY ADDITIVE. Does NOT alter or drop existing tables.
-- Public Access: INTERNAL ONLY. No public anonymous or client-side read policies.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.ifx_event_intelligence (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.ifx_events(id) ON DELETE CASCADE,
    research_key TEXT NOT NULL UNIQUE,
    intelligence JSONB NOT NULL,
    model VARCHAR(100) NOT NULL,
    model_version VARCHAR(50) NOT NULL,
    prompt_version VARCHAR(50) NOT NULL,
    schema_version VARCHAR(50) NOT NULL,
    input_hash CHAR(64) NOT NULL,
    quality_status VARCHAR(30) NOT NULL,
    confidence VARCHAR(20) NOT NULL,
    validation_report JSONB,
    generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_ifx_intelligence_quality CHECK (quality_status IN ('PASS', 'PASS_WITH_WARNINGS', 'FAIL')),
    CONSTRAINT chk_ifx_intelligence_confidence CHECK (confidence IN ('LOW', 'MEDIUM', 'HIGH'))
);

-- Indexes for ifx_event_intelligence
CREATE INDEX IF NOT EXISTS idx_ifx_intel_event_id ON public.ifx_event_intelligence (event_id);
CREATE INDEX IF NOT EXISTS idx_ifx_intel_research_key ON public.ifx_event_intelligence (research_key);
CREATE INDEX IF NOT EXISTS idx_ifx_intel_quality ON public.ifx_event_intelligence (quality_status);
CREATE INDEX IF NOT EXISTS idx_ifx_intel_model ON public.ifx_event_intelligence (model);
CREATE INDEX IF NOT EXISTS idx_ifx_intel_generated_at ON public.ifx_event_intelligence (generated_at DESC);

-- ----------------------------------------------------------------------------
-- Row Level Security (RLS) Configuration
-- ----------------------------------------------------------------------------
ALTER TABLE public.ifx_event_intelligence ENABLE ROW LEVEL SECURITY;

-- Service Role Policies (Full read/write for internal background AI orchestrators)
DROP POLICY IF EXISTS "service_role_all_ifx_event_intelligence" ON public.ifx_event_intelligence;
CREATE POLICY "service_role_all_ifx_event_intelligence"
    ON public.ifx_event_intelligence
    TO service_role
    USING (true)
    WITH CHECK (true);

-- Explicitly NO public/anon policies created in Phase 5.
-- Raw AI intelligence is strictly internal until downstream editorial transformation (Phase 6/7).
