/**
 * iFXTrades OS — Kill Switch Authoritative Readback Tests
 * Location: /ifx-os/engine/operations/__tests__/killSwitchAuthoritative.test.ts
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { OperationsService } from '../operationsService';
import { DistributionSafetyGuard } from '../../distribution/safety/distributionSafetyGuard';

describe('OperationsService: Authoritative Kill Switch Readback & Semantics', { timeout: 15000 }, () => {
  beforeEach(() => {
    DistributionSafetyGuard.resetConfig();
  });

  it('CASE A: requested=true, DB update fails => FAIL, no audit written', async () => {
    const mockDb = {
      from: (_table: string) => ({
        update: (_data: any) => ({
          eq: (_col: string, _val: any) => Promise.resolve({ data: null, error: new Error('DB connection reset during UPDATE') })
        }),
        select: (_cols: string) => ({
          eq: (_col: string, _val: any) => ({
            single: () => Promise.resolve({ data: { global_kill_switch: false }, error: null })
          })
        })
      })
    };

    const service = new OperationsService({ controlPlaneDb: mockDb });

    await expect(
      service.setGlobalKillSwitch(true, 'admin_user', 'ADMIN', 'Activating kill switch')
    ).rejects.toThrow(/Database error mutating Global Kill Switch/);

    const audits = await service.getAuditLog({ actorId: 'admin_user' });
    expect(audits.length).toBe(0);
  });

  it('CASE B: requested=true, update succeeds, readback fails => FAIL, no audit written', async () => {
    const mockDb = {
      from: (_table: string) => ({
        update: (_data: any) => ({
          eq: (_col: string, _val: any) => Promise.resolve({ data: { id: 1 }, error: null })
        }),
        select: (_cols: string) => ({
          eq: (_col: string, _val: any) => ({
            single: () => Promise.resolve({ data: null, error: new Error('DB timeout during SELECT readback') })
          })
        })
      })
    };

    const service = new OperationsService({ controlPlaneDb: mockDb });

    await expect(
      service.setGlobalKillSwitch(true, 'admin_user', 'ADMIN', 'Activating kill switch')
    ).rejects.toThrow(/Authoritative readback failed after Global Kill Switch update/);

    const audits = await service.getAuditLog({ actorId: 'admin_user' });
    expect(audits.length).toBe(0);
  });

  it('CASE C: requested=true, update succeeds, readback returns false => FAIL, no audit written', async () => {
    const mockDb = {
      from: (_table: string) => ({
        update: (_data: any) => ({
          eq: (_col: string, _val: any) => Promise.resolve({ data: { id: 1 }, error: null })
        }),
        select: (_cols: string) => ({
          eq: (_col: string, _val: any) => ({
            single: () => Promise.resolve({ data: { global_kill_switch: false }, error: null })
          })
        })
      })
    };

    const service = new OperationsService({ controlPlaneDb: mockDb });

    await expect(
      service.setGlobalKillSwitch(true, 'admin_user', 'ADMIN', 'Activating kill switch')
    ).rejects.toThrow(/Database readback mismatch for Global Kill Switch. Expected true, got false/);

    const audits = await service.getAuditLog({ actorId: 'admin_user' });
    expect(audits.length).toBe(0);
  });

  it('CASE D: requested=true, update succeeds, readback returns true => PASS, audit written', async () => {
    let state = { global_kill_switch: false };
    const mockDb = {
      from: (_table: string) => ({
        update: (data: any) => ({
          eq: (_col: string, _val: any) => {
            Object.assign(state, data);
            return Promise.resolve({ data: state, error: null });
          }
        }),
        select: (_cols: string) => ({
          eq: (_col: string, _val: any) => ({
            single: () => Promise.resolve({ data: { ...state }, error: null })
          })
        })
      })
    };

    const service = new OperationsService({ controlPlaneDb: mockDb });

    await service.setGlobalKillSwitch(true, 'admin_user', 'ADMIN', 'Activating kill switch');

    const audits = await service.getAuditLog({ actorId: 'admin_user' });
    expect(audits.length).toBe(1);
    expect(audits[0].action).toBe('ACTIVATE_GLOBAL_KILL_SWITCH');
    expect(audits[0].after_state.kill_switch_active).toBe(true);
  });

  it('CASE E: requested=false, update succeeds, readback returns false => PASS, audit written', async () => {
    let state = { global_kill_switch: true };
    const mockDb = {
      from: (_table: string) => ({
        update: (data: any) => ({
          eq: (_col: string, _val: any) => {
            Object.assign(state, data);
            return Promise.resolve({ data: state, error: null });
          }
        }),
        select: (_cols: string) => ({
          eq: (_col: string, _val: any) => ({
            single: () => Promise.resolve({ data: { ...state }, error: null })
          })
        })
      })
    };

    const service = new OperationsService({ controlPlaneDb: mockDb });

    await service.setGlobalKillSwitch(false, 'admin_user', 'ADMIN', 'Deactivating kill switch');

    const audits = await service.getAuditLog({ actorId: 'admin_user' });
    expect(audits.length).toBe(1);
    expect(audits[0].action).toBe('DEACTIVATE_GLOBAL_KILL_SWITCH');
    expect(audits[0].after_state.kill_switch_active).toBe(false);
  });
});
