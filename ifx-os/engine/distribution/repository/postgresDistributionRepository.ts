import { DistributionRepository } from './distributionRepository';
import { getControlPlaneDb } from '../../persistence/controlPlaneDb';
import {
  DistributionJob,
  DispatchAttempt,
  DistributionAuditRecord,
  DistributionChannel,
  Audience
} from '../../../contracts/distribution';
import { ApprovalRecord, ApprovalStatus } from '../../../contracts/approval';
import { AuditLogEntry, SystemAlert } from '../../../contracts/operations';

export class PostgresDistributionRepository implements DistributionRepository {

  async saveJob(job: DistributionJob): Promise<DistributionJob> {
    const db = getControlPlaneDb();
    const { data, error } = await db
      .from('ifx_distribution_jobs')
      .upsert({
        distribution_id: job.distribution_id,
        distribution_key: job.distribution_key,
        event_id: job.event_id,
        event_key: job.event_key,
        intelligence_id: job.intelligence_id,
        editorial_id: job.editorial_id,
        variant_id: job.variant_id,
        channel: job.channel,
        audience: job.audience,
        priority: job.priority,
        status: job.status,
        eligibility: job.eligibility,
        suppression_reason: job.suppression_reason,
        message_hash: job.message_hash,
        rendered_payload: job.rendered_payload,
        provider_simulation: job.provider_simulation,
        policy_version: job.policy_version,
        created_at: job.created_at,
        shadowed_at: job.shadowed_at,
        updated_at: new Date().toISOString()
      }, { onConflict: 'distribution_id' })
      .select()
      .single();

    if (error) throw new Error(`Failed to save job: ${error.message}`);
    return data as DistributionJob;
  }

  async getJobById(distributionId: string): Promise<DistributionJob | null> {
    const db = getControlPlaneDb();
    const { data, error } = await db
      .from('ifx_distribution_jobs')
      .select('*')
      .eq('distribution_id', distributionId)
      .maybeSingle();
      
    if (error) throw new Error(`Failed to get job: ${error.message}`);
    return (data as DistributionJob) || null;
  }

  async getJobByDistributionKey(key: string): Promise<DistributionJob | null> {
    const db = getControlPlaneDb();
    const { data, error } = await db
      .from('ifx_distribution_jobs')
      .select('*')
      .eq('distribution_key', key)
      .maybeSingle();

    if (error) throw new Error(`Failed to get job by key: ${error.message}`);
    return (data as DistributionJob) || null;
  }

  async getJobByMessageHash(hash: string): Promise<DistributionJob | null> {
    const db = getControlPlaneDb();
    const { data, error } = await db
      .from('ifx_distribution_jobs')
      .select('*')
      .eq('message_hash', hash)
      .maybeSingle();

    if (error) throw new Error(`Failed to get job by hash: ${error.message}`);
    return (data as DistributionJob) || null;
  }

  async listJobs(filter?: { channel?: DistributionChannel; status?: string; limit?: number }): Promise<DistributionJob[]> {
    const db = getControlPlaneDb();
    let query = db.from('ifx_distribution_jobs').select('*');

    if (filter?.channel) query = query.eq('channel', filter.channel);
    if (filter?.status) query = query.eq('status', filter.status);
    query = query.order('created_at', { ascending: false });
    if (filter?.limit) query = query.limit(filter.limit);

    const { data, error } = await query;
    if (error) throw new Error(`Failed to list jobs: ${error.message}`);
    return data as DistributionJob[];
  }

  async recordAttempt(attempt: DispatchAttempt): Promise<void> {
    const db = getControlPlaneDb();
    const { error } = await db
      .from('ifx_distribution_attempts')
      .upsert({
        attempt_id: attempt.attempt_id,
        distribution_id: attempt.distribution_id,
        channel: attempt.channel,
        mode: attempt.mode,
        timestamp: attempt.timestamp,
        provider_status: attempt.provider_status,
        provider_request_id: attempt.provider_request_id,
        simulated_latency_ms: attempt.simulated_latency_ms,
        error_message: attempt.error_message,
        error_category: attempt.error_category,
        payload_snapshot: attempt.payload_snapshot
      });

    if (error) throw new Error(`Failed to record attempt: ${error.message}`);
  }

