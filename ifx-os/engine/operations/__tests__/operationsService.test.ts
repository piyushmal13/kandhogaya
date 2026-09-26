/**
 * iFXTrades OS — Operations Service Integration Tests
 * Location: /ifx-os/engine/operations/__tests__/operationsService.test.ts
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { OperationsService } from '../operationsService';
import { DistributionSafetyGuard } from '../../distribution/safety/distributionSafetyGuard';

describe('OperationsService Suite (Phase 9)', { timeout: 15000 }, () => {
  let service: OperationsService;
  let mockState = { global_kill_switch: true };

  const mockDb = {
    from: (_table: string) => ({
      update: (data: any) => ({
        eq: (_col: string, _val: any) => {
          Object.assign(mockState, data);
          return Promise.resolve({ data: mockState, error: null });
        }
      }),
      select: (_cols: string) => ({
        eq: (_col: string, _val: any) => ({
          single: () => Promise.resolve({ data: { ...mockState }, error: null })
        })
      })
    })
  };

  beforeEach(() => {
    DistributionSafetyGuard.resetConfig();
    mockState = { global_kill_switch: true };
    service = new OperationsService({ controlPlaneDb: mockDb });
  });

  it('aggregates operational overview metrics truthfully from actual records', async () => {
    const overview = await service.getOverview();

    expect(overview).toBeDefined();
    expect(overview.distribution_mode).toBe('SHADOW');
    expect(overview.global_kill_switch_active).toBe(true);
    expect(overview.sources_healthy).toBe(0); // Truthful telemetry (ADR-040)
    expect(overview.events_today).toBeGreaterThan(0);
    expect(overview.scorecard).toBeDefined();
    expect(overview.scorecard.data_health).toBe('HEALTHY');
    expect(overview.scorecard.website_health).toBe('HEALTHY');
    expect(overview.scorecard.security_health).toBe('HEALTHY');
  });

  it('provides registered source health details with latency and circuit breaker status', async () => {
    const sources = await service.getSources();

    expect(sources.length).toBeGreaterThan(0);
    const bls = sources.find(s => s.source_id === 'SRC-BLS');
    expect(bls).toBeDefined();
    expect(bls?.tier).toBe(1);
    expect(bls?.circuit_breaker).toBe('CLOSED');
    expect(bls?.state).toBe('UNKNOWN'); // Truthful telemetry (ADR-040)
    expect(bls?.latency_ms).toBe(0);
  });

  it('reconstructs complete event lineage while strictly separating canonical facts from AI interpretations', async () => {
    const events = await service.getEvents();
    expect(events.length).toBeGreaterThan(0);

    const lineage = await service.getEventLineage(events[0].event_id);
    expect(lineage).not.toBeNull();
    expect(lineage?.event_id).toBe(events[0].event_id);

    // Strict separation: Canonical facts
    expect(lineage?.canonical_facts).toBeInstanceOf(Array);
    expect(lineage?.canonical_facts.length).toBeGreaterThan(0);
    const fact = lineage?.canonical_facts[0];
    expect(fact?.actual).toBeDefined();
    expect(fact?.metric).toBeDefined();

    // AI Intelligence: Thesis and why it matters
    expect(lineage?.intelligence).toBeDefined();
    expect(lineage?.intelligence?.thesis).toBeDefined();
    expect(lineage?.intelligence?.why_it_matters).toBeDefined();

    // Shadow candidates attached
    expect(lineage?.shadow_candidates).toBeInstanceOf(Array);
  });

  it('records immutable audit log entries with correlation ID upon human review', async () => {
    const approvals = await service.getApprovalQueue({ status: 'PENDING' });
    expect(approvals.length).toBeGreaterThan(0);

    const target = approvals[0];
    const reviewed = await service.reviewCandidate(target.approval_id, {
      action: 'APPROVE',
      reviewer_id: 'editor_piyush',
      reviewer_role: 'EDITOR',
      review_notes: 'Verified against BLS raw bulletin.'
    });

    expect(reviewed.review_status).toBe('APPROVED');

    const auditTrail = await service.getAuditLog({ correlationId: target.correlation_id });
    expect(auditTrail.length).toBeGreaterThan(0);
    const entry = auditTrail[0];
    expect(entry.actor_id).toBe('editor_piyush');
    expect(entry.actor_role).toBe('EDITOR');
    expect(entry.action).toBe('APPROVAL_APPROVE');
    expect(entry.correlation_id).toBe(target.correlation_id);
  });

  it('reports cost and usage accounting with strictly $0.00 actual spend and ACCOUNTING ONLY label', async () => {
    const costUsage = await service.getCostUsage();

    expect(costUsage).toBeDefined();
    expect(costUsage.distribution_usage.label).toBe('ACCOUNTING ONLY');
    expect(costUsage.distribution_usage.actual_real_spend_usd).toBe(0.0);
    expect(costUsage.distribution_usage.estimated_provider_cost_usd).toBeGreaterThanOrEqual(0);
  });

  it('allows emergency kill switch modification by ADMIN and logs audit entry', async () => {
    await service.setGlobalKillSwitch(false, 'admin_super', 'ADMIN', 'Testing emergency flow');
    expect(await DistributionSafetyGuard.isGlobalKillSwitchActive()).toBe(false);

    const auditEntries = await service.getAuditLog({ actorId: 'admin_super' });
    expect(auditEntries.length).toBe(1);
    expect(auditEntries[0].action).toBe('DEACTIVATE_GLOBAL_KILL_SWITCH');

    // Restore
    await service.setGlobalKillSwitch(true, 'admin_super', 'ADMIN', 'Restoring after test');
    expect(await DistributionSafetyGuard.isGlobalKillSwitchActive()).toBe(true);
  });
});
