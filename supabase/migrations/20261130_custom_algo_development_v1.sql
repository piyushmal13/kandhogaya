-- Migration: 20261130_custom_algo_development_v1.sql
-- Description: Custom Trading Algorithm Development v1: Canonical Project Intake,
--              Idempotent Deduplication, Project Register & Delivery Audit Trail
-- Author: IFXTrades Engineering Team

-- 1. Create table public.custom_algo_projects
CREATE TABLE IF NOT EXISTS public.custom_algo_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_id TEXT NOT NULL UNIQUE,
  client_submission_key TEXT NOT NULL UNIQUE,
  payload_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  platform TEXT NOT NULL,
  market TEXT NOT NULL,
  project_summary TEXT NOT NULL,
  timeline TEXT,
  stage TEXT NOT NULL DEFAULT 'Enquiry Received'
    CHECK (stage IN ('Enquiry Received', 'Rules Clarification', 'Scope & Quote', 'Build & Test', 'Handover', 'Archive/Decline')),
  owner_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  next_action TEXT,
  due_date TIMESTAMPTZ,
  written_scope TEXT,
  quote_amount NUMERIC(14,2) CHECK (quote_amount IS NULL OR quote_amount >= 0),
  quote_currency TEXT NOT NULL DEFAULT 'USD',
  acceptance_criteria TEXT,
  delivery_status TEXT,
  proposal_accepted BOOLEAN NOT NULL DEFAULT false,
  proposal_accepted_at TIMESTAMPTZ,
  invoice_issued BOOLEAN NOT NULL DEFAULT false,
  invoice_issued_at TIMESTAMPTZ,
  payment_settled BOOLEAN NOT NULL DEFAULT false,
  payment_settled_at TIMESTAMPTZ,
  payment_reference TEXT,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Performance & Deduplication Indexes
CREATE INDEX IF NOT EXISTS idx_algo_projects_ref ON public.custom_algo_projects(reference_id);
CREATE INDEX IF NOT EXISTS idx_algo_projects_sub_key ON public.custom_algo_projects(client_submission_key);
CREATE INDEX IF NOT EXISTS idx_algo_projects_email ON public.custom_algo_projects(email);
CREATE INDEX IF NOT EXISTS idx_algo_projects_stage ON public.custom_algo_projects(stage);
CREATE INDEX IF NOT EXISTS idx_algo_projects_owner ON public.custom_algo_projects(owner_id);
CREATE INDEX IF NOT EXISTS idx_algo_projects_due_date ON public.custom_algo_projects(due_date);
CREATE INDEX IF NOT EXISTS idx_algo_projects_created_at ON public.custom_algo_projects(created_at DESC);

-- 3. Project Activities / Audit Trail Table
CREATE TABLE IF NOT EXISTS public.custom_algo_project_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.custom_algo_projects(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email TEXT,
  activity_type TEXT NOT NULL
    CHECK (activity_type IN ('enquiry_received', 'owner_assigned', 'next_action_updated', 'stage_changed', 'scope_updated', 'quote_updated', 'acceptance_criteria_updated', 'proposal_accepted', 'invoice_issued', 'payment_settled', 'note', 'stale_edit_conflict')),
  summary TEXT NOT NULL,
  details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_algo_proj_act_project_id ON public.custom_algo_project_activities(project_id);
CREATE INDEX IF NOT EXISTS idx_algo_proj_act_created_at ON public.custom_algo_project_activities(created_at DESC);

-- 4. Row Level Security (RLS)
ALTER TABLE public.custom_algo_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_algo_project_activities ENABLE ROW LEVEL SECURITY;

-- 4.1 Projects Policies: Staff users or assigned owner can view; service role has full access
DROP POLICY IF EXISTS "Staff can read all custom algo projects or owners read assigned" ON public.custom_algo_projects;
CREATE POLICY "Staff can read all custom algo projects or owners read assigned"
  ON public.custom_algo_projects FOR SELECT TO authenticated
  USING (
    auth.uid() = owner_id
    OR EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid()
      AND u.role IN ('admin', 'agent', 'sales_agent')
    )
  );

