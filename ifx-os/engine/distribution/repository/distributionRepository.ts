/**
 * iFXTrades OS — Distribution Repository Abstraction
 * Location: /ifx-os/engine/distribution/repository/distributionRepository.ts
 * 
 * Provides storage abstraction for distribution jobs, attempts, audit records,
 * and audience lists with full in-memory testing capability.
 */

import {
  Audience,
  DispatchAttempt,
  DistributionAuditRecord,
  DistributionChannel,
  DistributionJob
} from '../../../contracts/distribution';
import { ApprovalRecord, ApprovalStatus } from '../../../contracts/approval';
import { AuditLogEntry, SystemAlert } from '../../../contracts/operations';

export interface DistributionRepository {
  saveJob(job: DistributionJob): Promise<DistributionJob>;
  getJobById(distributionId: string): Promise<DistributionJob | null>;
  getJobByDistributionKey(key: string): Promise<DistributionJob | null>;
  getJobByMessageHash(hash: string): Promise<DistributionJob | null>;
  listJobs(filter?: { channel?: DistributionChannel; status?: string; limit?: number }): Promise<DistributionJob[]>;
  recordAttempt(attempt: DispatchAttempt): Promise<void>;
  listAttempts(distributionId: string): Promise<DispatchAttempt[]>;
  recordAudit(audit: DistributionAuditRecord): Promise<void>;
  listAuditRecords(distributionId?: string): Promise<DistributionAuditRecord[]>;
  getDailyChannelCount(channel: DistributionChannel, sinceDateUtc: Date): Promise<number>;
  saveAudience(audience: Audience): Promise<void>;
  getAudienceById(id: string): Promise<Audience | null>;
  listAudiences(): Promise<Audience[]>;

  // Phase 9 Operations & Approvals
  saveApproval(approval: ApprovalRecord): Promise<ApprovalRecord>;
  getApprovalById(approvalId: string): Promise<ApprovalRecord | null>;
  getApprovalByDistributionId(distributionId: string): Promise<ApprovalRecord | null>;
  listApprovals(filter?: { status?: ApprovalStatus; limit?: number }): Promise<ApprovalRecord[]>;
  recordOperationsAudit(entry: AuditLogEntry): Promise<void>;
  listOperationsAudits(filter?: { correlationId?: string; actorId?: string; limit?: number }): Promise<AuditLogEntry[]>;
  saveAlert(alert: SystemAlert): Promise<void>;
  listAlerts(filter?: { acknowledged?: boolean; severity?: string; limit?: number }): Promise<SystemAlert[]>;
  acknowledgeAlert(alertId: string): Promise<void>;
}

export class InMemoryDistributionRepository implements DistributionRepository {
  private jobs = new Map<string, DistributionJob>(); // distributionId -> Job
  private attempts = new Map<string, DispatchAttempt[]>(); // distributionId -> Attempts
  private audits: DistributionAuditRecord[] = [];
  private audiences = new Map<string, Audience>();

  private approvals = new Map<string, ApprovalRecord>(); // approvalId -> ApprovalRecord
  private operationsAudits: AuditLogEntry[] = [];
  private alerts = new Map<string, SystemAlert>();

  constructor() {
    this.seedDefaultAudiences();
  }

  private seedDefaultAudiences() {
    const defaultTg: Audience = {
      id: 'AUD-TG-MAIN',
      type: 'TELEGRAM_CHANNEL',
      name: 'iFXTrades Macro Desk (Telegram Channel)',
      target_identifier: '@ifxtrades_desk',
      consent_state: 'OPTED_IN',
      destination_verification: 'VERIFIED',
      is_active: true,
      quiet_hours_enabled: false,
      timezone: 'UTC'
    };

    const defaultWa: Audience = {
      id: 'AUD-WA-BROADCAST',
      type: 'WHATSAPP_BROADCAST',
      name: 'iFXTrades Institutional Broadcast (WhatsApp)',
      target_identifier: '+919876543210',
      consent_state: 'OPTED_IN',
      destination_verification: 'VERIFIED',
      is_active: true,
      quiet_hours_enabled: true,
      timezone: 'Asia/Kolkata'
    };

    this.audiences.set(defaultTg.id, defaultTg);
    this.audiences.set(defaultWa.id, defaultWa);
  }

  async saveJob(job: DistributionJob): Promise<DistributionJob> {
    this.jobs.set(job.distribution_id, { ...job });
    return job;
  }

  async getJobById(distributionId: string): Promise<DistributionJob | null> {
    return this.jobs.get(distributionId) ?? null;
  }

  async getJobByDistributionKey(key: string): Promise<DistributionJob | null> {
    for (const job of this.jobs.values()) {
      if (job.distribution_key === key) {
        return job;
      }
    }
    return null;
  }

  async getJobByMessageHash(hash: string): Promise<DistributionJob | null> {
    for (const job of this.jobs.values()) {
      if (job.message_hash === hash) {
        return job;
      }
    }
    return null;
  }

  async listJobs(filter?: { channel?: DistributionChannel; status?: string; limit?: number }): Promise<DistributionJob[]> {
    let result = Array.from(this.jobs.values());
    if (filter?.channel) {
      result = result.filter(j => j.channel === filter.channel);
    }
    if (filter?.status) {
      result = result.filter(j => j.status === filter.status);
    }
    result.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    if (filter?.limit) {
      result = result.slice(0, filter.limit);
    }
    return result;
  }

