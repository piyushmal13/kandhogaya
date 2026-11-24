import { JobRepository, JobRecord } from './jobRepository';
import { ingestSource } from '../ingest/ingestSource';
import { getEnabledSources } from '../ingest/registry';
import { logger } from '../logging';
import { handleDistributionJob } from '../distribution/distributionJobHandler';
import { MacroNewsRepository } from '../persistence/macroNewsRepository';
import { SupabaseFetchCache } from '../ingest/persistentCache';

export class JobWorker {
  private isRunning = false;
  private pollIntervalMs: number;
  private supportedJobTypes: string[];
  private orchestrator?: any;

  constructor(options: { pollIntervalMs?: number; supportedJobTypes?: string[]; orchestrator?: any } = {}) {
    this.pollIntervalMs = options.pollIntervalMs || 5000;
    this.supportedJobTypes = options.supportedJobTypes || ['INGEST_SOURCE', 'INGEST_SCHEDULER', 'DISTRIBUTION_JOB'];
    this.orchestrator = options.orchestrator;
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.pollLoop();
    this.sweeperLoop();
  }

  stop() {
    this.isRunning = false;
  }

  /**
   * Claims and processes a single job if available.
   * Returns true if a job was processed, false if no job was available.
   */
  async processNextJob(): Promise<boolean> {
    const job = await JobRepository.claimNextJob(this.supportedJobTypes);
    if (!job) return false;
    await this.processJob(job);
    return true;
  }

  /**
   * Claims and processes a specific job by ID if available.
   * Returns true if processed, false if not available.
   */
  async processJobById(jobId: string): Promise<boolean> {
    const job = await JobRepository.claimJobById(jobId);
    if (!job) return false;
    await this.processJob(job);
    return true;
  }

  private async pollLoop() {
    while (this.isRunning) {
      try {
        const processed = await this.processNextJob();
        if (!processed) {
          // No jobs available, wait before polling again
          await new Promise(r => setTimeout(r, this.pollIntervalMs));
        }
      } catch (err) {
        logger.error('Error in job poll loop:', { error: err instanceof Error ? err.message : String(err) });
        await new Promise(r => setTimeout(r, this.pollIntervalMs));
      }
    }
  }

  private async sweeperLoop() {
    while (this.isRunning) {
      try {
        await JobRepository.sweepExpiredLeases();
      } catch (err) {
        logger.error('Error in lease sweeper:', { error: err instanceof Error ? err.message : String(err) });
      }
      // Sweep every minute
      await new Promise(r => setTimeout(r, 60000));
    }
  }

  private async processJob(job: JobRecord) {
    logger.info(`Processing job ${job.job_id} (${job.job_type})`);
    try {
      if (job.job_type === 'INGEST_SCHEDULER') {
        await this.handleIngestScheduler(job);
      } else if (job.job_type === 'INGEST_SOURCE') {
        await this.handleIngestSource(job);
      } else if (job.job_type === 'DISTRIBUTION_JOB') {
        await handleDistributionJob(job, this.orchestrator);
      } else {
        throw new Error(`Unknown job_type: ${job.job_type}`);
      }

      await JobRepository.markSucceeded(job.job_id, job.lease_token!);
      logger.info(`Job ${job.job_id} succeeded.`);
    } catch (err: any) {
      logger.error(`Job ${job.job_id} failed:`, err);
      
      // Determine if retryable. For simplicity in this foundation phase:
      // - Network timeouts, 429s, or transient DB errors are retryable.
      // - Validation errors or unknown errors are terminal.
      const msg = err.message || '';
      const isRetryable = msg.includes('timeout') || msg.includes('429') || msg.includes('ECONNRESET');
      const isAmbiguous = msg.includes('ambiguous network state') || msg.includes('READ_TIMEOUT_AFTER_WRITE');

      if (isAmbiguous) {
        await JobRepository.markReconciliationRequired(job.job_id, job.lease_token!, msg);
      } else {
        await JobRepository.markFailed(job.job_id, job.lease_token!, msg, isRetryable, job.attempt_count, job.max_attempts);
      }
    }
  }

  private async handleIngestScheduler(job: JobRecord) {
    const sources = getEnabledSources();
    for (const config of sources) {
      const scheduleWindow = new Date().toISOString().slice(0, 13); // UTC hour bucket
      await JobRepository.enqueue({
        job_type: 'INGEST_SOURCE',
        idempotency_key: `ingest_${config.id}_${scheduleWindow}`,
        entity_id: config.id,
        payload: { sourceId: config.id, dryRun: job.payload.dryRun }
      });
    }
    // Reschedule itself if it's meant to be recurring. 
    // For now, we rely on external cron triggering the first one.
  }

  private async handleIngestSource(job: JobRecord) {
    const sourceId = job.payload.sourceId;
    const config = getEnabledSources().find(s => s.id === sourceId);
    if (!config) throw new Error(`Source ${sourceId} not found`);
    
    await ingestSource({
      config,
      dryRun: job.payload.dryRun,
      cache: job.payload.dryRun ? undefined : new SupabaseFetchCache(),
      persistence: job.payload.dryRun ? undefined : new MacroNewsRepository()
    });
  }
}
