/**
 * iFXTrades OS — Production resetForTesting Safety Tests
 * Location: /ifx-os/engine/distribution/__tests__/productionResetForbidden.test.ts
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { DurableAuthorizationStore } from '../safety/durableAuthorizationStore';
import { FirstLiveDispatchLatch } from '../safety/firstLiveDispatchLatch';

describe('resetForTesting Safety Invariant (Production Hardening)', () => {
  const originalEnv = process.env.NODE_ENV;

  beforeEach(() => {
    process.env.NODE_ENV = 'test';
  });

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
  });

  it('DurableAuthorizationStore.resetForTesting throws when NODE_ENV=production and executes ZERO db mutations', async () => {
    process.env.NODE_ENV = 'production';

    const store = new DurableAuthorizationStore();

    let dbCalled = false;
    // Monkey patch db on instance if accessed to ensure zero calls
    (store as any).db = {
      from: () => {
        dbCalled = true;
        return {
          delete: () => {
            dbCalled = true;
            return {
              neq: () => {
                dbCalled = true;
                return Promise.resolve({ data: null, error: null });
              }
            };
          }
        };
      }
    };

    await expect(store.resetForTesting()).rejects.toThrow(
      'resetForTesting is forbidden outside NODE_ENV=test'
    );

    expect(dbCalled).toBe(false);
  });

  it('FirstLiveDispatchLatch.resetForTesting throws when NODE_ENV=production and executes ZERO db mutations', async () => {
    process.env.NODE_ENV = 'production';

    const latch = new FirstLiveDispatchLatch();

    let dbCalled = false;
    (latch as any).db = {
      from: () => {
        dbCalled = true;
        return {
          update: () => {
            dbCalled = true;
            return {
              eq: () => {
                dbCalled = true;
                return Promise.resolve({ data: null, error: null });
              }
            };
          }
        };
      }
    };

    await expect(latch.resetForTesting()).rejects.toThrow(
      'resetForTesting is forbidden outside NODE_ENV=test'
    );

    expect(dbCalled).toBe(false);
  });

  it('DurableAuthorizationStore.resetForTesting succeeds when NODE_ENV=test', async () => {
    process.env.NODE_ENV = 'test';
    const store = new DurableAuthorizationStore();
    await expect(store.resetForTesting()).resolves.toBeUndefined();
  });

  it('FirstLiveDispatchLatch.resetForTesting succeeds when NODE_ENV=test', async () => {
    process.env.NODE_ENV = 'test';
    const latch = new FirstLiveDispatchLatch();
    await expect(latch.resetForTesting()).resolves.toBeUndefined();
  });
});
