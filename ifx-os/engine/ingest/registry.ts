/**
 * iFXTrades OS — Comprehensive Multi-Source Registry Catalogue
 * Location: /ifx-os/engine/ingest/registry.ts
 *
 * Cost policy: public RSS/Atom endpoints only; no paid subscriptions or proprietary commercial API gateways.
 * Source terms and republication rights remain unverified until an administrator reviews each publisher.
 */

import { SourceRegistryConfig } from './types';

export const REGISTRY_VERSION = 2;

/**
 * Authoritative runtime registry of approved institutional and financial market ingestion sources.
 * Covers: Central Banks, Regulators, Macro Statistics, Commodities/Metals, FX, Crypto, and Equities.
 */
export const SOURCE_REGISTRY: SourceRegistryConfig[] = [
  // ---------------------------------------------------------------------------
  // 1. TIER 1: CENTRAL BANKS & MONETARY AUTHORITIES
  // ---------------------------------------------------------------------------
  {
    id: 'SRC-T1-FED-PRESS',
    name: 'Federal Reserve Board of Governors',
    tier: 1,
    type: 'central_bank',
    feedUrl: 'https://www.federalreserve.gov/feeds/press_all.xml',
    parser: 'FederalReserveRssParser',
    enabled: true,
    pollingIntervalSeconds: 300,
    timeoutMs: 12000,
    rateLimitPerMinute: 2,
    supportsConditionalRequests: true,
    priority: 10,
    allowedUsage: 'Official US Government Public Domain (17 U.S.C. § 105)',
    maxPayloadBytes: 2 * 1024 * 1024
  },
  {
    id: 'SRC-T1-FED-MONETARY',
    name: 'Federal Reserve Monetary Policy Releases',
    tier: 1,
    type: 'central_bank',
    feedUrl: 'https://www.federalreserve.gov/feeds/press_monetary.xml',
    parser: 'FederalReserveRssParser',
    enabled: true,
    pollingIntervalSeconds: 300,
    timeoutMs: 12000,
    rateLimitPerMinute: 2,
    supportsConditionalRequests: true,
    priority: 10,
    allowedUsage: 'Official US Government Public Domain (17 U.S.C. § 105)',
    maxPayloadBytes: 2 * 1024 * 1024
  },
  {
    id: 'SRC-T1-ECB-PRESS',
    name: 'European Central Bank Press Releases',
    tier: 1,
    type: 'central_bank',
    feedUrl: 'https://www.ecb.europa.eu/rss/press.html',
    parser: 'EcbRssParser',
    enabled: true,
    pollingIntervalSeconds: 300,
    timeoutMs: 12000,
    rateLimitPerMinute: 2,
    supportsConditionalRequests: true,
    priority: 10,
    allowedUsage: 'Open access with European Central Bank attribution',
    maxPayloadBytes: 2 * 1024 * 1024
  },
  {
    id: 'SRC-T1-ECB-MONETARY',
    name: 'European Central Bank Monetary Policy Operations',
    tier: 1,
    type: 'central_bank',
    feedUrl: 'https://www.ecb.europa.eu/rss/monetary.html',
    parser: 'EcbRssParser',
    enabled: true,
    pollingIntervalSeconds: 300,
    timeoutMs: 12000,
    rateLimitPerMinute: 2,
    supportsConditionalRequests: true,
    priority: 10,
    allowedUsage: 'Open access with European Central Bank attribution',
    maxPayloadBytes: 2 * 1024 * 1024
  },
  {
    id: 'SRC-T1-BOE-NEWS',
    name: 'Bank of England Official News & MPC Releases',
    tier: 1,
    type: 'central_bank',
    feedUrl: 'https://www.bankofengland.co.uk/rss/news',
    parser: 'GenericRssParser',
    enabled: true,
    pollingIntervalSeconds: 300,
    timeoutMs: 12000,
    rateLimitPerMinute: 2,
    supportsConditionalRequests: true,
    priority: 10,
    allowedUsage: 'Open Government Licence v3.0 (UK Crown Copyright)',
    maxPayloadBytes: 2 * 1024 * 1024
  },
  {
    id: 'SRC-T1-BOJ-RELEASES',
    name: 'Bank of Japan Monetary Policy & Market Operations',
    tier: 1,
    type: 'central_bank',
    feedUrl: 'https://www.boj.or.jp/en/rss/whatsnew.xml',
    parser: 'GenericRssParser',
    enabled: true,
    pollingIntervalSeconds: 360,
    timeoutMs: 12000,
    rateLimitPerMinute: 2,
    supportsConditionalRequests: true,
    priority: 9,
    allowedUsage: 'Public informational use with Bank of Japan attribution',
    maxPayloadBytes: 2 * 1024 * 1024
  },
  {
    id: 'SRC-T1-RBA-MEDIA',
    name: 'Reserve Bank of Australia Policy & Media Statements',
    tier: 1,
    type: 'central_bank',
    feedUrl: 'https://www.rba.gov.au/rss/rss-cb-media-releases.xml',
    parser: 'GenericRssParser',
    enabled: true,
    pollingIntervalSeconds: 360,
    timeoutMs: 12000,
    rateLimitPerMinute: 2,
    supportsConditionalRequests: true,
    priority: 9,
    allowedUsage: 'Creative Commons Attribution 4.0 International (RBA)',
    maxPayloadBytes: 2 * 1024 * 1024
  },
  {
    id: 'SRC-T1-SNB-PRESS',
    name: 'Swiss National Bank Media Releases',
    tier: 1,
    type: 'central_bank',
    feedUrl: 'https://www.snb.ch/en/service/rss/press',
    parser: 'GenericRssParser',
    enabled: true,
    pollingIntervalSeconds: 360,
    timeoutMs: 12000,
    rateLimitPerMinute: 2,
    supportsConditionalRequests: true,
    priority: 9,
    allowedUsage: 'Open official Swiss National Bank informational release',
    maxPayloadBytes: 2 * 1024 * 1024
  },
  {
    id: 'SRC-T1-BOC-PRESS',
    name: 'Bank of Canada Monetary & Financial News',
    tier: 1,
    type: 'central_bank',
    feedUrl: 'https://www.bankofcanada.ca/content_type/press-releases/feed/',
    parser: 'GenericRssParser',
    enabled: true,
    pollingIntervalSeconds: 360,
    timeoutMs: 12000,
    rateLimitPerMinute: 2,
    supportsConditionalRequests: true,
    priority: 9,
    allowedUsage: 'Official Canadian Government Public Release',
    maxPayloadBytes: 2 * 1024 * 1024
  },
  {
    id: 'SRC-T1-BIS-RESEARCH',
    name: 'Bank for International Settlements (BIS) Research Papers',
    tier: 1,
    type: 'central_bank',
    feedUrl: 'https://www.bis.org/doclist/all_bis_papers.rss',
    parser: 'GenericRssParser',
    enabled: true,
    pollingIntervalSeconds: 600,
    timeoutMs: 15000,
    rateLimitPerMinute: 2,
    supportsConditionalRequests: true,
    priority: 8,
    allowedUsage: 'Open economic research papers with BIS attribution',
    maxPayloadBytes: 3 * 1024 * 1024
  },

  // ---------------------------------------------------------------------------
  // 2. TIER 2: FINANCIAL REGULATORS & PUBLIC STATISTICAL BUREAUS
  // ---------------------------------------------------------------------------
  {
    id: 'SRC-T2-CFTC-PRESS',
    name: 'US Commodity Futures Trading Commission (CFTC)',
    tier: 2,
    type: 'government_agency',
    feedUrl: 'https://www.cftc.gov/PressRoom/PressReleases/rss.xml',
    parser: 'GenericRssParser',
    enabled: true,
    pollingIntervalSeconds: 300,
    timeoutMs: 12000,
    rateLimitPerMinute: 2,
    supportsConditionalRequests: true,
    priority: 9,
    allowedUsage: 'US Government Public Domain (17 U.S.C. § 105)',
    maxPayloadBytes: 2 * 1024 * 1024
  },
  {
    id: 'SRC-T2-SEC-NEWS',
    name: 'US Securities and Exchange Commission (SEC) Press Releases',
    tier: 2,
    type: 'government_agency',
    feedUrl: 'https://www.sec.gov/news/pressreleases.rss',
    parser: 'GenericRssParser',
    enabled: true,
    pollingIntervalSeconds: 300,
    timeoutMs: 12000,
    rateLimitPerMinute: 2,
    supportsConditionalRequests: true,
    priority: 9,
    allowedUsage: 'US Government Public Domain (17 U.S.C. § 105)',
    maxPayloadBytes: 2 * 1024 * 1024
  },
  {
    id: 'SRC-T2-FCA-NEWS',
    name: 'UK Financial Conduct Authority (FCA) News Wire',
    tier: 2,
    type: 'government_agency',
    feedUrl: 'https://www.fca.org.uk/news/rss.xml',
    parser: 'GenericRssParser',
    enabled: true,
    pollingIntervalSeconds: 360,
    timeoutMs: 12000,
    rateLimitPerMinute: 2,
    supportsConditionalRequests: true,
    priority: 8,
    allowedUsage: 'Open Government Licence v3.0 (UK FCA)',
    maxPayloadBytes: 2 * 1024 * 1024
  },
  {
    id: 'SRC-T2-ESMA-NEWS',
    name: 'European Securities and Markets Authority (ESMA)',
    tier: 2,
    type: 'government_agency',
    feedUrl: 'https://www.esma.europa.eu/rss.xml',
    parser: 'GenericRssParser',
    enabled: true,
    pollingIntervalSeconds: 600,
    timeoutMs: 12000,
    rateLimitPerMinute: 2,
    supportsConditionalRequests: true,
    priority: 8,
    allowedUsage: 'EU Public Sector Information Directive',
    maxPayloadBytes: 2 * 1024 * 1024
  },
  {
    id: 'SRC-T2-BLS-CPI',
    name: 'US Bureau of Labor Statistics (CPI & Employment)',
    tier: 2,
    type: 'government_agency',
    feedUrl: 'https://www.bls.gov/feed/cpi.rss',
    parser: 'GenericRssParser',
    enabled: true,
    pollingIntervalSeconds: 300,
    timeoutMs: 12000,
    rateLimitPerMinute: 2,
    supportsConditionalRequests: true,
    priority: 10,
    allowedUsage: 'Official US Government Public Domain (17 U.S.C. § 105)',
    maxPayloadBytes: 2 * 1024 * 1024
  },
  {
    id: 'SRC-T2-BEA-GDP',
    name: 'US Bureau of Economic Analysis (GDP & PCE)',
    tier: 2,
    type: 'government_agency',
    feedUrl: 'https://www.bea.gov/rss/gdp.xml',
    parser: 'GenericRssParser',
    enabled: true,
    pollingIntervalSeconds: 300,
    timeoutMs: 12000,
    rateLimitPerMinute: 2,
    supportsConditionalRequests: true,
    priority: 10,
    allowedUsage: 'Official US Government Public Domain (17 U.S.C. § 105)',
    maxPayloadBytes: 2 * 1024 * 1024
  },
  {
    id: 'SRC-T2-EUROSTAT-NEWS',
    name: 'Eurostat Official European Economic Statistics',
    tier: 2,
    type: 'government_agency',
    feedUrl: 'https://ec.europa.eu/eurostat/cache/metadata/rss/rss_news_releases.xml',
    parser: 'GenericRssParser',
    enabled: true,
    pollingIntervalSeconds: 360,
    timeoutMs: 12000,
    rateLimitPerMinute: 2,
    supportsConditionalRequests: true,
    priority: 8,
    allowedUsage: 'Open access with Eurostat attribution',
    maxPayloadBytes: 2 * 1024 * 1024
  },
  {
    id: 'SRC-T2-IMF-NEWS',
    name: 'International Monetary Fund (IMF) Economic Wire',
    tier: 2,
    type: 'government_agency',
    feedUrl: 'https://www.imf.org/en/News/rss',
    parser: 'GenericRssParser',
    enabled: true,
    pollingIntervalSeconds: 600,
    timeoutMs: 12000,
    rateLimitPerMinute: 2,
    supportsConditionalRequests: true,
    priority: 8,
    allowedUsage: 'Open international economic data with IMF attribution',
    maxPayloadBytes: 2 * 1024 * 1024
  },
  {
    id: 'SRC-T2-WORLDBANK-MACRO',
    name: 'World Bank Development & Financial News',
    tier: 2,
    type: 'government_agency',
    feedUrl: 'https://www.worldbank.org/en/news/rss.xml',
    parser: 'GenericRssParser',
    enabled: true,
    pollingIntervalSeconds: 600,
    timeoutMs: 12000,
    rateLimitPerMinute: 2,
    supportsConditionalRequests: true,
    priority: 7,
    allowedUsage: 'World Bank Open Data terms',
    maxPayloadBytes: 2 * 1024 * 1024
  },

  // ---------------------------------------------------------------------------
  // 3. TIER 2 & 3: SPECIALIZED MARKET RESEARCH, COMMODITIES, METALS & CRYPTO
  // ---------------------------------------------------------------------------
  {
    id: 'SRC-T2-FOREXLIVE',
    name: 'ForexLive Real-Time FX News',
    tier: 2,
    type: 'news_rss',
    feedUrl: 'https://www.forexlive.com/feed/news',
    parser: 'ForexLiveRssParser',
    enabled: true,
    pollingIntervalSeconds: 180,
    timeoutMs: 15000,
    rateLimitPerMinute: 4,
    supportsConditionalRequests: true,
    priority: 8,
    allowedUsage: 'Public RSS feed for factual excerpting and intelligence synthesis',
    maxPayloadBytes: 4 * 1024 * 1024
  },
  {
    id: 'SRC-T2-FXSTREET-NEWS',
    name: 'FXStreet Real-Time Currency Market Wire',
    tier: 2,
    type: 'news_rss',
    feedUrl: 'https://www.fxstreet.com/rss/news',
    parser: 'GenericRssParser',
    enabled: true,
    pollingIntervalSeconds: 180,
    timeoutMs: 15000,
    rateLimitPerMinute: 4,
    supportsConditionalRequests: true,
    priority: 8,
    allowedUsage: 'Public RSS feed for factual headline and economic excerpting',
    maxPayloadBytes: 4 * 1024 * 1024
  },
  {
    id: 'SRC-T2-DAILYFX-NEWS',
    name: 'DailyFX Currency & Metals Market Updates',
    tier: 2,
    type: 'news_rss',
    feedUrl: 'https://www.dailyfx.com/feeds/market-news',
    parser: 'GenericRssParser',
    enabled: true,
    pollingIntervalSeconds: 240,
    timeoutMs: 15000,
    rateLimitPerMinute: 3,
    supportsConditionalRequests: true,
    priority: 8,
    allowedUsage: 'Public RSS feed with DailyFX source attribution',
    maxPayloadBytes: 3 * 1024 * 1024
  },
  {
    id: 'SRC-T2-WGC-RESEARCH',
    name: 'World Gold Council Market Intelligence',
    tier: 2,
    type: 'news_rss',
    feedUrl: 'https://www.gold.org/rss/research',
    parser: 'GenericRssParser',
    enabled: true,
    pollingIntervalSeconds: 600,
    timeoutMs: 15000,
    rateLimitPerMinute: 2,
    supportsConditionalRequests: true,
    priority: 9,
    allowedUsage: 'Public research excerpting with World Gold Council attribution',
    maxPayloadBytes: 3 * 1024 * 1024
  },
  {
    id: 'SRC-T2-OILPRICE-ENERGY',
    name: 'OilPrice Energy, Crude Oil & Natural Gas Desk',
    tier: 2,
    type: 'news_rss',
    feedUrl: 'https://oilprice.com/rss/main',
    parser: 'GenericRssParser',
    enabled: true,
    pollingIntervalSeconds: 240,
    timeoutMs: 15000,
    rateLimitPerMinute: 3,
    supportsConditionalRequests: true,
    priority: 8,
    allowedUsage: 'Public RSS feed for commodity intelligence synthesis',
    maxPayloadBytes: 4 * 1024 * 1024
  },
  {
    id: 'SRC-T2-COINDESK-WIRE',
    name: 'CoinDesk Digital Asset & Bitcoin Institutional Wire',
    tier: 2,
    type: 'news_rss',
    feedUrl: 'https://www.coindesk.com/arc/outboundfeeds/rss/',
    parser: 'GenericRssParser',
    enabled: true,
    pollingIntervalSeconds: 240,
    timeoutMs: 15000,
    rateLimitPerMinute: 3,
    supportsConditionalRequests: true,
    priority: 8,
    allowedUsage: 'Public RSS feed for digital asset excerpting',
    maxPayloadBytes: 4 * 1024 * 1024
  },
  {
    id: 'SRC-T2-COINTELEGRAPH-NEWS',
    name: 'CoinTelegraph Crypto & Blockchain News',
    tier: 2,
    type: 'news_rss',
    feedUrl: 'https://cointelegraph.com/rss',
    parser: 'GenericRssParser',
    enabled: true,
    pollingIntervalSeconds: 240,
    timeoutMs: 15000,
    rateLimitPerMinute: 3,
    supportsConditionalRequests: true,
    priority: 7,
    allowedUsage: 'Public RSS feed for crypto market news synthesis',
    maxPayloadBytes: 4 * 1024 * 1024
  },
  {
    id: 'SRC-T3-FINANCEMAG-BROKER',
    name: 'Finance Magnates B2B Broker & Institutional Tech Wire',
    tier: 3,
    type: 'news_rss',
    feedUrl: 'https://www.financemagnates.com/feed/',
    parser: 'GenericRssParser',
    enabled: true,
    pollingIntervalSeconds: 300,
    timeoutMs: 15000,
    rateLimitPerMinute: 3,
    supportsConditionalRequests: true,
    priority: 7,
    allowedUsage: 'Public RSS feed for B2B broker industry announcements',
    maxPayloadBytes: 3 * 1024 * 1024
  }
];

export function getSourceConfig(sourceId: string): SourceRegistryConfig | undefined {
  return SOURCE_REGISTRY.find(s => s.id === sourceId);
}

export function getEnabledSources(): SourceRegistryConfig[] {
  return SOURCE_REGISTRY.filter(s => s.enabled);
}

export function getSourcesByCategory(category: string): SourceRegistryConfig[] {
  return SOURCE_REGISTRY.filter(s => s.enabled && s.type === category);
}
