-- =============================================================================
-- Migration: 20261122_ifx_os_distribution_schema.sql
-- Description: Phase 8 Additive Distribution Subsystem Tables
-- Target: Supabase Managed PostgreSQL
-- Invariant: Additive only; content_posts and existing tables remain untouched.
-- =============================================================================

-- 1. ifx_distribution_audiences
CREATE TABLE IF NOT EXISTS public.ifx_distribution_audiences (
    id TEXT PRIMARY KEY,
    type VARCHAR(50) NOT NULL,
    name TEXT NOT NULL,
    target_identifier TEXT NOT NULL,
    consent_state VARCHAR(30) NOT NULL DEFAULT 'OPTED_IN',
    is_active BOOLEAN NOT NULL DEFAULT true,
    quiet_hours_enabled BOOLEAN NOT NULL DEFAULT true,
    timezone VARCHAR(50) NOT NULL DEFAULT 'Asia/Kolkata',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. ifx_distribution_jobs
CREATE TABLE IF NOT EXISTS public.ifx_distribution_jobs (
    distribution_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    distribution_key TEXT NOT NULL UNIQUE,
    event_id UUID NOT NULL REFERENCES public.ifx_events(id) ON DELETE CASCADE,
    event_key TEXT NOT NULL,
    intelligence_id UUID,
    editorial_id UUID NOT NULL,
    variant_id UUID NOT NULL,
    channel VARCHAR(30) NOT NULL,
    audience_id TEXT NOT NULL REFERENCES public.ifx_distribution_audiences(id),
    priority VARCHAR(20) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'SHADOWED',
    is_eligible BOOLEAN NOT NULL DEFAULT true,
    eligibility_reasons JSONB NOT NULL DEFAULT '[]'::jsonb,
    suppression_reason VARCHAR(50),
    message_hash TEXT NOT NULL,
    rendered_payload JSONB NOT NULL,
    policy_version VARCHAR(50) NOT NULL DEFAULT 'v1.0.0',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    shadowed_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ifx_distribution_jobs_event ON public.ifx_distribution_jobs(event_id);
CREATE INDEX IF NOT EXISTS idx_ifx_distribution_jobs_channel_status ON public.ifx_distribution_jobs(channel, status);
CREATE INDEX IF NOT EXISTS idx_ifx_distribution_jobs_message_hash ON public.ifx_distribution_jobs(message_hash);

-- 3. ifx_distribution_attempts
CREATE TABLE IF NOT EXISTS public.ifx_distribution_attempts (
    attempt_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    distribution_id UUID NOT NULL REFERENCES public.ifx_distribution_jobs(distribution_id) ON DELETE CASCADE,
    channel VARCHAR(30) NOT NULL,
    mode VARCHAR(20) NOT NULL DEFAULT 'SHADOW',
    timestamp TIMESTAMPTZ NOT NULL DEFAULT now(),
    provider_status VARCHAR(50) NOT NULL,
    provider_request_id TEXT NOT NULL,
    simulated_latency_ms INTEGER NOT NULL DEFAULT 0,
    error_message TEXT,
    payload_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_ifx_distribution_attempts_job ON public.ifx_distribution_attempts(distribution_id);

-- 4. ifx_distribution_audit
CREATE TABLE IF NOT EXISTS public.ifx_distribution_audit (
    audit_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    distribution_id UUID NOT NULL,
    event_id UUID NOT NULL,
    editorial_id UUID NOT NULL,
    channel VARCHAR(30) NOT NULL,
    audience_id TEXT NOT NULL,
    decision VARCHAR(50) NOT NULL,
    reason TEXT NOT NULL,
    policy_version VARCHAR(50) NOT NULL,
    message_hash TEXT NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT now(),
    shadow_status VARCHAR(50) NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_ifx_distribution_audit_dist ON public.ifx_distribution_audit(distribution_id);
CREATE INDEX IF NOT EXISTS idx_ifx_distribution_audit_event ON public.ifx_distribution_audit(event_id);

-- 5. Row-Level Security Configuration (Internal Service Role Only)
ALTER TABLE public.ifx_distribution_audiences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ifx_distribution_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ifx_distribution_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ifx_distribution_audit ENABLE ROW LEVEL SECURITY;

CREATE POLICY service_role_all_ifx_distribution_audiences ON public.ifx_distribution_audiences
    FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY service_role_all_ifx_distribution_jobs ON public.ifx_distribution_jobs
    FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY service_role_all_ifx_distribution_attempts ON public.ifx_distribution_attempts
    FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY service_role_all_ifx_distribution_audit ON public.ifx_distribution_audit
    FOR ALL TO service_role USING (true) WITH CHECK (true);
