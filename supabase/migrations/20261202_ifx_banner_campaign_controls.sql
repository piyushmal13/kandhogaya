-- Expand the existing banner catalogue for the unified site and CRM editor.
ALTER TABLE public.banners
  ADD COLUMN IF NOT EXISTS title TEXT,
  ADD COLUMN IF NOT EXISTS description TEXT;

UPDATE public.banners
SET title = COALESCE(NULLIF(title, ''), name),
    description = COALESCE(description, '')
WHERE title IS NULL OR description IS NULL;

UPDATE public.banners
SET is_active = false
WHERE link_url = 'https://example.com/webinar'
   OR name = 'Launch Promo';

CREATE INDEX IF NOT EXISTS idx_banners_active_placement_priority
  ON public.banners (placement, priority DESC)
  WHERE is_active = true;
