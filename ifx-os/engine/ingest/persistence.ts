/**
 * iFXTrades OS — Durable Ingestion Persistence & Database Synchronization Layer
 * Location: /ifx-os/engine/ingest/persistence.ts
 *
 * Implements Section 7 of the Master Engineering Directive:
 * - Transaction-safe persistence of intake items into PostgreSQL/Supabase
 * - Database-level deduplication via unique constraints on (publisher_id, content_checksum)
 *   and canonical_url
 * - Media provenance tracking in public.article_media
 * - Backward-compatible synchronization to public.macro_news & ifx_events
 * - Durable logging into public.ingestion_jobs
 */

import { supabaseAdmin } from '../../../server-api/utils/supabase';
import { NormalizedIntakeRecord, SourceRegistryConfig } from './types';
import { logger } from '../logging';

export interface PersistBatchOptions {
  sourceConfig: SourceRegistryConfig;
  items: NormalizedIntakeRecord[];
  durationMs: number;
  httpStatus?: number;
  error?: string;
  triggerType?: 'scheduled' | 'manual' | 'cli' | 'cron';
}

export interface PersistenceResult {
  jobId: string;
  persistedCount: number;
  duplicateCount: number;
  errorCount: number;
  errors: string[];
}

export class IngestionPersistenceService {
  /**
   * Synchronizes the runtime registry catalogue to the publishers table.
   */
  public async syncPublishers(configs: SourceRegistryConfig[]): Promise<void> {
    for (const config of configs) {
      try {
        const slug = config.id.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const category = config.type === 'central_bank' ? 'central_bank'
          : config.type === 'government_agency' ? 'regulatory'
          : config.id.includes('GOLD') ? 'gold'
          : config.id.includes('OIL') ? 'commodities'
          : config.id.includes('COIN') ? 'crypto'
          : 'forex';
        const country = config.id.includes('FED') || config.id.includes('SEC') || config.id.includes('CFTC') ? 'US'
          : config.id.includes('ECB') || config.id.includes('EUROSTAT') ? 'EU'
          : config.id.includes('BOE') || config.id.includes('FCA') ? 'GB'
          : config.id.includes('BOJ') ? 'JP'
          : 'GLOBAL';
        const websiteUrl = new URL(config.feedUrl).origin;

        // Insert new publishers as pending review. Ignore conflicts so a scheduled
        // registry sync never resets an administrator's approval or terms review.
        const { error: insertError } = await supabaseAdmin
          .from('publishers')
          .upsert({
            id: config.id,
            name: config.name,
            slug,
            tier: config.tier,
            category,
            country,
            website_url: websiteUrl,
            feed_url: config.feedUrl,
            feed_type: 'rss',
            credibility_score: 0,
            status: config.enabled ? 'pending_review' : 'suspended',
            allowed_usage: 'Unverified — review publisher terms before publication',
            attribution_text: config.name,
            polling_interval_seconds: config.pollingIntervalSeconds,
            rate_limit_per_minute: config.rateLimitPerMinute,
            supports_conditional_requests: config.supportsConditionalRequests,
            updated_at: new Date().toISOString()
          }, { onConflict: 'id', ignoreDuplicates: true });
        if (insertError) throw insertError;

        // Keep technical feed configuration current without overwriting the
        // editorial/legal approval state, permitted-use notes or reviewed score.
        const { error: updateError } = await supabaseAdmin
          .from('publishers')
          .update({
            name: config.name,
            slug,
            tier: config.tier,
            category,
            country,
            website_url: websiteUrl,
            feed_url: config.feedUrl,
            feed_type: 'rss',
            polling_interval_seconds: config.pollingIntervalSeconds,
            rate_limit_per_minute: config.rateLimitPerMinute,
            supports_conditional_requests: config.supportsConditionalRequests,
            updated_at: new Date().toISOString()
          })
          .eq('id', config.id);
        if (updateError) throw updateError;
      } catch (err: any) {
        logger.warn(`Could not sync publisher ${config.id}: ${err.message}`);
      }
    }
  }

