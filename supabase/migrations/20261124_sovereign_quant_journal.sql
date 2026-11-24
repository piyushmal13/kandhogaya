-- Migration: 20261124_sovereign_quant_journal.sql
-- IFX Sovereign Quant Journal: Precision Execution Forensics & Behavioral Edge Engine

-- 1. Extend journal_trades with numeric(18,6) precision telemetry
ALTER TABLE public.journal_trades
  ADD COLUMN IF NOT EXISTS mae_pips NUMERIC(18,6),
  ADD COLUMN IF NOT EXISTS mfe_pips NUMERIC(18,6),
  ADD COLUMN IF NOT EXISTS entry_slippage_pips NUMERIC(18,6) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS exit_slippage_pips NUMERIC(18,6) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS spread_at_entry NUMERIC(18,6) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS execution_latency_ms NUMERIC(18,6) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS capture_efficiency_ratio NUMERIC(18,6),
  ADD COLUMN IF NOT EXISTS session_window TEXT CHECK (session_window IN ('ASIA_RANGE', 'LONDON_OPEN', 'NY_OVERLAP', 'LONDON_CLOSE', 'OFF_SESSION')),
  ADD COLUMN IF NOT EXISTS volatility_regime TEXT CHECK (volatility_regime IN ('ATR_COMPRESSION', 'TREND_EXPANSION', 'NEWS_SHOCK', 'NORMAL')),
  ADD COLUMN IF NOT EXISTS tilt_score NUMERIC(5,2) DEFAULT 0 CHECK (tilt_score >= 0 AND tilt_score <= 100),
  ADD COLUMN IF NOT EXISTS rule_adherence_flags JSONB DEFAULT '{"no_sl_violation": false, "revenge_sizing": false, "early_exit": false, "off_session": false}'::JSONB,
  ADD COLUMN IF NOT EXISTS verification_hash TEXT,
  ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT false;

-- Create index on verification_hash
CREATE INDEX IF NOT EXISTS idx_journal_trades_verification_hash
  ON public.journal_trades (verification_hash)
  WHERE verification_hash IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_journal_trades_session_volatility
  ON public.journal_trades (user_id, session_window, volatility_regime);

-- 2. Create Public Cryptographic Track-Record Table for viral share cards
CREATE TABLE IF NOT EXISTS public.journal_verified_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id UUID REFERENCES public.journal_accounts(id) ON DELETE SET NULL,
  verification_hash TEXT NOT NULL UNIQUE,
  trader_alias TEXT NOT NULL DEFAULT 'Institutional Desk Operator',
  display_balance_masked BOOLEAN NOT NULL DEFAULT true,
  sample_size_trades INT NOT NULL,
  win_rate_pct NUMERIC(6,2) NOT NULL,
  profit_factor NUMERIC(8,4) NOT NULL,
  net_expectancy_pips NUMERIC(12,4) NOT NULL,
  max_drawdown_pct NUMERIC(6,2) NOT NULL,
  sortino_ratio NUMERIC(8,4) NOT NULL,
  cost_of_tilt_saved NUMERIC(18,2) NOT NULL DEFAULT 0,
  equity_curve JSONB NOT NULL DEFAULT '[]'::JSONB,
  session_matrix JSONB NOT NULL DEFAULT '{}'::JSONB,
  is_revoked BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_journal_verified_records_hash
  ON public.journal_verified_records (verification_hash)
  WHERE is_revoked = false;

ALTER TABLE public.journal_verified_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view active verified records" ON public.journal_verified_records;
CREATE POLICY "Public can view active verified records"
  ON public.journal_verified_records FOR SELECT
  TO anon, authenticated
  USING (is_revoked = false);

DROP POLICY IF EXISTS "Users manage own verified records" ON public.journal_verified_records;
CREATE POLICY "Users manage own verified records"
  ON public.journal_verified_records FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

GRANT SELECT ON public.journal_verified_records TO anon, authenticated;
GRANT ALL ON public.journal_verified_records TO authenticated;

