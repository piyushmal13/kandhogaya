-- IFX-OS Phase 11 Lease Fencing Update
-- Migration: 20261128_ifx_os_phase11_lease_fencing.sql

ALTER TABLE ifx_jobs
ADD COLUMN IF NOT EXISTS lease_token UUID;

-- Update the RPC Function for Atomic Claim to include lease_token
CREATE OR REPLACE FUNCTION ifx_claim_next_job(p_job_types VARCHAR[] DEFAULT NULL)
RETURNS SETOF ifx_jobs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_job_id UUID;
    v_lease_token UUID;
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
        v_lease_token := gen_random_uuid();
        RETURN QUERY
        UPDATE ifx_jobs
        SET status = 'CLAIMED',
            claimed_at = NOW(),
            lease_expires_at = NOW() + INTERVAL '5 minutes',
            lease_token = v_lease_token,
            attempt_count = attempt_count + 1,
            updated_at = NOW()
        WHERE job_id = v_job_id
        RETURNING *;
    END IF;
END;
$$;
