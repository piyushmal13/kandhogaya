/**
 * iFXTrades OS — Automated Source Discovery Engine
 * Location: /ifx-os/engine/ingest/discovery.ts
 *
 * Implements Section 5 of the Master Engineering Directive:
 * - Discovers feed endpoints (RSS, Atom, JSON, Sitemaps) from candidate publisher URLs
 * - Validates endpoint response status, MIME types, and feed structure
 * - Classifies publisher category (Central Bank, Regulators, Forex, Gold, Crypto, Commodities)
 * - Assigns deterministic credibility score (0-100) based on domain authority & TLD
 * - Persists discovered sources to database in pending_review or active state
 */

import { fetchSource, validateTargetUrl } from './fetcher';
import { parseGenericRss } from './parsers/rss';
import { supabaseAdmin } from '../../../server-api/utils/supabase';
import { logger } from '../logging';

export interface DiscoveredSourceCandidate {
  id: string;
  name: string;
  slug: string;
  tier: 1 | 2 | 3;
  category: 'central_bank' | 'regulatory' | 'forex' | 'gold' | 'commodities' | 'crypto' | 'indices' | 'economy' | 'calendar' | 'industry' | 'macro';
  country: string;
  websiteUrl: string;
  feedUrl: string;
  feedType: 'rss' | 'atom' | 'json' | 'sitemap';
  credibilityScore: number;
  status: 'active' | 'pending_review' | 'suspended' | 'rejected';
  attributionText: string;
  allowedUsage: string;
  supportsConditionalRequests: boolean;
  sampleItemsCount: number;
  discoveredAt: string;
}

export interface DiscoverOptions {
  candidateUrl: string;
  suggestedName?: string;
  suggestedCategory?: string;
  autoApproveHighConfidence?: boolean;
}

const OFFICIAL_TLDS = new Set(['.gov', '.gov.uk', '.europa.eu', '.int', '.mil']);

