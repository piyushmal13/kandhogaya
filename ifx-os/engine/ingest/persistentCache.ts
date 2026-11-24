import { FetchCache, FetchCacheEntry } from './types';
import { getControlPlaneDb } from '../persistence/controlPlaneDb';

export class SupabaseFetchCache implements FetchCache {
  async get(sourceId: string): Promise<FetchCacheEntry | null> {
    const db = getControlPlaneDb();
    const { data, error } = await db
      .from('ifx_source_health')
      .select('source_id,etag,last_modified,content_checksum,last_checked_at,last_success_at')
      .eq('source_id', sourceId)
      .maybeSingle();

    if (error) throw new Error(`SourceCacheReadError: ${error.message}`);
    if (!data) return null;

    return {
      sourceId: data.source_id,
      etag: data.etag,
      lastModified: data.last_modified,
      lastSuccessAt: data.last_success_at || data.last_checked_at,
      lastCheckedAt: data.last_checked_at,
      contentChecksum: data.content_checksum || ''
    };
  }

  async set(sourceId: string, entry: FetchCacheEntry): Promise<void> {
    const db = getControlPlaneDb();
    const { error } = await db.from('ifx_source_health').upsert({
      source_id: sourceId,
      etag: entry.etag || null,
      last_modified: entry.lastModified || null,
      content_checksum: entry.contentChecksum,
      last_checked_at: entry.lastCheckedAt,
      last_success_at: entry.lastSuccessAt,
      updated_at: new Date().toISOString()
    }, { onConflict: 'source_id' });

    if (error) throw new Error(`SourceCacheWriteError: ${error.message}`);
  }

  async clear(sourceId?: string): Promise<void> {
    const db = getControlPlaneDb();
    let query = db.from('ifx_source_health').delete();
    if (sourceId) query = query.eq('source_id', sourceId);
    const { error } = await query;
    if (error) throw new Error(`SourceCacheClearError: ${error.message}`);
  }
}
