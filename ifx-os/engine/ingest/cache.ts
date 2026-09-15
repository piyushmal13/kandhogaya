/**
 * iFXTrades OS — Fetch Cache Abstraction & In-Memory Implementation
 * Location: /ifx-os/engine/ingest/cache.ts
 */

import { FetchCache, FetchCacheEntry } from './types';

/**
 * In-Memory deterministic cache for conditional HTTP requests (ETag & Last-Modified).
 */
export class InMemoryFetchCache implements FetchCache {
  private readonly store = new Map<string, FetchCacheEntry>();

  async get(sourceId: string): Promise<FetchCacheEntry | null> {
    return this.store.get(sourceId) || null;
  }

  async set(sourceId: string, entry: FetchCacheEntry): Promise<void> {
    this.store.set(sourceId, entry);
  }

  async clear(sourceId?: string): Promise<void> {
    if (sourceId) {
      this.store.delete(sourceId);
    } else {
      this.store.clear();
    }
  }

  size(): number {
    return this.store.size;
  }
}

// Default singleton instance for runtime operations
export const defaultFetchCache: FetchCache = new InMemoryFetchCache();
