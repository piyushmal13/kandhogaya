-- =============================================================================
-- Migration: 20261125_ifx_os_phase10_control_state_schema.sql
-- Description: Phase 10.2.1 Distributed Control-Plane Hardening
-- Location: /supabase/migrations/20261125_ifx_os_phase10_control_state_schema.sql
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.ifx_distribution_control_state (
    id INT PRIMARY KEY CHECK (id = 1),
    mode VARCHAR(20) NOT NULL CHECK (mode IN ('SHADOW', 'PREVIEW', 'LIVE', 'DISABLED')),
    global_kill_switch BOOLEAN NOT NULL DEFAULT true,
    first_live_latch_state VARCHAR(20) NOT NULL CHECK (first_live_latch_state IN ('ARMED', 'CONSUMED')),
    latch_consumed_at TIMESTAMPTZ,
    latch_consumed_by JSONB,
    frozen BOOLEAN NOT NULL DEFAULT false,
    frozen_at TIMESTAMPTZ,
    frozen_reason TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by TEXT
);

-- Initialize the single row with secure defaults
INSERT INTO public.ifx_distribution_control_state (id, mode, global_kill_switch, first_live_latch_state, frozen)
VALUES (1, 'SHADOW', true, 'ARMED', false)
ON CONFLICT (id) DO NOTHING;

-- Revoke all permissions from authenticated and anonymous users.
-- This table is strictly authoritative for the server (via service_role key)
-- and intentionally bypasses RLS for operations to avoid browser mutations.
REVOKE ALL ON public.ifx_distribution_control_state FROM authenticated, anon;
GRANT SELECT, INSERT, UPDATE ON public.ifx_distribution_control_state TO service_role;

-- Strictly server-role access logic is enforced by the Revoke.
-- However, we can also enable RLS to be doubly sure no standard policy leaks.
ALTER TABLE public.ifx_distribution_control_state ENABLE ROW LEVEL SECURITY;

-- No policies are created for anon or authenticated roles, effectively blocking them.