  async recordAttempt(attempt: DispatchAttempt): Promise<void> {
    const list = this.attempts.get(attempt.distribution_id) ?? [];
    list.push(attempt);
    this.attempts.set(attempt.distribution_id, list);
  }

  async listAttempts(distributionId: string): Promise<DispatchAttempt[]> {
    return this.attempts.get(distributionId) ?? [];
  }

  async recordAudit(audit: DistributionAuditRecord): Promise<void> {
    this.audits.push(audit);
  }

  async listAuditRecords(distributionId?: string): Promise<DistributionAuditRecord[]> {
    if (distributionId) {
      return this.audits.filter(a => a.distribution_id === distributionId);
    }
    return [...this.audits];
  }

  async getDailyChannelCount(channel: DistributionChannel, sinceDateUtc: Date): Promise<number> {
    const thresholdMs = sinceDateUtc.getTime();
    let count = 0;
    for (const job of this.jobs.values()) {
      if (
        job.channel === channel &&
        (job.status === 'SHADOWED' || job.status === 'SENT') &&
        new Date(job.created_at).getTime() >= thresholdMs
      ) {
        count++;
      }
    }
    return count;
  }

  async saveAudience(audience: Audience): Promise<void> {
    this.audiences.set(audience.id, audience);
  }

  async getAudienceById(id: string): Promise<Audience | null> {
    return this.audiences.get(id) ?? null;
  }

  async listAudiences(): Promise<Audience[]> {
    return Array.from(this.audiences.values());
  }

  // Phase 9 Implementations
  async saveApproval(approval: ApprovalRecord): Promise<ApprovalRecord> {
    this.approvals.set(approval.approval_id, { ...approval });
    return approval;
  }

  async getApprovalById(approvalId: string): Promise<ApprovalRecord | null> {
    return this.approvals.get(approvalId) ?? null;
  }

  async getApprovalByDistributionId(distributionId: string): Promise<ApprovalRecord | null> {
    for (const app of this.approvals.values()) {
      if (app.distribution_id === distributionId) {
        return app;
      }
    }
    return null;
  }

  async listApprovals(filter?: { status?: ApprovalStatus; limit?: number }): Promise<ApprovalRecord[]> {
    let result = Array.from(this.approvals.values());
    if (filter?.status) {
      result = result.filter(a => a.review_status === filter.status);
    }
    result.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    if (filter?.limit) {
      result = result.slice(0, filter.limit);
    }
    return result;
  }

  async recordOperationsAudit(entry: AuditLogEntry): Promise<void> {
    this.operationsAudits.push({ ...entry });
  }

  async listOperationsAudits(filter?: { correlationId?: string; actorId?: string; limit?: number }): Promise<AuditLogEntry[]> {
    let result = [...this.operationsAudits];
    if (filter?.correlationId) {
      result = result.filter(e => e.correlation_id === filter.correlationId);
    }
    if (filter?.actorId) {
      result = result.filter(e => e.actor_id === filter.actorId);
    }
    result.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    if (filter?.limit) {
      result = result.slice(0, filter.limit);
    }
    return result;
  }

  async saveAlert(alert: SystemAlert): Promise<void> {
    this.alerts.set(alert.alert_id, { ...alert });
  }

  async listAlerts(filter?: { acknowledged?: boolean; severity?: string; limit?: number }): Promise<SystemAlert[]> {
    let result = Array.from(this.alerts.values());
    if (filter?.acknowledged !== undefined) {
      result = result.filter(a => a.acknowledged === filter.acknowledged);
    }
    if (filter?.severity) {
      result = result.filter(a => a.severity === filter.severity);
    }
    result.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    if (filter?.limit) {
      result = result.slice(0, filter.limit);
    }
    return result;
  }

  async acknowledgeAlert(alertId: string): Promise<void> {
    const alert = this.alerts.get(alertId);
    if (alert) {
      alert.acknowledged = true;
      this.alerts.set(alertId, alert);
    }
  }

  /** Resets repository (useful for testing) */
  reset(): void {
    this.jobs.clear();
    this.attempts.clear();
    this.audits = [];
    this.audiences.clear();
    this.approvals.clear();
    this.operationsAudits = [];
    this.alerts.clear();
    this.seedDefaultAudiences();
  }
}

let _defaultDistributionRepository: DistributionRepository | null = null;

import { PostgresDistributionRepository } from './postgresDistributionRepository';

export function getDefaultDistributionRepository(): DistributionRepository {
  if (!_defaultDistributionRepository) {
    // Determine environment. If NODE_ENV is test, maybe use in-memory.
    // Actually, prompt says: Production default must NOT be InMemoryDistributionRepository.
    if (process.env.NODE_ENV === 'test') {
      _defaultDistributionRepository = new InMemoryDistributionRepository();
    } else {
      _defaultDistributionRepository = new PostgresDistributionRepository();
    }
  }
  return _defaultDistributionRepository;
}

export function resetDefaultDistributionRepository(): void {
  if (_defaultDistributionRepository && _defaultDistributionRepository instanceof InMemoryDistributionRepository) {
    _defaultDistributionRepository.reset();
  } else {
    _defaultDistributionRepository = process.env.NODE_ENV === 'test'
      ? new InMemoryDistributionRepository()
      : new PostgresDistributionRepository();
  }
}

export function setDefaultDistributionRepository(repo: DistributionRepository | null): void {
  _defaultDistributionRepository = repo;
}

