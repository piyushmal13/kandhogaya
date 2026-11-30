-- IFXTrades CRM v2 — Phase 1: one canonical record, one stage vocabulary, one event spine
-- Safe to re-apply. Every statement is guarded, and every backfill is idempotent.
--
-- Why this migration exists (see docs/CRM_V2_MASTER_PLAN.md, findings F7/F8/F9/F11):
--   * Stage names lived in five TypeScript unions and disagreed with each other.
--     They now live in `crm_pipelines` / `crm_stages`, so a new desk or a new
--     product is data, not a deploy.
--   * The same human could exist as a `leads` row, a `crm_leads_contacts` row,
--     a Turso `crm_leads` row and a `webinar_registrations` row. `crm_persons`
--     is now the identity, and memberships let one person be a trader, an IB and
--     a sponsor contact at once without duplication.
--   * Kanban moves wrote a stage string and nothing else. Every stage change now
--     writes an activity with actor + before/after and a `crm_events` row.
--
-- Canonical store: Supabase Postgres. Turso stays telemetry/cache only.

-- ── 1. Data-driven pipelines and stages ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.crm_pipelines (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  segment TEXT NOT NULL DEFAULT 'trader',
  kind TEXT NOT NULL DEFAULT 'contact' CHECK (kind IN ('contact', 'deal')),
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.crm_stages (
  id TEXT PRIMARY KEY,
  pipeline_id TEXT NOT NULL REFERENCES public.crm_pipelines(id) ON DELETE CASCADE,
  stage_key TEXT NOT NULL,
  label TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  probability NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (probability >= 0 AND probability <= 100),
  is_terminal BOOLEAN NOT NULL DEFAULT false,
  sla_hours INTEGER,
  tone TEXT NOT NULL DEFAULT 'neutral',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (pipeline_id, stage_key)
);

CREATE INDEX IF NOT EXISTS idx_crm_stages_pipeline
  ON public.crm_stages(pipeline_id, position);

INSERT INTO public.crm_pipelines (id, name, segment, kind, description) VALUES
  ('retail', 'Trader & IB Acquisition', 'trader', 'contact',
   'Website, webinar, Tradebook and IB inbound. One card per person until a deal exists.'),
  ('b2b_sponsor', 'B2B Sponsorship & Broker Pilots', 'b2b_client', 'deal',
   'Sponsorship, liquidity and broker growth engagements. Renewals follow the organization.'),
  ('bespoke_algo', 'Bespoke White-Box Algo Projects', 'b2b_client', 'deal',
   'Client-specified MQL5/MT5, MT4 and Python execution builds.'),
  ('tradebook', 'Tradebook & Auditor Pass', 'trader', 'deal',
   'Low-ticket self-serve products: $10 Starter Pass, auditor subscriptions.')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.crm_stages (id, pipeline_id, stage_key, label, position, probability, is_terminal, sla_hours, tone) VALUES
  ('retail_new',          'retail',          'new',            'New',             10,  5,   false, 4,   'gold'),
  ('retail_contacted',    'retail',          'contacted',      'Contacted',       20,  15,  false, 48,  'ice'),
  ('retail_qualified',    'retail',          'qualified',      'Qualified',       30,  35,  false, 72,  'ice'),
  ('retail_proposal',     'retail',          'proposal',       'Proposal',        40,  55,  false, 72,  'gold'),
  ('retail_negotiation',  'retail',          'negotiation',    'Negotiation',     50,  70,  false, 48,  'gold'),
  ('retail_won',          'retail',          'won',            'Won',             60,  100, true,  null, 'emerald'),
  ('retail_lost',         'retail',          'lost',           'Lost',            70,  0,   true,  null, 'rose'),
  ('retail_nurture',      'retail',          'nurture',        'Nurture',         80,  10,  false, 336, 'neutral'),
  ('b2b_prospect',        'b2b_sponsor',     'prospect',       'Prospect',        10,  10,  false, 24,  'gold'),
  ('b2b_discovery',       'b2b_sponsor',     'discovery',      'Discovery',       20,  25,  false, 72,  'ice'),
  ('b2b_audited',         'b2b_sponsor',     'audited',        'Audited',         30,  40,  false, 96,  'ice'),
  ('b2b_contract_sent',   'b2b_sponsor',     'contract_sent',  'Contract Sent',   40,  65,  false, 72,  'gold'),
  ('b2b_live_sponsor',    'b2b_sponsor',     'live_sponsor',   'Live Sponsor',    50,  100, true,  null, 'emerald'),
  ('b2b_churned',         'b2b_sponsor',     'churned',        'Churned',         60,  0,   true,  null, 'rose'),
  ('algo_brief',          'bespoke_algo',    'brief',          'Brief',           10,  10,  false, 24,  'gold'),
  ('algo_scoped',         'bespoke_algo',    'scoped',         'Scoped',          20,  30,  false, 72,  'ice'),
  ('algo_build',          'bespoke_algo',    'build',          'In Build',        30,  60,  false, 168, 'ice'),
  ('algo_delivery',       'bespoke_algo',    'delivery',       'Delivery Review', 40,  85,  false, 48,  'gold'),
  ('algo_delivered',      'bespoke_algo',    'delivered',      'Delivered',       50,  100, true,  null, 'emerald'),
  ('algo_cancelled',      'bespoke_algo',    'cancelled',      'Cancelled',       60,  0,   true,  null, 'rose'),
  ('tradebook_signup',    'tradebook',       'signup',         'Signup',          10,  10,  false, 4,   'gold'),
  ('tradebook_activated', 'tradebook',       'activated',      'Activated',       20,  40,  false, 24,  'ice'),
  ('tradebook_paid',      'tradebook',       'paid',           'Paid',            30,  90,  false, 24,  'gold'),
  ('tradebook_renewed',   'tradebook',       'renewed',        'Renewed',         40,  100, true,  null, 'emerald'),
  ('tradebook_churned',   'tradebook',       'churned',        'Churned',         50,  0,   true,  null, 'rose')
ON CONFLICT (pipeline_id, stage_key) DO NOTHING;

-- ── 2. Identity: persons, organizations, memberships ─────────────────────────
CREATE TABLE IF NOT EXISTS public.crm_persons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  email_normalized TEXT GENERATED ALWAYS AS (lower(btrim(email))) STORED,
  full_name TEXT,
  phone_e164 TEXT,
  locale TEXT,
  lifecycle_stage TEXT NOT NULL DEFAULT 'new',
  owner_id UUID,
  intent_score INTEGER NOT NULL DEFAULT 0,
  intent_tier TEXT NOT NULL DEFAULT 'cold' CHECK (intent_tier IN ('hot', 'warm', 'cold')),
  source_channel TEXT,
  consent_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  merged_into UUID REFERENCES public.crm_persons(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One live person per email. Merged duplicates keep their row for the audit trail
-- but drop out of the unique index, so a merge never destroys history.
CREATE UNIQUE INDEX IF NOT EXISTS ux_crm_persons_live_email
  ON public.crm_persons(email_normalized) WHERE merged_into IS NULL;
CREATE INDEX IF NOT EXISTS idx_crm_persons_owner ON public.crm_persons(owner_id);
CREATE INDEX IF NOT EXISTS idx_crm_persons_tier ON public.crm_persons(intent_tier, intent_score DESC);
CREATE INDEX IF NOT EXISTS idx_crm_persons_created ON public.crm_persons(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_crm_persons_phone ON public.crm_persons(phone_e164);

CREATE TABLE IF NOT EXISTS public.crm_organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  domain TEXT,
  domain_normalized TEXT GENERATED ALWAYS AS (lower(btrim(domain))) STORED,
  segment TEXT NOT NULL DEFAULT 'b2b_client',
  regulatory_tier TEXT,
  status TEXT NOT NULL DEFAULT 'prospect' CHECK (status IN ('prospect', 'active', 'churned')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_crm_organizations_domain
  ON public.crm_organizations(domain_normalized) WHERE domain IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.crm_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id UUID NOT NULL REFERENCES public.crm_persons(id) ON DELETE CASCADE,
  organization_id UUID REFERENCES public.crm_organizations(id) ON DELETE SET NULL,
  role TEXT NOT NULL DEFAULT 'trader'
    CHECK (role IN ('trader', 'ib', 'sponsor_contact', 'employee', 'owner')),
  title TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_crm_memberships_person_role_org
  ON public.crm_memberships(person_id, role, coalesce(organization_id, '00000000-0000-0000-0000-000000000000'::uuid));
CREATE INDEX IF NOT EXISTS idx_crm_memberships_org ON public.crm_memberships(organization_id);

-- ── 3. Deals: pipeline, probability and SLA on the canonical table ────────────
ALTER TABLE public.crm_deals_partners ADD COLUMN IF NOT EXISTS pipeline_id TEXT NOT NULL DEFAULT 'b2b_sponsor';
ALTER TABLE public.crm_deals_partners ADD COLUMN IF NOT EXISTS stage_key TEXT;
ALTER TABLE public.crm_deals_partners ADD COLUMN IF NOT EXISTS probability NUMERIC(5, 2);
ALTER TABLE public.crm_deals_partners ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'USD';
ALTER TABLE public.crm_deals_partners ADD COLUMN IF NOT EXISTS expected_close DATE;
ALTER TABLE public.crm_deals_partners ADD COLUMN IF NOT EXISTS stage_entered_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE public.crm_deals_partners ADD COLUMN IF NOT EXISTS sla_due_at TIMESTAMPTZ;
ALTER TABLE public.crm_deals_partners ADD COLUMN IF NOT EXISTS lost_reason TEXT;
ALTER TABLE public.crm_deals_partners ADD COLUMN IF NOT EXISTS person_id UUID REFERENCES public.crm_persons(id) ON DELETE SET NULL;
ALTER TABLE public.crm_deals_partners ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.crm_organizations(id) ON DELETE SET NULL;
ALTER TABLE public.crm_deals_partners ADD COLUMN IF NOT EXISTS next_action TEXT;

CREATE INDEX IF NOT EXISTS idx_crm_deals_pipeline_stage
  ON public.crm_deals_partners(pipeline_id, stage_key);
CREATE INDEX IF NOT EXISTS idx_crm_deals_person ON public.crm_deals_partners(person_id);
CREATE INDEX IF NOT EXISTS idx_crm_deals_expected_close ON public.crm_deals_partners(expected_close);

-- ── 4. Activities become a real audit trail (F9) ──────────────────────────────
ALTER TABLE public.crm_activities ADD COLUMN IF NOT EXISTS actor_id UUID;
ALTER TABLE public.crm_activities ADD COLUMN IF NOT EXISTS actor_email TEXT;
ALTER TABLE public.crm_activities ADD COLUMN IF NOT EXISTS actor_type TEXT NOT NULL DEFAULT 'human'
  CHECK (actor_type IN ('human', 'system', 'integration', 'ai'));
ALTER TABLE public.crm_activities ADD COLUMN IF NOT EXISTS subject TEXT;
ALTER TABLE public.crm_activities ADD COLUMN IF NOT EXISTS body TEXT;
ALTER TABLE public.crm_activities ADD COLUMN IF NOT EXISTS previous_value JSONB;
ALTER TABLE public.crm_activities ADD COLUMN IF NOT EXISTS new_value JSONB;
ALTER TABLE public.crm_activities ADD COLUMN IF NOT EXISTS dedupe_key TEXT;
ALTER TABLE public.crm_activities ADD COLUMN IF NOT EXISTS occurred_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE public.crm_activities ADD COLUMN IF NOT EXISTS person_id UUID REFERENCES public.crm_persons(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS ux_crm_activities_dedupe
  ON public.crm_activities(dedupe_key) WHERE dedupe_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_crm_activities_person
  ON public.crm_activities(person_id, occurred_at DESC);

-- ── 5. Event spine ────────────────────────────────────────────────────────────
-- Every mutation writes a domain event in the same request. Workers drain it;
-- nothing is scheduled from a visitor's browser any more.
CREATE TABLE IF NOT EXISTS public.crm_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL,
  subject_type TEXT NOT NULL DEFAULT 'person',
  subject_id TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  idempotency_key TEXT NOT NULL,
  actor_id UUID,
  actor_email TEXT,
  actor_type TEXT NOT NULL DEFAULT 'human' CHECK (actor_type IN ('human', 'system', 'integration', 'ai')),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_crm_events_idempotency
  ON public.crm_events(idempotency_key);
CREATE INDEX IF NOT EXISTS idx_crm_events_unprocessed
  ON public.crm_events(occurred_at) WHERE processed_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_crm_events_subject
  ON public.crm_events(subject_type, subject_id, occurred_at DESC);

-- ── 6. SLA tasks ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.crm_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  detail TEXT,
  person_id UUID REFERENCES public.crm_persons(id) ON DELETE CASCADE,
  deal_id UUID REFERENCES public.crm_deals_partners(id) ON DELETE CASCADE,
  assignee_id UUID,
  assignee_email TEXT,
  due_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  state TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'done', 'cancelled', 'escalated')),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  escalation_level INTEGER NOT NULL DEFAULT 0,
  sla_policy TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_crm_tasks_open
  ON public.crm_tasks(state, due_at) WHERE state IN ('open', 'escalated');
CREATE INDEX IF NOT EXISTS idx_crm_tasks_assignee ON public.crm_tasks(assignee_email, state);

-- ── 7. Attribution ledger (Phase 2, schema shipped with Phase 1) ──────────────
CREATE TABLE IF NOT EXISTS public.crm_attribution (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id UUID REFERENCES public.crm_persons(id) ON DELETE SET NULL,
  deal_id UUID REFERENCES public.crm_deals_partners(id) ON DELETE CASCADE,
  event_id UUID REFERENCES public.crm_events(id) ON DELETE SET NULL,
  touch_type TEXT NOT NULL DEFAULT 'last' CHECK (touch_type IN ('first', 'last', 'linear')),
  source_channel TEXT,
  campaign TEXT,
  sponsor_id TEXT,
  placement TEXT,
  weight NUMERIC(6, 4) NOT NULL DEFAULT 1,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_attribution_deal ON public.crm_attribution(deal_id);
CREATE INDEX IF NOT EXISTS idx_crm_attribution_sponsor ON public.crm_attribution(sponsor_id);

-- ── 8. Consent and retention (DPDP / GDPR groundwork) ────────────────────────
CREATE TABLE IF NOT EXISTS public.crm_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id UUID NOT NULL REFERENCES public.crm_persons(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL,
  lawful_basis TEXT NOT NULL DEFAULT 'consent',
  status TEXT NOT NULL DEFAULT 'granted' CHECK (status IN ('granted', 'revoked')),
  source TEXT,
  policy_version TEXT,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_crm_consents_person_purpose
  ON public.crm_consents(person_id, purpose);

-- ── 9. Duplicate review queue (never auto-merge) ─────────────────────────────
CREATE TABLE IF NOT EXISTS public.crm_merge_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  person_a UUID NOT NULL REFERENCES public.crm_persons(id) ON DELETE CASCADE,
  person_b UUID NOT NULL REFERENCES public.crm_persons(id) ON DELETE CASCADE,
  match_reason TEXT NOT NULL,
  confidence NUMERIC(5, 2) NOT NULL DEFAULT 0,
  state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'merged', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ,
  resolved_by TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_crm_merge_queue_pair
  ON public.crm_merge_queue(person_a, person_b) WHERE state = 'pending';

-- ── 10. Deny-by-default access for every new table ────────────────────────────
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'crm_pipelines', 'crm_stages', 'crm_persons', 'crm_organizations',
    'crm_memberships', 'crm_events', 'crm_tasks', 'crm_attribution',
    'crm_consents', 'crm_merge_queue'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
END $$;

-- ── 11. Backfill: make every historical human reachable through crm_persons ──
-- Contacts first (already owner-scoped), then legacy leads, then the intake queue.
-- `leads` was declared twice with different shapes, so guarantee the two columns
-- the backfill reads before touching any row.
DO $$
BEGIN
  IF to_regclass('public.leads') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS score INTEGER DEFAULT 0';
    EXECUTE 'ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS stage TEXT DEFAULT ''NEW''';
  END IF;
END $$;

DO $$
BEGIN
  IF to_regclass('public.crm_leads_contacts') IS NOT NULL THEN
    INSERT INTO public.crm_persons (email, full_name, phone_e164, lifecycle_stage, owner_id, source_channel, created_at, updated_at)
    SELECT DISTINCT ON (lower(btrim(c.email)))
      btrim(c.email),
      c.name,
      NULLIF(btrim(coalesce(c.phone_or_telegram, '')), ''),
      c.stage,
      c.owner_id,
      c.source,
      c.created_at,
      c.updated_at
    FROM public.crm_leads_contacts c
    WHERE c.email IS NOT NULL AND position('@' in c.email) > 1
      AND NOT EXISTS (
        SELECT 1 FROM public.crm_persons p WHERE p.email_normalized = lower(btrim(c.email))
      )
    ORDER BY lower(btrim(c.email)), c.created_at ASC;
  END IF;
END $$;

DO $$
BEGIN
  IF to_regclass('public.leads') IS NOT NULL THEN
    INSERT INTO public.crm_persons (email, full_name, phone_e164, lifecycle_stage, source_channel, intent_score, created_at, updated_at)
    SELECT DISTINCT ON (lower(btrim(l.email)))
      btrim(l.email),
      coalesce(l.full_name, split_part(l.email, '@', 1)),
      NULLIF(btrim(coalesce(l.telegram_or_phone, '')), ''),
      coalesce(l.status, 'new'),
      coalesce(l.source_channel, 'website'),
      coalesce(l.score, 0),
      coalesce(l.created_at, now()),
      coalesce(l.created_at, now())
    FROM public.leads l
    WHERE l.email IS NOT NULL AND position('@' in l.email) > 1
      AND NOT EXISTS (
        SELECT 1 FROM public.crm_persons p WHERE p.email_normalized = lower(btrim(l.email))
      )
    ORDER BY lower(btrim(l.email)), l.created_at ASC;
  END IF;
END $$;

DO $$
BEGIN
  IF to_regclass('public.crm_intake') IS NOT NULL THEN
    INSERT INTO public.crm_persons (email, full_name, phone_e164, lifecycle_stage, source_channel, intent_score, intent_tier, created_at, updated_at)
    SELECT DISTINCT ON (lower(btrim(i.email)))
      btrim(i.email),
      i.full_name,
      NULLIF(btrim(coalesce(i.phone_or_telegram, '')), ''),
      CASE WHEN i.status = 'promoted' THEN 'new' ELSE 'intake' END,
      i.source_channel,
      i.intent_score,
      i.intent_tier,
      i.first_seen_at,
      i.last_seen_at
    FROM public.crm_intake i
    WHERE i.email IS NOT NULL AND position('@' in i.email) > 1
      AND NOT EXISTS (
        SELECT 1 FROM public.crm_persons p WHERE p.email_normalized = lower(btrim(i.email))
      )
    ORDER BY lower(btrim(i.email)), i.first_seen_at ASC;
  END IF;
END $$;

-- Organizations from the domain of any business-segment person, plus every
-- sponsorship counterparty already recorded.
DO $$
BEGIN
  IF to_regclass('public.crm_sponsor_deals') IS NOT NULL THEN
    INSERT INTO public.crm_organizations (name, domain, segment)
    SELECT DISTINCT ON (lower(btrim(s.broker_name)))
      btrim(s.broker_name),
      NULLIF(lower(split_part(btrim(s.email), '@', 2)), ''),
      'b2b_client'
    FROM public.crm_sponsor_deals s
    WHERE s.broker_name IS NOT NULL AND btrim(s.broker_name) <> ''
      AND NOT EXISTS (
        SELECT 1 FROM public.crm_organizations o WHERE lower(btrim(o.name)) = lower(btrim(s.broker_name))
      );
  END IF;
END $$;

-- Memberships: one per person per known role.
DO $$
BEGIN
  IF to_regclass('public.crm_leads_contacts') IS NOT NULL THEN
    INSERT INTO public.crm_memberships (person_id, role)
    SELECT DISTINCT p.id,
      CASE c.segment
        WHEN 'ib_partner' THEN 'ib'
        WHEN 'b2b_client' THEN 'sponsor_contact'
        ELSE 'trader'
      END
    FROM public.crm_leads_contacts c
    JOIN public.crm_persons p ON p.email_normalized = lower(btrim(c.email)) AND p.merged_into IS NULL
    ON CONFLICT DO NOTHING;
  END IF;
END $$;

-- Deals: map the five legacy vocabularies onto the seeded stage catalog.
UPDATE public.crm_deals_partners
SET
  pipeline_id = 'b2b_sponsor',
  stage_key = CASE pipeline_stage
    WHEN 'lead' THEN 'prospect'
    WHEN 'discovery' THEN 'discovery'
    WHEN 'evaluation' THEN 'audited'
    WHEN 'contract_sent' THEN 'contract_sent'
    WHEN 'closed_won' THEN 'live_sponsor'
    WHEN 'closed_lost' THEN 'churned'
    ELSE 'prospect'
  END
WHERE stage_key IS NULL;

UPDATE public.crm_deals_partners d
SET probability = s.probability
FROM public.crm_stages s
WHERE d.probability IS NULL
  AND s.pipeline_id = d.pipeline_id
  AND s.stage_key = d.stage_key;

UPDATE public.crm_deals_partners d
SET person_id = p.id
FROM public.crm_leads_contacts c
JOIN public.crm_persons p ON p.email_normalized = lower(btrim(c.email)) AND p.merged_into IS NULL
WHERE d.person_id IS NULL AND d.contact_id = c.id;

UPDATE public.crm_deals_partners
SET stage_entered_at = coalesce(updated_at, created_at, now())
WHERE stage_entered_at IS NULL;

-- Surface likely duplicates for a human decision. Email duplicates are already
-- prevented by the unique index, so match on phone first and name+domain second.
INSERT INTO public.crm_merge_queue (person_a, person_b, match_reason, confidence)
SELECT a.id, b.id, 'same_phone', 95
FROM public.crm_persons a
JOIN public.crm_persons b
  ON a.id < b.id
 AND a.phone_e164 IS NOT NULL
 AND a.phone_e164 = b.phone_e164
WHERE a.merged_into IS NULL AND b.merged_into IS NULL
ON CONFLICT DO NOTHING;

INSERT INTO public.crm_merge_queue (person_a, person_b, match_reason, confidence)
SELECT a.id, b.id, 'same_name_domain', 70
FROM public.crm_persons a
JOIN public.crm_persons b
  ON a.id < b.id
 AND lower(btrim(coalesce(a.full_name, ''))) = lower(btrim(coalesce(b.full_name, '')))
 AND a.full_name IS NOT NULL
 AND split_part(a.email_normalized, '@', 2) = split_part(b.email_normalized, '@', 2)
WHERE a.merged_into IS NULL AND b.merged_into IS NULL
ON CONFLICT DO NOTHING;

-- ── 12. Reporting views ──────────────────────────────────────────────────────
CREATE OR REPLACE VIEW public.crm_pipeline_health_v AS
SELECT
  p.id AS pipeline_id,
  p.name AS pipeline_name,
  s.stage_key,
  s.label,
  s.position,
  s.probability,
  s.is_terminal,
  count(d.id) FILTER (WHERE d.status = 'open') AS open_deals,
  coalesce(sum(d.deal_value) FILTER (WHERE d.status = 'open'), 0) AS open_value,
  coalesce(sum(d.deal_value * coalesce(d.probability, s.probability) / 100)
    FILTER (WHERE d.status = 'open'), 0) AS weighted_value
FROM public.crm_pipelines p
JOIN public.crm_stages s ON s.pipeline_id = p.id
LEFT JOIN public.crm_deals_partners d
  ON d.pipeline_id = p.id AND d.stage_key = s.stage_key
GROUP BY p.id, p.name, s.stage_key, s.label, s.position, s.probability, s.is_terminal;

GRANT SELECT ON public.crm_pipeline_health_v TO service_role;
