/**
 * iFXTrades OS — Intake Normalization & Entity Extraction Engine
 * Location: /ifx-os/engine/ingest/normalize.ts
 */

import { generateItemChecksum } from './checksum';
import { NormalizedIntakeRecord, ParsedSourceItem, SourceTier, SourceType } from './types';
import { stripHtml } from './parsers/rss';

const TRACKING_QUERY_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'fbclid',
  'gclid',
  'msclkid',
  '_ga',
  'ref',
  'source'
]);

/**
 * Normalizes and sanitizes a URL into its clean canonical representation.
 */
export function normalizeCanonicalUrl(rawUrl: string): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';

  try {
    let clean = rawUrl.trim();
    // Fix common double slashes in path
    clean = clean.replace(/([^:]\/)\/+/g, '$1');

    const parsed = new URL(clean);
    parsed.protocol = parsed.protocol.toLowerCase();
    parsed.hostname = parsed.hostname.toLowerCase();

    // Strip tracking parameters
    const params = new URLSearchParams(parsed.search);
    for (const key of Array.from(params.keys())) {
      if (TRACKING_QUERY_PARAMS.has(key.toLowerCase())) {
        params.delete(key);
      }
    }

    // Strip fragments
    parsed.hash = '';

    const newQuery = params.toString();
    parsed.search = newQuery ? `?${newQuery}` : '';

    // Normalize trailing slash in pathname
    if (parsed.pathname.length > 1 && parsed.pathname.endsWith('/')) {
      parsed.pathname = parsed.pathname.slice(0, -1);
    }

    return parsed.href;
  } catch {
    // Return sanitized raw string if URL parsing fails
    return rawUrl.trim().replace(/#.*$/, '');
  }
}

/**
 * Normalizes a date string into an ISO 8601 UTC timestamp or returns null if invalid.
 */
export function normalizeDateToUtc(dateStr?: string | null): string | null {
  if (!dateStr || typeof dateStr !== 'string') return null;

  try {
    const d = new Date(dateStr.trim());
    if (isNaN(d.getTime())) return null;
    return d.toISOString();
  } catch {
    return null;
  }
}

// Currency, Country, and Asset Class Dictionary Hints
const CURRENCY_PATTERNS: Array<[RegExp, string]> = [
  [/\b(usd|dollar|greenback|fed|fomc)\b/i, 'USD'],
  [/\b(eur|euro|ecb|eurozone)\b/i, 'EUR'],
  [/\b(gbp|pound|sterling|boe)\b/i, 'GBP'],
  [/\b(jpy|yen|boj|bank of japan)\b/i, 'JPY'],
  [/\b(cad|loonie|boc|bank of canada)\b/i, 'CAD'],
  [/\b(aud|aussie|rba)\b/i, 'AUD'],
  [/\b(nzd|kiwi|rbnz)\b/i, 'NZD'],
  [/\b(chf|franc|snb)\b/i, 'CHF'],
  [/\b(xau|gold|bullion)\b/i, 'XAU'],
  [/\b(xag|silver)\b/i, 'XAG'],
  [/\b(btc|bitcoin)\b/i, 'BTC']
];

const COUNTRY_PATTERNS: Array<[RegExp, string]> = [
  [/\b(united states|u\.s\.|us|america|fed|fomc|bls)\b/i, 'US'],
  [/\b(eurozone|european union|germany|france|ecb)\b/i, 'EU'],
  [/\b(united kingdom|britain|uk|england|boe)\b/i, 'GB'],
  [/\b(japan|tokyo|boj)\b/i, 'JP'],
  [/\b(canada|ottawa|boc)\b/i, 'CA'],
  [/\b(australia|sydney|rba)\b/i, 'AU'],
  [/\b(switzerland|swiss|snb)\b/i, 'CH']
];

const EVENT_TYPE_PATTERNS: Array<[RegExp, string]> = [
  [/\b(cpi|inflation|consumer price)\b/i, 'cpi'],
  [/\b(nfp|non-farm|payrolls|labor market|unemployment|jobs)\b/i, 'nfp'],
  [/\b(interest rate|rate decision|rate hike|rate cut|fomc statement|policy meeting)\b/i, 'interest_rate'],
  [/\b(gdp|gross domestic product|economic growth)\b/i, 'gdp'],
  [/\b(pmi|manufacturing index|services index)\b/i, 'pmi'],
  [/\b(speech|remarks|speaks|testimony|press conference)\b/i, 'central_bank_speech'],
  [/\b(minutes|meeting summary)\b/i, 'central_bank_minutes']
];

/**
 * Extracts deterministic metadata hints from item text without invoking an LLM.
 */