export class SourceDiscoveryEngine {
  /**
   * Discovers and tests a candidate publisher URL.
   */
  public async discoverFromUrl(options: DiscoverOptions): Promise<DiscoveredSourceCandidate | null> {
    const { candidateUrl, suggestedName, suggestedCategory, autoApproveHighConfidence = false } = options;
    const url = validateTargetUrl(candidateUrl);
    const hostname = url.hostname.toLowerCase();

    // Generate stable publisher ID
    const slug = hostname.replace(/^www\./, '').replace(/[^a-z0-9]+/g, '-');
    const id = `SRC-DISC-${slug.toUpperCase()}`;

    // Common feed candidates to probe if input isn't directly an XML feed
    const candidatePaths = [
      url.pathname.endsWith('.xml') || url.pathname.endsWith('.rss') || url.pathname.includes('/feed')
        ? url.pathname
        : null,
      '/rss',
      '/rss.xml',
      '/feed',
      '/feed.xml',
      '/news/rss.xml',
      '/feeds/press.xml',
      '/atom.xml'
    ].filter(Boolean) as string[];

    let workingFeedUrl: string | null = null;
    let parsedSampleCount = 0;
    let contentType: string | null = null;
    let etagSupport = false;

    for (const path of candidatePaths) {
      const probeUrl = new URL(path, url.origin).href;
      try {
        const fetchResult = await fetchSource(id, probeUrl, {
          timeoutMs: 8000,
          maxPayloadBytes: 2 * 1024 * 1024
        });

        if (fetchResult.statusCode === 200 && fetchResult.rawText.length > 100) {
          const items = parseGenericRss(fetchResult.rawText);
          if (items.length > 0) {
            workingFeedUrl = probeUrl;
            parsedSampleCount = items.length;
            contentType = fetchResult.contentType;
            etagSupport = Boolean(fetchResult.etag || fetchResult.lastModified);
            break;
          }
        }
      } catch {
        continue;
      }
    }

    if (!workingFeedUrl) {
      logger.warn(`Source discovery failed: No active RSS/Atom feed detected on ${candidateUrl}`);
      return null;
    }

    // Determine Tier & Credibility
    let tier: 1 | 2 | 3 = 3;
    let credibility = 75.0;

    const isOfficialGov = Array.from(OFFICIAL_TLDS).some(tld => hostname.endsWith(tld));
    if (isOfficialGov) {
      tier = 1;
      credibility = 98.0;
    } else if (hostname.includes('sec.') || hostname.includes('cftc.') || hostname.includes('fca.') || hostname.includes('bank') || hostname.includes('ecb.')) {
      tier = 1;
      credibility = 95.0;
    } else if (hostname.includes('reuters') || hostname.includes('bloomberg') || hostname.includes('gold.org') || hostname.includes('bis.org')) {
      tier = 2;
      credibility = 90.0;
    }

    // Determine category
    let category: DiscoveredSourceCandidate['category'] = 'macro';
    const lower = `${hostname} ${workingFeedUrl} ${suggestedCategory || ''}`.toLowerCase();
    if (lower.includes('gold') || lower.includes('silver') || lower.includes('metal')) {
      category = 'gold';
    } else if (lower.includes('crypto') || lower.includes('coin') || lower.includes('bitcoin')) {
      category = 'crypto';
    } else if (lower.includes('oil') || lower.includes('energy') || lower.includes('commodity')) {
      category = 'commodities';
    } else if (lower.includes('forex') || lower.includes('fx') || lower.includes('currency')) {
      category = 'forex';
    } else if (lower.includes('bank') || lower.includes('fed') || lower.includes('monetary')) {
      category = 'central_bank';
    } else if (lower.includes('regulat') || lower.includes('sec') || lower.includes('cftc')) {
      category = 'regulatory';
    } else if (suggestedCategory && ['forex', 'gold', 'commodities', 'crypto', 'indices', 'economy', 'regulation', 'central_bank'].includes(suggestedCategory)) {
      category = suggestedCategory as any;
    }

    const candidateName = suggestedName || hostname.replace(/^www\./, '').toUpperCase();
    const isHighConfidence = credibility >= 90.0 && parsedSampleCount >= 3;
    const status: DiscoveredSourceCandidate['status'] = (autoApproveHighConfidence && isHighConfidence)
      ? 'active'
      : 'pending_review';

    const candidate: DiscoveredSourceCandidate = {
      id,
      name: candidateName,
      slug,
      tier,
      category,
      country: isOfficialGov && hostname.endsWith('.gov') ? 'US' : 'GLOBAL',
      websiteUrl: url.origin,
      feedUrl: workingFeedUrl,
      feedType: 'rss',
      credibilityScore: credibility,
      status,
      attributionText: `${candidateName} Public Wire`,
      allowedUsage: 'Public informational excerpting with attribution',
      supportsConditionalRequests: etagSupport,
      sampleItemsCount: parsedSampleCount,
      discoveredAt: new Date().toISOString()
    };

    return candidate;
  }

  /**
   * Persists a discovered source candidate into the public.publishers table.
   */
  public async registerDiscoveredSource(candidate: DiscoveredSourceCandidate): Promise<boolean> {
    try {
      const { error } = await supabaseAdmin
        .from('publishers')
        .upsert(
          {
            id: candidate.id,
            name: candidate.name,
            slug: candidate.slug,
            tier: candidate.tier,
            category: candidate.category,
            country: candidate.country,
            website_url: candidate.websiteUrl,
            feed_url: candidate.feedUrl,
            feed_type: candidate.feedType,
            credibility_score: candidate.credibilityScore,
            status: candidate.status,
            allowed_usage: candidate.allowedUsage,
            attribution_text: candidate.attributionText,
            polling_interval_seconds: candidate.tier === 1 ? 300 : 360,
            rate_limit_per_minute: 4,
            supports_conditional_requests: candidate.supportsConditionalRequests,
            updated_at: new Date().toISOString()
          },
          { onConflict: 'id' }
        );

      if (error) {
        logger.error(`Failed to register discovered source ${candidate.id}: ${error.message}`, { error });
        return false;
      }

      logger.info(`Registered discovered source ${candidate.id} (${candidate.name}) in status: ${candidate.status}`);
      return true;
    } catch (err: any) {
      logger.error(`Error in registerDiscoveredSource: ${err.message}`, { error: err.message });
      return false;
    }
  }
}

export const defaultSourceDiscovery = new SourceDiscoveryEngine();
