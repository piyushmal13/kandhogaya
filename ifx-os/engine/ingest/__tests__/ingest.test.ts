/**
 * iFXTrades OS — Comprehensive Ingestion Engine Test Suite
 * Location: /ifx-os/engine/ingest/__tests__/ingest.test.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

import { validateTargetUrl } from '../fetcher';
import { generateChecksum, generateItemChecksum } from '../checksum';
import { InMemoryFetchCache } from '../cache';
import { SourceRateLimiter } from '../rateLimiter';
import { IntakeDeduplicator } from '../dedupe';
import { SourceHealthTracker } from '../health';
import { cleanXmlString, parseGenericRss, stripHtml } from '../parsers/rss';
import { FederalReserveRssParser } from '../parsers/federalReserve';
import { EcbRssParser } from '../parsers/ecb';
import { ForexLiveRssParser } from '../parsers/forexLive';
import { normalizeCanonicalUrl, normalizeDateToUtc, extractMetadataHints, normalizeParsedItem } from '../normalize';
import { ingestSource } from '../ingestSource';
import { ingestAll } from '../ingestAll';
import { SourceRegistryConfig } from '../types';

describe('iFXTrades OS — Source Ingestion Engine', () => {
  const fixturesDir = path.join(__dirname, '..', '..', '..', 'test-fixtures', 'feeds');
  const fedXml = fs.readFileSync(path.join(fixturesDir, 'federal-reserve', 'normal-feed.xml'), 'utf8');
  const ecbXml = fs.readFileSync(path.join(fixturesDir, 'ecb', 'normal-feed.xml'), 'utf8');
  const forexLiveXml = fs.readFileSync(path.join(fixturesDir, 'forex-live', 'normal-feed.xml'), 'utf8');
  const malformedXml = fs.readFileSync(path.join(fixturesDir, 'edge-cases', 'malformed-feed.xml'), 'utf8');
  const duplicateGuidXml = fs.readFileSync(path.join(fixturesDir, 'edge-cases', 'duplicate-guid-feed.xml'), 'utf8');

  // --- 1. SSRF & URL Validation ---
  describe('SSRF & URL Validation', () => {
    it('accepts valid public HTTP/HTTPS URLs', () => {
      expect(() => validateTargetUrl('https://www.federalreserve.gov/feeds/press_all.xml')).not.toThrow();
      expect(() => validateTargetUrl('http://feeds.example.com/rss')).not.toThrow();
    });

    it('rejects prohibited protocols (file://, javascript:, data:)', () => {
      expect(() => validateTargetUrl('file:///etc/passwd')).toThrow(/Prohibited protocol/);
      expect(() => validateTargetUrl('javascript:alert(1)')).toThrow(/Prohibited protocol/);
    });

    it('blocks SSRF private IPs, localhost, and cloud metadata', () => {
      expect(() => validateTargetUrl('http://localhost:3000/feed')).toThrow(/Blocked SSRF target host/);
      expect(() => validateTargetUrl('http://127.0.0.1/admin')).toThrow(/Blocked SSRF target host/);
      expect(() => validateTargetUrl('http://169.254.169.254/latest/meta-data')).toThrow(/Blocked SSRF target host/);
      expect(() => validateTargetUrl('http://192.168.1.1/router')).toThrow(/Blocked SSRF target host/);
      expect(() => validateTargetUrl('http://10.0.0.5/api')).toThrow(/Blocked SSRF target host/);
    });
  });

  // --- 2. Checksum Generator ---
  describe('Checksum Generator', () => {
    it('generates consistent 64-character SHA-256 hex strings', () => {
      const hash1 = generateChecksum('sample raw payload');
      const hash2 = generateChecksum('sample raw payload');
      const hash3 = generateChecksum('different payload');

      expect(hash1).toHaveLength(64);
      expect(hash1).toBe(hash2);
      expect(hash1).not.toBe(hash3);
    });

    it('generates deterministic item checksums resilient to minor whitespace', () => {
      const itemHash1 = generateItemChecksum('SRC-1', 'GUID-123', 'Federal Reserve Holds Rates', '2026-09-16T18:00:00Z');
      const itemHash2 = generateItemChecksum('SRC-1', 'GUID-123', '  federal reserve holds rates  ', '2026-09-16T18:00:00Z');

      expect(itemHash1).toBe(itemHash2);
    });
  });

  // --- 3. RSS & XML Parser ---
  describe('Deterministic Generic RSS Parser', () => {
    it('cleans XML entities and unpacks CDATA envelopes', () => {
      const input = '<![CDATA[USD &amp; EUR &quot;Parity&quot; <test>]]>';
      const cleaned = cleanXmlString(input);
      expect(cleaned).toBe('USD & EUR "Parity" <test>');
    });

    it('parses standard RSS items cleanly', () => {
      const items = parseGenericRss(fedXml);
      expect(items).toHaveLength(2);
      expect(items[0].title).toBe('Federal Reserve issues FOMC statement on monetary policy stance');
      expect(items[0].link).toContain('federalreserve.gov');
    });

    it('recovers gracefully from corrupted nodes without discarding valid items', () => {
      const items = parseGenericRss(malformedXml);
      // Item 1 and Item 3 are valid; corrupted Item 2 is safely skipped
      expect(items).toHaveLength(2);
      expect(items[0].title).toBe('Valid Item Preceding Corrupted Node');
      expect(items[1].title).toBe('Valid Item Following Corrupted Node');
    });

    it('safely strips HTML markup from text', () => {
      const html = '<p>The greenback is holding firm.</p><script>evil()</script><a href="#">Link</a>';
      expect(stripHtml(html)).toBe('The greenback is holding firm. Link');
    });
  });

  // --- 4. Source-Specific Parsers ---
  describe('Source-Specific Parsers', () => {
    it('FederalReserveRssParser handles Fed feed correctly', async () => {
      const parser = new FederalReserveRssParser();
      const items = await parser.parse({
        sourceId: 'SRC-T1-FED-PRESS',
        sourceTier: 1,
        sourceType: 'central_bank',
        sourceUrl: 'https://www.federalreserve.gov/feeds/press_all.xml',
        rawText: fedXml,
        checksum: 'abc',
        discoveredAt: '2026-09-16T18:00:00Z'
      });

      expect(items).toHaveLength(2);
      expect(items[0].author).toBe('Federal Reserve Board of Governors');
      expect(items[0].pubDate).toContain('2026-09-16');
    });

    it('EcbRssParser cleans double slashes from ECB URLs', async () => {
      const parser = new EcbRssParser();
      const items = await parser.parse({
        sourceId: 'SRC-T1-ECB-PRESS',
        sourceTier: 1,
        sourceType: 'central_bank',
        sourceUrl: 'https://www.ecb.europa.eu/rss/press.html',
        rawText: ecbXml,
        checksum: 'abc',
        discoveredAt: '2026-09-12T12:15:00Z'
      });

      expect(items).toHaveLength(2);
      // Verifies cleanup of "europa.eu//press" to "europa.eu/press"
      expect(items[0].link).not.toContain('europa.eu//');
      expect(items[0].author).toBe('European Central Bank');
    });

    it('ForexLiveRssParser strips embedded HTML promo links from content', async () => {
      const parser = new ForexLiveRssParser();
      const items = await parser.parse({
        sourceId: 'SRC-T2-FOREXLIVE',
        sourceTier: 2,
        sourceType: 'news_rss',
        sourceUrl: 'https://www.forexlive.com/feed/news',
        rawText: forexLiveXml,
        checksum: 'abc',
        discoveredAt: '2026-09-10T07:15:00Z'
      });

      expect(items).toHaveLength(2);
      expect(items[0].description).not.toContain('<p>');
      expect(items[0].description).not.toContain('<a href=');
      expect(items[0].description).toContain('The greenback is holding firm');
    });
  });

  // --- 5. Normalization & Hint Extraction ---
  describe('Intake Normalization', () => {
    it('normalizes canonical URLs by stripping tracking parameters and trailing slashes', () => {
      const dirtyUrl = 'https://www.forexlive.com/news/article-1/?utm_source=rss&utm_medium=feed&ref=twitter#comments';
      const cleanUrl = normalizeCanonicalUrl(dirtyUrl);
      expect(cleanUrl).toBe('https://www.forexlive.com/news/article-1');
    });

    it('converts RFC 822 and non-standard dates to UTC ISO 8601', () => {
      const iso1 = normalizeDateToUtc('Wed, 16 Sep 2026 18:00:00 GMT');
      expect(iso1).toBe('2026-09-16T18:00:00.000Z');

      const iso2 = normalizeDateToUtc('Thu, 12 Sep 2026 12:15:00 +0200');
      expect(iso2).toBe('2026-09-12T10:15:00.000Z');

      expect(normalizeDateToUtc('invalid-date')).toBeNull();
      expect(normalizeDateToUtc(null)).toBeNull();
    });

    it('extracts currency, country, and asset hints deterministically', () => {
      const text = 'Federal Reserve Chair speaks on US inflation (CPI) and USD strength against EUR and Gold (XAU).';
      const hints = extractMetadataHints(text);

      expect(hints.currencies).toContain('USD');
      expect(hints.currencies).toContain('EUR');
      expect(hints.currencies).toContain('XAU');
      expect(hints.countries).toContain('US');
      expect(hints.assets).toContain('forex');
      expect(hints.assets).toContain('commodities');
      expect(hints.eventType).toBe('cpi');
    });

    it('normalizes a complete item into NormalizedIntakeRecord contract', () => {
      const record = normalizeParsedItem(
        {
          title: 'US CPI rises 3.1% YoY in August',
          link: 'https://example.com/cpi-august?utm_source=feed',
          guid: 'bls-cpi-001',
          pubDate: 'Thu, 10 Sep 2026 12:30:00 GMT',
          description: 'Core consumer prices rose 0.3% MoM.'
        },
        {
          sourceId: 'SRC-T1-BLS',
          sourceTier: 1,
          sourceType: 'government_agency',
          sourceName: 'Bureau of Labor Statistics'
        },
        '2026-09-10T12:30:05Z'
      );

      expect(record.source_id).toBe('SRC-T1-BLS');
      expect(record.source_tier).toBe(1);
      expect(record.headline).toBe('US CPI rises 3.1% YoY in August');
      expect(record.canonical_url).toBe('https://example.com/cpi-august');
      expect(record.currency_hints).toContain('USD');
      expect(record.raw_checksum).toHaveLength(64);
    });
  });

  // --- 6. Deduplication Engine ---
  describe('Intake Deduplication', () => {
    let dedupe: IntakeDeduplicator;

    beforeEach(() => {
      dedupe = new IntakeDeduplicator();
    });

    it('detects duplicate items by source + external ID', () => {
      const record1 = normalizeParsedItem(
        { title: 'Title A', link: 'https://example.com/1', guid: 'id-100' },
        { sourceId: 'S1', sourceTier: 1, sourceType: 'central_bank', sourceName: 'Fed' },
        '2026-09-10T10:00:00Z'
      );

      expect(dedupe.check(record1).isDuplicate).toBe(false);
      dedupe.register(record1);

      expect(dedupe.check(record1).isDuplicate).toBe(true);
      expect(dedupe.check(record1).matchReason).toBe('exact_external_id');
    });

    it('detects duplicate items by canonical URL', () => {
      const record1 = normalizeParsedItem(
        { title: 'Headline One', link: 'https://example.com/story-same', guid: 'guid-1' },
        { sourceId: 'S1', sourceTier: 1, sourceType: 'central_bank', sourceName: 'Fed' },
        '2026-09-10T10:00:00Z'
      );
      const record2 = normalizeParsedItem(
        { title: 'Headline Two', link: 'https://example.com/story-same?utm_source=other', guid: 'guid-2' },
        { sourceId: 'S2', sourceTier: 2, sourceType: 'news_rss', sourceName: 'News' },
        '2026-09-10T10:00:00Z'
      );

      dedupe.register(record1);
      const res = dedupe.check(record2);
      expect(res.isDuplicate).toBe(true);
      expect(res.matchReason).toBe('canonical_url');
    });
  });

  // --- 7. Rate Limiter ---
  describe('Source Rate Limiter', () => {
    it('allows requests within limit and throttles when threshold exceeded', () => {
      const limiter = new SourceRateLimiter();
      const sourceId = 'TEST-SRC';

      // Limit of 2 requests per minute
      expect(limiter.canRequest(sourceId, 2).isAllowed).toBe(true);
      limiter.recordRequest(sourceId);

      expect(limiter.canRequest(sourceId, 2).isAllowed).toBe(true);
      limiter.recordRequest(sourceId);

      // Third request within minute must be throttled
      const throttled = limiter.canRequest(sourceId, 2);
      expect(throttled.isAllowed).toBe(false);
      expect(throttled.waitTimeMs).toBeGreaterThan(0);
    });

    it('respects penalize delays from HTTP 429 Retry-After', () => {
      const limiter = new SourceRateLimiter();
      limiter.penalize('RATE-LIMITED-SRC', 15000); // 15 seconds

      const check = limiter.canRequest('RATE-LIMITED-SRC', 10);
      expect(check.isAllowed).toBe(false);
      expect(check.waitTimeMs).toBeGreaterThan(10000);
    });
  });

  // --- 8. Source Health Tracker ---
  describe('Source Health Tracker', () => {
    it('transitions health states across success and failures', () => {
      const tracker = new SourceHealthTracker();
      const src = 'HEALTH-TEST';

      expect(tracker.getOrCreate(src).healthState).toBe('UNKNOWN');

      tracker.recordSuccess(src, 200, 120, 5);
      expect(tracker.getHealth(src)?.healthState).toBe('HEALTHY');
      expect(tracker.getHealth(src)?.consecutiveFailures).toBe(0);

      tracker.recordFailure(src, 503, 100, 'Service Unavailable');
      expect(tracker.getHealth(src)?.healthState).toBe('DEGRADED');

      tracker.recordFailure(src, 503, 100, 'Service Unavailable');
      tracker.recordFailure(src, 503, 100, 'Service Unavailable');
      expect(tracker.getHealth(src)?.healthState).toBe('FAILING');

      // Immediate recovery on success
      tracker.recordSuccess(src, 200, 95, 3);
      expect(tracker.getHealth(src)?.healthState).toBe('HEALTHY');
    });

    it('generates a readable ASCII summary report', () => {
      const tracker = new SourceHealthTracker();
      tracker.recordSuccess('SRC-FED', 200, 150, 4);
      tracker.recordFailure('SRC-FAILING', 500, 300, 'Server Error');
      tracker.recordFailure('SRC-FAILING', 500, 300, 'Server Error');
      tracker.recordFailure('SRC-FAILING', 500, 300, 'Server Error');

      const report = tracker.formatSummaryReport();
      expect(report).toContain('iFXTrades OS — Ingestion Health');
      expect(report).toContain('SRC-FED');
      expect(report).toContain('SRC-FAILING');
      expect(report).toContain('Total Sources: 2');
    });
  });

  // --- 9. Ingest Coordinator (Mock Ingestion) ---
  describe('Single Source Ingest Coordinator', () => {
    const testConfig: SourceRegistryConfig = {
      id: 'SRC-TEST-FED',
      name: 'Test Fed Source',
      tier: 1,
      type: 'central_bank',
      feedUrl: 'https://test.federalreserve.gov/feed.xml',
      parser: 'FederalReserveRssParser',
      enabled: true,
      pollingIntervalSeconds: 300,
      timeoutMs: 5000,
      rateLimitPerMinute: 10,
      supportsConditionalRequests: true,
      priority: 10,
      allowedUsage: 'Public Domain'
    };

    it('parses feed, records cache, and deduplicates identical items', async () => {
      // Mock global fetch for testConfig.feedUrl
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
        return new Response(fedXml, {
          status: 200,
          headers: {
            'Content-Type': 'application/xml',
            'ETag': '"fed-etag-123"',
            'Last-Modified': 'Wed, 16 Sep 2026 18:00:00 GMT'
          }
        });
      });

      const cache = new InMemoryFetchCache();
      const dedupe = new IntakeDeduplicator();

      // First run: 2 accepted items
      const res1 = await ingestSource({
        config: testConfig,
        cache,
        deduplicator: dedupe,
        forceFetch: true
      });

      expect(res1.status).toBe('success');
      expect(res1.acceptedCount).toBe(2);
      expect(res1.duplicateCount).toBe(0);

      // Second run with forceFetch: deduplicator catches 2 duplicates
      const res2 = await ingestSource({
        config: testConfig,
        cache,
        deduplicator: dedupe,
        forceFetch: true
      });

      expect(res2.status).toBe('success');
      expect(res2.acceptedCount).toBe(0);
      expect(res2.duplicateCount).toBe(2);

      fetchSpy.mockRestore();
    });

    it('handles HTTP 304 Not Modified without reprocessing', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
        return new Response(null, { status: 304 });
      });

      const cache = new InMemoryFetchCache();
      await cache.set(testConfig.id, {
        sourceId: testConfig.id,
        etag: '"test-etag"',
        lastSuccessAt: new Date().toISOString(),
        lastCheckedAt: new Date().toISOString(),
        contentChecksum: 'hash123'
      });

      const res = await ingestSource({
        config: testConfig,
        cache
      });

      expect(res.status).toBe('not_modified');
      expect(res.notModified).toBe(true);
      expect(res.acceptedCount).toBe(0);

      fetchSpy.mockRestore();
    });

    it('respects dryRun mode without registering items in deduplicator', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
        return new Response(fedXml, { status: 200 });
      });

      const dedupe = new IntakeDeduplicator();
      const res = await ingestSource({
        config: testConfig,
        deduplicator: dedupe,
        dryRun: true,
        forceFetch: true
      });

      expect(res.status).toBe('success');
      expect(res.acceptedCount).toBe(2);
      // In dry run, items are not registered in deduplicator
      expect(dedupe.size().externalIds).toBe(0);

      fetchSpy.mockRestore();
    });
  });
});
