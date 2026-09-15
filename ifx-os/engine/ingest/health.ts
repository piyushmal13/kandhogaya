/**
 * iFXTrades OS — Source Health Tracking & Observability
 * Location: /ifx-os/engine/ingest/health.ts
 */

import { HealthState, SourceHealthRecord } from './types';

export class SourceHealthTracker {
  private readonly healthMap = new Map<string, SourceHealthRecord>();

  /**
   * Initializes or gets the health record for a source.
   */
  getOrCreate(sourceId: string, enabled = true): SourceHealthRecord {
    let record = this.healthMap.get(sourceId);
    if (!record) {
      record = {
        sourceId,
        enabled,
        lastCheckedAt: null,
        lastSuccessAt: null,
        lastFailureAt: null,
        consecutiveFailures: 0,
        itemsLastRun: 0,
        healthState: enabled ? 'UNKNOWN' : 'DISABLED'
      };
      this.healthMap.set(sourceId, record);
    }
    return record;
  }

  recordSuccess(sourceId: string, httpStatus: number, latencyMs: number, itemsCount: number): void {
    const record = this.getOrCreate(sourceId);
    const now = new Date().toISOString();

    record.lastCheckedAt = now;
    record.lastSuccessAt = now;
    record.consecutiveFailures = 0;
    record.lastHttpStatus = httpStatus;
    record.latencyMs = latencyMs;
    record.itemsLastRun = itemsCount;
    record.lastErrorMessage = undefined;
    record.healthState = record.enabled ? 'HEALTHY' : 'DISABLED';
  }

  recordNotModified(sourceId: string, latencyMs: number): void {
    const record = this.getOrCreate(sourceId);
    const now = new Date().toISOString();

    record.lastCheckedAt = now;
    record.lastSuccessAt = now;
    record.consecutiveFailures = 0;
    record.lastHttpStatus = 304;
    record.latencyMs = latencyMs;
    record.itemsLastRun = 0;
    record.healthState = record.enabled ? 'HEALTHY' : 'DISABLED';
  }

  recordFailure(sourceId: string, httpStatus?: number, latencyMs?: number, errorMessage?: string): void {
    const record = this.getOrCreate(sourceId);
    const now = new Date().toISOString();

    record.lastCheckedAt = now;
    record.lastFailureAt = now;
    record.consecutiveFailures += 1;
    record.lastHttpStatus = httpStatus;
    record.latencyMs = latencyMs;
    record.lastErrorMessage = errorMessage;

    if (!record.enabled) {
      record.healthState = 'DISABLED';
    } else if (record.consecutiveFailures >= 3) {
      record.healthState = 'FAILING';
    } else {
      record.healthState = 'DEGRADED';
    }
  }

  getHealth(sourceId: string): SourceHealthRecord | null {
    return this.healthMap.get(sourceId) || null;
  }

  getAllHealth(): SourceHealthRecord[] {
    return Array.from(this.healthMap.values());
  }

  clear(): void {
    this.healthMap.clear();
  }

  formatSummaryReport(): string {
    const records = this.getAllHealth();
    const lines: string[] = [];

    lines.push('=====================================================');
    lines.push('           iFXTrades OS — Ingestion Health            ');
    lines.push('=====================================================');

    let healthyCount = 0;
    let failingCount = 0;

    for (const r of records) {
      const statusIcon = r.healthState === 'HEALTHY' ? '✔' : r.healthState === 'FAILING' ? '✖' : '⚠';
      lines.push(`${statusIcon} ${r.sourceId.padEnd(20)} [${r.healthState.padEnd(8)}] Latency: ${(r.latencyMs || 0)}ms | Items: ${r.itemsLastRun} | Failures: ${r.consecutiveFailures}`);
      if (r.healthState === 'HEALTHY') healthyCount++;
      if (r.healthState === 'FAILING') failingCount++;
    }

    lines.push('-----------------------------------------------------');
    lines.push(`Total Sources: ${records.length} | Healthy: ${healthyCount} | Failing: ${failingCount}`);
    lines.push('=====================================================');

    return lines.join('\n');
  }
}

export const defaultHealthTracker = new SourceHealthTracker();
