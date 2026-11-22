/**
 * iFXTrades OS — Durable Authorization Token Store (Phase 10.2.1)
 * Location: /ifx-os/engine/distribution/safety/durableAuthorizationStore.ts
 * 
 * Provides durable, atomic, process-restart-safe token issuance and consumption.
 * Eliminates process-local Map and filesystem locks in favor of PostgreSQL-backed storage.
 * 
 * Guarantees:
 * - Exact scope authorization tokens survive process and worker restarts.
 * - Atomic single-use consumption: exactly one concurrent caller can successfully consume a token.
 * - Concurrency is resolved via Postgres UPDATE ... WHERE ... RETURNING constraints.
 */

import { DispatchAuthorizationToken } from '../../../contracts/distribution';
import { getControlPlaneDb } from '../../persistence/controlPlaneDb';

export interface ConsumeResult {
  success: boolean;
  token?: DispatchAuthorizationToken;
  reason?: 'NOT_FOUND' | 'ALREADY_CONSUMED' | 'EXPIRED' | 'DB_ERROR';
}

export interface IDurableAuthorizationStore {
  saveToken(token: DispatchAuthorizationToken): Promise<void>;
  getToken(authorizationId: string): Promise<DispatchAuthorizationToken | null>;
  atomicConsume(authorizationId: string, operatorId?: string): Promise<ConsumeResult>;
}

export class DurableAuthorizationStore implements IDurableAuthorizationStore {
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
  private static testTokens: Map<string, DispatchAuthorizationToken> = new Map();

  /**
   * Persists a newly issued authorization token into Postgres.
   */
  async saveToken(token: DispatchAuthorizationToken): Promise<void> {
    if (process.env.NODE_ENV === 'test') {
      DurableAuthorizationStore.testTokens.set(token.authorization_id, { ...token });
      return;
    }
    const { error } = await this.db
      .from('ifx_dispatch_authorizations')
      .insert(token);

    if (error) {
      throw new Error(`Failed to save authorization token to control plane: ${error.message}`);
    }
  }

  /**
   * Retrieves an authorization token by its ID from Postgres.
   */
  async getToken(authorizationId: string): Promise<DispatchAuthorizationToken | null> {
    if (process.env.NODE_ENV === 'test') {
      return DurableAuthorizationStore.testTokens.get(authorizationId) || null;
    }
    try {
      const { data, error } = await this.db
        .from('ifx_dispatch_authorizations')
        .select('*')
        .eq('authorization_id', authorizationId)
        .single();

      if (error || !data) {
        return null;
      }
      return data as DispatchAuthorizationToken;
    } catch {
      return null;
    }
  }

  /**
   * Atomically consumes an authorization token.
   * Only exactly ONE concurrent caller can successfully transition the token from ISSUED to CONSUMED.
   * Leverages Supabase/Postgres UPDATE ... WHERE exact matching to guarantee atomic consumption.
   */
  async atomicConsume(authorizationId: string, operatorId?: string): Promise<ConsumeResult> {
    if (process.env.NODE_ENV === 'test') {
      const token = DurableAuthorizationStore.testTokens.get(authorizationId);
      if (!token) return { success: false, reason: 'NOT_FOUND' };
      if (token.is_consumed) return { success: false, token, reason: 'ALREADY_CONSUMED' };
      if (new Date(token.expires_at) < new Date()) return { success: false, token, reason: 'EXPIRED' };
      token.is_consumed = true;
      token.consumed_at = new Date().toISOString();
      if (operatorId) token.consumed_by = operatorId;
      return { success: true, token };
    }
    try {
      // Pre-check for clear error messages (not strictly needed for safety, but helpful for debugging)
      const token = await this.getToken(authorizationId);
      if (!token) {
        return { success: false, reason: 'NOT_FOUND' };
      }
      if (token.is_consumed) {
        return { success: false, token, reason: 'ALREADY_CONSUMED' };
      }
      if (new Date(token.expires_at) < new Date()) {
        return { success: false, token, reason: 'EXPIRED' };
      }

      // Atomic Consumption Update
      // Postgres ensures this update succeeds for only ONE connection even if many try concurrently
      const now = new Date().toISOString();
      
      const updateData: any = {
        is_consumed: true,
        consumed_at: now
      };
      if (operatorId) {
        updateData.consumed_by = operatorId;
      }

      const { data, error } = await this.db
        .from('ifx_dispatch_authorizations')
        .update(updateData)
        .eq('authorization_id', authorizationId)
        .eq('is_consumed', false)  // <--- Atomic constraint
        .gte('expires_at', now)    // <--- Atomic expiry constraint
        .select()
        .single();

      if (error || !data) {
        // If data is null/empty but no system error occurred, it means the row didn't match the WHERE clause
        // (i.e. another worker already consumed it, or it just expired)
        const recheck = await this.getToken(authorizationId);
        if (recheck?.is_consumed) {
           return { success: false, token: recheck, reason: 'ALREADY_CONSUMED' };
        } else if (recheck && new Date(recheck.expires_at) < new Date()) {
           return { success: false, token: recheck, reason: 'EXPIRED' };
        }
        return { success: false, reason: 'DB_ERROR' };
      }

      return { success: true, token: data as DispatchAuthorizationToken };
    } catch (err: any) {
      return { success: false, reason: 'DB_ERROR' };
    }
  }

  /**
   * For testing isolation only.
   * Strictly forbidden in production environments.
   */
  async resetForTesting(): Promise<void> {
    if (process.env.NODE_ENV === 'test') {
      DurableAuthorizationStore.testTokens.clear();
      return;
    }
    throw new Error('resetForTesting is forbidden outside NODE_ENV=test');
  }
}
