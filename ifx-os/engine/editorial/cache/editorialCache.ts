/**
 * iFXTrades OS — Deterministic Editorial & Variant Cache
 * Location: /ifx-os/engine/editorial/cache/editorialCache.ts
 * 
 * Generates deterministic cache keys:
 * editorial_key = sha256(event_id + research_id + prompt_version + policy_version + input_hash)
 * variant_key = sha256(editorial_id + channel + policy_version + editorial_hash)
 */

import { createHash } from 'crypto';
import { CanonicalEditorialObject, ChannelVariant, EditorialChannel } from '../../../contracts/editorial';

export interface EditorialKeyParams {
  eventId: string;
  researchId: string;
  promptVersion: string;
  policyVersion: string;
  inputHash: string;
}

export function computeEditorialKey(params: EditorialKeyParams): string {
  const seed = [
    params.eventId,
    params.researchId,
    params.promptVersion,
    params.policyVersion,
    params.inputHash
  ].join(':');

  return createHash('sha256').update(seed).digest('hex');
}

export interface VariantKeyParams {
  editorialId: string;
  channel: EditorialChannel;
  policyVersion: string;
  editorialHash: string;
}

export function computeVariantKey(params: VariantKeyParams): string {
  const seed = [
    params.editorialId,
    params.channel,
    params.policyVersion,
    params.editorialHash
  ].join(':');

  return createHash('sha256').update(seed).digest('hex');
}

export interface EditorialCache {
  get(key: string): Promise<CanonicalEditorialObject | null>;
  set(key: string, editorial: CanonicalEditorialObject, ttlMs?: number): Promise<void>;
  has(key: string): Promise<boolean>;
  clear(): Promise<void>;
}

export class InMemoryEditorialCache implements EditorialCache {
  private cache = new Map<string, { data: CanonicalEditorialObject; expiresAt?: number }>();

  public async get(key: string): Promise<CanonicalEditorialObject | null> {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    return entry.data;
  }

  public async set(key: string, editorial: CanonicalEditorialObject, ttlMs?: number): Promise<void> {
    const expiresAt = ttlMs ? Date.now() + ttlMs : undefined;
    this.cache.set(key, { data: editorial, expiresAt });
  }

  public async has(key: string): Promise<boolean> {
    const item = await this.get(key);
    return item !== null;
  }

  public async clear(): Promise<void> {
    this.cache.clear();
  }
}
