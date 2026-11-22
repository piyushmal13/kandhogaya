/**
 * iFXTrades OS — First Live Dispatch Durable Latch (Phase 10.2.1)
 * Location: /ifx-os/engine/distribution/safety/firstLiveDispatchLatch.ts
 * 
 * Enforces a durable, atomic, one-time latch for the first physical live dispatch.
 * Survives process restarts, worker recycling, and duplicate invocations.
 * Backed by PostgreSQL authoritative control plane.
 * 
 * Invariants:
 * - Default state is ARMED.
 * - Exactly one transition from ARMED to CONSUMED is permitted.
 * - Once CONSUMED, any subsequent physical dispatch attempt is hard-blocked.
 */

import { getControlPlaneDb } from '../../persistence/controlPlaneDb';

export type FirstLiveDispatchState = 'ARMED' | 'CONSUMED';

export interface LatchRecord {
  state: FirstLiveDispatchState;
  updated_at: string;
  consumed_by?: {
    approval_id?: string;
    operator_id?: string;
    channel?: string;
    destination?: string;
    correlation_id?: string;
  };
}

export class FirstLiveDispatchLatch {
  private injectedDb: any = null;

  // Keep the client lazy in production. The writable accessor preserves the
  // existing test-fixture seam without constructing a service-role client at import time.
  private get db() {
    return this.injectedDb ?? getControlPlaneDb();
  }

  private set db(client: any) {
    this.injectedDb = client;
  }

  // Test-only in-memory state
  private static testState: FirstLiveDispatchState = 'ARMED';

  /**
   * Resolves the current state of the latch from PostgreSQL.
   */
  async getState(): Promise<FirstLiveDispatchState> {
    if (process.env.NODE_ENV === 'test') return FirstLiveDispatchLatch.testState;

    try {
      const { data, error } = await this.db
        .from('ifx_distribution_control_state')
        .select('first_live_latch_state')
        .eq('id', 1)
        .single();

      if (error || !data) {
        // Fail-closed behavior
        return 'CONSUMED';
      }

      return data.first_live_latch_state as FirstLiveDispatchState;
    } catch {
      // In case of read failure or DB unavailability, fail-closed to CONSUMED for safety
      return 'CONSUMED';
    }
  }

  /**
   * Atomically transitions the latch from ARMED to CONSUMED.
   * Returns true if transition succeeded, false if already CONSUMED or DB failed.
   */
  async consume(metadata?: LatchRecord['consumed_by']): Promise<boolean> {
    if (process.env.NODE_ENV === 'test') {
      if (FirstLiveDispatchLatch.testState === 'CONSUMED') return false;
      FirstLiveDispatchLatch.testState = 'CONSUMED';
      return true;
    }

    try {
      // Atomic claim: only succeeds if currently ARMED and not frozen
      const { data, error } = await this.db
        .from('ifx_distribution_control_state')
        .update({
          first_live_latch_state: 'CONSUMED',
          latch_consumed_at: new Date().toISOString(),
          latch_consumed_by: metadata || {}
        })
        .eq('id', 1)
        .eq('first_live_latch_state', 'ARMED')
        .eq('frozen', false)
        .select()
        .single();

      if (error) {
        // Update failed (e.g. race condition where no rows matched the WHERE clause)
        return false;
      }

      return !!data;
    } catch {
      // In case of DB unavailability during write, fail-closed
      return false;
    }
  }

  /**
   * Resets the latch to ARMED (Strictly for unit and integration testing fixtures).
   * Strictly forbidden in production environments.
   */
  async resetForTesting(): Promise<void> {
    if (process.env.NODE_ENV === 'test') {
      FirstLiveDispatchLatch.testState = 'ARMED';
      return;
    }
    throw new Error('resetForTesting is forbidden outside NODE_ENV=test');
  }
}
