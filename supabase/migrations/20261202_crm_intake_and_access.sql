-- IFXTrades CRM v2 — Phase 0: intake integrity, owner-controlled access, honest notifications
-- Safe to re-apply: every statement is guarded.
--
-- Design decision (owner directive, 2026-11):
--   An anonymous visitor must NEVER become a CRM record owned by an admin.
--   Public forms (website, Meta, WhatsApp relays) land in `crm_intake`, an
--   unverified queue that only the owner and invited seats can read or promote.
--   `crm_leads_contacts` is written only by an authenticated seat.

-- ── 1. Reconcile the legacy `leads` projection ───────────────────────────────
-- LeadController used to insert these columns into a table that never declared
-- them, so every public lead failed to persist while the API returned 200.
-- `leads` is now a read-only projection of captured intake, but the columns must
-- exist for the existing Leads Register and CSV export to work.
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS lead_type TEXT;
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS telegram_or_phone TEXT;
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS source_channel TEXT;
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS campaign_slug TEXT;
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS sponsor_id TEXT;
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS tx_hash TEXT;
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS last_action_at TIMESTAMPTZ;
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS reengagement_triggered_at TIMESTAMPTZ;
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS priority_tag TEXT;

CREATE INDEX IF NOT EXISTS idx_leads_lead_type ON public.leads(lead_type);
CREATE INDEX IF NOT EXISTS idx_leads_email_lower ON public.leads(lower(email));

-- ── 2. Unverified intake queue ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.crm_intake (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  email_normalized TEXT GENERATED ALWAYS AS (lower(btrim(email))) STORED,
  full_name TEXT,
  phone_or_telegram TEXT,
  lead_type TEXT NOT NULL DEFAULT 'external',
  segment TEXT NOT NULL DEFAULT 'trader'
    CHECK (segment IN ('trader', 'ib_partner', 'b2b_client')),
  source_channel TEXT NOT NULL DEFAULT 'direct',
  campaign_slug TEXT,
  sponsor_id TEXT,
  intent_score INTEGER NOT NULL DEFAULT 0,
  intent_tier TEXT NOT NULL DEFAULT 'cold'
    CHECK (intent_tier IN ('hot', 'warm', 'cold')),
  intent_reasons JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'reviewing', 'promoted', 'discarded')),
  submission_count INTEGER NOT NULL DEFAULT 1,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  promoted_contact_id UUID REFERENCES public.crm_leads_contacts(id) ON DELETE SET NULL,
  owner_note TEXT,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_crm_intake_email_normalized
  ON public.crm_intake(email_normalized);
CREATE INDEX IF NOT EXISTS idx_crm_intake_status_tier
  ON public.crm_intake(status, intent_tier, last_seen_at DESC);
CREATE INDEX IF NOT EXISTS idx_crm_intake_sponsor ON public.crm_intake(sponsor_id);

-- Append-only audit of every capture, so "every user is noted down" survives
-- even when the same person submits five forms.
CREATE TABLE IF NOT EXISTS public.crm_intake_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  intake_id UUID NOT NULL REFERENCES public.crm_intake(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL
    CHECK (event_type IN ('submitted', 'promoted', 'discarded', 'note')),
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_intake_events_intake
  ON public.crm_intake_events(intake_id, created_at DESC);

-- Deny-by-default: the queue is never exposed to anon or authenticated keys.
-- The API reaches it with the service role after checking the CRM principal.
ALTER TABLE public.crm_intake ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_intake_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.crm_intake FROM anon, authenticated;
REVOKE ALL ON public.crm_intake_events FROM anon, authenticated;
GRANT ALL ON public.crm_intake TO service_role;
GRANT ALL ON public.crm_intake_events TO service_role;

-- ── 3. Owner-controlled staff seats (canonical copy in Postgres) ─────────────
-- Turso `crm_staff_seats` remains the low-latency mirror. Postgres is the
-- durable record so an invited employee still has access when Turso is down.
CREATE TABLE IF NOT EXISTS public.crm_staff_seats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  email_normalized TEXT GENERATED ALWAYS AS (lower(btrim(email))) STORED,
  role TEXT NOT NULL DEFAULT 'ACCOUNT_MANAGER',
  desk_region TEXT,
  permissions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_crm_staff_seats_email
  ON public.crm_staff_seats(email_normalized);
CREATE INDEX IF NOT EXISTS idx_crm_staff_seats_active ON public.crm_staff_seats(active);

ALTER TABLE public.crm_staff_seats ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.crm_staff_seats FROM anon, authenticated;
GRANT ALL ON public.crm_staff_seats TO service_role;

-- ── 4. Honest notification delivery state ────────────────────────────────────
-- A queue row is never `SENT` without a provider message id.
ALTER TABLE public.notification_queue ADD COLUMN IF NOT EXISTS provider TEXT;
ALTER TABLE public.notification_queue ADD COLUMN IF NOT EXISTS provider_message_id TEXT;
ALTER TABLE public.notification_queue ADD COLUMN IF NOT EXISTS last_error TEXT;
ALTER TABLE public.notification_queue ADD COLUMN IF NOT EXISTS queued_at TIMESTAMPTZ DEFAULT now();
ALTER TABLE public.notification_queue ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();