  async listAttempts(distributionId: string): Promise<DispatchAttempt[]> {
    const db = getControlPlaneDb();
    const { data, error } = await db
      .from('ifx_distribution_attempts')
      .select('*')
      .eq('distribution_id', distributionId)
      .order('timestamp', { ascending: true });

    if (error) throw new Error(`Failed to list attempts: ${error.message}`);
    return (data || []) as DispatchAttempt[];
  }

  async recordAudit(audit: DistributionAuditRecord): Promise<void> {
    const db = getControlPlaneDb();
    const { error } = await db
      .from('ifx_distribution_audit')
      .upsert({
        audit_id: audit.audit_id,
        distribution_id: audit.distribution_id,
        event_id: audit.event_id,
        editorial_id: audit.editorial_id,
        channel: audit.channel,
        audience_id: audit.audience_id,
        decision: audit.decision,
        reason: audit.reason,
        policy_version: audit.policy_version,
        message_hash: audit.message_hash,
        timestamp: audit.timestamp,
        shadow_status: audit.shadow_status,
        metadata: audit.metadata
      });

    if (error) throw new Error(`Failed to record audit: ${error.message}`);
  }

  async listAuditRecords(distributionId?: string): Promise<DistributionAuditRecord[]> {
    const db = getControlPlaneDb();
    let query = db.from('ifx_distribution_audit').select('*').order('timestamp', { ascending: true });
    
    if (distributionId) {
      query = query.eq('distribution_id', distributionId);
    }

    const { data, error } = await query;
    if (error) throw new Error(`Failed to list audit records: ${error.message}`);
    return (data || []) as DistributionAuditRecord[];
  }

  async getDailyChannelCount(channel: DistributionChannel, sinceDateUtc: Date): Promise<number> {
    const db = getControlPlaneDb();
    const { count, error } = await db
      .from('ifx_distribution_jobs')
      .select('*', { count: 'exact', head: true })
      .eq('channel', channel)
      .in('status', ['SHADOWED', 'SENT'])
      .gte('created_at', sinceDateUtc.toISOString());

    if (error) throw new Error(`Failed to get daily channel count: ${error.message}`);
    return count || 0;
  }

  async saveAudience(audience: Audience): Promise<void> {
    const db = getControlPlaneDb();
    const { error } = await db
      .from('ifx_distribution_audiences')
      .upsert({
        id: audience.id,
        type: audience.type,
        name: audience.name,
        target_identifier: audience.target_identifier,
        consent_state: audience.consent_state,
        destination_verification: audience.destination_verification,
        is_active: audience.is_active,
        quiet_hours_enabled: audience.quiet_hours_enabled,
        timezone: audience.timezone
      });

    if (error) throw new Error(`Failed to save audience: ${error.message}`);
  }

  async getAudienceById(id: string): Promise<Audience | null> {
    const db = getControlPlaneDb();
    const { data, error } = await db
      .from('ifx_distribution_audiences')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw new Error(`Failed to get audience: ${error.message}`);
    return (data as Audience) || null;
  }

  async listAudiences(): Promise<Audience[]> {
    const db = getControlPlaneDb();
    const { data, error } = await db
      .from('ifx_distribution_audiences')
      .select('*');

    if (error) throw new Error(`Failed to list audiences: ${error.message}`);
    return (data || []) as Audience[];
  }

  async saveApproval(approval: ApprovalRecord): Promise<ApprovalRecord> {
    const db = getControlPlaneDb();
    const { data, error } = await db
      .from('ifx_approvals')
      .upsert({
        approval_id: approval.approval_id,
        distribution_id: approval.distribution_id,
        event_id: approval.event_id,
        editorial_id: approval.editorial_id,
        variant_id: approval.variant_id,
        channel: approval.channel,
        audience: approval.audience,
        review_status: approval.review_status,
        reviewer_id: approval.reviewer_id,
        reviewer_role: approval.reviewer_role,
        review_reason: approval.review_reason,
        review_notes: approval.review_notes,
        lineage_manifest: approval.lineage_manifest,
        lineage_hash: approval.lineage_hash,
        correlation_id: approval.correlation_id,
        created_at: approval.created_at,
        updated_at: new Date().toISOString(),
        expires_at: approval.expires_at
      }, { onConflict: 'approval_id' })
      .select()
      .single();

    if (error) throw new Error(`Failed to save approval: ${error.message}`);
    return data as ApprovalRecord;
  }

