-- IFXTrades webinar catalogue consolidation.
-- The public site already reads webinar_events. Extend that canonical CRM table
-- for the existing event artwork, speaker, sponsor and paid-session fields.
-- Preserve legacy records for audit; only retire rows explicitly seeded as demos.

ALTER TABLE public.webinar_events
  ADD COLUMN IF NOT EXISTS speaker_role TEXT,
  ADD COLUMN IF NOT EXISTS speaker_image_url TEXT,
  ADD COLUMN IF NOT EXISTS cover_image_url TEXT,
  ADD COLUMN IF NOT EXISTS duration_minutes INTEGER,
  ADD COLUMN IF NOT EXISTS event_status TEXT NOT NULL DEFAULT 'upcoming',
  ADD COLUMN IF NOT EXISTS price_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'USD',
  ADD COLUMN IF NOT EXISTS is_paid BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS capacity INTEGER,
  ADD COLUMN IF NOT EXISTS recording_url TEXT,
  ADD COLUMN IF NOT EXISTS co_brand_name TEXT,
  ADD COLUMN IF NOT EXISTS co_brand_logo_url TEXT,
  ADD COLUMN IF NOT EXISTS co_brand_banner_url TEXT,
  ADD COLUMN IF NOT EXISTS about_content TEXT,
  ADD COLUMN IF NOT EXISTS agenda JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS learning_points JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS registration_open BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.webinar_events
  ALTER COLUMN speaker_name DROP NOT NULL,
  ALTER COLUMN sponsor_broker_name DROP NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.webinar_events'::regclass
      AND conname = 'webinar_events_price_nonnegative'
  ) THEN
    ALTER TABLE public.webinar_events
      ADD CONSTRAINT webinar_events_price_nonnegative CHECK (price_amount >= 0);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.webinar_events'::regclass
      AND conname = 'webinar_events_duration_positive'
  ) THEN
    ALTER TABLE public.webinar_events
      ADD CONSTRAINT webinar_events_duration_positive CHECK (duration_minutes IS NULL OR duration_minutes > 0);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_webinar_events_published_schedule
  ON public.webinar_events (is_published, scheduled_at, sort_order);

-- Explicitly unpublish the sample records inserted by the older CRM migration.
-- They remain in the database for audit and can be permanently removed only
-- after production owners review their registration history.
UPDATE public.webinar_events
SET is_published = false,
    registration_open = false,
    event_status = 'draft',
    updated_at = now()
WHERE slug IN (
  'sunday-live-macro-liquidity',
  'algo-risk-engineering-drawdown-filters'
);

-- Turn off the hard-coded sample promotion. Real promotions must be created
-- and approved by the CRM operator.
UPDATE public.crm_promotions
SET is_active = false,
    updated_at = now()
WHERE id = 'd1000000-0000-0000-0000-000000000001';

-- Retire the three demonstration webinars seeded into the legacy table.
-- Do not delete registrations or related CRM history.
UPDATE public.webinars
SET status = 'archived'
WHERE title IN (
  'Gold Market Outlook — Q3 2026',
  'Algorithmic Trading Masterclass',
  'Forex Macro Outlook'
);

-- Remove only the named fake sponsor examples attached to those demo webinars.
DELETE FROM public.webinar_sponsors
WHERE webinar_id IN (
  SELECT id FROM public.webinars
  WHERE title IN ('Gold Market Outlook — Q3 2026', 'Algorithmic Trading Masterclass', 'Forex Macro Outlook')
)
AND name IN ('Bullion Global', 'XAU Capital', 'Algo Labs', 'Quant Systems');