  /**
   * Persists a batch of normalized records for a specific source into the database.
   */
  public async persistIngestionBatch(options: PersistBatchOptions): Promise<PersistenceResult> {
    const { sourceConfig, items, durationMs, httpStatus = 200, error, triggerType = 'cli' } = options;
    const errors: string[] = [];
    let persistedCount = 0;
    let duplicateCount = 0;

    // 1. Create Ingestion Job Record
    let jobId = 'job-local';
    try {
      const { data: job, error: jobErr } = await supabaseAdmin
        .from('ingestion_jobs')
        .insert({
          publisher_id: sourceConfig.id,
          trigger_type: triggerType,
          status: error ? 'failed' : 'running',
          http_status: httpStatus,
          error_message: error || null,
          duration_ms: durationMs
        })
        .select('id')
        .single();

      if (!jobErr && job?.id) {
        jobId = job.id;
      }
    } catch {
      // Ingestion job logging fallback
    }

    if (error || items.length === 0) {
      // Finalize job status if failed or empty
      await this.finalizeJob(jobId, {
        status: error ? 'failed' : 'success',
        itemsFetched: items.length,
        itemsAccepted: 0,
        itemsDuplicate: 0,
        itemsRejected: error ? items.length : 0,
        durationMs,
        errorMessage: error
      });

      return {
        jobId,
        persistedCount: 0,
        duplicateCount: 0,
        errorCount: error ? 1 : 0,
        errors: error ? [error] : []
      };
    }

    // 2. Persist Items
    for (const item of items) {
      try {
        const publishedAt = item.published_at;

        // 2a. Insert raw inbound log
        const { error: rawErr } = await supabaseAdmin
          .from('raw_source_items')
          .insert({
            publisher_id: item.source_id,
            external_id: item.external_id,
            guid: item.external_id,
            raw_title: item.headline,
            raw_link: item.canonical_url,
            raw_pub_date: publishedAt,
            raw_payload: {
              source_name: item.source_name,
              currency_hints: item.currency_hints,
              country_hints: item.country_hints,
              asset_hints: item.asset_hints
            },
            content_checksum: item.raw_checksum
          });

        if (rawErr) {
          if (rawErr.code === '23505') {
            duplicateCount++;
            continue;
          }
          errors.push(`Raw insert failed for ${item.external_id}: ${rawErr.message}`);
          continue;
        }

        // 2b. Map only source-supported taxonomy; impact and bias remain unknown.
        const category = this.mapCategory(item);
        const bias = 'UNKNOWN' as const;
        const impact = 'UNKNOWN' as const;

        // Editorial interpretation is intentionally left blank until reviewed.

        // 2d. Upsert Canonical Article
        const { data: article, error: artErr } = await supabaseAdmin
          .from('canonical_articles')
          .upsert(
            {
              publisher_id: item.source_id,
              external_id: item.external_id,
              canonical_url: item.canonical_url,
              original_url: item.canonical_url,
              original_title: item.headline,
              editorial_headline: item.headline,
              editorial_summary: item.raw_excerpt || item.headline,
              why_it_matters: null,
              market_implications: null,
              risk_factors: null,
              category,
              currencies: item.currency_hints,
              instruments: item.asset_hints,
              entities: item.country_hints,
              impact,
              bias,
              source_confidence: 0,
              relevance_score: 0,
              verification_status: 'unverified',
              editorial_status: 'review_required',
              published_at: publishedAt,
              content_checksum: item.raw_checksum,
              attribution_name: item.source_name,
              attribution_url: item.canonical_url,
              disclaimer_text: 'For institutional market intelligence and quantitative research only. Not financial advice or trade recommendation.',
              updated_at: new Date().toISOString()
            },
            { onConflict: 'canonical_url' }
          )
          .select('id')
          .single();

        if (artErr) {
          errors.push(`Canonical article upsert failed: ${artErr.message}`);
          continue;
        }

        persistedCount++;

        // 2e. Store Media Metadata if image present
        // Publisher images are retained only as unverified candidates. They are
        // not exposed by the public media RLS policy until rights are checked.
        const mediaUrl = item.image_candidate_url || null;
        if (article?.id && mediaUrl) {
          const { error: mediaErr } = await supabaseAdmin
            .from('article_media')
            .insert({
              article_id: article.id,
              media_type: 'image',
              media_url: mediaUrl,
              source_provenance: 'publisher_enclosure',
              license_type: 'unverified',
              creator_attribution: null,
              rights_verified: false,
              caption: item.headline
            });
          if (mediaErr) errors.push(`Media candidate could not be recorded for ${item.external_id}: ${mediaErr.message}`);
        }

        // Public publication is deliberately deferred until editorial approval.

        // Do not sync unreviewed intake into the legacy public macro_news feed.

      } catch (itemErr: any) {
        errors.push(`Persistence error for item ${item.external_id}: ${itemErr.message}`);
      }
    }

    // 3. Update Publisher Health & Ingestion Job
    if (errors.length === 0) await this.updatePublisherSuccess(sourceConfig.id);
    await this.finalizeJob(jobId, {
      status: errors.length > 0 ? 'failed' : 'success',
      itemsFetched: items.length,
      itemsAccepted: persistedCount,
      itemsDuplicate: duplicateCount,
      itemsRejected: errors.length,
      durationMs,
      errorMessage: errors.length > 0 ? errors.join('; ') : undefined
    });

    return {
      jobId,
      persistedCount,
      duplicateCount,
      errorCount: errors.length,
      errors
    };
  }

