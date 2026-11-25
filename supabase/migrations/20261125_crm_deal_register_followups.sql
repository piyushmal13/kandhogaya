-- Migration: 20261125_crm_deal_register_followups.sql
-- Description: IFXTrades Deal Register and Owner-Only Follow-Up Saves with Optimistic Concurrency Control
-- Author: IFXTrades Institutional Engineering
-- Schema Target: public.crm_deal_followups

-- 1. Create table public.crm_deal_followups
CREATE TABLE IF NOT EXISTS public.crm_deal_followups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id UUID NOT NULL REFERENCES public.crm_deals_partners(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  notes TEXT,
  due_date TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'completed', 'cancelled')),
  priority TEXT NOT NULL DEFAULT 'medium'
    CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Indexes for performance and multi-tenant scoping
CREATE INDEX IF NOT EXISTS idx_crm_deal_followups_deal_id ON public.crm_deal_followups(deal_id);
CREATE INDEX IF NOT EXISTS idx_crm_deal_followups_owner_id ON public.crm_deal_followups(owner_id);
CREATE INDEX IF NOT EXISTS idx_crm_deal_followups_due_date ON public.crm_deal_followups(due_date);
CREATE INDEX IF NOT EXISTS idx_crm_deal_followups_status ON public.crm_deal_followups(status);

-- 3. Row Level Security (RLS) Policies
ALTER TABLE public.crm_deal_followups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own deal followups or admins read all" ON public.crm_deal_followups;
CREATE POLICY "Users can read own deal followups or admins read all"
  ON public.crm_deal_followups FOR SELECT TO authenticated
  USING (
    auth.uid() = owner_id
    OR EXISTS (SELECT 1 FROM public.users admin_u WHERE admin_u.id = auth.uid() AND admin_u.role = 'admin')
  );

DROP POLICY IF EXISTS "Users can insert own deal followups" ON public.crm_deal_followups;
CREATE POLICY "Users can insert own deal followups"
  ON public.crm_deal_followups FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = owner_id
    OR EXISTS (SELECT 1 FROM public.users admin_u WHERE admin_u.id = auth.uid() AND admin_u.role = 'admin')
  );

DROP POLICY IF EXISTS "Users can update own deal followups or admins update all" ON public.crm_deal_followups;
CREATE POLICY "Users can update own deal followups or admins update all"
  ON public.crm_deal_followups FOR UPDATE TO authenticated
  USING (
    auth.uid() = owner_id
    OR EXISTS (SELECT 1 FROM public.users admin_u WHERE admin_u.id = auth.uid() AND admin_u.role = 'admin')
  )
  WITH CHECK (
    auth.uid() = owner_id
    OR EXISTS (SELECT 1 FROM public.users admin_u WHERE admin_u.id = auth.uid() AND admin_u.role = 'admin')
  );

DROP POLICY IF EXISTS "Users can delete own deal followups or admins delete all" ON public.crm_deal_followups;
CREATE POLICY "Users can delete own deal followups or admins delete all"
  ON public.crm_deal_followups FOR DELETE TO authenticated
  USING (
    auth.uid() = owner_id
    OR EXISTS (SELECT 1 FROM public.users admin_u WHERE admin_u.id = auth.uid() AND admin_u.role = 'admin')
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_deal_followups TO authenticated, service_role;

-- ============================================================================
-- DOCUMENTED ROLLBACK / DOWN-MIGRATION INSTRUCTIONS
-- ============================================================================
-- In the event of a staging/production rollback, execute the following statements in sequence:
--
-- STEP 1: Revoke privileges and remove RLS security policies
--   DROP POLICY IF EXISTS "Users can delete own deal followups or admins delete all" ON public.crm_deal_followups;
--   DROP POLICY IF EXISTS "Users can update own deal followups or admins update all" ON public.crm_deal_followups;
--   DROP POLICY IF EXISTS "Users can insert own deal followups" ON public.crm_deal_followups;
--   DROP POLICY IF EXISTS "Users can read own deal followups or admins read all" ON public.crm_deal_followups;
--
-- STEP 2: Drop performance and tenant lookup indexes
--   DROP INDEX IF EXISTS idx_crm_deal_followups_status;
--   DROP INDEX IF EXISTS idx_crm_deal_followups_due_date;
--   DROP INDEX IF EXISTS idx_crm_deal_followups_owner_id;
--   DROP INDEX IF EXISTS idx_crm_deal_followups_deal_id;
--
-- STEP 3: Drop table with cascade safeguard
--   DROP TABLE IF EXISTS public.crm_deal_followups CASCADE;
-- ============================================================================
