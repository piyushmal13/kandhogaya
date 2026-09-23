-- =============================================================================
-- Migration: 20261126_ifx_os_phase10_authorization_rls_hardening.sql
-- Description: Phase 10 Safety RLS Hardening — Revoke broad authenticated policies & enforce safety invariant
-- Location: /supabase/migrations/20261126_ifx_os_phase10_authorization_rls_hardening.sql
-- =============================================================================

-- A. Explicitly enable Row Level Security
ALTER TABLE public.ifx_dispatch_authorizations
ENABLE ROW LEVEL SECURITY;

-- B. Drop historical broad policies that allow browser to bypass server controls
DROP POLICY IF EXISTS "Allow read access for authenticated operations users" ON public.ifx_dispatch_authorizations;
DROP POLICY IF EXISTS "Allow insert access for authenticated operations users" ON public.ifx_dispatch_authorizations;
DROP POLICY IF EXISTS "Allow update access for authenticated operations users" ON public.ifx_dispatch_authorizations;
DROP POLICY IF EXISTS "Allow full access for authenticated users" ON public.ifx_dispatch_authorizations;
DROP POLICY IF EXISTS "Allow read access for anon" ON public.ifx_dispatch_authorizations;

-- C. Explicitly revoke table privileges from anon and authenticated roles
REVOKE ALL ON public.ifx_dispatch_authorizations
FROM anon, authenticated;

-- D. Ensure service_role server access remains functional
GRANT ALL ON public.ifx_dispatch_authorizations
TO service_role;

DROP POLICY IF EXISTS "Allow full access for service_role only" ON public.ifx_dispatch_authorizations;
CREATE POLICY "Allow full access for service_role only"
ON public.ifx_dispatch_authorizations
FOR ALL TO service_role
USING (true)
WITH CHECK (true);

-- =============================================================================
-- Phase 10 Control Plane Invariant:
-- If frozen is true, mode must be SHADOW and global_kill_switch must be true.
-- =============================================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_frozen_safety_invariant'
    ) THEN
        ALTER TABLE public.ifx_distribution_control_state
        ADD CONSTRAINT chk_frozen_safety_invariant
        CHECK ((frozen IS FALSE) OR (mode = 'SHADOW' AND global_kill_switch IS TRUE));
    END IF;
END $$;
