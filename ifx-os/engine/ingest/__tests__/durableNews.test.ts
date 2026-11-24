import { describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { ingestSource } from '../ingestSource';
import { IntakeDeduplicator } from '../dedupe';
import { InMemoryFetchCache } from '../cache';
import { SourceHealthTracker } from '../health';
import { SourceRegistryConfig } from '../types';

const config: SourceRegistryConfig = {
  id: 'SRC-DURABLE-TEST',
  name: 'Durable Test Feed',
  tier: 1,
  type: 'central_bank',
  feedUrl: 'https://example.com/feed.xml',
  parser: 'FederalReserveRssParser',
  enabled: true,
  pollingIntervalSeconds: 300,
  timeoutMs: 5000,
  rateLimitPerMinute: 10,
  supportsConditionalRequests: true,
  priority: 10,
  allowedUsage: 'Test only'
};

const rss = `<?xml version="1.0"?><rss><channel><item><guid>durable-1</guid><title>Official test announcement</title><link>https://example.com/announcement?utm_source=x</link><description>Official factual excerpt.</description><pubDate>Mon, 24 Nov 2026 10:00:00 GMT</pubDate></item></channel></rss>`;

describe('durable news ingestion', () => {
  it('does not mark a live job successful when persistence fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(rss, { status: 200, headers: { 'Content-Type': 'application/rss+xml' } }));
    const persistence = {
      persistIntakeRecords: vi.fn().mockRejectedValue(new Error('MacroNewsPersistenceError: write failed')),
      persistSourceHealth: vi.fn()
    } as any;

    const result = await ingestSource({
      config,
      dryRun: false,
      cache: new InMemoryFetchCache(),
      deduplicator: new IntakeDeduplicator(),
      healthTracker: new SourceHealthTracker(),
      persistence
    });

    expect(result.status).toBe('failed');
    expect(result.errors.join(' ')).toContain('MacroNewsPersistenceError');
  });

  it('preserves source attribution and canonical URL on accepted records', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(rss, { status: 200, headers: { 'Content-Type': 'application/rss+xml' } }));
    const persistence = {
      persistIntakeRecords: vi.fn().mockResolvedValue({ accepted: 1, duplicates: 0 }),
      persistSourceHealth: vi.fn().mockResolvedValue(undefined)
    } as any;

    const result = await ingestSource({
      config,
      dryRun: false,
      cache: new InMemoryFetchCache(),
      deduplicator: new IntakeDeduplicator(),
      healthTracker: new SourceHealthTracker(),
      persistence
    });

    expect(result.status).toBe('success');
    expect(result.items[0].source_name).toBe(config.name);
    expect(result.items[0].canonical_url).not.toContain('utm_source');
  });

  it('does not contain synthetic serverless or Express news fallbacks', () => {
    const root = path.resolve(process.cwd());
    const serverless = fs.readFileSync(path.join(root, 'api/_index.ts'), 'utf8');
    const express = fs.readFileSync(path.join(root, 'server-api/controllers/MacroNewsController.ts'), 'utf8');

    expect(serverless).not.toMatch(/FALLBACK_SERVERLESS_NEWS|fallback_active|Fallback news served/);
    expect(express).not.toMatch(/FALLBACK_MACRO_NEWS|fallback_active|Fallback news served/);
  });

  it('configures an actual scheduled and manually dispatchable ingestion workflow', () => {
    const workflow = fs.readFileSync(path.resolve(process.cwd(), '.github/workflows/scheduled-ingestion.yml'), 'utf8');
    expect(workflow).toContain('workflow_dispatch:');
    expect(workflow).toContain("cron: '*/15 * * * *'");
    expect(workflow).toContain('npm run ifx:ingest');
  });
});
