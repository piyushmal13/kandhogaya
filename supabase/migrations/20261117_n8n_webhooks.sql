-- ====================================================================
-- IFX TRADES — N8N ZERO-TOUCH WORKFLOW TRIGGERS
-- SCHEMA: private, public
-- TARGETS: public.leads, public.manual_payment_receipts, public.reviews
-- ====================================================================

CREATE SCHEMA IF NOT EXISTS private;

-- 1. Leads trigger function
CREATE OR REPLACE FUNCTION private.trg_leads_after_insert_or_update()
RETURNS trigger AS $$
DECLARE
  has_pg_net boolean;
BEGIN
  SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_net') INTO has_pg_net;
  IF has_pg_net THEN
    PERFORM net.http_post(
      url := 'http://localhost:5678/webhook/ifx-leads-webhook',
      body := json_build_object(
        'type', TG_OP,
        'table', 'leads',
        'record', row_to_json(NEW)
      )::text,
      headers := '{"Content-Type": "application/json"}'::jsonb
    );
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Prevent database write blockages if webhook target is offline
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS trg_leads_n8n_sync ON public.leads;
CREATE TRIGGER trg_leads_n8n_sync
AFTER INSERT OR UPDATE ON public.leads
FOR EACH ROW
EXECUTE PROCEDURE private.trg_leads_after_insert_or_update();


-- 2. Manual Payment Receipts trigger function
CREATE OR REPLACE FUNCTION private.trg_manual_payment_receipts_after_change()
RETURNS trigger AS $$
DECLARE
  has_pg_net boolean;
BEGIN
  SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_net') INTO has_pg_net;
  IF has_pg_net THEN
    PERFORM net.http_post(
      url := 'http://localhost:5678/webhook/ifx-payment-receipt-webhook',
      body := json_build_object(
        'type', TG_OP,
        'table', 'manual_payment_receipts',
        'record', row_to_json(NEW),
        'old_record', CASE WHEN TG_OP = 'UPDATE' THEN row_to_json(OLD) ELSE NULL END
      )::text,
      headers := '{"Content-Type": "application/json"}'::jsonb
    );
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS trg_payment_receipts_n8n_sync ON public.manual_payment_receipts;
CREATE TRIGGER trg_payment_receipts_n8n_sync
AFTER INSERT OR UPDATE OF status ON public.manual_payment_receipts
FOR EACH ROW
EXECUTE PROCEDURE private.trg_manual_payment_receipts_after_change();


-- 3. Reviews trigger function
CREATE OR REPLACE FUNCTION private.trg_reviews_after_insert()
RETURNS trigger AS $$
DECLARE
  has_pg_net boolean;
BEGIN
  SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_net') INTO has_pg_net;
  IF has_pg_net THEN
    PERFORM net.http_post(
      url := 'http://localhost:5678/webhook/ifx-review-webhook',
      body := json_build_object(
        'type', TG_OP,
        'table', 'reviews',
        'record', row_to_json(NEW)
      )::text,
      headers := '{"Content-Type": "application/json"}'::jsonb
    );
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS trg_reviews_n8n_sync ON public.reviews;
CREATE TRIGGER trg_reviews_n8n_sync
AFTER INSERT ON public.reviews
FOR EACH ROW
EXECUTE PROCEDURE private.trg_reviews_after_insert();
