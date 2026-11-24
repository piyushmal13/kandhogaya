import { getControlPlaneDb } from './controlPlaneDb';
import { NormalizedIntakeRecord } from '../ingest/types';

export interface MacroNewsPersistResult {
  accepted: number;
  duplicates: number;
}

export class MacroNewsRepository {
  async persistIntakeRecords(records: NormalizedIntakeRecord[]): Promise<MacroNewsPersistResult> {
    if (records.length === 0) return { accepted: 0, duplicates: 0 };

    const db = getControlPlaneDb();
    let accepted = 0;
    let duplicates = 0;

    for (const record of records) {
      if (!record.canonical_url || !record.headline.trim()) {
        throw new Error(`MacroNewsPersistenceError: malformed intake record from ${record.source_id}`);
      }

      const fetchedAt = new Date().toISOString();
      const publishedAt = record.published_at || record.discovered_at;
      const row = {
        source_id: record.source_id,
        external_id: record.external_id,
        canonical_url: record.canonical_url,
        source_url: record.canonical_url,
        publisher_url: record.canonical_url,
        headline: record.headline,
        summary: record.raw_excerpt || record.headline,
        permitted_excerpt: record.raw_excerpt,
        category: inferCategory(record),
        sentiment: 'neutral',
        impact_score: 1,
        affected_pairs: inferPairs(record.asset_hints),
        source_name: record.source_name,
        source: record.source_name,
        published_at: publishedAt,
        fetched_at: fetchedAt,
        checksum: record.raw_checksum,
        language: 'en',
        processing_status: 'verified'
      };

      const { data, error } = await db
        .from('macro_news')
        .upsert(row, { onConflict: 'source_id,external_id', ignoreDuplicates: true })
        .select('id');

      if (error) {
        throw new Error(`MacroNewsPersistenceError: ${error.message}`);
      }

      if (Array.isArray(data) && data.length > 0) accepted++;
      else duplicates++;
    }

    return { accepted, duplicates };
  }

  async persistSourceHealth(entry: {
    sourceId: string;
    etag?: string | null;
    lastModified?: string | null;
    contentChecksum: string;
    lastCheckedAt: string;
    lastSuccessAt?: string | null;
    lastFailureAt?: string | null;
    consecutiveFailures?: number;
    lastHttpStatus?: number;
    latencyMs?: number;
    itemsLastRun?: number;
    healthState?: string;
    lastError?: string | null;
  }): Promise<void> {
    const db = getControlPlaneDb();
    const { error } = await db.from('ifx_source_health').upsert({
      source_id: entry.sourceId,
      etag: entry.etag || null,
      last_modified: entry.lastModified || null,
      content_checksum: entry.contentChecksum,
      last_checked_at: entry.lastCheckedAt,
      last_success_at: entry.lastSuccessAt || null,
      last_failure_at: entry.lastFailureAt || null,
      consecutive_failures: entry.consecutiveFailures || 0,
      last_http_status: entry.lastHttpStatus,
      latency_ms: entry.latencyMs,
      items_last_run: entry.itemsLastRun || 0,
      health_state: entry.healthState || 'UNKNOWN',
      last_error: entry.lastError || null,
      updated_at: new Date().toISOString()
    }, { onConflict: 'source_id' });

    if (error) throw new Error(`SourceHealthPersistenceError: ${error.message}`);
  }
}

function inferCategory(record: NormalizedIntakeRecord): 'gold' | 'majors' | 'crypto' | 'macro' {
  const text = `${record.headline} ${record.raw_excerpt}`.toLowerCase();
  if (/gold|xau|bullion|silver|xag/.test(text)) return 'gold';
  if (/bitcoin|btc|ethereum|crypto|digital asset/.test(text)) return 'crypto';
  if (record.asset_hints.includes('forex') || /currency|fx | eur|usd|jpy|gbp|central bank/.test(text)) return 'majors';
  return 'macro';
}

function inferPairs(assetHints: string[]): string[] {
  return assetHints.includes('forex') ? ['EUR/USD', 'USD/JPY', 'GBP/USD'] : [];
}
