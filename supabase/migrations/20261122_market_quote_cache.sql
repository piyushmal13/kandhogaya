-- Shared Twelve Data refresh quota and authentic quote snapshots.
-- Service-role only writes; public/authenticated clients may read published snapshots.
CREATE TABLE IF NOT EXISTS public.market_quote_cache (
  symbol TEXT PRIMARY KEY CHECK (char_length(symbol) BETWEEN 3 AND 16),
  price NUMERIC(24,10) NOT NULL CHECK (price > 0),
  change_24h_pct NUMERIC(14,6),
  quote_timestamp TIMESTAMPTZ NOT NULL,
  delay_seconds INTEGER NOT NULL DEFAULT 0 CHECK (delay_seconds >= 0),
  source TEXT NOT NULL DEFAULT 'Twelve Data',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.market_quote_cache ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can read shared market quotes" ON public.market_quote_cache;
CREATE POLICY "Public can read shared market quotes"
  ON public.market_quote_cache FOR SELECT TO anon, authenticated USING (true);
GRANT SELECT ON public.market_quote_cache TO anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.market_quote_cache FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.market_quote_cache TO service_role;

CREATE TABLE IF NOT EXISTS public.market_quote_refresh_lock (
  singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton = TRUE),
  last_refresh_at TIMESTAMPTZ NOT NULL DEFAULT 'epoch'
);
INSERT INTO public.market_quote_refresh_lock (singleton, last_refresh_at)
VALUES (TRUE, 'epoch')
ON CONFLICT (singleton) DO NOTHING;
ALTER TABLE public.market_quote_refresh_lock ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.market_quote_refresh_lock FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.market_quote_refresh_lock TO service_role;

CREATE OR REPLACE FUNCTION public.ifx_claim_market_quote_refresh(p_interval_seconds INTEGER)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  changed_rows INTEGER := 0;
BEGIN
  UPDATE public.market_quote_refresh_lock
     SET last_refresh_at = clock_timestamp()
   WHERE singleton = TRUE
     AND last_refresh_at <= clock_timestamp() - make_interval(secs => GREATEST(COALESCE(p_interval_seconds, 900), 900));
  GET DIAGNOSTICS changed_rows = ROW_COUNT;
  RETURN changed_rows > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.ifx_claim_market_quote_refresh(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ifx_claim_market_quote_refresh(INTEGER) TO service_role;
