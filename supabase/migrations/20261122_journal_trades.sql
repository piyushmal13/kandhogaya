-- Trading journal persistence with strict per-user row-level isolation.
-- Safe to re-apply: tables, indexes, policies and grants are guarded/idempotent.

CREATE TABLE IF NOT EXISTS public.journal_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_name TEXT NOT NULL DEFAULT 'Primary Account',
  broker_name TEXT,
  account_type TEXT NOT NULL DEFAULT 'personal'
    CHECK (account_type IN ('personal', 'prop_firm_eval', 'prop_firm_funded', 'demo')),
  currency TEXT NOT NULL DEFAULT 'USD' CHECK (currency ~ '^[A-Z]{3}$'),
  starting_balance NUMERIC(14,2) NOT NULL DEFAULT 10000.00 CHECK (starting_balance >= 0),
  current_balance NUMERIC(14,2) NOT NULL DEFAULT 10000.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_journal_accounts_user_created
  ON public.journal_accounts (user_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_journal_accounts_primary_per_user
  ON public.journal_accounts (user_id) WHERE account_name = 'Primary Account';

ALTER TABLE public.journal_accounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own journal accounts" ON public.journal_accounts;
CREATE POLICY "Users read own journal accounts"
  ON public.journal_accounts FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users create own journal accounts" ON public.journal_accounts;
CREATE POLICY "Users create own journal accounts"
  ON public.journal_accounts FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own journal accounts" ON public.journal_accounts;
CREATE POLICY "Users update own journal accounts"
  ON public.journal_accounts FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users delete own journal accounts" ON public.journal_accounts;
CREATE POLICY "Users delete own journal accounts"
  ON public.journal_accounts FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.journal_accounts TO authenticated;
REVOKE ALL ON public.journal_accounts FROM anon;

CREATE TABLE IF NOT EXISTS public.journal_trades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.journal_accounts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  ticket_number TEXT,
  symbol TEXT NOT NULL CHECK (char_length(trim(symbol)) BETWEEN 1 AND 32),
  direction TEXT NOT NULL CHECK (direction IN ('BUY', 'SELL')),
  lots NUMERIC(12,4) NOT NULL CHECK (lots > 0),
  open_time TIMESTAMPTZ NOT NULL,
  close_time TIMESTAMPTZ NOT NULL,
  open_price NUMERIC(20,10) NOT NULL CHECK (open_price > 0),
  close_price NUMERIC(20,10) NOT NULL CHECK (close_price > 0),
  stop_loss NUMERIC(20,10),
  take_profit NUMERIC(20,10),
  pnl NUMERIC(18,6) NOT NULL,
  pips NUMERIC(14,4),
  commission NUMERIC(18,6) NOT NULL DEFAULT 0,
  swap NUMERIC(18,6) NOT NULL DEFAULT 0,
  account_currency TEXT NOT NULL DEFAULT 'USD' CHECK (account_currency ~ '^[A-Z]{3}$'),
  setup_tag TEXT,
  notes TEXT,
  screenshot_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT journal_trade_close_after_open CHECK (close_time >= open_time)
);

CREATE INDEX IF NOT EXISTS idx_journal_trades_user_close
  ON public.journal_trades (user_id, close_time, id);
CREATE INDEX IF NOT EXISTS idx_journal_trades_account_close
  ON public.journal_trades (account_id, close_time, id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_journal_trades_ticket_unique
  ON public.journal_trades (user_id, account_id, ticket_number)
;

ALTER TABLE public.journal_trades ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own journal trades" ON public.journal_trades;
CREATE POLICY "Users read own journal trades"
  ON public.journal_trades FOR SELECT TO authenticated
  USING (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.journal_accounts a
      WHERE a.id = journal_trades.account_id AND a.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users create own journal trades" ON public.journal_trades;
CREATE POLICY "Users create own journal trades"
  ON public.journal_trades FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.journal_accounts a
      WHERE a.id = journal_trades.account_id AND a.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users update own journal trades" ON public.journal_trades;
CREATE POLICY "Users update own journal trades"
  ON public.journal_trades FOR UPDATE TO authenticated
  USING (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.journal_accounts a
      WHERE a.id = journal_trades.account_id AND a.user_id = auth.uid()
    )
  )
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.journal_accounts a
      WHERE a.id = journal_trades.account_id AND a.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users delete own journal trades" ON public.journal_trades;
CREATE POLICY "Users delete own journal trades"
  ON public.journal_trades FOR DELETE TO authenticated
  USING (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.journal_accounts a
      WHERE a.id = journal_trades.account_id AND a.user_id = auth.uid()
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.journal_trades TO authenticated;
REVOKE ALL ON public.journal_trades FROM anon;
