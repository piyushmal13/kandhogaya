-- Performance indexes for 10,000+ concurrent user telemetry, CRM v2, and content lookups
CREATE EXTENSION IF NOT EXISTS pg_trgm;

ALTER TABLE IF EXISTS crm_intake ADD COLUMN IF NOT EXISTS visitor_id TEXT;
ALTER TABLE IF EXISTS crm_persons ADD COLUMN IF NOT EXISTS visitor_id TEXT;

CREATE INDEX IF NOT EXISTS idx_crm_intake_visitor_id
  ON crm_intake (visitor_id)
  WHERE visitor_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_crm_persons_visitor_id
  ON crm_persons (visitor_id)
  WHERE visitor_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_crm_persons_live_created
  ON crm_persons (created_at DESC)
  WHERE merged_into IS NULL;

CREATE INDEX IF NOT EXISTS idx_crm_persons_email_trgm
  ON crm_persons USING gin (email gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_crm_persons_name_trgm
  ON crm_persons USING gin (full_name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_crm_leads_contacts_stage_updated
  ON crm_leads_contacts (stage, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_content_posts_type_status_created
  ON content_posts (content_type, status, created_at DESC);
