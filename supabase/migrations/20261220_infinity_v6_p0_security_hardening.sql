-- ============================================================================
-- IFXTrades Project Infinity V6 — P0-C Database Authorization Hardening
-- Additive, forward-compatible, and reversible.
-- Fixes:
--   1. Restricts SECURITY DEFINER RPC get_trader_quant_edge to service_role only
--      (verified: exclusively invoked server-side by JournalSyncController)
--   2. Restricts SECURITY DEFINER RPC redeem_crm_coupon to service_role only
--      (verified: exclusively invoked server-side by SubscriptionController)
--   3. Prevents authenticated clients from self-escalating public.users.role
--      via either INSERT or UPDATE
--
-- Rollback (requires owner approval):
--   DROP TRIGGER IF EXISTS trg_prevent_client_role_escalation ON public.users;
--   DROP FUNCTION IF EXISTS public.prevent_client_role_escalation();
--   GRANT EXECUTE ON FUNCTION public.get_trader_quant_edge(UUID, INT) TO authenticated;
--   GRANT EXECUTE ON FUNCTION public.redeem_crm_coupon(TEXT, TEXT, TEXT, TEXT, UUID, UUID, BOOLEAN) TO anon, authenticated;
-- ============================================================================

-- 1. Lock down get_trader_quant_edge to server-side service_role only (least privilege)
DO $$
BEGIN
  IF to_regprocedure('public.get_trader_quant_edge(uuid, integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.get_trader_quant_edge(UUID, INT) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.get_trader_quant_edge(UUID, INT) TO service_role;
  END IF;
END $$;

-- 2. Lock down redeem_crm_coupon to server-side service_role only
DO $$
BEGIN
  IF to_regprocedure('public.redeem_crm_coupon(text, text, text, text, uuid, uuid, boolean)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.redeem_crm_coupon(TEXT, TEXT, TEXT, TEXT, UUID, UUID, BOOLEAN) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.redeem_crm_coupon(TEXT, TEXT, TEXT, TEXT, UUID, UUID, BOOLEAN) TO service_role;
  END IF;
END $$;

-- 3. Prevent authenticated PostgREST clients from assigning or mutating public.users.role
CREATE OR REPLACE FUNCTION public.prevent_client_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.role() = 'authenticated' THEN
    IF TG_OP = 'INSERT' AND NEW.role IS NOT NULL AND NEW.role <> 'user' THEN
      RAISE EXCEPTION 'Access Denied: Role assignment requires server administration';
    END IF;
    IF TG_OP = 'UPDATE' AND NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Access Denied: Role changes require server administration';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_client_role_escalation() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF to_regclass('public.users') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_prevent_client_role_escalation ON public.users;
    CREATE TRIGGER trg_prevent_client_role_escalation
      BEFORE INSERT OR UPDATE ON public.users
      FOR EACH ROW
      EXECUTE FUNCTION public.prevent_client_role_escalation();
  END IF;
END $$;
