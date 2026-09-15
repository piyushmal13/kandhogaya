/**
 * iFXTrades OS — Multi-Source Ingestion Orchestrator
 * Location: /ifx-os/engine/ingest/ingestAll.ts
 */

import { getEnabledSources } from './registry';
import { ingestSource, IngestSourceOptions } from './ingestSource';
import { IngestionResult, SourceRegistryConfig } from './types';
import { logger } from '../logging';

export interface IngestAllOptions {
  sources?: SourceRegistryConfig[];
  dryRun?: boolean;
  maxConcurrency?: number;
  forceFetch?: boolean;
}

export interface IngestAllSummary {
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  totalSources: number;
  successfulSources: number;
  notModifiedSources: number;
  failedSources: number;
  totalFetched: number;
  totalAccepted: number;
  totalDuplicates: number;
  totalRejected: number;
  results: IngestionResult[];
}

/**
 * Concurrently ingests all enabled registered sources with rate-limit and concurrency boundaries.
 */
export async function ingestAll(options: IngestAllOptions = {}): Promise<IngestAllSummary> {
  const sources = options.sources || getEnabledSources();
  const dryRun = options.dryRun ?? false;
  const maxConcurrency = Math.max(1, options.maxConcurrency ?? 2);
  const startedAt = new Date().toISOString();
  const startTime = Date.now();

  logger.info(`Starting ingestion batch for ${sources.length} sources (max concurrency: ${maxConcurrency}, dryRun: ${dryRun})`);

  const results: IngestionResult[] = [];
  const executing: Array<Promise<void>> = [];

  for (const config of sources) {
    const p = (async () => {
      const singleOpts: IngestSourceOptions = {
        config,
        dryRun,
        forceFetch: options.forceFetch
      };
      const res = await ingestSource(singleOpts);
      results.push(res);
    })();

    executing.push(p);

    if (executing.length >= maxConcurrency) {
      await Promise.race(executing);
      // Clean up finished promises
      for (let i = executing.length - 1; i >= 0; i--) {
        // @ts-ignore - check if settled
        if (executing[i].settled) {
          executing.splice(i, 1);
        }
      }
    }
  }

  await Promise.all(executing);

  const durationMs = Date.now() - startTime;
  const finishedAt = new Date().toISOString();

  let successfulSources = 0;
  let notModifiedSources = 0;
  let failedSources = 0;
  let totalFetched = 0;
  let totalAccepted = 0;
  let totalDuplicates = 0;
  let totalRejected = 0;

  for (const r of results) {
    if (r.status === 'success') successfulSources++;
    else if (r.status === 'not_modified') notModifiedSources++;
    else failedSources++;

    totalFetched += r.fetchedCount;
    totalAccepted += r.acceptedCount;
    totalDuplicates += r.duplicateCount;
    totalRejected += r.rejectedCount;
  }

  logger.info(`Ingestion batch completed in ${durationMs}ms: ${totalAccepted} accepted, ${totalDuplicates} duplicates, ${failedSources} failed sources`);

  return {
    startedAt,
    finishedAt,
    durationMs,
    totalSources: sources.length,
    successfulSources,
    notModifiedSources,
    failedSources,
    totalFetched,
    totalAccepted,
    totalDuplicates,
    totalRejected,
    results
  };
}
