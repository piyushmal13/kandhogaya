-- =============================================================================
-- Migration: 20261124_ifx_os_phase10_authorizations_schema.sql
-- Description: Phase 10 Durable Dispatch Authorization Tokens & State Tracking
-- Location: /supabase/migrations/20261124_ifx_os_phase10_authorizations_schema.sql
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.ifx_dispatch_authorizations (
    authorization_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    approval_id UUID NOT NULL REFERENCES public.ifx_approvals(approval_id) ON DELETE CASCADE,
    event_id UUID NOT NULL REFERENCES public.ifx_events(id) ON DELETE CASCADE,
    editorial_version_id TEXT NOT NULL,
    channel VARCHAR(30) NOT NULL,
    destination TEXT NOT NULL,
    operator_id UUID NOT NULL,
    issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL,
    is_consumed BOOLEAN NOT NULL DEFAULT false,
    consumed_at TIMESTAMPTZ,
    consumed_by UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ifx_authorizations_approval ON public.ifx_dispatch_authorizations(approval_id);
CREATE INDEX IF NOT EXISTS idx_ifx_authorizations_status ON public.ifx_dispatch_authorizations(is_consumed, expires_at);

-- RLS
ALTER TABLE public.ifx_dispatch_authorizations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow read access for authenticated operations users"
ON public.ifx_dispatch_authorizations FOR SELECT TO authenticated USING (true);

CREATE POLICY "Allow insert access for authenticated operations users"
ON public.ifx_dispatch_authorizations FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Allow update access for authenticated operations users"
ON public.ifx_dispatch_authorizations FOR UPDATE TO authenticated USING (true);
