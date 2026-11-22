-- IFXTrades Business OS: Normalized CRM Schema & Strict Row-Level Security
-- Supports Traders, Introducing Brokers (IBs), B2B Partners, Deal Pipelines, and Activity Auditing.
-- Safe to re-apply: tables, indexes, policies, and grants are guarded and idempotent.

-- 1. Contacts and Leads (Traders, Introducing Brokers, Institutional Clients)
CREATE TABLE IF NOT EXISTS public.crm_leads_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone_or_telegram TEXT,
  source TEXT NOT NULL DEFAULT 'website',
  segment TEXT NOT NULL DEFAULT 'trader'
    CHECK (segment IN ('trader', 'ib_partner', 'b2b_client')),
  stage TEXT NOT NULL DEFAULT 'new'
    CHECK (stage IN ('new', 'contacted', 'qualified', 'proposal', 'negotiation', 'won', 'lost', 'nurture')),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'inactive', 'archived')),
  notes TEXT,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_contacts_owner_id ON public.crm_leads_contacts(owner_id);
CREATE INDEX IF NOT EXISTS idx_crm_contacts_email ON public.crm_leads_contacts(email);
CREATE INDEX IF NOT EXISTS idx_crm_contacts_segment ON public.crm_leads_contacts(segment);
CREATE INDEX IF NOT EXISTS idx_crm_contacts_stage ON public.crm_leads_contacts(stage);
CREATE INDEX IF NOT EXISTS idx_crm_contacts_created_at ON public.crm_leads_contacts(created_at DESC);

ALTER TABLE public.crm_leads_contacts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own CRM contacts or admins read all" ON public.crm_leads_contacts;
CREATE POLICY "Users can read own CRM contacts or admins read all"
  ON public.crm_leads_contacts FOR SELECT TO authenticated
  USING (
    auth.uid() = owner_id
    OR EXISTS (SELECT 1 FROM public.users admin_u WHERE admin_u.id = auth.uid() AND admin_u.role = 'admin')
  );

DROP POLICY IF EXISTS "Users can insert own CRM contacts" ON public.crm_leads_contacts;
CREATE POLICY "Users can insert own CRM contacts"
  ON public.crm_leads_contacts FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = owner_id
    OR EXISTS (SELECT 1 FROM public.users admin_u WHERE admin_u.id = auth.uid() AND admin_u.role = 'admin')
  );

DROP POLICY IF EXISTS "Users can update own CRM contacts or admins update all" ON public.crm_leads_contacts;
CREATE POLICY "Users can update own CRM contacts or admins update all"
  ON public.crm_leads_contacts FOR UPDATE TO authenticated
  USING (
    auth.uid() = owner_id
    OR EXISTS (SELECT 1 FROM public.users admin_u WHERE admin_u.id = auth.uid() AND admin_u.role = 'admin')
  )
  WITH CHECK (
    auth.uid() = owner_id
    OR EXISTS (SELECT 1 FROM public.users admin_u WHERE admin_u.id = auth.uid() AND admin_u.role = 'admin')
  );

DROP POLICY IF EXISTS "Users can delete own CRM contacts or admins delete all" ON public.crm_leads_contacts;
CREATE POLICY "Users can delete own CRM contacts or admins delete all"
  ON public.crm_leads_contacts FOR DELETE TO authenticated
  USING (
    auth.uid() = owner_id
    OR EXISTS (SELECT 1 FROM public.users admin_u WHERE admin_u.id = auth.uid() AND admin_u.role = 'admin')
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_leads_contacts TO authenticated, service_role;


-- 2. Deals and Partner Pipelines
CREATE TABLE IF NOT EXISTS public.crm_deals_partners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES public.crm_leads_contacts(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  pipeline_stage TEXT NOT NULL DEFAULT 'lead'
    CHECK (pipeline_stage IN ('lead', 'discovery', 'evaluation', 'contract_sent', 'closed_won', 'closed_lost')),
  deal_value NUMERIC(14,2) NOT NULL DEFAULT 0.00 CHECK (deal_value >= 0),
  commission_model TEXT NOT NULL DEFAULT 'cpa'
    CHECK (commission_model IN ('cpa', 'rev_share', 'hybrid', 'custom', 'subscription')),
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'won', 'lost', 'abandoned')),
  notes TEXT,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_deals_owner_id ON public.crm_deals_partners(owner_id);
CREATE INDEX IF NOT EXISTS idx_crm_deals_contact_id ON public.crm_deals_partners(contact_id);
CREATE INDEX IF NOT EXISTS idx_crm_deals_pipeline_stage ON public.crm_deals_partners(pipeline_stage);
CREATE INDEX IF NOT EXISTS idx_crm_deals_status ON public.crm_deals_partners(status);
CREATE INDEX IF NOT EXISTS idx_crm_deals_created_at ON public.crm_deals_partners(created_at DESC);

