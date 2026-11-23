-- IFXTrades Ecosystem: Community Chat, Broker-Sponsored Webinars & CRM Promotions Schema
-- Migration: 20261129_ifx_community_webinars_crm.sql
-- Idempotent and safe to run in staging and production.

-- ============================================================================
-- 1. Community Chat Messages (Realtime Multi-Room Trader Network)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.community_chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_slug TEXT NOT NULL CHECK (room_slug IN ('general', 'xauusd', 'crypto', 'macro')),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  display_name TEXT NOT NULL,
  badge_role TEXT NOT NULL DEFAULT 'trader'
    CHECK (badge_role IN ('trader', 'analyst', 'desk_lead', 'partner')),
  message_text TEXT NOT NULL CHECK (char_length(trim(message_text)) BETWEEN 1 AND 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_community_chat_room_created
  ON public.community_chat_messages (room_slug, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_community_chat_user_id
  ON public.community_chat_messages (user_id);

ALTER TABLE public.community_chat_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public and authenticated users can view community messages" ON public.community_chat_messages;
CREATE POLICY "Public and authenticated users can view community messages"
  ON public.community_chat_messages FOR SELECT
  TO public
  USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert community messages" ON public.community_chat_messages;
CREATE POLICY "Authenticated users can insert community messages"
  ON public.community_chat_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id OR auth.uid() IS NOT NULL
  );

-- Safely add to Realtime publication
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_rel pr
      JOIN pg_class pc ON pc.oid = pr.prrelid
      JOIN pg_publication p ON p.oid = pr.prpubid
      WHERE p.pubname = 'supabase_realtime' AND pc.relname = 'community_chat_messages'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.community_chat_messages;
    END IF;
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'Skipping realtime publication update: %', SQLERRM;
END $$;

-- ============================================================================
-- 2. Broker-Sponsored Webinar Events
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.webinar_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  summary TEXT NOT NULL,
  speaker_name TEXT NOT NULL,
  sponsor_broker_name TEXT NOT NULL,
  sponsor_deal_id UUID REFERENCES public.crm_deals_partners(id) ON DELETE SET NULL,
  scheduled_at TIMESTAMPTZ NOT NULL,
  stream_or_join_url TEXT,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_webinar_events_scheduled
  ON public.webinar_events (scheduled_at DESC);
CREATE INDEX IF NOT EXISTS idx_webinar_events_published
  ON public.webinar_events (is_published);

ALTER TABLE public.webinar_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view published webinars" ON public.webinar_events;
CREATE POLICY "Anyone can view published webinars"
  ON public.webinar_events FOR SELECT
  TO public
  USING (is_published = true);

DROP POLICY IF EXISTS "Admins can manage webinars" ON public.webinar_events;
CREATE POLICY "Admins can manage webinars"
  ON public.webinar_events FOR ALL
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.users admin_u WHERE admin_u.id = auth.uid() AND admin_u.role = 'admin')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.users admin_u WHERE admin_u.id = auth.uid() AND admin_u.role = 'admin')
  );

-- ============================================================================
-- 3. Webinar Registrations (Lead Attribution Bridge to CRM)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.webinar_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  webinar_id UUID NOT NULL,
  contact_id UUID REFERENCES public.crm_leads_contacts(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL DEFAULT 'Trader',
  email TEXT NOT NULL,
  telegram_handle TEXT,
  trading_segment TEXT NOT NULL DEFAULT 'forex'
    CHECK (trading_segment IN ('forex', 'crypto', 'indices', 'algo', 'ib')),
  attended BOOLEAN NOT NULL DEFAULT false,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ensure columns exist if table was previously created with legacy schema
ALTER TABLE public.webinar_registrations
  ADD COLUMN IF NOT EXISTS contact_id UUID REFERENCES public.crm_leads_contacts(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS full_name TEXT,
  ADD COLUMN IF NOT EXISTS telegram_handle TEXT,
  ADD COLUMN IF NOT EXISTS trading_segment TEXT DEFAULT 'forex',
  ADD COLUMN IF NOT EXISTS metadata_json JSONB DEFAULT '{}'::jsonb;

-- Populate full_name from legacy name column if present
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'webinar_registrations' AND column_name = 'name'
  ) THEN
    UPDATE public.webinar_registrations
    SET full_name = COALESCE(full_name, name, 'Trader')
    WHERE full_name IS NULL;
  END IF;
END $$;

-- Drop legacy foreign key to allow webinar_id to reference either webinar_events or legacy webinars
ALTER TABLE public.webinar_registrations
  DROP CONSTRAINT IF EXISTS webinar_registrations_webinar_id_fkey;

-- Ensure unique constraint on (webinar_id, email) for upsert idempotency
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.webinar_registrations'::regclass
      AND conname = 'uq_webinar_registrations_webinar_email'
  ) THEN
    ALTER TABLE public.webinar_registrations
      ADD CONSTRAINT uq_webinar_registrations_webinar_email UNIQUE (webinar_id, email);
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'Skipping uq_webinar_registrations_webinar_email constraint: %', SQLERRM;
END $$;

