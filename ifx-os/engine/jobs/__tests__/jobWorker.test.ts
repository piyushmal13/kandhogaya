import { describe, it, expect, vi, beforeEach } from 'vitest';
import { JobWorker } from '../jobWorker';
import { JobRepository } from '../jobRepository';
import * as distributionJobHandler from '../../distribution/distributionJobHandler';

vi.mock('../jobRepository');
vi.mock('../ingest/ingestSource');
vi.mock('../../distribution/distributionJobHandler');

describe('JobWorker', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('safely handles terminal errors and marks DEAD_LETTER', async () => {
    const job = {
      job_id: 'j1',
      job_type: 'INGEST_SOURCE',
      payload: { sourceId: 'unknown-source' },
      attempt_count: 0,
      max_attempts: 3,
      lease_token: 'fake-lease-token'
    };
    
    vi.spyOn(JobRepository, 'claimNextJob')
      .mockResolvedValueOnce(job as any)
      .mockResolvedValueOnce(null);

    const worker = new JobWorker({ pollIntervalMs: 10 });
    
    worker.start();
    await new Promise(r => setTimeout(r, 50));
    worker.stop();

    expect(JobRepository.markFailed).toHaveBeenCalledWith(
      'j1',
      'fake-lease-token',
      expect.stringContaining('not found'),
      false, // validation errors are terminal
      0,
      3
    );
  });

  it('safely handles ambiguous network state and marks RECONCILIATION_REQUIRED for DISTRIBUTION_JOB', async () => {
    const job = {
      job_id: 'j2',
      job_type: 'DISTRIBUTION_JOB',
      payload: {
        event: { id: 'evt-1', event_key: 'key-1' },
        variant: { variant_id: 'v1', channel: 'TELEGRAM' },
        audience: { id: 'aud-1', target_identifier: '@channel' },
        correlationId: 'c1'
      },
      attempt_count: 0,
      max_attempts: 3,
      lease_token: 'fake-lease-token'
    };
    
    vi.spyOn(JobRepository, 'claimNextJob')
      .mockResolvedValueOnce(job as any)
      .mockResolvedValueOnce(null);

    vi.spyOn(distributionJobHandler, 'handleDistributionJob').mockRejectedValueOnce(
      new Error('ambiguous network state detected during downstream communication')
    );

    const worker = new JobWorker({ pollIntervalMs: 10 });
    
    worker.start();
    await new Promise(r => setTimeout(r, 50));
    worker.stop();

    expect(JobRepository.markReconciliationRequired).toHaveBeenCalledWith(
      'j2',
      'fake-lease-token',
      expect.stringContaining('ambiguous')
    );
  });

  it('successfully processes DISTRIBUTION_JOB and marks SUCCEEDED', async () => {
    const job = {
      job_id: 'j3',
      job_type: 'DISTRIBUTION_JOB',
      payload: {
        event: { id: 'evt-1', event_key: 'key-1' },
        variant: { variant_id: 'v1', channel: 'TELEGRAM' },
        audience: { id: 'aud-1', target_identifier: '@channel' },
        correlationId: 'c1'
      },
      attempt_count: 0,
      max_attempts: 3,
      lease_token: 'fake-lease-token'
    };

    vi.spyOn(JobRepository, 'claimNextJob')
      .mockResolvedValueOnce(job as any)
      .mockResolvedValueOnce(null);

    vi.spyOn(distributionJobHandler, 'handleDistributionJob').mockResolvedValueOnce({
      distribution_id: 'dist-123',
      status: 'SHADOW_VERIFIED'
    } as any);

    const worker = new JobWorker({ pollIntervalMs: 10 });
    
    worker.start();
    await new Promise(r => setTimeout(r, 50));
    worker.stop();

    expect(distributionJobHandler.handleDistributionJob).toHaveBeenCalledWith(job, undefined);
    expect(JobRepository.markSucceeded).toHaveBeenCalledWith('j3', 'fake-lease-token');
  });

  it('passes custom orchestrator to handleDistributionJob when provided', async () => {
    const job = {
      job_id: 'j3b',
      job_type: 'DISTRIBUTION_JOB',
      payload: {
        event: { id: 'evt-1', event_key: 'key-1' },
        variant: { variant_id: 'v1', channel: 'TELEGRAM' },
        audience: { id: 'aud-1', target_identifier: '@channel' },
        correlationId: 'c1'
      },
      attempt_count: 0,
      max_attempts: 3,
      lease_token: 'fake-lease-token'
    };

    const mockOrchestrator = { name: 'CustomOrchestrator' };

    vi.spyOn(JobRepository, 'claimNextJob')
      .mockResolvedValueOnce(job as any)
      .mockResolvedValueOnce(null);

    vi.spyOn(distributionJobHandler, 'handleDistributionJob').mockResolvedValueOnce({
      distribution_id: 'dist-123',
      status: 'SHADOW_VERIFIED'
    } as any);

    const worker = new JobWorker({ pollIntervalMs: 10, orchestrator: mockOrchestrator });
    
    worker.start();
    await new Promise(r => setTimeout(r, 50));
    worker.stop();

    expect(distributionJobHandler.handleDistributionJob).toHaveBeenCalledWith(job, mockOrchestrator);
    expect(JobRepository.markSucceeded).toHaveBeenCalledWith('j3b', 'fake-lease-token');
  });

  it('marks retryable errors with RETRYING when network timeout occurs', async () => {
    const job = {
      job_id: 'j4',
      job_type: 'DISTRIBUTION_JOB',
      payload: {
        event: { id: 'evt-1', event_key: 'key-1' },
        variant: { variant_id: 'v1', channel: 'TELEGRAM' },
        audience: { id: 'aud-1', target_identifier: '@channel' },
        correlationId: 'c1'
      },
      attempt_count: 1,
      max_attempts: 3,
      lease_token: 'fake-lease-token'
    };

    vi.spyOn(JobRepository, 'claimNextJob')
      .mockResolvedValueOnce(job as any)
      .mockResolvedValueOnce(null);

    vi.spyOn(distributionJobHandler, 'handleDistributionJob').mockRejectedValueOnce(
      new Error('fetch timeout while reaching service')
    );

    const worker = new JobWorker({ pollIntervalMs: 10 });
    
    worker.start();
    await new Promise(r => setTimeout(r, 50));
    worker.stop();

    expect(JobRepository.markFailed).toHaveBeenCalledWith(
      'j4',
      'fake-lease-token',
      expect.stringContaining('timeout'),
      true, // retryable
      1,
      3
    );
  });
});
