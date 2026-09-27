import { getControlPlaneDb } from '../persistence/controlPlaneDb';
import { logger } from '../logging';

export type JobStatus = 'QUEUED' | 'CLAIMED' | 'SUCCEEDED' | 'RETRYING' | 'DEAD_LETTER' | 'RECONCILIATION_REQUIRED' | 'CANCELLED';

export interface JobRecord {
  job_id: string;
  job_type: string;
  entity_id: string | null;
  entity_version: number | null;
  idempotency_key: string;
  status: JobStatus;
  priority: number;
  payload: any;
  scheduled_at: string;
  available_at: string;
  claimed_at: string | null;
  lease_expires_at: string | null;
  lease_token: string | null;
  attempt_count: number;
  max_attempts: number;
  last_error: string | null;
}

export class JobRepository {
  /**
   * Enqueues a job safely, ignoring if the idempotency_key already exists for this job_type.
   */
  static async enqueue(job: {
    job_type: string;
    idempotency_key: string;
    entity_id?: string;
    entity_version?: number;
    priority?: number;
    payload?: any;
    available_at?: Date;
    max_attempts?: number;
  }): Promise<JobRecord | null> {
    const supabase = getControlPlaneDb();
    
    // Using ON CONFLICT DO NOTHING relies on Postgres unique constraint.
    // Supabase JS doesn't natively expose ON CONFLICT DO NOTHING for inserts without an RPC if we want to return null, 
    // but we can try to insert and catch the uniqueness error, or use an RPC if available.
    // However, Supabase's `insert()` throws on conflict unless `upsert()` is used.
    // We'll use `upsert` with `ignoreDuplicates: true`.
    const { data, error } = await supabase
      .from('ifx_jobs')
      .upsert({
        job_type: job.job_type,
        idempotency_key: job.idempotency_key,
        entity_id: job.entity_id || null,
        entity_version: job.entity_version || null,
        priority: job.priority ?? 100,
        payload: job.payload || {},
        available_at: (job.available_at || new Date()).toISOString(),
        max_attempts: job.max_attempts ?? 3,
        status: 'QUEUED'
      }, { onConflict: 'job_type,idempotency_key', ignoreDuplicates: true })
      .select()
      .maybeSingle();

    if (error) {
      logger.error('Failed to enqueue job:', { message: error.message, code: error.code, details: error.details });
      throw new Error(`JobEnqueueError: ${error.message}`);
    }

    return data as JobRecord | null;
  }

  /**
   * Atomically claims a single available job using FOR UPDATE SKIP LOCKED via an RPC function.
   * Supabase JS does not support raw SQL FOR UPDATE SKIP LOCKED in the standard REST API.
   * We must create an RPC for this.
   */
  static async claimNextJob(jobTypes?: string[]): Promise<JobRecord | null> {
    const supabase = getControlPlaneDb();
    
    // We call the RPC function that implements the SKIP LOCKED logic
    const { data, error } = await supabase.rpc('ifx_claim_next_job', {
      p_job_types: jobTypes || null
    });

    if (error) {
      logger.error('Failed to claim next job:', { message: error.message, code: error.code, details: error.details });
      throw new Error(`JobClaimError: ${error.message}`);
    }

    if (!data || data.length === 0) return null;
    return data[0] as JobRecord;
  }

  /**
   * Atomically claims a specific job by ID if it is available (QUEUED or RETRYING).
   */
  static async claimJobById(jobId: string): Promise<JobRecord | null> {
    const supabase = getControlPlaneDb();

    const { data, error } = await supabase
      .from('ifx_jobs')
      .update({
        status: 'CLAIMED',
        claimed_at: new Date().toISOString(),
        lease_expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
        lease_token: crypto.randomUUID(),
        updated_at: new Date().toISOString()
      })
      .eq('job_id', jobId)
      .in('status', ['QUEUED', 'RETRYING'])
      .select()
      .maybeSingle();

    if (error) {
      logger.error('Failed to claim job by id:', { message: error.message, jobId });
      throw new Error(`JobClaimError: ${error.message}`);
    }

    return (data as JobRecord) || null;
  }

  static async markSucceeded(jobId: string, leaseToken: string): Promise<void> {
    const supabase = getControlPlaneDb();
    const { data, error } = await supabase
      .from('ifx_jobs')
      .update({
        status: 'SUCCEEDED',
        completed_at: new Date().toISOString(),
        lease_token: null
      })
      .eq('job_id', jobId)
      .eq('lease_token', leaseToken)
      .select();

    if (error) throw new Error(`Failed to mark job succeeded: ${error.message}`);
    if (!data || data.length === 0) throw new Error(`JobClaimError: Lease expired or invalid for job ${jobId}`);
  }

  static async markFailed(jobId: string, leaseToken: string, errMessage: string, retryable: boolean, attemptCount: number, maxAttempts: number): Promise<void> {
    const supabase = getControlPlaneDb();
    
    let newStatus: JobStatus;
    let nextAvailable: string | undefined;

    if (retryable && attemptCount < maxAttempts) {
      newStatus = 'RETRYING';
      // Exponential backoff: 2^attempts * 2 seconds (e.g., attempt 1 = 2s, 2 = 4s, 3 = 8s)
      const delayMs = Math.pow(2, attemptCount) * 2000;
      nextAvailable = new Date(Date.now() + delayMs).toISOString();
    } else {
      newStatus = 'DEAD_LETTER';
    }

    const updateData: any = {
      status: newStatus,
      last_error: errMessage,
      lease_token: null
    };
    if (nextAvailable) updateData.available_at = nextAvailable;

    const { data, error } = await supabase
      .from('ifx_jobs')
      .update(updateData)
      .eq('job_id', jobId)
      .eq('lease_token', leaseToken)
      .select();

    if (error) throw new Error(`Failed to update failed job: ${error.message}`);
    if (!data || data.length === 0) throw new Error(`JobClaimError: Lease expired or invalid for job ${jobId}`);
  }

  static async markReconciliationRequired(jobId: string, leaseToken: string, errMessage: string): Promise<void> {
    const supabase = getControlPlaneDb();
    const { data, error } = await supabase
      .from('ifx_jobs')
      .update({
        status: 'RECONCILIATION_REQUIRED',
        last_error: errMessage,
        lease_token: null
      })
      .eq('job_id', jobId)
      .eq('lease_token', leaseToken)
      .select();

    if (error) throw new Error(`Failed to mark job for reconciliation: ${error.message}`);
    if (!data || data.length === 0) throw new Error(`JobClaimError: Lease expired or invalid for job ${jobId}`);
  }

  /**
   * Sweeps expired leases back to RETRYING status.
   */
  static async sweepExpiredLeases(): Promise<number> {
    const supabase = getControlPlaneDb();
    
    const { data, error } = await supabase
      .from('ifx_jobs')
      .update({
        status: 'RETRYING',
        available_at: new Date().toISOString(),
        lease_token: null
      })
      .eq('status', 'CLAIMED')
      .lt('lease_expires_at', new Date().toISOString())
      .select('job_id');

    if (error) {
      logger.error('Failed to sweep expired leases:', { message: error.message, code: error.code, details: error.details });
      return 0;
    }
    
    return data ? data.length : 0;
  }
}
