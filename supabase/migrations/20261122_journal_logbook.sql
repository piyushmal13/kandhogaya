-- Private per-user session journal. Apply via the Supabase release checklist.
CREATE TABLE IF NOT EXISTS public.journal_logbook (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entry_date DATE NOT NULL,
  session_name TEXT NOT NULL DEFAULT 'General'
    CHECK (char_length(trim(session_name)) BETWEEN 1 AND 64),
  session_notes TEXT NOT NULL DEFAULT '',
  psychological_tags TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  pre_market_review TEXT NOT NULL DEFAULT '',
  post_market_review TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT journal_logbook_user_date_session_unique
    UNIQUE (user_id, entry_date, session_name)
);

CREATE INDEX IF NOT EXISTS idx_journal_logbook_user_date
  ON public.journal_logbook (user_id, entry_date DESC, session_name);

ALTER TABLE public.journal_logbook ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own journal logbook" ON public.journal_logbook;
CREATE POLICY "Users read own journal logbook"
  ON public.journal_logbook FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users create own journal logbook" ON public.journal_logbook;
CREATE POLICY "Users create own journal logbook"
  ON public.journal_logbook FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own journal logbook" ON public.journal_logbook;
CREATE POLICY "Users update own journal logbook"
  ON public.journal_logbook FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users delete own journal logbook" ON public.journal_logbook;
CREATE POLICY "Users delete own journal logbook"
  ON public.journal_logbook FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.journal_logbook TO authenticated;
REVOKE ALL ON public.journal_logbook FROM anon;
