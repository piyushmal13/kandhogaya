-- =============================================================================
-- Migration: 20261123_ifx_os_phase9_operations_schema.sql
-- Description: Phase 9 Operations Command Center & Human Approval Gate Schema
-- Location: /supabase/migrations/20261123_ifx_os_phase9_operations_schema.sql
-- =============================================================================

-- 1. ifx_approvals (Lineage-Bound Human Approval Gate)
CREATE TABLE IF NOT EXISTS public.ifx_approvals (
    approval_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    distribution_id UUID NOT NULL REFERENCES public.ifx_distribution_jobs(distribution_id) ON DELETE CASCADE,
    event_id UUID NOT NULL REFERENCES public.ifx_events(id) ON DELETE CASCADE,
    editorial_id UUID NOT NULL,
    variant_id UUID NOT NULL,
    channel VARCHAR(30) NOT NULL,
    audience_id TEXT NOT NULL REFERENCES public.ifx_distribution_audiences(id),
    review_status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    reviewer_id TEXT,
    reviewer_role VARCHAR(30),
    review_reason TEXT,
    review_notes TEXT,
    message_hash TEXT NOT NULL,
    lineage_manifest JSONB NOT NULL DEFAULT '{}'::jsonb,
    lineage_hash TEXT NOT NULL,
    correlation_id TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_ifx_approvals_status ON public.ifx_approvals(review_status);
CREATE INDEX IF NOT EXISTS idx_ifx_approvals_dist ON public.ifx_approvals(distribution_id);
CREATE INDEX IF NOT EXISTS idx_ifx_approvals_event ON public.ifx_approvals(event_id);
CREATE INDEX IF NOT EXISTS idx_ifx_approvals_corr ON public.ifx_approvals(correlation_id);

-- 2. ifx_operations_audit_log (Searchable Correlation-Aware Audit Stream)
CREATE TABLE IF NOT EXISTS public.ifx_operations_audit_log (
    audit_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id TEXT NOT NULL,
    actor_role VARCHAR(30) NOT NULL,
    action VARCHAR(100) NOT NULL,
    object_type VARCHAR(50) NOT NULL,
    object_id TEXT NOT NULL,
    before_state JSONB,
    after_state JSONB,
    reason TEXT NOT NULL,
    correlation_id TEXT NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ifx_ops_audit_corr ON public.ifx_operations_audit_log(correlation_id);
CREATE INDEX IF NOT EXISTS idx_ifx_ops_audit_time ON public.ifx_operations_audit_log(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_ifx_ops_audit_action ON public.ifx_operations_audit_log(action);

-- 3. ifx_system_alerts (Actionable Operational Alerts)
CREATE TABLE IF NOT EXISTS public.ifx_system_alerts (
    alert_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    severity VARCHAR(20) NOT NULL,
    subsystem VARCHAR(50) NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    correlation_id TEXT,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT now(),
    acknowledged BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_ifx_alerts_sev_time ON public.ifx_system_alerts(severity, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_ifx_alerts_ack ON public.ifx_system_alerts(acknowledged);

-- 4. Enable Row Level Security & Service Role Policies
ALTER TABLE public.ifx_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ifx_operations_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ifx_system_alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY service_role_all_ifx_approvals ON public.ifx_approvals
    FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY service_role_all_ifx_operations_audit_log ON public.ifx_operations_audit_log
    FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY service_role_all_ifx_system_alerts ON public.ifx_system_alerts
    FOR ALL TO service_role USING (true) WITH CHECK (true);
