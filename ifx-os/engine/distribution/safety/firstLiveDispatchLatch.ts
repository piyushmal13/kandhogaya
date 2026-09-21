/**
 * iFXTrades OS — First Live Dispatch Durable Latch (Phase 10.2)
 * Location: /ifx-os/engine/distribution/safety/firstLiveDispatchLatch.ts
 * 
 * Enforces a durable, atomic, one-time latch for the first physical live dispatch.
 * Survives process restarts, worker recycling, and duplicate invocations.
 * 
 * Invariants:
 * - Default state is ARMED.
 * - Exactly one transition from ARMED to CONSUMED is permitted.
 * - Once CONSUMED, any subsequent physical dispatch attempt is hard-blocked.
 */

import fs from 'fs';
import path from 'path';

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
  private static defaultFilePath = path.join(process.cwd(), 'ifx-os', 'state', 'first_live_dispatch_latch.json');
  private filePath: string;

  constructor(customPath?: string) {
    this.filePath = customPath || process.env.IFX_FIRST_LIVE_LATCH_PATH || FirstLiveDispatchLatch.defaultFilePath;
  }

  /**
   * Resolves the current state of the latch from persistent storage.
   */
  async getState(): Promise<FirstLiveDispatchState> {
    try {
      if (!fs.existsSync(this.filePath)) {
        return 'ARMED'; // Default unconsumed state
      }
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const data: LatchRecord = JSON.parse(raw);
      return data.state === 'CONSUMED' ? 'CONSUMED' : 'ARMED';
    } catch {
      // In case of read failure or corruption, fail-closed to CONSUMED for safety
      return 'CONSUMED';
    }
  }

  /**
   * Atomically transitions the latch from ARMED to CONSUMED.
   * Returns true if transition succeeded, false if already CONSUMED.
   */
  async consume(metadata?: LatchRecord['consumed_by']): Promise<boolean> {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const lockPath = `${this.filePath}.lock`;
    let lockFd: number | null = null;

    // Spin-wait lock acquisition for cross-process mutual exclusion (max 2 seconds)
    const start = Date.now();
    while (lockFd === null) {
      try {
        lockFd = fs.openSync(lockPath, 'wx'); // Exclusive creation
      } catch (err: any) {
        if (err.code === 'EEXIST') {
          if (Date.now() - start > 2000) {
            // Lock timeout; break lock if stale
            try { fs.unlinkSync(lockPath); } catch {}
          }
          await new Promise(resolve => setTimeout(resolve, 25));
        } else {
          throw err;
        }
      }
    }

    try {
      // Check existing state under lock
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        try {
          const current: LatchRecord = JSON.parse(raw);
          if (current.state === 'CONSUMED') {
            return false; // Already consumed
          }
        } catch {
          return false; // Corrupted file, fail-closed
        }
      }

      const newRecord: LatchRecord = {
        state: 'CONSUMED',
        updated_at: new Date().toISOString(),
        consumed_by: metadata
      };

      // Atomic write via temp file rename
      const tempPath = `${this.filePath}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`;
      fs.writeFileSync(tempPath, JSON.stringify(newRecord, null, 2), 'utf8');
      
      try {
        fs.renameSync(tempPath, this.filePath);
      } catch {
        // Fallback for systems where renameSync cannot overwrite
        fs.copyFileSync(tempPath, this.filePath);
        try { fs.unlinkSync(tempPath); } catch {}
      }

      return true;
    } finally {
      if (lockFd !== null) {
        try { fs.closeSync(lockFd); } catch {}
        try { fs.unlinkSync(lockPath); } catch {}
      }
    }
  }

  /**
   * Resets the latch to ARMED (Strictly for unit and integration testing fixtures).
   */
  async resetForTesting(): Promise<void> {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const record: LatchRecord = {
      state: 'ARMED',
      updated_at: new Date().toISOString()
    };
    fs.writeFileSync(this.filePath, JSON.stringify(record, null, 2), 'utf8');
  }
}
