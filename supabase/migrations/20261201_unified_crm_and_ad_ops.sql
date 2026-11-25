-- IFXTrades Unified CRM & Ad Telemetry Operations Migration
-- Compatible with PostgreSQL (Supabase) and complements the zero-cost Turso/LibSQL high-volume offload store.

CREATE TABLE IF NOT EXISTS public.crm_sponsor_deals (
  id TEXT PRIMARY KEY,
  broker_name TEXT NOT NULL,
  contact_person TEXT NOT NULL,
  email TEXT NOT NULL,
  placement TEXT NOT NULL,
  monthly_retainer_usd NUMERIC(12, 2) NOT NULL DEFAULT 0,
  stage TEXT NOT NULL DEFAULT 'PROSPECT',
  tx_hash TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ad_telemetry_events (
  id TEXT PRIMARY KEY,
  slot_id TEXT NOT NULL,
  placement TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('impression', 'click')),
  campaign TEXT DEFAULT 'direct',
  ref TEXT DEFAULT '',
  page_path TEXT DEFAULT '/',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ad_telemetry_placement_created
  ON public.ad_telemetry_events (placement, created_at DESC);

ALTER TABLE public.crm_sponsor_deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_telemetry_events ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'ad_telemetry_events' AND policyname = 'ad_telemetry_service_only'
  ) THEN
    CREATE POLICY ad_telemetry_service_only ON public.ad_telemetry_events
      FOR ALL USING (auth.role() = 'service_role');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'crm_sponsor_deals' AND policyname = 'crm_sponsor_deals_service_only'
  ) THEN
    CREATE POLICY crm_sponsor_deals_service_only ON public.crm_sponsor_deals
      FOR ALL USING (auth.role() = 'service_role');
  END IF;
END $$;