ALTER TABLE public.crm_deals_partners ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own CRM deals or admins read all" ON public.crm_deals_partners;
CREATE POLICY "Users can read own CRM deals or admins read all"
  ON public.crm_deals_partners FOR SELECT TO authenticated
  USING (
    auth.uid() = owner_id
    OR EXISTS (SELECT 1 FROM public.users admin_u WHERE admin_u.id = auth.uid() AND admin_u.role = 'admin')
  );

DROP POLICY IF EXISTS "Users can insert own CRM deals" ON public.crm_deals_partners;
CREATE POLICY "Users can insert own CRM deals"
  ON public.crm_deals_partners FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = owner_id
    OR EXISTS (SELECT 1 FROM public.users admin_u WHERE admin_u.id = auth.uid() AND admin_u.role = 'admin')
  );

DROP POLICY IF EXISTS "Users can update own CRM deals or admins update all" ON public.crm_deals_partners;
CREATE POLICY "Users can update own CRM deals or admins update all"
  ON public.crm_deals_partners FOR UPDATE TO authenticated
  USING (
    auth.uid() = owner_id
    OR EXISTS (SELECT 1 FROM public.users admin_u WHERE admin_u.id = auth.uid() AND admin_u.role = 'admin')
  )
  WITH CHECK (
    auth.uid() = owner_id
    OR EXISTS (SELECT 1 FROM public.users admin_u WHERE admin_u.id = auth.uid() AND admin_u.role = 'admin')
  );

DROP POLICY IF EXISTS "Users can delete own CRM deals or admins delete all" ON public.crm_deals_partners;
CREATE POLICY "Users can delete own CRM deals or admins delete all"
  ON public.crm_deals_partners FOR DELETE TO authenticated
  USING (
    auth.uid() = owner_id
    OR EXISTS (SELECT 1 FROM public.users admin_u WHERE admin_u.id = auth.uid() AND admin_u.role = 'admin')
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_deals_partners TO authenticated, service_role;


-- 3. CRM Timeline Activities and Audits
CREATE TABLE IF NOT EXISTS public.crm_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES public.crm_leads_contacts(id) ON DELETE CASCADE,
  deal_id UUID REFERENCES public.crm_deals_partners(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL
    CHECK (activity_type IN ('note', 'call', 'meeting', 'email', 'telegram', 'stage_change', 'deal_created', 'milestone', 'system')),
  summary TEXT NOT NULL,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_activities_owner_id ON public.crm_activities(owner_id);
CREATE INDEX IF NOT EXISTS idx_crm_activities_contact_id ON public.crm_activities(contact_id);
CREATE INDEX IF NOT EXISTS idx_crm_activities_deal_id ON public.crm_activities(deal_id);
CREATE INDEX IF NOT EXISTS idx_crm_activities_activity_type ON public.crm_activities(activity_type);
CREATE INDEX IF NOT EXISTS idx_crm_activities_created_at ON public.crm_activities(created_at DESC);

ALTER TABLE public.crm_activities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own CRM activities or admins read all" ON public.crm_activities;
CREATE POLICY "Users can read own CRM activities or admins read all"
  ON public.crm_activities FOR SELECT TO authenticated
  USING (
    auth.uid() = owner_id
    OR EXISTS (SELECT 1 FROM public.users admin_u WHERE admin_u.id = auth.uid() AND admin_u.role = 'admin')
  );

DROP POLICY IF EXISTS "Users can insert own CRM activities" ON public.crm_activities;
CREATE POLICY "Users can insert own CRM activities"
  ON public.crm_activities FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = owner_id
    OR EXISTS (SELECT 1 FROM public.users admin_u WHERE admin_u.id = auth.uid() AND admin_u.role = 'admin')
  );

DROP POLICY IF EXISTS "Users can update own CRM activities or admins update all" ON public.crm_activities;
CREATE POLICY "Users can update own CRM activities or admins update all"
  ON public.crm_activities FOR UPDATE TO authenticated
  USING (
    auth.uid() = owner_id
    OR EXISTS (SELECT 1 FROM public.users admin_u WHERE admin_u.id = auth.uid() AND admin_u.role = 'admin')
  )
  WITH CHECK (
    auth.uid() = owner_id
    OR EXISTS (SELECT 1 FROM public.users admin_u WHERE admin_u.id = auth.uid() AND admin_u.role = 'admin')
  );

DROP POLICY IF EXISTS "Users can delete own CRM activities or admins delete all" ON public.crm_activities;
CREATE POLICY "Users can delete own CRM activities or admins delete all"
  ON public.crm_activities FOR DELETE TO authenticated
  USING (
    auth.uid() = owner_id
    OR EXISTS (SELECT 1 FROM public.users admin_u WHERE admin_u.id = auth.uid() AND admin_u.role = 'admin')
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_activities TO authenticated, service_role;