CREATE INDEX IF NOT EXISTS idx_webinar_reg_webinar_id ON public.webinar_registrations (webinar_id);
CREATE INDEX IF NOT EXISTS idx_webinar_reg_contact_id ON public.webinar_registrations (contact_id);
CREATE INDEX IF NOT EXISTS idx_webinar_reg_email ON public.webinar_registrations (email);

ALTER TABLE public.webinar_registrations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can insert webinar registrations" ON public.webinar_registrations;
CREATE POLICY "Public can insert webinar registrations"
  ON public.webinar_registrations FOR INSERT
  TO public
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admins or owners can view webinar registrations" ON public.webinar_registrations;
CREATE POLICY "Admins or owners can view webinar registrations"
  ON public.webinar_registrations FOR SELECT
  TO authenticated
  USING (
    email = auth.jwt() ->> 'email'
    OR EXISTS (SELECT 1 FROM public.users admin_u WHERE admin_u.id = auth.uid() AND admin_u.role = 'admin')
  );

-- ============================================================================
-- 4. CRM Promotions & Broker Sponsorship Banners
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.crm_promotions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  badge_text TEXT NOT NULL,
  offer_copy TEXT NOT NULL,
  cta_label TEXT NOT NULL,
  cta_url TEXT NOT NULL,
  target_segment TEXT NOT NULL DEFAULT 'all'
    CHECK (target_segment IN ('all', 'forex', 'crypto', 'ib', 'broker')),
  placement TEXT NOT NULL DEFAULT 'top_bar'
    CHECK (placement IN ('top_bar', 'dashboard_card', 'modal')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  click_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_promotions_active_placement
  ON public.crm_promotions (is_active, placement);

ALTER TABLE public.crm_promotions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view active promotions" ON public.crm_promotions;
CREATE POLICY "Public can view active promotions"
  ON public.crm_promotions FOR SELECT
  TO public
  USING (is_active = true);

DROP POLICY IF EXISTS "Admins can manage CRM promotions" ON public.crm_promotions;
CREATE POLICY "Admins can manage CRM promotions"
  ON public.crm_promotions FOR ALL
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.users admin_u WHERE admin_u.id = auth.uid() AND admin_u.role = 'admin')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.users admin_u WHERE admin_u.id = auth.uid() AND admin_u.role = 'admin')
  );

-- ============================================================================
-- 5. Seed Institutional Data (Idempotent)
-- ============================================================================
INSERT INTO public.webinar_events (id, title, slug, summary, speaker_name, sponsor_broker_name, scheduled_at, is_published)
VALUES 
(
  'e1000000-0000-0000-0000-000000000001',
  'Sunday Live Institutional Macro Breakdown: Liquidity Grabs & Central Bank Positioning',
  'sunday-live-macro-liquidity',
  'Weekly macroeconomic wire breakdown dissecting Fed rate cut expectations, CFTC COT positioning, and high-impact news filter deployment for prop firm survival.',
  'Lead Macro Strategist',
  'Vantage Markets (Institutional ECN Desk)',
  now() + interval '3 days',
  true
),
(
  'e2000000-0000-0000-0000-000000000002',
  'Algo Risk Engineering: Building Prop-Firm Compliant Drawdown Filters (<4.5%)',
  'algo-risk-engineering-drawdown-filters',
  'Technical workshop demonstrating how to implement volatility stop-switches, tick-slippage guards, and non-Gaussian lot-sizing formulas in MQL5 and Python.',
  'Quantitative Systems Lead',
  'IC Markets (Raw Spread Equinix LD4)',
  now() + interval '7 days',
  true
)
ON CONFLICT (slug) DO UPDATE
SET 
  summary = EXCLUDED.summary,
  sponsor_broker_name = EXCLUDED.sponsor_broker_name;

INSERT INTO public.crm_promotions (id, title, badge_text, offer_copy, cta_label, cta_url, target_segment, placement, is_active)
VALUES (
  'd1000000-0000-0000-0000-000000000001',
  'Institutional Execution Partner Sponsorship',
  'BROKER SPONSORSHIP',
  'Trade with Raw 0.0 Pip ECN Spreads, Sub-12ms LD4 Execution, and get a $0 Free Algorithmic Risk Auditor Pass.',
  'View Partner Desk',
  '/partners',
  'all',
  'top_bar',
  true
)
ON CONFLICT (id) DO NOTHING;