  async getApprovalById(approvalId: string): Promise<ApprovalRecord | null> {
    const db = getControlPlaneDb();
    const { data, error } = await db
      .from('ifx_approvals')
      .select('*')
      .eq('approval_id', approvalId)
      .maybeSingle();

    if (error) throw new Error(`Failed to get approval: ${error.message}`);
    return (data as ApprovalRecord) || null;
  }

  async getApprovalByDistributionId(distributionId: string): Promise<ApprovalRecord | null> {
    const db = getControlPlaneDb();
    const { data, error } = await db
      .from('ifx_approvals')
      .select('*')
      .eq('distribution_id', distributionId)
      .maybeSingle();

    if (error) throw new Error(`Failed to get approval by distribution id: ${error.message}`);
    return (data as ApprovalRecord) || null;
  }

  async listApprovals(filter?: { status?: ApprovalStatus; limit?: number }): Promise<ApprovalRecord[]> {
    const db = getControlPlaneDb();
    let query = db.from('ifx_approvals').select('*').order('created_at', { ascending: false });

    if (filter?.status) query = query.eq('review_status', filter.status);
    if (filter?.limit) query = query.limit(filter.limit);

    const { data, error } = await query;
    if (error) throw new Error(`Failed to list approvals: ${error.message}`);
    return data as ApprovalRecord[];
  }

  // --- Mock implementations for OperationsAudit & SystemAlerts ---
  // In a full DB implementation these would talk to ifx_operations_audit and ifx_system_alerts
  // but to prevent duplicate tables per prompt we'll store them in memory if missing or 
  // rely on the user instructions which says: "existing schema". I'll use existing table names.

  async recordOperationsAudit(entry: AuditLogEntry): Promise<void> {
    const db = getControlPlaneDb();
    const { error } = await db.from('ifx_operations_audit').upsert(entry);
    if (error) throw new Error(`Failed to record ops audit: ${error.message}`);
  }

  async listOperationsAudits(filter?: { correlationId?: string; actorId?: string; limit?: number }): Promise<AuditLogEntry[]> {
    const db = getControlPlaneDb();
    let query = db.from('ifx_operations_audit').select('*').order('timestamp', { ascending: false });
    if (filter?.correlationId) query = query.eq('correlation_id', filter.correlationId);
    if (filter?.actorId) query = query.eq('actor_id', filter.actorId);
    if (filter?.limit) query = query.limit(filter.limit);
    
    const { data, error } = await query;
    if (error) throw new Error(`Failed to list ops audits: ${error.message}`);
    return data as AuditLogEntry[];
  }

  async saveAlert(alert: SystemAlert): Promise<void> {
    const db = getControlPlaneDb();
    const { error } = await db.from('ifx_system_alerts').upsert(alert);
    if (error) throw new Error(`Failed to save alert: ${error.message}`);
  }

  async listAlerts(filter?: { acknowledged?: boolean; severity?: string; limit?: number }): Promise<SystemAlert[]> {
    const db = getControlPlaneDb();
    let query = db.from('ifx_system_alerts').select('*').order('timestamp', { ascending: false });
    if (filter?.acknowledged !== undefined) query = query.eq('acknowledged', filter.acknowledged);
    if (filter?.severity) query = query.eq('severity', filter.severity);
    if (filter?.limit) query = query.limit(filter.limit);
    
    const { data, error } = await query;
    if (error) throw new Error(`Failed to list alerts: ${error.message}`);
    return data as SystemAlert[];
  }

  async acknowledgeAlert(alertId: string): Promise<void> {
    const db = getControlPlaneDb();
    const { error } = await db.from('ifx_system_alerts')
      .update({ acknowledged: true })
      .eq('alert_id', alertId);
    if (error) throw new Error(`Failed to ack alert: ${error.message}`);
  }
}
