/**
 * iFXTrades OS — Source Registry Configuration
 * Location: /ifx-os/engine/ingest/registry.ts
 */

import { SourceRegistryConfig } from './types';

export const REGISTRY_VERSION = 1;

/**
 * Authoritative runtime registry of approved ingestion sources.
 * Adheres strictly to /ifx-os/docs/SOURCE_REGISTRY.md.
 */
export const SOURCE_REGISTRY: SourceRegistryConfig[] = [
  {
    id: 'SRC-T1-FED-PRESS',
    name: 'Federal Reserve Board of Governors',
    tier: 1,
    type: 'central_bank',
    feedUrl: 'https://www.federalreserve.gov/feeds/press_all.xml',
    parser: 'FederalReserveRssParser',
    enabled: true,
    pollingIntervalSeconds: 300, // 5 minutes
    timeoutMs: 12000,
    rateLimitPerMinute: 2,
    supportsConditionalRequests: true,
    priority: 10,
    allowedUsage: 'Official US Government Public Domain (17 U.S.C. § 105)',
    maxPayloadBytes: 2 * 1024 * 1024 // 2 MB
  },
  {
    id: 'SRC-T1-ECB-PRESS',
    name: 'European Central Bank Press Releases',
    tier: 1,
    type: 'central_bank',
    feedUrl: 'https://www.ecb.europa.eu/rss/press.html',
    parser: 'EcbRssParser',
    enabled: true,
    pollingIntervalSeconds: 300, // 5 minutes
    timeoutMs: 12000,
    rateLimitPerMinute: 2,
    supportsConditionalRequests: true,
    priority: 10,
    allowedUsage: 'Open access with European Central Bank attribution',
    maxPayloadBytes: 2 * 1024 * 1024 // 2 MB
  },
  {
    id: 'SRC-T2-FOREXLIVE',
    name: 'ForexLive Real-Time FX News',
    tier: 2,
    type: 'news_rss',
    feedUrl: 'https://www.forexlive.com/feed/news',
    parser: 'ForexLiveRssParser',
    enabled: true,
    pollingIntervalSeconds: 180, // 3 minutes
    timeoutMs: 15000,
    rateLimitPerMinute: 4,
    supportsConditionalRequests: true,
    priority: 8,
    allowedUsage: 'Public RSS feed for factual excerpting and intelligence synthesis',
    maxPayloadBytes: 4 * 1024 * 1024 // 4 MB
  },
  {
    id: 'SRC-T1-BOE-NEWS',
    name: 'Bank of England News & Market Releases',
    tier: 1,
    type: 'central_bank',
    feedUrl: 'https://www.bankofengland.co.uk/rss/news',
    parser: 'GenericRssParser',
    enabled: true,
    pollingIntervalSeconds: 600,
    timeoutMs: 12000,
    rateLimitPerMinute: 2,
    supportsConditionalRequests: true,
    priority: 9,
    allowedUsage: 'Official Bank of England public RSS; retain canonical URL, publisher attribution and publication timestamp',
    maxPayloadBytes: 2 * 1024 * 1024
  },
  {
    id: 'SRC-T1-BOJ-NEWS',
    name: 'Bank of Japan Official Updates',
    tier: 1,
    type: 'central_bank',
    feedUrl: 'https://www.boj.or.jp/en/rss/whatsnew.xml',
    parser: 'GenericRssParser',
    enabled: true,
    pollingIntervalSeconds: 900,
    timeoutMs: 12000,
    rateLimitPerMinute: 2,
    supportsConditionalRequests: true,
    priority: 9,
    allowedUsage: 'Official Bank of Japan RSS; retain canonical URL, publisher attribution and publication timestamp',
    maxPayloadBytes: 2 * 1024 * 1024
  },
  {
    id: 'SRC-T1-RBA-MEDIA',
    name: 'Reserve Bank of Australia Media Releases',
    tier: 1,
    type: 'central_bank',
    feedUrl: 'https://www.rba.gov.au/rss/rss-cb-media-releases.xml',
    parser: 'GenericRssParser',
    enabled: true,
    pollingIntervalSeconds: 900,
    timeoutMs: 12000,
    rateLimitPerMinute: 2,
    supportsConditionalRequests: true,
    priority: 9,
    allowedUsage: 'Official Reserve Bank of Australia RSS; retain canonical URL, publisher attribution and publication timestamp',
    maxPayloadBytes: 2 * 1024 * 1024
  }
];

export function getSourceConfig(sourceId: string): SourceRegistryConfig | undefined {
  return SOURCE_REGISTRY.find(s => s.id === sourceId);
}

export function getEnabledSources(): SourceRegistryConfig[] {
  return SOURCE_REGISTRY.filter(s => s.enabled);
}
