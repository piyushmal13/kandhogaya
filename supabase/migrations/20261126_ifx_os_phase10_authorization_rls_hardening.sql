-- =============================================================================
-- Migration: 20261126_ifx_os_phase10_authorization_rls_hardening.sql
-- Description: Phase 10 Safety RLS Hardening — Revoke broad authenticated policies
-- Location: /supabase/migrations/20261126_ifx_os_phase10_authorization_rls_hardening.sql
-- =============================================================================

-- Drop broad authenticated policies that allow browser to bypass server controls
DROP POLICY IF EXISTS "Allow read access for authenticated operations users" ON public.ifx_dispatch_authorizations;
DROP POLICY IF EXISTS "Allow insert access for authenticated operations users" ON public.ifx_dispatch_authorizations;
DROP POLICY IF EXISTS "Allow update access for authenticated operations users" ON public.ifx_dispatch_authorizations;

-- Ensure service role retains absolute control (service_role bypasses RLS anyway, but explicitly defining it is safe)
CREATE POLICY "Allow full access for service_role only"
ON public.ifx_dispatch_authorizations
FOR ALL TO service_role
USING (true)
WITH CHECK (true);