  private mapCategory(item: NormalizedIntakeRecord): string {
    const hint = item.category_hint;
    if (hint && ['forex', 'gold', 'commodities', 'crypto', 'economy', 'indices', 'regulation', 'central_banks'].includes(hint)) {
      return hint;
    }
    const text = `${item.headline} ${item.raw_excerpt}`.toLowerCase();
    if (text.includes('gold') || text.includes('xau')) return 'gold';
    if (text.includes('silver') || text.includes('precious metal')) return 'commodities';
    if (text.includes('crypto') || text.includes('bitcoin') || text.includes('btc') || text.includes('eth')) return 'crypto';
    if (text.includes('oil') || text.includes('energy') || text.includes('crude')) return 'commodities';
    if (text.includes('sec') || text.includes('cftc') || text.includes('regulation') || text.includes('fca')) return 'regulation';
    if (text.includes('fed') || text.includes('ecb') || text.includes('monetary') || text.includes('rate cut')) return 'central_banks';
    if (text.includes('inflation') || text.includes('cpi') || text.includes('gdp') || text.includes('employment')) return 'economy';
    if (item.currency_hints.length > 0) return 'forex';
    return 'other';
  }

  private async updatePublisherSuccess(publisherId: string): Promise<void> {
    try {
      await supabaseAdmin
        .from('publishers')
        .update({
          last_success_at: new Date().toISOString(),
          last_attempt_at: new Date().toISOString(),
          consecutive_failures: 0,
          circuit_breaker_tripped: false
        })
        .eq('id', publisherId);
    } catch {
      // Ignored
    }
  }

  private async finalizeJob(jobId: string, data: {
    status: string;
    itemsFetched: number;
    itemsAccepted: number;
    itemsDuplicate: number;
    itemsRejected: number;
    durationMs: number;
    errorMessage?: string;
  }): Promise<void> {
    if (jobId === 'job-local') return;
    try {
      await supabaseAdmin
        .from('ingestion_jobs')
        .update({
          status: data.status,
          items_fetched: data.itemsFetched,
          items_accepted: data.itemsAccepted,
          items_duplicate: data.itemsDuplicate,
          items_rejected: data.itemsRejected,
          duration_ms: data.durationMs,
          error_message: data.errorMessage || null,
          completed_at: new Date().toISOString()
        })
        .eq('id', jobId);
    } catch {
      // Ignored
    }
  }
}

export const defaultIngestionPersistence = new IngestionPersistenceService();