export function extractMetadataHints(text: string): {
  currencies: string[];
  countries: string[];
  assets: string[];
  eventType?: string;
} {
  const currencies = new Set<string>();
  const countries = new Set<string>();
  const assets = new Set<string>();
  let eventType: string | undefined;

  for (const [regex, cur] of CURRENCY_PATTERNS) {
    if (regex.test(text)) {
      currencies.add(cur);
      if (cur === 'XAU' || cur === 'XAG') {
        assets.add('commodities');
      } else if (cur === 'BTC') {
        assets.add('crypto');
      } else {
        assets.add('forex');
      }
    }
  }

  for (const [regex, country] of COUNTRY_PATTERNS) {
    if (regex.test(text)) {
      countries.add(country);
      // Country-to-currency mapping
      const countryCurrencies: Record<string, string> = {
        US: 'USD',
        EU: 'EUR',
        GB: 'GBP',
        JP: 'JPY',
        CA: 'CAD',
        AU: 'AUD',
        NZ: 'NZD',
        CH: 'CHF'
      };
      const cur = countryCurrencies[country];
      if (cur) {
        currencies.add(cur);
        assets.add('forex');
      }
    }
  }

  for (const [regex, type] of EVENT_TYPE_PATTERNS) {
    if (regex.test(text)) {
      eventType = type;
      break;
    }
  }

  return {
    currencies: Array.from(currencies),
    countries: Array.from(countries),
    assets: Array.from(assets),
    eventType
  };
}

/**
 * Normalizes a raw parsed item into the authoritative NormalizedIntakeRecord contract.
 */
export function normalizeParsedItem(
  item: ParsedSourceItem,
  sourceMeta: {
    sourceId: string;
    sourceTier: SourceTier;
    sourceType: SourceType;
    sourceName: string;
  },
  discoveredAt: string
): NormalizedIntakeRecord {
  const headline = item.title.trim().replace(/\s+/g, ' ');
  const canonicalUrl = normalizeCanonicalUrl(item.link || item.guid || '');
  const externalId = (item.guid || canonicalUrl || headline).trim();

  // Clean and truncate excerpt to ~300 chars
  const rawExcerptText = stripHtml(item.description || item.content || headline);
  const rawExcerpt = rawExcerptText.length > 300 ? `${rawExcerptText.slice(0, 297)}...` : rawExcerptText;

  const publishedAt = normalizeDateToUtc(item.pubDate);
  const rawChecksum = generateItemChecksum(
    sourceMeta.sourceId,
    externalId,
    headline,
    publishedAt
  );

  const fullText = `${headline} ${rawExcerpt} ${(item.categories || []).join(' ')}`;
  const hints = extractMetadataHints(fullText);

  // Determine category hint
  const lowerText = fullText.toLowerCase();
  let categoryHint = 'macro';
  if (lowerText.includes('gold') || lowerText.includes('xau') || lowerText.includes('silver') || lowerText.includes('bullion')) {
    categoryHint = 'gold';
  } else if (lowerText.includes('bitcoin') || lowerText.includes('crypto') || lowerText.includes('ethereum') || lowerText.includes('btc') || lowerText.includes('eth')) {
    categoryHint = 'crypto';
  } else if (lowerText.includes('oil') || lowerText.includes('crude') || lowerText.includes('brent') || lowerText.includes('wti') || lowerText.includes('commodity') || lowerText.includes('gas')) {
    categoryHint = 'commodities';
  } else if (lowerText.includes('sec') || lowerText.includes('cftc') || lowerText.includes('fca') || lowerText.includes('esma') || lowerText.includes('regulatory') || lowerText.includes('compliance')) {
    categoryHint = 'regulation';
  } else if (lowerText.includes('fed') || lowerText.includes('fomc') || lowerText.includes('ecb') || lowerText.includes('central bank') || lowerText.includes('boe') || lowerText.includes('boj') || lowerText.includes('rba') || lowerText.includes('snb')) {
    categoryHint = 'central_banks';
  } else if (lowerText.includes('sp500') || lowerText.includes('s&p') || lowerText.includes('nasdaq') || lowerText.includes('dow') || lowerText.includes('dax') || lowerText.includes('ftse') || lowerText.includes('equities') || lowerText.includes('nikkei')) {
    categoryHint = 'indices';
  } else if (hints.currencies.length > 0 || hints.assets.includes('forex') || lowerText.includes('forex') || lowerText.includes('currency') || lowerText.includes('fx')) {
    categoryHint = 'forex';
  } else if (lowerText.includes('gdp') || lowerText.includes('cpi') || lowerText.includes('inflation') || lowerText.includes('unemployment') || lowerText.includes('payroll')) {
    categoryHint = 'economy';
  }

  return {
    source_id: sourceMeta.sourceId,
    source_tier: sourceMeta.sourceTier,
    source_type: sourceMeta.sourceType,
    source_name: sourceMeta.sourceName,
    external_id: externalId,
    canonical_url: canonicalUrl,
    headline,
    raw_excerpt: rawExcerpt,
    published_at: publishedAt,
    discovered_at: discoveredAt,
    raw_checksum: rawChecksum,
    currency_hints: hints.currencies,
    country_hints: hints.countries,
    asset_hints: hints.assets,
    event_type_hint: hints.eventType,
    category_hint: categoryHint,
    image_candidate_url: item.imageUrl,
    image_provenance: item.imageUrl ? 'publisher_enclosure' : undefined
  };
}
