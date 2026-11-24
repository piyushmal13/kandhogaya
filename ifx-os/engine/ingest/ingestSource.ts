/**
 * iFXTrades OS — Single Source Ingestion Coordinator
 * Location: /ifx-os/engine/ingest/ingestSource.ts
 */

import { fetchSource } from './fetcher';
import { getParserForSource } from './parsers';
import { normalizeParsedItem } from './normalize';
import { defaultRateLimiter, SourceRateLimiter } from './rateLimiter';
import { defaultFetchCache } from './cache';
import { defaultDeduplicator, IntakeDeduplicator } from './dedupe';
import { defaultHealthTracker, SourceHealthTracker } from './health';
import { FetchCache, IngestionResult, NormalizedIntakeRecord, RawSourcePayload, SourceRegistryConfig } from './types';
import { logger } from '../logging';
import { IngestionError } from '../errors';
import { MacroNewsRepository } from '../persistence/macroNewsRepository';

export interface IngestSourceOptions {
  config: SourceRegistryConfig;
  dryRun?: boolean;
  rateLimiter?: SourceRateLimiter;
  cache?: FetchCache;
  deduplicator?: IntakeDeduplicator;
  healthTracker?: SourceHealthTracker;
  forceFetch?: boolean; // bypass conditional headers for test verification
  persistence?: MacroNewsRepository;
}

/**
 * Ingests a single registered source, executing the complete fetch -> parse -> normalize -> dedupe pipeline.
 */
