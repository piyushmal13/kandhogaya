-- ============================================================================
-- IFXTRADES v2 INSTITUTIONAL CONTROL PLANE SCHEMA
-- ============================================================================
-- Fully additive migration covering the 7 core control-plane tables:
-- 1. webinar_sponsors     (Dynamic Sunday Webinar & Event Sponsors)
-- 2. execution_partners    (Vetted Tier-1 Broker Partners & Rebate Tiers)
-- 3. campaigns             (Universal Campaign & Attribution Links /go/:slug)
-- 4. leads                 (Centralized Multi-Channel Lead Intake)
-- 5. macro_news            (Autonomous Institutional Macro News Wire)
-- 6. tradebook_accounts    (Automated Tradebook & Execution Diary Passes)
-- 7. custom_bot_orders     (Bespoke White-Box Algo Engineering Orders)
-- ============================================================================

-- 1. DYNAMIC WEBINAR SPONSORS
CREATE TABLE IF NOT EXISTS public.webinar_sponsors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_name TEXT NOT NULL,
  tagline TEXT NOT NULL,
  logo_url TEXT,
  offer_badge TEXT DEFAULT 'Official Session Partner',
  cta_text TEXT DEFAULT 'Claim Partner Rebate Tier',
  cta_url TEXT NOT NULL,
  webhook_forward_url TEXT,
  is_active BOOLEAN DEFAULT false,
  session_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. DYNAMIC EXECUTION PARTNERS
CREATE TABLE IF NOT EXISTS public.execution_partners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  broker_name TEXT NOT NULL,
  regulation_tier TEXT NOT NULL,
  min_spread TEXT DEFAULT '0.0 Pips',
  avg_latency TEXT DEFAULT '<12ms',
  rebate_per_lot NUMERIC(6,2) DEFAULT 6.50,
  prop_compatible BOOLEAN DEFAULT true,
  ib_tracking_url TEXT NOT NULL,
  display_order INT DEFAULT 1,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. UNIVERSAL CAMPAIGN & ATTRIBUTION LINKS (/go/:slug)
CREATE TABLE IF NOT EXISTS public.campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  channel TEXT NOT NULL,
  partner_or_brand TEXT,
  destination_path TEXT DEFAULT '/academy',
  clicks INT DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. CENTRALIZED MULTI-SOURCE LEADS TABLE
CREATE TABLE IF NOT EXISTS public.leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT,
  email TEXT NOT NULL,
  telegram_or_phone TEXT,
  lead_type TEXT NOT NULL, -- 'webinar', 'manual_10_pass', 'auditor', 'partner_ib', 'broker_pilot', 'tradebook', 'custom_algo', 'external'
  source_channel TEXT DEFAULT 'direct',
  campaign_slug TEXT,
  sponsor_id UUID REFERENCES public.webinar_sponsors(id) ON DELETE SET NULL,
  tx_hash TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  status TEXT DEFAULT 'new', -- 'new', 'verified', 'synced_n8n'
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 5. AUTONOMOUS MACRO NEWS FEED
CREATE TABLE IF NOT EXISTS public.macro_news (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  headline TEXT NOT NULL,
  summary TEXT NOT NULL,
  category TEXT NOT NULL, -- 'gold', 'majors', 'crypto', 'high_impact', 'macro'
  sentiment TEXT DEFAULT 'neutral', -- 'bullish', 'bearish', 'neutral'
  impact_score INT DEFAULT 2, -- 1 to 3
  affected_pairs TEXT[] DEFAULT ARRAY['XAUUSD'],
  source_name TEXT DEFAULT 'IFX Macro Desk',
  published_at TIMESTAMPTZ DEFAULT now()
);

-- 6. AUTOMATED TRADEBOOK & EXECUTION DIARY PASSES
CREATE TABLE IF NOT EXISTS public.tradebook_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  email TEXT NOT NULL,
  pass_type TEXT DEFAULT 'manual_10_pass',
  tx_hash TEXT,
  status TEXT DEFAULT 'active', -- 'active', 'pending', 'expired'
  trade_stats JSONB DEFAULT '{"total_trades":0,"win_rate":0,"profit_factor":0}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 7. BESPOKE WHITE-BOX ALGO ENGINEERING ORDERS
CREATE TABLE IF NOT EXISTS public.custom_bot_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_name TEXT NOT NULL,
  client_email TEXT NOT NULL,
  platform TEXT NOT NULL, -- 'MT5', 'MT4', 'Python Bridge', 'TradingView_to_MT5'
  strategy_brief TEXT NOT NULL,
  risk_rules TEXT,
  budget_tier TEXT,
  status TEXT DEFAULT 'pending_scoping', -- 'pending_scoping', 'in_development', 'qa_auditing', 'delivered'
  estimated_timeline TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================================
-- ROW-LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE public.webinar_sponsors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.execution_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.macro_news ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tradebook_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_bot_orders ENABLE ROW LEVEL SECURITY;

-- Public Read Policies (active records visible to client frontend)
CREATE POLICY "Public read active sponsors" ON public.webinar_sponsors
  FOR SELECT TO anon, authenticated USING (is_active = true);

CREATE POLICY "Public read active partners" ON public.execution_partners
  FOR SELECT TO anon, authenticated USING (is_active = true);

CREATE POLICY "Public read active campaigns" ON public.campaigns
  FOR SELECT TO anon, authenticated USING (is_active = true);

CREATE POLICY "Public read macro news" ON public.macro_news
  FOR SELECT TO anon, authenticated USING (true);

-- Public Insert Policies for Client Submissions
CREATE POLICY "Public insert leads" ON public.leads
  FOR INSERT TO anon, authenticated WITH CHECK (true);

CREATE POLICY "Public insert custom bot orders" ON public.custom_bot_orders
  FOR INSERT TO anon, authenticated WITH CHECK (true);

CREATE POLICY "Public insert tradebook accounts" ON public.tradebook_accounts
  FOR INSERT TO anon, authenticated WITH CHECK (true);

-- ============================================================================
-- PERFORMANCE INDEXES & STORED PROCEDURES
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_macro_news_published ON public.macro_news (published_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_created ON public.leads (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_type ON public.leads (lead_type);
CREATE INDEX IF NOT EXISTS idx_campaigns_slug ON public.campaigns (slug);
CREATE INDEX IF NOT EXISTS idx_custom_bot_orders_created ON public.custom_bot_orders (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tradebook_email ON public.tradebook_accounts (email);

-- RPC Function for Atomic Campaign Click Increments
CREATE OR REPLACE FUNCTION public.increment_campaign_clicks(p_slug TEXT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.campaigns
  SET clicks = clicks + 1
  WHERE slug = p_slug;
END;
$$;

-- ============================================================================
-- SEED INITIAL EXECUTION PARTNERS
-- ============================================================================
INSERT INTO public.execution_partners (broker_name, regulation_tier, min_spread, avg_latency, rebate_per_lot, ib_tracking_url, display_order)
VALUES
  ('Vantage Institutional', 'ASIC / CIMA Regulated', '0.0 Pips', '<0.9ms', 7.00, 'https://www.ifxtrades.com/partners?broker=vantage', 1),
  ('IC Markets Raw Desk', 'ASIC / CySEC Regulated', '0.0 Pips', '<1.1ms', 6.50, 'https://www.ifxtrades.com/partners?broker=icmarkets', 2),
  ('FXTM Liquidity Prime', 'FCA / FSC Regulated', '0.1 Pips', '<1.4ms', 6.00, 'https://www.ifxtrades.com/partners?broker=fxtm', 3)
ON CONFLICT DO NOTHING;
