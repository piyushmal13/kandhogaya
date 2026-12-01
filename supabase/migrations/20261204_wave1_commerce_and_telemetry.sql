-- Migration: 20261204_wave1_commerce_and_telemetry.sql
-- Wave 1 Foundation: Crypto-First Atomic Commerce & Full-Funnel IP/Geo Telemetry

-- ── 1. Atomic Coupons & Redemptions ──────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.crm_coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  discount_pct INTEGER NOT NULL CHECK (discount_pct >= 1 AND discount_pct <= 100),
  max_uses INTEGER NOT NULL DEFAULT 100 CHECK (max_uses >= 0),
  used_count INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  active BOOLEAN NOT NULL DEFAULT true,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.crm_coupon_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id UUID REFERENCES public.crm_coupons(id) ON DELETE SET NULL,
  coupon_code TEXT NOT NULL,
  email TEXT NOT NULL,
  email_normalized TEXT GENERATED ALWAYS AS (lower(trim(email))) STORED,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  person_id UUID REFERENCES public.crm_persons(id) ON DELETE SET NULL,
  source TEXT NOT NULL DEFAULT 'coupon',
  order_id TEXT,
  discount_pct INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_crm_coupon_redemptions_code_email
  ON public.crm_coupon_redemptions (coupon_code, email_normalized);

INSERT INTO public.crm_coupons (code, discount_pct, max_uses, used_count, active, expires_at)
VALUES ('LAUNCH20', 20, 500, 0, true, NULL)
ON CONFLICT (code) DO NOTHING;

ALTER TABLE public.crm_coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_coupon_redemptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access crm_coupons" ON public.crm_coupons;
CREATE POLICY "Service role full access crm_coupons" ON public.crm_coupons
  FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access crm_coupon_redemptions" ON public.crm_coupon_redemptions;
CREATE POLICY "Service role full access crm_coupon_redemptions" ON public.crm_coupon_redemptions
  FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.redeem_crm_coupon(
  p_code TEXT,
  p_email TEXT,
  p_source TEXT DEFAULT 'coupon',
  p_order_id TEXT DEFAULT NULL,
  p_user_id UUID DEFAULT NULL,
  p_person_id UUID DEFAULT NULL,
  p_require_full_discount BOOLEAN DEFAULT true
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_clean_code TEXT := upper(regexp_replace(trim(coalesce(p_code, '')), '[^A-Za-z0-9_-]', '', 'g'));
  v_clean_email TEXT := lower(trim(coalesce(p_email, '')));
  v_coupon public.crm_coupons%ROWTYPE;
BEGIN
  IF v_clean_code = '' OR position('@' IN v_clean_email) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Valid email and coupon code are required.', 'status', 400);
  END IF;

  SELECT * INTO v_coupon FROM public.crm_coupons WHERE upper(code) = v_clean_code FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Invalid coupon code.', 'status', 404);
  END IF;

  IF NOT v_coupon.active THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Coupon is inactive.', 'status', 404);
  END IF;

  IF v_coupon.expires_at IS NOT NULL AND v_coupon.expires_at <= NOW() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Coupon has expired.', 'status', 404);
  END IF;

  IF v_coupon.max_uses > 0 AND v_coupon.used_count >= v_coupon.max_uses THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Coupon redemption limit exhausted.', 'status', 409);
  END IF;

  IF p_require_full_discount AND v_coupon.discount_pct < 100 THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', format('Coupon %s gives %s%% off at crypto checkout.', v_coupon.code, v_coupon.discount_pct),
      'discount_pct', v_coupon.discount_pct,
      'status', 400
    );
  END IF;

  UPDATE public.crm_coupons
  SET used_count = used_count + 1,
      updated_at = NOW()
  WHERE id = v_coupon.id
    AND (max_uses = 0 OR used_count < max_uses);

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Coupon redemption limit exhausted.', 'status', 409);
  END IF;

  INSERT INTO public.crm_coupon_redemptions (
    coupon_id, coupon_code, email, user_id, person_id, source, order_id, discount_pct
  ) VALUES (
    v_coupon.id, v_coupon.code, v_clean_email, p_user_id, p_person_id, coalesce(p_source, 'coupon'), p_order_id, v_coupon.discount_pct
  );

  RETURN jsonb_build_object(
    'ok', true,
    'code', v_coupon.code,
    'discount_pct', v_coupon.discount_pct,
    'used_count', v_coupon.used_count + 1,
    'max_uses', v_coupon.max_uses
  );
END;
$$;

-- ── 2. Normalized Entitlements, Subscriptions & Crypto Checkouts ────────────

ALTER TABLE IF EXISTS public.user_entitlements
  ALTER COLUMN user_id DROP NOT NULL;

ALTER TABLE IF EXISTS public.user_entitlements
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'crypto',
  ADD COLUMN IF NOT EXISTS tx_hash TEXT,
  ADD COLUMN IF NOT EXISTS network TEXT,
  ADD COLUMN IF NOT EXISTS coupon_code TEXT,
  ADD COLUMN IF NOT EXISTS nowpayments_payment_id TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_user_entitlements_email_active
  ON public.user_entitlements (lower(email), active, expires_at);