export async function ingestSource(options: IngestSourceOptions): Promise<IngestionResult> {
  const {
    config,
    dryRun = false,
    rateLimiter = defaultRateLimiter,
    cache = defaultFetchCache,
    deduplicator = defaultDeduplicator,
    healthTracker = defaultHealthTracker,
    forceFetch = false,
    persistence
  } = options;

  const sourceId = config.id;
  const checkedAt = new Date().toISOString();
  const warnings: string[] = [];
  const errors: string[] = [];
  const acceptedItems: NormalizedIntakeRecord[] = [];

  // 1. Rate Limit Verification
  const rateLimitStatus = rateLimiter.canRequest(sourceId, config.rateLimitPerMinute);
  if (!rateLimitStatus.isAllowed) {
    const msg = `Source ${sourceId} is rate limited. Must wait ${rateLimitStatus.waitTimeMs}ms`;
    logger.warn(msg, { sourceId, waitTimeMs: rateLimitStatus.waitTimeMs });
    warnings.push(msg);

    return {
      sourceId,
      checkedAt,
      status: 'rate_limited',
      notModified: false,
      fetchedCount: 0,
      parsedCount: 0,
      acceptedCount: 0,
      duplicateCount: 0,
      rejectedCount: 0,
      checksum: '',
      durationMs: 0,
      items: [],
      warnings,
      errors
    };
  }

  // 2. Fetch Conditional Metadata from Cache
  const cachedMeta = forceFetch ? null : await cache.get(sourceId);

  try {
    rateLimiter.recordRequest(sourceId);

    // 3. Network Fetch
    const fetchResult = await fetchSource(sourceId, config.feedUrl, {
      timeoutMs: config.timeoutMs,
      maxPayloadBytes: config.maxPayloadBytes,
      etag: cachedMeta?.etag || undefined,
      lastModified: cachedMeta?.lastModified || undefined
    });

    // 4. Handle 304 Not Modified
    if (fetchResult.notModified) {
      healthTracker.recordNotModified(sourceId, fetchResult.durationMs);

      if (cachedMeta) {
        await cache.set(sourceId, {
          ...cachedMeta,
          lastCheckedAt: checkedAt
        });
      }

      return {
        sourceId,
        checkedAt,
        status: 'not_modified',
        httpStatus: 304,
        notModified: true,
        fetchedCount: 0,
        parsedCount: 0,
        acceptedCount: 0,
        duplicateCount: 0,
        rejectedCount: 0,
        checksum: cachedMeta?.contentChecksum || '',
        durationMs: fetchResult.durationMs,
        items: [],
        warnings,
        errors
      };
    }

    // 5. Check Content Checksum against Cache (Detect Unchanged Payload)
    if (cachedMeta && cachedMeta.contentChecksum === fetchResult.checksum && !forceFetch) {
      logger.info(`Source ${sourceId} payload identical to cached checksum. Skipping parsing.`, { sourceId });
      healthTracker.recordNotModified(sourceId, fetchResult.durationMs);

      return {
        sourceId,
        checkedAt,
        status: 'not_modified',
        httpStatus: fetchResult.statusCode,
        notModified: true,
        fetchedCount: 0,
        parsedCount: 0,
        acceptedCount: 0,
        duplicateCount: 0,
        rejectedCount: 0,
        checksum: fetchResult.checksum,
        durationMs: fetchResult.durationMs,
        items: [],
        warnings,
        errors
      };
    }

    // Update Cache Entry
    await cache.set(sourceId, {
      sourceId,
      etag: fetchResult.etag,
      lastModified: fetchResult.lastModified,
      lastSuccessAt: checkedAt,
      lastCheckedAt: checkedAt,
      contentChecksum: fetchResult.checksum
    });

    // 6. Resolve Parser & Parse Raw Text
    const rawPayload: RawSourcePayload = {
      sourceId: config.id,
      sourceTier: config.tier,
      sourceType: config.type,
      sourceUrl: config.feedUrl,
      rawText: fetchResult.rawText,
      checksum: fetchResult.checksum,
      discoveredAt: fetchResult.discoveredAt
    };

    const parser = getParserForSource(rawPayload);
    const parsedItems = await parser.parse(rawPayload);

    let duplicateCount = 0;
    let rejectedCount = 0;

    // 7. Normalize & Deduplicate
    for (const item of parsedItems) {
      try {
        const normalized = normalizeParsedItem(
          item,
          {
            sourceId: config.id,
            sourceTier: config.tier,
            sourceType: config.type,
            sourceName: config.name
          },
          fetchResult.discoveredAt
        );

        const dedupeResult = deduplicator.check(normalized);
        if (dedupeResult.isDuplicate) {
          duplicateCount++;
          logger.debug(`Duplicate detected for ${sourceId}: ${dedupeResult.matchReason}`, {
            externalId: normalized.external_id,
            matchReason: dedupeResult.matchReason
          });
          continue;
        }

        // Register seen item unless in dry-run
        if (!dryRun) {
          deduplicator.register(normalized);
        }

        acceptedItems.push(normalized);
      } catch (normErr: any) {
        rejectedCount++;
        warnings.push(`Item normalization failed: ${normErr.message}`);
      }
    }

    if (!dryRun && persistence && acceptedItems.length > 0) {
      const persisted = await persistence.persistIntakeRecords(acceptedItems);
      logger.info(`Persisted ingestion records for ${sourceId}`, {
        sourceId,
        accepted: persisted.accepted,
        duplicates: persisted.duplicates
      });
    }

    if (!dryRun && persistence) {
      await persistence.persistSourceHealth({
        sourceId,
        contentChecksum: fetchResult.checksum,
        lastCheckedAt: checkedAt,
        lastSuccessAt: checkedAt,
        consecutiveFailures: 0,
        lastHttpStatus: fetchResult.statusCode,
        latencyMs: fetchResult.durationMs,
        itemsLastRun: acceptedItems.length,
        healthState: 'HEALTHY'
      });
    }

    healthTracker.recordSuccess(sourceId, fetchResult.statusCode, fetchResult.durationMs, acceptedItems.length);

    logger.info(`Completed ingestion for ${sourceId}: ${acceptedItems.length} accepted, ${duplicateCount} duplicates`, {
      sourceId,
      accepted: acceptedItems.length,
      duplicates: duplicateCount,
      durationMs: fetchResult.durationMs
    });

    return {
      sourceId,
      checkedAt,
      status: 'success',
      httpStatus: fetchResult.statusCode,
      notModified: false,
      fetchedCount: parsedItems.length,
      parsedCount: parsedItems.length,
      acceptedCount: acceptedItems.length,
      duplicateCount,
      rejectedCount,
      checksum: fetchResult.checksum,
      durationMs: fetchResult.durationMs,
      items: acceptedItems,
      warnings,
      errors
    };
  } catch (err: any) {
    const statusCode = err.statusCode || (err instanceof IngestionError ? err.statusCode : undefined);
    const errorMsg = err.message || 'Unknown ingestion failure';
    errors.push(errorMsg);

    if (statusCode === 429 && err.retryAfterSeconds) {
      rateLimiter.penalize(sourceId, err.retryAfterSeconds * 1000);
    }

    healthTracker.recordFailure(sourceId, statusCode, undefined, errorMsg);
    logger.error(`Ingestion failed for ${sourceId}: ${errorMsg}`, { sourceId, error: errorMsg });

    if (!dryRun && persistence) {
      try {
        await persistence.persistSourceHealth({
          sourceId,
          contentChecksum: '',
          lastCheckedAt: checkedAt,
          lastFailureAt: checkedAt,
          consecutiveFailures: 1,
          lastHttpStatus: statusCode,
          healthState: 'FAILING',
          lastError: errorMsg
        });
      } catch (healthError: any) {
        logger.error(`Failed to persist source health for ${sourceId}: ${healthError.message}`, { sourceId });
      }
    }

    return {
      sourceId,
      checkedAt,
      status: 'failed',
      httpStatus: statusCode,
      notModified: false,
      fetchedCount: 0,
      parsedCount: 0,
      acceptedCount: 0,
      duplicateCount: 0,
      rejectedCount: 0,
      checksum: '',
      durationMs: 0,
      items: [],
      warnings,
      errors
    };
  }
}
