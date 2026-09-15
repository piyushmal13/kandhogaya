/**
 * iFXTrades OS — Deterministic Research Cache
 * Location: /ifx-os/engine/ai/cache/researchCache.ts
 * 
 * Generates deterministic cache keys:
 * sha256(event_id + event_version + prompt_version + model + model_version + input_hash)
 * Prevents redundant LLM calls when inputs and models remain identical.
 */

import { createHash } from 'crypto';
import { StructuredIntelligence } from '../../../contracts/intelligence';

export interface ResearchKeyParams {
  eventId: string;
  eventVersion: string | number;
  promptVersion: string;
  model: string;
  modelVersion: string;
  inputHash: string;
}

export function computeResearchKey(params: ResearchKeyParams): string {
  const seed = [
    params.eventId,
    String(params.eventVersion),
    params.promptVersion,
    params.model,
    params.modelVersion,
    params.inputHash
  ].join(':');

  return createHash('sha256').update(seed).digest('hex');
}

export function computeInputHash(data: unknown): string {
  const json = JSON.stringify(data);
  return createHash('sha256').update(json).digest('hex');
}

export interface ResearchCache {
  get(key: string): Promise<StructuredIntelligence | null>;
  set(key: string, intelligence: StructuredIntelligence, ttlMs?: number): Promise<void>;
  has(key: string): Promise<boolean>;
  clear(): Promise<void>;
}

export class InMemoryResearchCache implements ResearchCache {
  private cache = new Map<string, { data: StructuredIntelligence; expiresAt?: number }>();

  public async get(key: string): Promise<StructuredIntelligence | null> {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    return entry.data;
  }

  public async set(key: string, intelligence: StructuredIntelligence, ttlMs?: number): Promise<void> {
    const expiresAt = ttlMs ? Date.now() + ttlMs : undefined;
    this.cache.set(key, { data: intelligence, expiresAt });
  }

  public async has(key: string): Promise<boolean> {
    const item = await this.get(key);
    return item !== null;
  }

  public async clear(): Promise<void> {
    this.cache.clear();
  }
}
