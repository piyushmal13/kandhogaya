/**
 * iFXTrades OS — Durable Authorization Token Store (Phase 10.2)
 * Location: /ifx-os/engine/distribution/safety/durableAuthorizationStore.ts
 * 
 * Provides durable, atomic, process-restart-safe token issuance and consumption.
 * Eliminates process-local Map storage in favor of persistent, atomic-locking storage.
 * 
 * Guarantees:
 * - Exact scope authorization tokens survive process and worker restarts.
 * - Atomic single-use consumption: exactly one concurrent caller can successfully consume a token.
 * - Cross-process locking ensures mutual exclusion across multiple instances or duplicate CLI executions.
 */

import fs from 'fs';
import path from 'path';
import { DispatchAuthorizationToken } from '../../../contracts/distribution';

export interface ConsumeResult {
  success: boolean;
  token?: DispatchAuthorizationToken;
  reason?: 'NOT_FOUND' | 'ALREADY_CONSUMED' | 'EXPIRED' | 'LOCK_ERROR';
}

export interface IDurableAuthorizationStore {
  saveToken(token: DispatchAuthorizationToken): Promise<void>;
  getToken(authorizationId: string): Promise<DispatchAuthorizationToken | null>;
  atomicConsume(authorizationId: string, operatorId?: string): Promise<ConsumeResult>;
  resetForTesting?(): Promise<void>;
}

interface StoredTokensRecord {
  [authorizationId: string]: DispatchAuthorizationToken;
}

export class DurableAuthorizationStore implements IDurableAuthorizationStore {
  private static defaultFilePath = path.join(process.cwd(), 'ifx-os', 'state', 'dispatch_authorizations.json');
  private filePath: string;
  private lockPath: string;

  constructor(customPath?: string) {
    this.filePath = customPath || process.env.IFX_AUTH_STORE_PATH || DurableAuthorizationStore.defaultFilePath;
    this.lockPath = `${this.filePath}.lock`;
  }

  /**
   * Acquire cross-process exclusive spin-lock with exponential backoff.
   */
  private async acquireLock(maxAttempts = 50, initialDelayMs = 20): Promise<boolean> {
    const dir = path.dirname(this.lockPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    let delay = initialDelayMs;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        const fd = fs.openSync(this.lockPath, 'wx');
        fs.writeSync(fd, `${process.pid}\n${Date.now()}`);
        fs.closeSync(fd);
        return true;
      } catch (err: any) {
        if (err.code !== 'EEXIST') {
          return false;
        }

        // Stale lock detection (older than 10 seconds)
        try {
          const stat = fs.statSync(this.lockPath);
          if (Date.now() - stat.mtimeMs > 10000) {
            fs.unlinkSync(this.lockPath);
            continue;
          }
        } catch {
          // File might have been unlinked concurrently
        }

        await new Promise((resolve) => setTimeout(resolve, delay));
        delay = Math.min(delay * 1.5, 200);
      }
    }
    return false;
  }

  /**
   * Release exclusive lock.
   */
  private releaseLock(): void {
    try {
      if (fs.existsSync(this.lockPath)) {
        fs.unlinkSync(this.lockPath);
      }
    } catch {
      // Ignore cleanup error
    }
  }

  /**
   * Read all stored tokens safely.
   */
  private readStore(): StoredTokensRecord {
    try {
      if (!fs.existsSync(this.filePath)) {
        return {};
      }
      const raw = fs.readFileSync(this.filePath, 'utf8');
      return JSON.parse(raw) as StoredTokensRecord;
    } catch {
      return {};
    }
  }

  /**
   * Atomically write store to disk.
   */
  private writeStore(data: StoredTokensRecord): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tempFile = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tempFile, this.filePath);
  }

  /**
   * Persists a newly issued authorization token.
   */
  async saveToken(token: DispatchAuthorizationToken): Promise<void> {
    const locked = await this.acquireLock();
    if (!locked) {
      throw new Error('Failed to acquire storage lock for saveToken');
    }
    try {
      const store = this.readStore();
      store[token.authorization_id] = { ...token };
      this.writeStore(store);
    } finally {
      this.releaseLock();
    }
  }

  /**
   * Retrieves an authorization token by its ID.
   */
  async getToken(authorizationId: string): Promise<DispatchAuthorizationToken | null> {
    const locked = await this.acquireLock();
    if (!locked) {
      throw new Error('Failed to acquire storage lock for getToken');
    }
    try {
      const store = this.readStore();
      return store[authorizationId] ? { ...store[authorizationId] } : null;
    } finally {
      this.releaseLock();
    }
  }

  /**
   * Atomically consumes an authorization token.
   * Only exactly ONE concurrent caller can successfully transition the token from ISSUED to CONSUMED.
   */
  async atomicConsume(authorizationId: string, operatorId?: string): Promise<ConsumeResult> {
    const locked = await this.acquireLock();
    if (!locked) {
      return { success: false, reason: 'LOCK_ERROR' };
    }

    try {
      const store = this.readStore();
      const token = store[authorizationId];

      if (!token) {
        return { success: false, reason: 'NOT_FOUND' };
      }

      if (token.is_consumed) {
        return { success: false, token: { ...token }, reason: 'ALREADY_CONSUMED' };
      }

      const now = new Date();
      if (new Date(token.expires_at) < now) {
        return { success: false, token: { ...token }, reason: 'EXPIRED' };
      }

      // Atomically mark as consumed
      token.is_consumed = true;
      token.consumed_at = now.toISOString();
      if (operatorId) {
        token.consumed_by = operatorId;
      }

      store[authorizationId] = token;
      this.writeStore(store);

      return { success: true, token: { ...token } };
    } finally {
      this.releaseLock();
    }
  }

  /**
   * For testing isolation only.
   */
  async resetForTesting(): Promise<void> {
    const locked = await this.acquireLock();
    try {
      if (fs.existsSync(this.filePath)) {
        fs.unlinkSync(this.filePath);
      }
    } finally {
      if (locked) {
        this.releaseLock();
      }
    }
  }
}