DROP POLICY IF EXISTS "Staff can insert custom algo projects" ON public.custom_algo_projects;
CREATE POLICY "Staff can insert custom algo projects"
  ON public.custom_algo_projects FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid()
      AND u.role IN ('admin', 'agent', 'sales_agent')
    )
  );

DROP POLICY IF EXISTS "Staff can update custom algo projects" ON public.custom_algo_projects;
CREATE POLICY "Staff can update custom algo projects"
  ON public.custom_algo_projects FOR UPDATE TO authenticated
  USING (
    auth.uid() = owner_id
    OR EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid()
      AND u.role IN ('admin', 'agent', 'sales_agent')
    )
  )
  WITH CHECK (
    auth.uid() = owner_id
    OR EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid()
      AND u.role IN ('admin', 'agent', 'sales_agent')
    )
  );

DROP POLICY IF EXISTS "Admins can delete custom algo projects" ON public.custom_algo_projects;
CREATE POLICY "Admins can delete custom algo projects"
  ON public.custom_algo_projects FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid()
      AND u.role = 'admin'
    )
  );

-- 4.2 Activities Policies: Staff can read and insert activity history
DROP POLICY IF EXISTS "Staff can read project activities" ON public.custom_algo_project_activities;
CREATE POLICY "Staff can read project activities"
  ON public.custom_algo_project_activities FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid()
      AND u.role IN ('admin', 'agent', 'sales_agent')
    )
  );

DROP POLICY IF EXISTS "Staff can insert project activities" ON public.custom_algo_project_activities;
CREATE POLICY "Staff can insert project activities"
  ON public.custom_algo_project_activities FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid()
      AND u.role IN ('admin', 'agent', 'sales_agent')
    )
  );

-- Grants
GRANT SELECT, INSERT, UPDATE, DELETE ON public.custom_algo_projects TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.custom_algo_project_activities TO authenticated, service_role;

-- ============================================================================
-- DOCUMENTED ROLLBACK / DOWN-MIGRATION INSTRUCTIONS
-- ============================================================================
-- In the event of a staging/production rollback, execute the following statements in sequence:
--
-- STEP 1: Revoke privileges and remove RLS security policies
--   DROP POLICY IF EXISTS "Admins can delete custom algo projects" ON public.custom_algo_projects;
--   DROP POLICY IF EXISTS "Staff can update custom algo projects" ON public.custom_algo_projects;
--   DROP POLICY IF EXISTS "Staff can insert custom algo projects" ON public.custom_algo_projects;
--   DROP POLICY IF EXISTS "Staff can read all custom algo projects or owners read assigned" ON public.custom_algo_projects;
--   DROP POLICY IF EXISTS "Staff can insert project activities" ON public.custom_algo_project_activities;
--   DROP POLICY IF EXISTS "Staff can read project activities" ON public.custom_algo_project_activities;
--
-- STEP 2: Drop performance and lookup indexes
--   DROP INDEX IF EXISTS idx_algo_proj_act_created_at;
--   DROP INDEX IF EXISTS idx_algo_proj_act_project_id;
--   DROP INDEX IF EXISTS idx_algo_projects_created_at;
--   DROP INDEX IF EXISTS idx_algo_projects_due_date;
--   DROP INDEX IF EXISTS idx_algo_projects_owner;
--   DROP INDEX IF EXISTS idx_algo_projects_stage;
--   DROP INDEX IF EXISTS idx_algo_projects_email;
--   DROP INDEX IF EXISTS idx_algo_projects_sub_key;
--   DROP INDEX IF EXISTS idx_algo_projects_ref;
--
-- STEP 3: Drop tables with cascade safeguard
--   DROP TABLE IF EXISTS public.custom_algo_project_activities CASCADE;
--   DROP TABLE IF EXISTS public.custom_algo_projects CASCADE;
-- ============================================================================
