-- IFX-OS Phase 11 Durable Execution Foundation
-- Migration: 20261127_ifx_os_phase11_durable_jobs.sql
-- Description: Creates the ifx_jobs table for durable background execution with atomic claim semantics.

CREATE TABLE ifx_jobs (
    job_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_type VARCHAR(255) NOT NULL,
    entity_id VARCHAR(255),
    entity_version INTEGER,
    idempotency_key VARCHAR(255) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'QUEUED' 
        CHECK (status IN ('QUEUED', 'CLAIMED', 'SUCCEEDED', 'RETRYING', 'DEAD_LETTER', 'RECONCILIATION_REQUIRED', 'CANCELLED')),
    priority INTEGER NOT NULL DEFAULT 100,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    scheduled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    available_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    claimed_at TIMESTAMPTZ,
    lease_expires_at TIMESTAMPTZ,
    attempt_count INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 3,
    last_error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    
    -- Guarantee exactly-once queueing for the same logical operation
    CONSTRAINT uq_ifx_jobs_idempotency UNIQUE (job_type, idempotency_key)
);

-- Efficient polling: workers will query by status and available_at, ordered by priority
CREATE INDEX idx_ifx_jobs_polling ON ifx_jobs (status, available_at, priority DESC);

-- Efficient lease expiry sweep: sweeper queries CLAIMED status and lease_expires_at < NOW()
CREATE INDEX idx_ifx_jobs_lease_expiry ON ifx_jobs (status, lease_expires_at);

-- Updated_at trigger function
CREATE OR REPLACE FUNCTION update_modified_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS update_ifx_jobs_modtime ON ifx_jobs;
CREATE TRIGGER update_ifx_jobs_modtime
BEFORE UPDATE ON ifx_jobs
FOR EACH ROW
EXECUTE FUNCTION update_modified_column();

-- Absolute Security: Internal workers only (Service Role)
-- Do not expose to anon or authenticated users.
ALTER TABLE ifx_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ifx_jobs_service_role_all"
ON ifx_jobs
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- Revoke all public access as defense in depth
REVOKE ALL ON ifx_jobs FROM public, anon, authenticated;

-- RPC Function for Atomic Claim (FOR UPDATE SKIP LOCKED)
-- Required because Supabase JS REST API does not support raw SQL SKIP LOCKED natively.
CREATE OR REPLACE FUNCTION ifx_claim_next_job(p_job_types VARCHAR[] DEFAULT NULL)
RETURNS SETOF ifx_jobs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_job_id UUID;
BEGIN
    SELECT job_id INTO v_job_id
    FROM ifx_jobs
    WHERE status IN ('QUEUED', 'RETRYING')
      AND available_at <= NOW()
      AND (p_job_types IS NULL OR job_type = ANY(p_job_types))
    ORDER BY priority DESC, available_at ASC
    FOR UPDATE SKIP LOCKED
    LIMIT 1;

    IF v_job_id IS NOT NULL THEN
        RETURN QUERY
        UPDATE ifx_jobs
        SET status = 'CLAIMED',
            claimed_at = NOW(),
            lease_expires_at = NOW() + INTERVAL '5 minutes',
            attempt_count = attempt_count + 1,
            updated_at = NOW()
        WHERE job_id = v_job_id
        RETURNING *;
    END IF;
END;
$$;

-- Grant execute to service_role only
REVOKE EXECUTE ON FUNCTION ifx_claim_next_job FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ifx_claim_next_job TO service_role;
