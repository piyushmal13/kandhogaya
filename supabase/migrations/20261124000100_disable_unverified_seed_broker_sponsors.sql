-- Seeded broker sponsor profiles contained unsupported marketing claims and third-party referral destinations.
-- Keep the records for audit/history, but remove them from public active sponsor surfaces until independently reviewed.
UPDATE public.brokers
SET is_active = false,
    updated_at = now()
WHERE name IN (
  'Vantage Markets',
  'VT Markets',
  'Binance Institutional',
  'Swissquote Bank',
  'Interactive Brokers'
)
AND is_active = true;
