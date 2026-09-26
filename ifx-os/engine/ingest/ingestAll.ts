/**
 * iFXTrades OS — Multi-Source Ingestion Orchestrator
 * Location: /ifx-os/engine/ingest/ingestAll.ts
 */

import { getEnabledSources } from './registry';
import { ingestSource, IngestSourceOptions } from './ingestSource';
import { IngestionResult, SourceRegistryConfig } from './types';
import { logger } from '../logging';

import { JobRepository } from '../jobs/jobRepository';

export interface IngestAllOptions {
  sources?: SourceRegistryConfig[];
  dryRun?: boolean;
  maxConcurrency?: number; // Kept for backwards compatibility in interface, but unused in queue model
  forceFetch?: boolean;
}

export interface IngestAllSummary {
  startedAt: string;
  finishedAt: string;
  totalSources: number;
  enqueuedSources: number;
}

/**
 * Enqueues all enabled registered sources into the durable JobRepository.
 * Execution is handled asynchronously by JobWorker instances.
 */
export async function ingestAll(options: IngestAllOptions = {}): Promise<IngestAllSummary> {
  const sources = options.sources || getEnabledSources();
  const dryRun = options.dryRun ?? false;
  const startedAt = new Date().toISOString();

  logger.info(`Starting ingestion batch enqueue for ${sources.length} sources (dryRun: ${dryRun})`);

  let enqueuedSources = 0;

  for (const config of sources) {
    try {
      await JobRepository.enqueue({
        job_type: 'INGEST_SOURCE',
        idempotency_key: `ingest_${config.id}_${Date.now()}`,
        entity_id: config.id,
        payload: { sourceId: config.id, dryRun, forceFetch: options.forceFetch }
      });
      enqueuedSources++;
    } catch (err) {
      logger.error(`Failed to enqueue INGEST_SOURCE for ${config.id}:`, err);
    }
  }

  const finishedAt = new Date().toISOString();
  logger.info(`Ingestion batch enqueue completed: ${enqueuedSources}/${sources.length} queued`);

  return {
    startedAt,
    finishedAt,
    totalSources: sources.length,
    enqueuedSources
  };
}
