/**
 * iFXTrades OS — freezeLiveDispatch Authoritative Readback Tests
 * Location: /ifx-os/engine/distribution/__tests__/freezeAuthoritative.test.ts
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { DistributionSafetyGuard } from '../safety/distributionSafetyGuard';

describe('DistributionSafetyGuard: freezeLiveDispatch Authoritative Persistence', () => {
  beforeEach(() => {
    DistributionSafetyGuard.resetConfig();
  });

  afterEach(() => {
    DistributionSafetyGuard.resetConfig();
  });

  it('throws critical error when DB update fails', async () => {
    const mockDb = {
      from: (_table: string) => ({
        update: (_data: any) => ({
          eq: (_col: string, _val: any) => Promise.resolve({ data: null, error: new Error('Network timeout on UPDATE') })
        }),
        select: (_cols: string) => ({
          eq: (_col: string, _val: any) => ({
            single: () => Promise.resolve({ data: { frozen: true, mode: 'SHADOW', global_kill_switch: true }, error: null })
          })
        })
      })
    };

    DistributionSafetyGuard.setDbForTesting(mockDb);

    await expect(DistributionSafetyGuard.freezeLiveDispatch()).rejects.toThrow(
      /CRITICAL: Database failure while attempting to freeze live dispatch/
    );
  });

  it('throws critical error and does not claim success when SELECT readback fails', async () => {
    const mockDb = {
      from: (_table: string) => ({
        update: (_data: any) => ({
          eq: (_col: string, _val: any) => Promise.resolve({ data: { id: 1 }, error: null })
        }),
        select: (_cols: string) => ({
          eq: (_col: string, _val: any) => ({
            single: () => Promise.resolve({ data: null, error: new Error('Connection closed on SELECT') })
          })
        })
      })
    };

    DistributionSafetyGuard.setDbForTesting(mockDb);

    await expect(DistributionSafetyGuard.freezeLiveDispatch()).rejects.toThrow(
      /CRITICAL: Failed to read authoritative control state after freeze/
    );
  });

  it('throws critical error when persisted values mismatch (e.g., frozen is not true)', async () => {
    const mockDb = {
      from: (_table: string) => ({
        update: (_data: any) => ({
          eq: (_col: string, _val: any) => Promise.resolve({ data: { id: 1 }, error: null })
        }),
        select: (_cols: string) => ({
          eq: (_col: string, _val: any) => ({
            single: () => Promise.resolve({ data: { frozen: false, mode: 'SHADOW', global_kill_switch: true }, error: null })
          })
        })
      })
    };

    DistributionSafetyGuard.setDbForTesting(mockDb);

    await expect(DistributionSafetyGuard.freezeLiveDispatch()).rejects.toThrow(
      /CRITICAL: Database state mismatch after freeze. Expected frozen=true/
    );
  });

  it('throws critical error when persisted mode is not SHADOW', async () => {
    const mockDb = {
      from: (_table: string) => ({
        update: (_data: any) => ({
          eq: (_col: string, _val: any) => Promise.resolve({ data: { id: 1 }, error: null })
        }),
        select: (_cols: string) => ({
          eq: (_col: string, _val: any) => ({
            single: () => Promise.resolve({ data: { frozen: true, mode: 'LIVE', global_kill_switch: true }, error: null })
          })
        })
      })
    };

    DistributionSafetyGuard.setDbForTesting(mockDb);

    await expect(DistributionSafetyGuard.freezeLiveDispatch()).rejects.toThrow(
      /CRITICAL: Database state mismatch after freeze/
    );
  });

  it('returns successfully when DB update succeeds and SELECT confirms frozen=true, mode=SHADOW, global_kill_switch=true', async () => {
    let persistedRow = {
      frozen: false,
      mode: 'LIVE',
      global_kill_switch: false
    };

    const mockDb = {
      from: (_table: string) => ({
        update: (data: any) => ({
          eq: (_col: string, _val: any) => {
            Object.assign(persistedRow, data);
            return Promise.resolve({ data: persistedRow, error: null });
          }
        }),
        select: (_cols: string) => ({
          eq: (_col: string, _val: any) => ({
            single: () => Promise.resolve({ data: { ...persistedRow }, error: null })
          })
        })
      })
    };

    DistributionSafetyGuard.setDbForTesting(mockDb);

    await expect(DistributionSafetyGuard.freezeLiveDispatch()).resolves.toBeUndefined();
    expect(persistedRow.frozen).toBe(true);
    expect(persistedRow.mode).toBe('SHADOW');
    expect(persistedRow.global_kill_switch).toBe(true);
  });
});
