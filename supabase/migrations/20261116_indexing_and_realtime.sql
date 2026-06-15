-- ====================================================================
-- IFX TRADES — V2.0 DATABASE INDEXING & REALTIME REPLICATION MASTER
-- GOAL: Sub-10ms query times on core tables and instant replication sync.
-- ====================================================================

-- 1. Create B-Tree indices for high-density queries
CREATE INDEX IF NOT EXISTS idx_users_role ON public.users(role);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON public.users(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_leads_stage ON public.leads(stage);
CREATE INDEX IF NOT EXISTS idx_leads_source ON public.leads(source);

CREATE INDEX IF NOT EXISTS idx_manual_payment_receipts_status ON public.manual_payment_receipts(status);
CREATE INDEX IF NOT EXISTS idx_reviews_status ON public.reviews(status);
CREATE INDEX IF NOT EXISTS idx_commissions_status ON public.commissions(status);

-- 2. Configure tables for Supabase Realtime Replication publication
-- Check if publication exists, then add tables to it.
-- Standard supabase_realtime publication setup.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.leads;
    alter publication supabase_realtime add table public.sales_tracking;
    alter publication supabase_realtime add table public.users;
    alter publication supabase_realtime add table public.manual_payment_receipts;
    alter publication supabase_realtime add table public.reviews;
    alter publication supabase_realtime add table public.system_logs;
  end if;
exception
  when others then
    raise notice 'Realtime publication alignment encountered an exception: %', SQLERRM;
end $$;