-- 3. Institutional Quant RPC: get_trader_quant_edge
CREATE OR REPLACE FUNCTION public.get_trader_quant_edge(
  p_user_id UUID,
  p_days INT DEFAULT 90
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_result JSONB;
  v_cutoff TIMESTAMPTZ := now() - (p_days || ' days')::INTERVAL;
BEGIN
  -- Strict security guard: only allow users to fetch their own quant edge or service_role
  IF auth.uid() IS NOT NULL AND auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'Access Denied: Cannot query quant edge of another trader';
  END IF;

  WITH filtered_trades AS (
    SELECT
      id,
      symbol,
      direction,
      lots,
      open_time,
      close_time,
      open_price,
      close_price,
      stop_loss,
      take_profit,
      pnl,
      COALESCE(pips, 0) AS pips,
      COALESCE(mae_pips, 0) AS mae_pips,
      COALESCE(mfe_pips, 0) AS mfe_pips,
      COALESCE(capture_efficiency_ratio, 0) AS capture_efficiency,
      COALESCE(session_window, 'OFF_SESSION') AS session_window,
      COALESCE(volatility_regime, 'NORMAL') AS volatility_regime,
      COALESCE(tilt_score, 0) AS tilt_score,
      rule_adherence_flags
    FROM public.journal_trades
    WHERE user_id = p_user_id
      AND close_time >= v_cutoff
  ),
  overall_stats AS (
    SELECT
      COUNT(*)::INT AS total_trades,
      COUNT(CASE WHEN pnl > 0 THEN 1 END)::INT AS winning_trades,
      COUNT(CASE WHEN pnl < 0 THEN 1 END)::INT AS losing_trades,
      COUNT(CASE WHEN pnl = 0 THEN 1 END)::INT AS breakeven_trades,
      COALESCE(SUM(pnl), 0)::NUMERIC(18,2) AS total_pnl,
      COALESCE(SUM(pips), 0)::NUMERIC(18,2) AS total_pips,
      COALESCE(SUM(CASE WHEN pnl > 0 THEN pnl ELSE 0 END), 0)::NUMERIC(18,2) AS gross_profit,
      COALESCE(ABS(SUM(CASE WHEN pnl < 0 THEN pnl ELSE 0 END)), 0)::NUMERIC(18,2) AS gross_loss,
      COALESCE(AVG(CASE WHEN pnl > 0 THEN pnl END), 0)::NUMERIC(18,2) AS avg_win,
      COALESCE(ABS(AVG(CASE WHEN pnl < 0 THEN pnl END)), 0)::NUMERIC(18,2) AS avg_loss,
      COALESCE(AVG(CASE WHEN pnl > 0 THEN mae_pips END), 0)::NUMERIC(14,2) AS avg_win_mae,
      COALESCE(AVG(CASE WHEN pnl > 0 THEN mfe_pips END), 0)::NUMERIC(14,2) AS avg_win_mfe,
      COALESCE(AVG(CASE WHEN pnl < 0 THEN mae_pips END), 0)::NUMERIC(14,2) AS avg_loss_mae,
      COALESCE(AVG(CASE WHEN pnl < 0 THEN mfe_pips END), 0)::NUMERIC(14,2) AS avg_loss_mfe,
      -- Exact Cost of Tilt: Money lost where No SL was violated, revenge sizing occurred, or high tilt
      COALESCE(ABS(SUM(
        CASE
          WHEN pnl < 0 AND (
            (rule_adherence_flags->>'no_sl_violation')::BOOLEAN = true OR
            (rule_adherence_flags->>'revenge_sizing')::BOOLEAN = true OR
            tilt_score >= 50
          ) THEN pnl
          ELSE 0
        END
      )), 0)::NUMERIC(18,2) AS cost_of_tilt_usd,
      COUNT(CASE
        WHEN (rule_adherence_flags->>'no_sl_violation')::BOOLEAN = true OR
             (rule_adherence_flags->>'revenge_sizing')::BOOLEAN = true OR
             tilt_score >= 50
        THEN 1
      END)::INT AS tilt_trade_count
    FROM filtered_trades
  ),
  session_breakdown AS (
    SELECT
      session_window,
      COUNT(*)::INT AS trades,
      COUNT(CASE WHEN pnl > 0 THEN 1 END)::INT AS wins,
      COALESCE(ROUND((COUNT(CASE WHEN pnl > 0 THEN 1 END)::NUMERIC / NULLIF(COUNT(*), 0) * 100), 2), 0) AS win_rate_pct,
      COALESCE(SUM(pnl), 0)::NUMERIC(18,2) AS pnl,
      COALESCE(SUM(pips), 0)::NUMERIC(18,2) AS pips,
      COALESCE(ROUND(AVG(pips), 2), 0)::NUMERIC(14,2) AS expectancy_pips
    FROM filtered_trades
    GROUP BY session_window
  )
  SELECT jsonb_build_object(
    'summary', (
      SELECT jsonb_build_object(
        'total_trades', s.total_trades,
        'winning_trades', s.winning_trades,
        'losing_trades', s.losing_trades,
        'breakeven_trades', s.breakeven_trades,
        'win_rate_pct', CASE WHEN s.total_trades > 0 THEN ROUND((s.winning_trades::NUMERIC / s.total_trades * 100), 2) ELSE 0 END,
        'total_pnl', s.total_pnl,
        'total_pips', s.total_pips,
        'gross_profit', s.gross_profit,
        'gross_loss', s.gross_loss,
        'profit_factor', CASE WHEN s.gross_loss > 0 THEN ROUND((s.gross_profit / s.gross_loss), 3) ELSE s.gross_profit END,
        'net_expectancy_usd', CASE
          WHEN s.total_trades > 0 THEN
            ROUND((((s.winning_trades::NUMERIC / s.total_trades) * s.avg_win) - ((s.losing_trades::NUMERIC / s.total_trades) * s.avg_loss)), 2)
          ELSE 0
        END,
        'risk_reward_ratio', CASE WHEN s.avg_loss > 0 THEN ROUND((s.avg_win / s.avg_loss), 2) ELSE s.avg_win END,
        'cost_of_tilt_usd', s.cost_of_tilt_usd,
        'tilt_trade_count', s.tilt_trade_count,
        'avg_win_mae_pips', s.avg_win_mae,
        'avg_win_mfe_pips', s.avg_win_mfe,
        'avg_loss_mae_pips', s.avg_loss_mae,
        'avg_loss_mfe_pips', s.avg_loss_mfe
      )
      FROM overall_stats s
    ),
    'sessions', COALESCE((
      SELECT jsonb_object_agg(
        session_window,
        jsonb_build_object(
          'trades', trades,
          'wins', wins,
          'win_rate_pct', win_rate_pct,
          'pnl', pnl,
          'pips', pips,
          'expectancy_pips', expectancy_pips
        )
      )
      FROM session_breakdown
    ), '{}'::JSONB)
  ) INTO v_result;

  RETURN v_result;
END;
$$;