CREATE INDEX IF NOT EXISTS idx_user_entitlements_nowpayments_id
  ON public.user_entitlements (nowpayments_payment_id)
  WHERE nowpayments_payment_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.journal_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  plan TEXT NOT NULL DEFAULT 'tradebook_10_monthly',
  source TEXT NOT NULL DEFAULT 'crypto',
  coupon_code TEXT,
  tx_hash TEXT,
  nowpayments_payment_id TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'revoked')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_journal_subscriptions_status_exp
  ON public.journal_subscriptions (status, expires_at);

ALTER TABLE public.journal_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role manage journal_subscriptions" ON public.journal_subscriptions;
CREATE POLICY "Service role manage journal_subscriptions" ON public.journal_subscriptions
  FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Users read own journal_subscriptions" ON public.journal_subscriptions;
CREATE POLICY "Users read own journal_subscriptions" ON public.journal_subscriptions
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE TABLE IF NOT EXISTS public.crypto_checkouts (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  email TEXT,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  person_id UUID REFERENCES public.crm_persons(id) ON DELETE SET NULL,
  provider TEXT NOT NULL DEFAULT 'onchain_rpc',
  network TEXT NOT NULL,
  asset TEXT NOT NULL,
  wallet_address TEXT NOT NULL DEFAULT '',
  amount_usd NUMERIC(12,2) NOT NULL DEFAULT 10.00,
  tx_hash TEXT,
  nowpayments_payment_id TEXT,
  order_id TEXT,
  coupon_code TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  verified_on_chain BOOLEAN NOT NULL DEFAULT false,
  ip_address TEXT,
  ip_hash TEXT,
  geo_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  raw_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_crypto_checkouts_email ON public.crypto_checkouts (lower(email));
CREATE INDEX IF NOT EXISTS idx_crypto_checkouts_tx_hash ON public.crypto_checkouts (tx_hash) WHERE tx_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_crypto_checkouts_np_id ON public.crypto_checkouts (nowpayments_payment_id) WHERE nowpayments_payment_id IS NOT NULL;

ALTER TABLE public.crypto_checkouts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access crypto_checkouts" ON public.crypto_checkouts;
CREATE POLICY "Service role full access crypto_checkouts" ON public.crypto_checkouts
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- ── 3. Full-Funnel IP/Geo Clickstream Telemetry (90-Day Retention) ───────────

CREATE TABLE IF NOT EXISTS public.telemetry_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_id TEXT NOT NULL,
  session_id TEXT,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  person_id UUID REFERENCES public.crm_persons(id) ON DELETE SET NULL,
  email TEXT,
  email_normalized TEXT GENERATED ALWAYS AS (NULLIF(lower(trim(email)), '')) STORED,
  event_type TEXT NOT NULL,
  path TEXT,
  referrer TEXT,
  cta_label TEXT,
  dwell_ms INTEGER,
  ip_address TEXT,
  ip_hash TEXT,
  country TEXT,
  region TEXT,
  city TEXT,
  latitude TEXT,
  longitude TEXT,
  timezone TEXT,
  user_agent TEXT,
  device_type TEXT,
  browser TEXT,
  os TEXT,
  utm_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '90 days')
);

CREATE INDEX IF NOT EXISTS idx_telemetry_events_visitor ON public.telemetry_events (visitor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_telemetry_events_person ON public.telemetry_events (person_id, created_at DESC) WHERE person_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_telemetry_events_email ON public.telemetry_events (email_normalized, created_at DESC) WHERE email_normalized IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_telemetry_events_user ON public.telemetry_events (user_id, created_at DESC) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_telemetry_events_expires ON public.telemetry_events (expires_at);

ALTER TABLE public.telemetry_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role manage telemetry_events" ON public.telemetry_events;
CREATE POLICY "Service role manage telemetry_events" ON public.telemetry_events
  FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.prune_expired_telemetry_events(p_retention_days INT DEFAULT 90)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_deleted INT := 0;
BEGIN
  DELETE FROM public.telemetry_events
  WHERE expires_at <= NOW()
     OR created_at < (NOW() - (greatest(1, p_retention_days) || ' days')::INTERVAL);
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

-- Extend CRM intake & persons with latest IP/Geo/Device forensic snapshot
ALTER TABLE IF EXISTS public.crm_intake
  ADD COLUMN IF NOT EXISTS visitor_id TEXT,
  ADD COLUMN IF NOT EXISTS session_id TEXT,
  ADD COLUMN IF NOT EXISTS last_ip TEXT,
  ADD COLUMN IF NOT EXISTS last_ip_hash TEXT,
  ADD COLUMN IF NOT EXISTS last_country TEXT,
  ADD COLUMN IF NOT EXISTS last_region TEXT,
  ADD COLUMN IF NOT EXISTS last_city TEXT,
  ADD COLUMN IF NOT EXISTS last_user_agent TEXT,
  ADD COLUMN IF NOT EXISTS last_seen_path TEXT;

ALTER TABLE IF EXISTS public.crm_persons
  ADD COLUMN IF NOT EXISTS visitor_id TEXT,
  ADD COLUMN IF NOT EXISTS last_ip TEXT,
  ADD COLUMN IF NOT EXISTS last_ip_hash TEXT,
  ADD COLUMN IF NOT EXISTS last_country TEXT,
  ADD COLUMN IF NOT EXISTS last_region TEXT,
  ADD COLUMN IF NOT EXISTS last_city TEXT,
  ADD COLUMN IF NOT EXISTS last_user_agent TEXT,
  ADD COLUMN IF NOT EXISTS last_seen_path TEXT;
