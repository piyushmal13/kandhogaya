/**
 * Live Institutional News Wire & Media Extraction Service
 * Aggregates Finnhub Live News (forex, crypto, general) + 14 financial RSS/Atom feeds
 * + dynamic Turso `admin_rss_sources` using `fast-xml-parser` and `htmlparser2`.
 * Validates every candidate image, enriches top missing items with `og:image` + article
 * paragraphs, resolves distinct Unsplash editorial photos on fallback, sanitizes text,
 * persists to Turso `market_pulse_cache` (`live_news_wire_v2`), and logs cron telemetry.
 */

import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { XMLParser } from "fast-xml-parser";
import { loadHtml } from "../../shared/articleHtml";
import type { Row } from "@libsql/client";
import {
  getOffloadDb,
  getOffloadClient,
  ensureOffloadSchema,
  marketPulseCache,
} from "../../src/lib/db/client";
import { resolveTopicEditorialImage, validateImageUrl } from "./mediaAssetService";
import {
  isKnownLowResOrGenericImage,
  pickHqCategoryPhoto,
  upgradePublisherImageUrl,
} from "../../src/utils/hqEditorialPhotos";
import {
  sanitizeEditorialText,
  stripForbiddenTerms,
  containsForbiddenBranding,
  recordCronRunHealth,
} from "./validationPipeline";

export type PrimaryMarketSymbol =
  | "XAUUSD"
  | "EURUSD"
  | "GBPUSD"
  | "USDJPY"
  | "BTCUSD"
  | "SPX"
  | "WTI";

export type WireImpact = "HIGH" | "MEDIUM" | "LOW";

export interface WireItem {
  id: string;
  headline: string;
  summary: string;
  full_body: string;
  paragraphs: string[];
  category: string;
  currency_exposure: string[];
  primary_symbol: PrimaryMarketSymbol;
  impact: WireImpact;
  source_name: string;
  source_url: string;
  image_url: string;
  image_attribution: string;
  attribution_url?: string;
  published_at: string;
}

export interface RssFeedConfig {
  id: string;
  url: string;
  source: string;
  category: string;
  currencies: string[];
  impact: WireImpact;
  custom: boolean;
}

interface FeedSeed {
  url: string;
  source: string;
  category: string;
  currencies: string[];
  impact: WireImpact;
}

interface DraftWireItem {
  id: string;
  headline: string;
  summary: string;
  paragraphs: string[];
  category: string;
  currency_exposure: string[];
  primary_symbol: PrimaryMarketSymbol;
  impact: WireImpact;
  source_name: string;
  source_url: string;
  candidate_image_url: string;
  published_at: string;
}

const CACHE_KEY = "live_news_wire_v3";
const CACHE_TTL_MS = 4 * 60 * 1000;
const MAX_WIRE_ITEMS = 72;
const MAX_ITEMS_PER_FEED = 8;
const MAX_OG_ENRICHMENTS = 36;
const MAX_FULL_BODY_CHARS = 16000;
const RSS_TIMEOUT_MS = 5000;
const FINNHUB_TIMEOUT_MS = 6000;
const OG_FETCH_TIMEOUT_MS = 4000;
const REALISTIC_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function getDeterministicCategoryCover(category: string, headline: string, usedUrls?: Set<string>): string {
  return pickHqCategoryPhoto(category, headline, usedUrls, 1400, "webp");
}

const RSS_FEEDS: ReadonlyArray<FeedSeed> = [
  {
    url: "https://www.forexlive.com/feed/news",
    source: "ForexLive",
    category: "forex",
    currencies: ["EURUSD", "GBPUSD", "USDJPY", "XAUUSD"],
    impact: "HIGH",
  },
  {
    url: "https://www.fxstreet.com/rss/news",
    source: "FXStreet",
    category: "forex",
    currencies: ["EURUSD", "GBPUSD", "USDJPY", "XAUUSD"],
    impact: "MEDIUM",
  },
  {
    url: "https://www.actionforex.com/feed/",
    source: "ActionForex",
    category: "forex",
    currencies: ["EURUSD", "GBPUSD", "USDJPY", "EURGBP"],
    impact: "MEDIUM",
  },
  {
    url: "https://www.dailyfx.com/feeds/market-news",
    source: "DailyFX",
    category: "forex",
    currencies: ["EURUSD", "GBPUSD", "USDJPY", "XAUUSD"],
    impact: "MEDIUM",
  },
  {
    url: "https://www.investing.com/rss/news_1.rss",
    source: "Investing.com Forex",
    category: "forex",
    currencies: ["EURUSD", "GBPUSD", "USDJPY", "USD"],
    impact: "MEDIUM",
  },
  {
    url: "https://www.investing.com/rss/news_11.rss",
    source: "Investing.com Commodities",
    category: "commodities",
    currencies: ["XAUUSD", "WTI"],
    impact: "MEDIUM",
  },
  {
    url: "https://www.investing.com/rss/news_25.rss",
    source: "Investing.com Indices",
    category: "indices",
    currencies: ["SPX", "USD"],
    impact: "MEDIUM",
  },
  {
    url: "https://www.investing.com/rss/news_95.rss",
    source: "Investing.com Economic Indicators",
    category: "macro",
    currencies: ["USD", "EURUSD", "XAUUSD"],
    impact: "HIGH",
  },
  {
    url: "https://www.investing.com/rss/news_14.rss",
    source: "Investing.com Economy",
    category: "macro",
    currencies: ["USD", "EUR", "GBP"],
    impact: "MEDIUM",
  },
  {
    url: "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664",
    source: "CNBC Finance",
    category: "macro",
    currencies: ["USD", "SPX"],
    impact: "MEDIUM",
  },
  {
    url: "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258",
    source: "CNBC Economy",
    category: "macro",
    currencies: ["USD", "SPX", "XAUUSD"],
    impact: "HIGH",
  },
  {
    url: "https://feeds.content.dowjones.io/public/rss/mw_topstories",
    source: "MarketWatch",
    category: "indices",
    currencies: ["SPX", "USD"],
    impact: "MEDIUM",
  },
  {
    url: "https://feeds.content.dowjones.io/public/rss/mw_realtimeheadlines",
    source: "MarketWatch Realtime",
    category: "indices",
    currencies: ["SPX", "USD", "WTI"],
    impact: "MEDIUM",
  },
  {
    url: "https://finance.yahoo.com/news/rssindex",
    source: "Yahoo Finance",
    category: "indices",
    currencies: ["SPX", "USD", "WTI"],
    impact: "MEDIUM",
  },
  {
    url: "https://www.kitco.com/rss/category/commodities",
    source: "Kitco News",
    category: "commodities",
    currencies: ["XAUUSD", "XAGUSD"],
    impact: "MEDIUM",
  },
  {
    url: "https://oilprice.com/rss/main",
    source: "OilPrice.com",
    category: "commodities",
    currencies: ["WTI", "USD"],
    impact: "MEDIUM",
  },
  {
    url: "https://www.coindesk.com/arc/outboundfeeds/rss/",
    source: "CoinDesk",
    category: "crypto",
    currencies: ["BTCUSD", "ETHUSD"],
    impact: "MEDIUM",
  },
  {
    url: "https://cointelegraph.com/rss",
    source: "CoinTelegraph",
    category: "crypto",
    currencies: ["BTCUSD", "ETHUSD"],
    impact: "MEDIUM",
  },
  {
    url: "https://decrypt.co/feed",
    source: "Decrypt",
    category: "crypto",
    currencies: ["BTCUSD", "ETHUSD", "SOLUSD"],
    impact: "MEDIUM",
  },
  {
    url: "https://bitcoinmagazine.com/.rss/full/",
    source: "Bitcoin Magazine",
    category: "crypto",
    currencies: ["BTCUSD"],
    impact: "MEDIUM",
  },
  {
    url: "https://blockworks.co/feed",
    source: "Blockworks",
    category: "crypto",
    currencies: ["BTCUSD", "ETHUSD", "SOLUSD"],
    impact: "MEDIUM",
  },
  {
    url: "https://www.investing.com/rss/news_301.rss",
    source: "Investing.com Crypto",
    category: "crypto",
    currencies: ["BTCUSD", "ETHUSD"],
    impact: "MEDIUM",
  },
  {
    url: "https://www.bis.org/doclist/cbspeeches.rss",
    source: "BIS Central Bank Speeches",
    category: "central_banks",
    currencies: ["USD", "EUR", "GBP", "JPY"],
    impact: "HIGH",
  },
  {
    url: "https://www.federalreserve.gov/feeds/press_monetary.xml",
    source: "Federal Reserve",
    category: "central_banks",
    currencies: ["USD", "XAUUSD", "EURUSD"],
    impact: "HIGH",
  },
  {
    url: "https://www.federalreserve.gov/feeds/press_all.xml",
    source: "Federal Reserve Board",
    category: "central_banks",
    currencies: ["USD", "XAUUSD", "EURUSD"],
    impact: "HIGH",
  },
  {
    url: "https://www.ecb.europa.eu/rss/press.html",
    source: "European Central Bank",
    category: "central_banks",
    currencies: ["EUR", "EURUSD"],
    impact: "HIGH",
  },
  {
    url: "https://www.ecb.europa.eu/rss/monetary.html",
    source: "ECB Monetary Policy",
    category: "central_banks",
    currencies: ["EUR", "EURUSD"],
    impact: "HIGH",
  },
  {
    url: "https://www.bankofengland.co.uk/rss/news",
    source: "Bank of England",
    category: "central_banks",
    currencies: ["GBP", "GBPUSD"],
    impact: "HIGH",
  },
  {
    url: "https://www.boj.or.jp/en/rss/whatsnew.xml",
    source: "Bank of Japan",
    category: "central_banks",
    currencies: ["JPY", "USDJPY"],
    impact: "HIGH",
  },
  {
    url: "https://www.rba.gov.au/rss/rss-cb-media-releases.xml",
    source: "Reserve Bank of Australia",
    category: "central_banks",
    currencies: ["AUD", "AUDUSD"],
    impact: "HIGH",
  },
  {
    url: "https://www.bankofcanada.ca/content_type/press-releases/feed/",
    source: "Bank of Canada",
    category: "central_banks",
    currencies: ["CAD", "USDCAD"],
    impact: "HIGH",
  },
  {
    url: "https://www.snb.ch/en/service/rss/press",
    source: "Swiss National Bank",
    category: "central_banks",
    currencies: ["CHF", "USDCHF"],
    impact: "HIGH",
  },
  {
    url: "https://www.bls.gov/feed/cpi.rss",
    source: "US BLS CPI",
    category: "macro",
    currencies: ["USD", "XAUUSD", "SPX"],
    impact: "HIGH",
  },
  {
    url: "https://www.bea.gov/rss/gdp.xml",
    source: "US BEA GDP",
    category: "macro",
    currencies: ["USD", "SPX"],
    impact: "HIGH",
  },
  {
    url: "https://www.imf.org/en/News/rss",
    source: "IMF Macro Wire",
    category: "macro",
    currencies: ["USD", "EUR", "JPY"],
    impact: "MEDIUM",
  },
  {
    url: "https://www.cftc.gov/PressRoom/PressReleases/rss.xml",
    source: "CFTC",
    category: "regulation",
    currencies: ["USD", "BTCUSD", "XAUUSD"],
    impact: "MEDIUM",
  },
];

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  trimValues: true,
  parseTagValue: false,
  parseAttributeValue: false,
  processEntities: true,
  removeNSPrefix: false,
});

const IGNORED_IMAGE_SUBSTRINGS: ReadonlyArray<string> = [
  "feedburner",
  "doubleclick",
  "googlesyndication",
  "gravatar",
  "pixel",
  "1x1",
  "spacer",
  "emoji",
  "badge",
  "favicon",
  ".svg",
  "reuters_logo",
  "cointelegraph.webp",
  "hmpimage/",
  "social-default",
  "/logo",
  "_logo",
  "-logo",
  "brand-logo",
  "site-icon",
  "avatar",
];

// Normalize Unicode smart apostrophes to ASCII before matching
function normalizeApostrophes(text: string): string {
  return text.replace(/[\u2018\u2019\u02BC\u0060\u00B4]/g, "'");
}

export const OFF_TOPIC_NEWS_REGEX =
  /\b(explosion at|car bomb|bomb attack|bombing|bombed|suicide (?:attack|bomb|bomber)|terror(?:ist|ism)? attack|militant(?:s)?|insurgent(?:s)?|gunmen|hostage|airstrike|shelling|massacre|gold mine attack|miners? killed|miners? trapped|killed in (?:attack|blast|crash|shooting)|plane crash|train derail|fatal crash|wildfire|earthquake kills|school in|flogging of|buying a new (?:bmw|car|truck|suv|vehicle)|i'm in my \d+s|i am in my \d+s|my (?:husband|wife|partner|spouse|dad|mom|mother|father|sister|brother)|housing cost|moneyist|dear penny|dear abby|social security benefit|student loan|credit card debt|car payment|renting vs buying|dating|dating app|tinder|bumble|hinge|relationship advice|love life|murdered|homicide|shooting at|shot at|stabbed|serial killer|true crime|violent crime|robbery at|carjacking|kidnapped|celebrity|celebrities|tabloid|paparazzi|gossip|red carpet|kardashian|real housewives|bachelor|bachelorette|love island|reality tv|reality show|american idol|survivor|big brother|dancing with the stars|horoscope|astrology|zodiac|recipe|recipes|cooking|air fryer|cocktail|restaurant review|food trend|premier league|champions league|championship league|bundesliga|serie a|la liga|ligue 1|world cup|uefa|fifa|nfl|nba|wnba|mlb|nhl|ncaa|ipl|cricket|formula 1|f1 race|ufc|boxing match|wimbledon|pga tour|olympics|playoffs|touchdown|quarterback|bollywood|hollywood|oscars|academy awards|golden globes|grammy|emmy|bafta|met gala|cannes|movie trailer|official trailer|teaser trailer|box office|top \d+ movies|top \d+ shows|netflix|disney\+|hulu|prime video|apple tv\+|streaming show|season finale|episode recap|album review|concert tour|fashion week|runway|beauty|skincare|makeup|hairstyle|weight loss|diet plan|workout routine|video game|gaming deal|real estate listing|dream home|home decor|interior design|travel destination|beach resort|vacation deal|hotel deal|luxury yacht|celebrity home|millionaire lifestyle|retirement plan for fun)\b/i;

export const MARKET_RELEVANCE_REGEX =
  /\b(fx|forex|currency|currencies|exchange rate|dollar|dxy|usd|eur|euro|eurozone|gbp|pound|sterling|yen|jpy|aud|aussie|cad|loonie|chf|franc|nzd|cnh|cny|yuan|gold|xau|xauusd|silver|xag|bullion|copper|platinum|oil|crude|brent|wti|opec|natural gas|lng|commodity|commodities|fed|fomc|powell|ecb|lagarde|boe|bailey|boj|ueda|rba|bullock|boc|macklem|snb|pboc|bis|imf|central bank|monetary policy|policy rate|interest rate|rate hike|rate cut|rate decision|basis points|bps|hawkish|dovish|quantitative tightening|quantitative easing|balance sheet|inflation|deflation|stagflation|cpi|ppi|pce|gdp|payroll|payrolls|nfp|unemployment|jobless|jobs report|pmi|ism|retail sales|yield|yields|treasury|treasuries|bond|bonds|bund|gilt|jgb|credit spread|sovereign debt|fiscal|deficit|stocks|equities|s&p|spx|nasdaq|ndx|dow|russell|dax|ftse|nikkei|hang seng|stoxx|vix|earnings|guidance|semiconductor|bitcoin|btc|ethereum|eth|solana|sol|ripple|xrp|crypto|cryptocurrency|blockchain|defi|binance|coinbase|stablecoin|tether|usdt|usdc|etf|sec|cftc|fca|esma|mica|regulation|regulatory|tariff|tariffs|sanctions|trade balance|liquidity|volatility|market|markets|economy|economic|financial|bank|banking)\b/i;

export function isMarketRelevantStory(
  headline: string,
  summary: string,
  _sourceName = ""
): boolean {
  const combined = normalizeApostrophes(`${headline} ${summary}`);
  if (OFF_TOPIC_NEWS_REGEX.test(combined)) return false;
  return MARKET_RELEVANCE_REGEX.test(combined);
}

function stripSourceAttributionText(text: string): string {
  if (!text) return "";
  return text
    .replace(/(?:^|\s)\(?Source:\s*[^)\n]{1,100}\)?\.?/gi, "")
    .replace(/(?:^|\s)\[Source:\s*[^\]\n]{1,100}\]/gi, "")
    .replace(/\battribution_url\b\s*[:=]?\s*\S*/gi, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

const BOILERPLATE_PARAGRAPH_PATTERN =
  /^(?:read more|continue reading|sign up|subscribe|copyright|all rights reserved|cookie|accept cookies|follow us|advertisement|sponsored|click here|share this|terms of service|privacy policy)\b/i;

const VALID_PRIMARY_SYMBOLS: ReadonlySet<PrimaryMarketSymbol> = new Set<PrimaryMarketSymbol>([
  "XAUUSD",
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "BTCUSD",
  "SPX",
  "WTI",
]);

let memoryCache: { items: WireItem[]; fetchedAt: number } = {
  items: [],
  fetchedAt: 0,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (value === undefined || value === null) return [];
  return [value];
}

function readRowString(row: Row, key: string): string {
  const value = row[key];
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "bigint") return String(value);
  return "";
}

function extractXmlText(node: unknown): string {
  if (typeof node === "string") return node.trim();
  if (typeof node === "number" || typeof node === "boolean") return String(node);
  if (Array.isArray(node)) {
    for (const entry of node) {
      const text = extractXmlText(entry);
      if (text) return text;
    }
    return "";
  }
  if (isRecord(node)) {
    if (typeof node["#text"] === "string") return node["#text"].trim();
    if (typeof node["__cdata"] === "string") return node["__cdata"].trim();
    if (typeof node["@_href"] === "string") return node["@_href"].trim();
  }
  return "";
}

function extractAttr(node: unknown, attrName: string): string {
  if (!isRecord(node)) return "";
  const value = node[`@_${attrName}`];
  return typeof value === "string" ? value.trim() : "";
}

function extractItemLink(item: Record<string, unknown>): string {
  const linkCandidates = asArray(item.link);
  let fallbackHref = "";

  for (const candidate of linkCandidates) {
    if (typeof candidate === "string" && /^https?:\/\//i.test(candidate.trim())) {
      return candidate.trim();
    }
    if (isRecord(candidate)) {
      const href = extractAttr(candidate, "href");
      const rel = extractAttr(candidate, "rel").toLowerCase();
      if (href && /^https?:\/\//i.test(href)) {
        if (!rel || rel === "alternate") {
          return href;
        }
        if (rel !== "enclosure" && !fallbackHref) {
          fallbackHref = href;
        }
      }
      const text = extractXmlText(candidate);
      if (text && /^https?:\/\//i.test(text)) {
        return text;
      }
    }
  }

  if (fallbackHref) return fallbackHref;

  const guid = extractXmlText(item.guid);
  if (/^https?:\/\//i.test(guid)) return guid;

  const idStr = extractXmlText(item.id);
  if (/^https?:\/\//i.test(idStr)) return idStr;

  return "";
}

function isAcceptableCandidateImage(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed || !trimmed.startsWith("https://")) return false;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("data:")) return false;
  for (const bad of IGNORED_IMAGE_SUBSTRINGS) {
    if (lower.includes(bad)) return false;
  }
  return true;
}

function resolveCandidateImageUrl(rawUrl: string, baseUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";
  try {
    const resolved = new URL(trimmed, baseUrl).toString();
    return isAcceptableCandidateImage(resolved) ? resolved : "";
  } catch {
    return "";
  }
}

function extractImageFromMediaNodes(nodes: unknown, baseUrl: string): string {
  for (const node of asArray(nodes)) {
    if (!isRecord(node)) continue;
    const url = extractAttr(node, "url") || extractAttr(node, "href");
    if (!url) continue;
    const mediaType = extractAttr(node, "type").toLowerCase();
    const medium = extractAttr(node, "medium").toLowerCase();
    if (mediaType && !mediaType.startsWith("image/") && medium !== "image") {
      continue;
    }
    if (medium && medium !== "image" && !mediaType.startsWith("image/")) {
      continue;
    }
    const resolved = resolveCandidateImageUrl(url, baseUrl);
    if (resolved) return resolved;
  }
  return "";
}

function extractImageFromXmlItem(item: Record<string, unknown>, baseUrl: string): string {
  const mediaGroup = isRecord(item["media:group"]) ? item["media:group"] : null;

  const directMediaSources: unknown[] = [
    item["media:content"],
    item["media:thumbnail"],
    mediaGroup ? mediaGroup["media:content"] : undefined,
    mediaGroup ? mediaGroup["media:thumbnail"] : undefined,
    item.enclosure,
    item["itunes:image"],
  ];

  for (const source of directMediaSources) {
    const found = extractImageFromMediaNodes(source, baseUrl);
    if (found) return found;
  }

  for (const linkNode of asArray(item.link)) {
    if (!isRecord(linkNode)) continue;
    const rel = extractAttr(linkNode, "rel").toLowerCase();
    const type = extractAttr(linkNode, "type").toLowerCase();
    if (rel === "enclosure" && type.startsWith("image/")) {
      const resolved = resolveCandidateImageUrl(extractAttr(linkNode, "href"), baseUrl);
      if (resolved) return resolved;
    }
  }

  if (isRecord(item.image)) {
    const url = extractXmlText(item.image.url) || extractAttr(item.image, "href");
    const resolved = resolveCandidateImageUrl(url, baseUrl);
    if (resolved) return resolved;
  }

  return "";
}

function extractHtmlSnippetContent(
  rawHtml: string,
  baseUrl: string
): { imageUrl: string; paragraphs: string[] } {
  if (!rawHtml.trim()) {
    return { imageUrl: "", paragraphs: [] };
  }

  const $ = loadHtml(rawHtml);
  $("script, style, noscript, iframe, svg").remove();

  let imageUrl = "";
  $("img").each((_, el) => {
    if (imageUrl) return;
    const widthAttr = Number.parseInt($(el).attr("width") || "", 10);
    const heightAttr = Number.parseInt($(el).attr("height") || "", 10);
    if (
      (Number.isFinite(widthAttr) && widthAttr <= 2) ||
      (Number.isFinite(heightAttr) && heightAttr <= 2)
    ) {
      return;
    }
    const src =
      $(el).attr("src") ||
      $(el).attr("data-src") ||
      $(el).attr("data-lazy-src") ||
      "";
    const resolved = resolveCandidateImageUrl(src, baseUrl);
    if (resolved) {
      imageUrl = resolved;
    }
  });

  const rawParagraphs: string[] = [];
  $("p").each((_, el) => {
    const text = stripSourceAttributionText(sanitizeEditorialText($(el).text(), 2000));
    if (text.length >= 30 && !BOILERPLATE_PARAGRAPH_PATTERN.test(text)) {
      rawParagraphs.push(text);
    }
  });

  if (rawParagraphs.length === 0) {
    const plain = stripSourceAttributionText(sanitizeEditorialText($.root().text(), MAX_FULL_BODY_CHARS));
    if (plain) {
      for (const chunk of plain.split(/\n{2,}/)) {
        const cleaned = stripSourceAttributionText(sanitizeEditorialText(chunk, 2000));
        if (cleaned.length >= 20 && !BOILERPLATE_PARAGRAPH_PATTERN.test(cleaned)) {
          rawParagraphs.push(cleaned);
        }
      }
    }
  }

  return {
    imageUrl,
    paragraphs: deduplicateParagraphs(rawParagraphs),
  };
}

function deduplicateParagraphs(paragraphs: string[]): string[] {
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const p of paragraphs) {
    const trimmed = stripSourceAttributionText(stripForbiddenTerms(sanitizeEditorialText(p, 2000)));
    if (trimmed.length < 20) continue;
    if (BOILERPLATE_PARAGRAPH_PATTERN.test(trimmed)) continue;
    const key = trimmed.toLowerCase().slice(0, 80);
    if (seen.has(key)) continue;
    seen.add(key);
    clean.push(trimmed);
  }
  return clean;
}

function buildStructuredBody(
  paragraphs: string[],
  fallbackSummary: string,
  maxChars = MAX_FULL_BODY_CHARS
): { paragraphs: string[]; fullBody: string } {
  const cleaned = deduplicateParagraphs(paragraphs);
  if (cleaned.length === 0 && fallbackSummary.trim()) {
    cleaned.push(stripForbiddenTerms(sanitizeEditorialText(fallbackSummary, maxChars)));
  }

  const kept: string[] = [];
  let runningLen = 0;

  for (const p of cleaned) {
    const sep = kept.length > 0 ? 2 : 0;
    if (runningLen + sep + p.length <= maxChars) {
      kept.push(p);
      runningLen += sep + p.length;
    } else if (kept.length === 0) {
      const sliced = sanitizeEditorialText(p, maxChars);
      if (sliced) kept.push(sliced);
      break;
    } else {
      break;
    }
  }

  const fullBody = kept.join("\n\n").slice(0, maxChars).trim();
  return { paragraphs: kept, fullBody };
}

function parsePublishedAt(rawDate: string): string {
  const trimmed = rawDate.trim();
  if (!trimmed) return new Date().toISOString();
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString();
  return parsed.toISOString();
}

function inferPrimarySymbol(
  headline: string,
  summary: string,
  currencies: string[],
  category: string
): PrimaryMarketSymbol {
  const text = `${headline} ${summary}`.toUpperCase();

  if (/\b(XAUUSD|XAU\/USD|XAU|GOLD|BULLION)\b/.test(text)) return "XAUUSD";
  if (/\b(BTCUSD|BTC\/USD|BTC|BITCOIN|ETHEREUM|ETHUSD|CRYPTO|SOLANA|XRP)\b/.test(text)) {
    return "BTCUSD";
  }
  if (/\b(WTI|CRUDE|BRENT|OPEC|OIL PRICE|NATURAL GAS|PETROLEUM)\b/.test(text)) {
    return "WTI";
  }
  if (/\b(S&P\s*500|SPX|NASDAQ|NDX|DOW JONES|WALL STREET|EQUITIES|STOCKS)\b/.test(text)) {
    return "SPX";
  }
  if (/\b(GBPUSD|GBP\/USD|GBP|POUND|STERLING|BANK OF ENGLAND|BOE)\b/.test(text)) {
    return "GBPUSD";
  }
  if (/\b(USDJPY|USD\/JPY|JPY|YEN|BANK OF JAPAN|BOJ)\b/.test(text)) {
    return "USDJPY";
  }
  if (/\b(EURUSD|EUR\/USD|EUR|EURO|EUROZONE|EURO AREA|ECB)\b/.test(text)) {
    return "EURUSD";
  }

  for (const ccy of currencies) {
    const norm = ccy.trim().toUpperCase().replace(/\//g, "");
    if (VALID_PRIMARY_SYMBOLS.has(norm as PrimaryMarketSymbol)) {
      return norm as PrimaryMarketSymbol;
    }
    if (norm === "XAU" || norm === "GOLD") return "XAUUSD";
    if (norm === "BTC" || norm === "ETH") return "BTCUSD";
    if (norm === "GBP") return "GBPUSD";
    if (norm === "JPY") return "USDJPY";
    if (norm === "EUR") return "EURUSD";
    if (norm === "OIL") return "WTI";
  }

  const lowerCat = category.toLowerCase();
  if (lowerCat === "gold") return "XAUUSD";
  if (lowerCat === "crypto") return "BTCUSD";
  if (lowerCat === "commodities") return "WTI";
  if (lowerCat === "indices") return "SPX";

  return "EURUSD";
}

function inferEditorialCategory(
  baseCategory: string,
  headline: string,
  summary: string,
  primarySymbol: PrimaryMarketSymbol
): string {
  const lowerBase = baseCategory.trim().toLowerCase();
  const text = `${headline} ${summary}`;

  if (/\b(eur\/usd|eurusd|gbp\/usd|gbpusd|usd\/jpy|usdjpy|nzd\/usd|aud\/usd|usd\/cad)\b/i.test(headline)) {
    return "forex";
  }
  if (/\b(gold|bullion|xau|xauusd)\b/i.test(headline) || primarySymbol === "XAUUSD") {
    if (lowerBase !== "central_banks" && lowerBase !== "central_bank") {
      return "gold";
    }
  }
  if (
    /\b(federal reserve|fomc|ecb|bank of england|boe|boj|bank of japan|rba|rate decision|central bank|powell|lagarde)\b/i.test(
      text
    )
  ) {
    return "central_banks";
  }
  if (/\b(sec|cftc|fca|esma|mica|regulation|regulatory|compliance|enforcement)\b/i.test(text)) {
    return "regulation";
  }
  if (/\b(bitcoin|btc|ethereum|eth|crypto|blockchain|stablecoin|binance|coinbase)\b/i.test(headline)) {
    return "crypto";
  }
  if (/\b(oil|crude|brent|wti|opec|silver|copper|natural gas)\b/i.test(text)) {
    return "commodities";
  }
  if (/\b(s&p|nasdaq|dow|equities|stocks|wall street|treasury yield)\b/i.test(text)) {
    return "indices";
  }

  if (lowerBase === "central_bank") return "central_banks";
  if (lowerBase === "majors") return "forex";
  return lowerBase || "macro";
}

function inferCurrencies(
  seedCurrencies: string[],
  headline: string,
  summary: string,
  primarySymbol: PrimaryMarketSymbol
): string[] {
  const text = `${headline} ${summary}`.toUpperCase();
  const found = new Set<string>();

  if (/\b(XAU|GOLD|BULLION)\b/.test(text)) found.add("XAUUSD");
  if (/\b(EUR|ECB|EUROZONE|EURO)\b/.test(text)) found.add("EURUSD");
  if (/\b(GBP|BOE|STERLING|POUND)\b/.test(text)) found.add("GBPUSD");
  if (/\b(JPY|BOJ|YEN)\b/.test(text)) found.add("USDJPY");
  if (/\b(BTC|BITCOIN)\b/.test(text)) found.add("BTCUSD");
  if (/\b(ETH|ETHEREUM)\b/.test(text)) found.add("ETHUSD");
  if (/\b(OIL|CRUDE|WTI|BRENT)\b/.test(text)) found.add("WTI");
  if (/\b(FED|FOMC|POWELL|DOLLAR|USD|TREASURY)\b/.test(text)) found.add("USD");
  if (/\b(S&P|SPX|NASDAQ|STOCKS)\b/.test(text)) found.add("SPX");

  for (const c of seedCurrencies) {
    const norm = c.trim().toUpperCase();
    if (norm) found.add(norm);
  }
  found.add(primarySymbol);

  return Array.from(found).slice(0, 5);
}

function buildWireId(url: string): string {
  return `wire_${crypto.createHash("sha256").update(url).digest("hex").slice(0, 12)}`;
}

export function parseRssOrAtomItems(
  xml: string,
  meta: RssFeedConfig
): { items: DraftWireItem[]; rejected: number } {
  const results: DraftWireItem[] = [];
  let rejected = 0;

  let parsed: unknown;
  try {
    parsed = xmlParser.parse(xml);
  } catch {
    return { items: [], rejected: 0 };
  }

  if (!isRecord(parsed)) return { items: [], rejected: 0 };

  let rawNodes: unknown[] = [];
  const rss = isRecord(parsed.rss) ? parsed.rss : null;
  const channel = rss && isRecord(rss.channel) ? rss.channel : null;
  const feed = isRecord(parsed.feed) ? parsed.feed : null;
  const rdf = isRecord(parsed["rdf:RDF"])
    ? parsed["rdf:RDF"]
    : isRecord(parsed.RDF)
      ? parsed.RDF
      : null;

  if (channel && channel.item !== undefined) {
    rawNodes = asArray(channel.item);
  } else if (feed && feed.entry !== undefined) {
    rawNodes = asArray(feed.entry);
  } else if (rdf && rdf.item !== undefined) {
    rawNodes = asArray(rdf.item);
  }

  for (const node of rawNodes.slice(0, MAX_ITEMS_PER_FEED)) {
    if (!isRecord(node)) {
      rejected += 1;
      continue;
    }

    const rawTitle = extractXmlText(node.title);
    const sourceUrl = extractItemLink(node);

    if (!rawTitle || !/^https?:\/\//i.test(sourceUrl)) {
      rejected += 1;
      continue;
    }

    const rawEncoded = extractXmlText(node["content:encoded"]);
    const rawContent = extractXmlText(node.content);
    const rawDesc = extractXmlText(node.description) || extractXmlText(node.summary);

    if (
      containsForbiddenBranding(rawTitle) ||
      containsForbiddenBranding(rawDesc) ||
      containsForbiddenBranding(rawEncoded)
    ) {
      rejected += 1;
      continue;
    }

    const headline = stripSourceAttributionText(stripForbiddenTerms(sanitizeEditorialText(rawTitle, 240)));
    if (headline.length < 8) {
      rejected += 1;
      continue;
    }

    const htmlCandidate = rawEncoded || rawContent || rawDesc;
    const htmlParsed = extractHtmlSnippetContent(htmlCandidate, sourceUrl);
    const summaryText = stripSourceAttributionText(
      stripForbiddenTerms(
        sanitizeEditorialText(rawDesc || rawContent || rawEncoded || headline, 650)
      )
    );
    const summary = summaryText || headline;

    if (!isMarketRelevantStory(headline, summary)) {
      rejected += 1;
      continue;
    }

    const xmlImage = extractImageFromXmlItem(node, sourceUrl);
    const candidateImageUrl = xmlImage || htmlParsed.imageUrl;

    const rawDate =
      extractXmlText(node.pubDate) ||
      extractXmlText(node.published) ||
      extractXmlText(node.updated) ||
      extractXmlText(node["dc:date"]) ||
      extractXmlText(node.date);

    const published_at = parsePublishedAt(rawDate);
    const primary_symbol = inferPrimarySymbol(headline, summary, meta.currencies, meta.category);
    const category = inferEditorialCategory(meta.category, headline, summary, primary_symbol);
    const currency_exposure = inferCurrencies(
      meta.currencies,
      headline,
      summary,
      primary_symbol
    );

    const { paragraphs } = buildStructuredBody(htmlParsed.paragraphs, summary);

    results.push({
      id: buildWireId(sourceUrl),
      headline,
      summary,
      paragraphs,
      category,
      currency_exposure,
      primary_symbol,
      impact: meta.impact,
      source_name: meta.source,
      source_url: sourceUrl,
      candidate_image_url: candidateImageUrl,
      published_at,
    });
  }

  return { items: results, rejected };
}

function mapFinnhubCategory(rawCat: string, headline: string, summary: string): {
  baseCat: string;
  currencies: string[];
  impact: WireImpact;
} {
  const lower = rawCat.toLowerCase();
  if (lower === "crypto") {
    return { baseCat: "crypto", currencies: ["BTCUSD", "ETHUSD"], impact: "MEDIUM" };
  }
  if (lower === "forex") {
    return {
      baseCat: "forex",
      currencies: ["EURUSD", "GBPUSD", "USDJPY", "XAUUSD"],
      impact: "HIGH",
    };
  }
  const text = `${headline} ${summary}`;
  const isMacroHigh =
    /\b(fed|fomc|cpi|inflation|payroll|ecb|boe|boj|rate|tariff|gdp|gold)\b/i.test(text);
  return {
    baseCat: "macro",
    currencies: ["USD", "SPX", "XAUUSD"],
    impact: isMacroHigh ? "HIGH" : "MEDIUM",
  };
}

async function fetchFinnhubLiveNews(): Promise<{ items: DraftWireItem[]; rejected: number }> {
  const apiKey = (process.env.FINNHUB_API_KEY || "").trim();
  if (!apiKey) return { items: [], rejected: 0 };

  const categories: ReadonlyArray<"forex" | "crypto" | "general"> = [
    "forex",
    "crypto",
    "general",
  ];

  const responses = await Promise.allSettled(
    categories.map(async (cat) => {
      const endpoint = `https://finnhub.io/api/v1/news?category=${encodeURIComponent(cat)}&token=${encodeURIComponent(apiKey)}`;
      const res = await fetch(endpoint, {
        method: "GET",
        headers: {
          "User-Agent": REALISTIC_USER_AGENT,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(FINNHUB_TIMEOUT_MS),
      });
      if (!res.ok) return [] as unknown[];
      const json: unknown = await res.json();
      return Array.isArray(json) ? json.slice(0, 12) : ([] as unknown[]);
    })
  );

  const items: DraftWireItem[] = [];
  let rejected = 0;

  for (let i = 0; i < responses.length; i += 1) {
    const res = responses[i];
    if (res.status !== "fulfilled") continue;
    const reqCat = categories[i];

    for (const row of res.value) {
      if (!isRecord(row)) {
        rejected += 1;
        continue;
      }

      const rawHeadline = typeof row.headline === "string" ? row.headline.trim() : "";
      const rawUrl = typeof row.url === "string" ? row.url.trim() : "";
      const rawSummary = typeof row.summary === "string" ? row.summary.trim() : "";
      const rawSource = typeof row.source === "string" ? row.source.trim() : "Finnhub Wire";
      const rawImage = typeof row.image === "string" ? row.image.trim() : "";
      const rawRelated = typeof row.related === "string" ? row.related.trim() : "";
      const rawCat = typeof row.category === "string" && row.category.trim() ? row.category : reqCat;

      if (!rawHeadline || !/^https?:\/\//i.test(rawUrl)) {
        rejected += 1;
        continue;
      }

      const headline = stripSourceAttributionText(
        stripForbiddenTerms(sanitizeEditorialText(rawHeadline, 240))
      );
      if (headline.length < 8) {
        rejected += 1;
        continue;
      }

      const summary =
        stripSourceAttributionText(
          stripForbiddenTerms(sanitizeEditorialText(rawSummary, 650))
        ) || headline;

      if (!isMarketRelevantStory(headline, summary, rawSource)) {
        rejected += 1;
        continue;
      }

      let published_at = new Date().toISOString();
      if (typeof row.datetime === "number" && Number.isFinite(row.datetime) && row.datetime > 0) {
        const ms = row.datetime < 1_000_000_000_000 ? row.datetime * 1000 : row.datetime;
        const d = new Date(ms);
        if (!Number.isNaN(d.getTime())) {
          published_at = d.toISOString();
        }
      }

      const catMeta = mapFinnhubCategory(rawCat, headline, summary);
      const relatedList = rawRelated
        ? rawRelated
            .split(",")
            .map((s) => s.trim().toUpperCase())
            .filter(Boolean)
        : [];
      const seedCurrencies = [...relatedList, ...catMeta.currencies];

      const primary_symbol = inferPrimarySymbol(
        headline,
        summary,
        seedCurrencies,
        catMeta.baseCat
      );
      const category = inferEditorialCategory(
        catMeta.baseCat,
        headline,
        summary,
        primary_symbol
      );
      const currency_exposure = inferCurrencies(
        seedCurrencies,
        headline,
        summary,
        primary_symbol
      );
      const candidateImageUrl = isAcceptableCandidateImage(rawImage) ? rawImage : "";

      const paragraphParts = summary
        .split(/(?<=[.!?])\s+(?=[A-Z])/)
        .reduce<string[]>((acc, sentence) => {
          const last = acc[acc.length - 1];
          if (!last || last.length > 160) {
            acc.push(sentence);
          } else {
            acc[acc.length - 1] = `${last} ${sentence}`;
          }
          return acc;
        }, []);

      const { paragraphs } = buildStructuredBody(paragraphParts, summary);

      items.push({
        id: buildWireId(rawUrl),
        headline,
        summary,
        paragraphs,
        category,
        currency_exposure,
        primary_symbol,
        impact: catMeta.impact,
        source_name: stripForbiddenTerms(sanitizeEditorialText(rawSource, 80)) || "Market Wire",
        source_url: rawUrl,
        candidate_image_url: candidateImageUrl,
        published_at,
      });
    }
  }

  return { items, rejected };
}

async function verifyPublisherImageUrl(url: string): Promise<boolean> {
  if (!isAcceptableCandidateImage(url)) return false;
  // Fast browser-UA HEAD check; accept 200 image/* AND 403/405/429 hotlink-guarded CDNs (handled by /api/img-proxy)
  try {
    const res = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      headers: {
        "User-Agent": REALISTIC_USER_AGENT,
        Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
      },
      signal: AbortSignal.timeout(2500),
    });
    if (res.body) res.body.cancel().catch(() => {});
    if (res.status === 403 || res.status === 405 || res.status === 429) {
      return true;
    }
    if (!res.ok) return false;
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    return ct.startsWith("image/") && !ct.includes("svg");
  } catch {
    return validateImageUrl(url).catch(() => false);
  }
}

async function enrichMissingImageAndParagraphs(item: DraftWireItem): Promise<boolean> {
  try {
    const res = await fetch(item.source_url, {
      method: "GET",
      redirect: "follow",
      headers: {
        "User-Agent": REALISTIC_USER_AGENT,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
      signal: AbortSignal.timeout(OG_FETCH_TIMEOUT_MS),
    });

    if (!res.ok) return false;
    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
      if (res.body) res.body.cancel().catch(() => {});
      return false;
    }

    const rawHtml = (await res.text()).slice(0, 500_000);
    if (!rawHtml) return false;

    const $ = loadHtml(rawHtml);

    const ogCandidates = [
      $('meta[property="og:image:secure_url"]').attr("content") || "",
      $('meta[property="og:image"]').attr("content") || "",
      $('meta[name="twitter:image"]').attr("content") || "",
      $('meta[name="twitter:image:src"]').attr("content") || "",
      $('link[rel="image_src"]').attr("href") || "",
    ];

    let foundImage = false;
    for (const rawOg of ogCandidates) {
      const resolved = resolveCandidateImageUrl(rawOg, res.url || item.source_url);
      if (resolved) {
        item.candidate_image_url = resolved;
        foundImage = true;
        break;
      }
    }

    if (!foundImage && !item.candidate_image_url) {
      $("article img, main img, [itemprop='articleBody'] img").each((_, el) => {
        if (foundImage) return false;
        const src =
          $(el).attr("src") ||
          $(el).attr("data-src") ||
          $(el).attr("data-lazy-src") ||
          "";
        const resolved = resolveCandidateImageUrl(src, res.url || item.source_url);
        if (resolved) {
          item.candidate_image_url = resolved;
          foundImage = true;
          return false;
        }
      });
    }

    $("script, style, noscript, nav, footer, header, aside, form, figure, figcaption").remove();
    const articleNodes = $(
      "article p, [itemprop='articleBody'] p, .article-body p, .article__body p, .post-content p, .entry-content p, main p, [role='main'] p"
    );
    const targetParagraphNodes = articleNodes.length >= 3 ? articleNodes : $("p");

    const extractedParagraphs: string[] = [];
    targetParagraphNodes.each((_, el) => {
      if (extractedParagraphs.length >= 12) return false;
      const text = stripSourceAttributionText(
        stripForbiddenTerms(sanitizeEditorialText($(el).text(), 2000))
      );
      if (text.length < 40) return;
      if (BOILERPLATE_PARAGRAPH_PATTERN.test(text)) return;
      if (containsForbiddenBranding(text)) return;
      extractedParagraphs.push(text);
    });

    if (extractedParagraphs.length > 0) {
      const merged = deduplicateParagraphs([...extractedParagraphs, ...item.paragraphs]).slice(0, 12);
      const built = buildStructuredBody(merged, item.summary);
      item.paragraphs = built.paragraphs;
      if (item.summary === item.headline || item.summary.length < 140) {
        item.summary =
          stripSourceAttributionText(sanitizeEditorialText(extractedParagraphs[0], 650)) ||
          item.summary;
      }
    }

    return foundImage || extractedParagraphs.length > 0;
  } catch {
    return false;
  }
}

async function resolveValidatedWireItems(
  drafts: DraftWireItem[]
): Promise<{
  items: WireItem[];
  resolvedFallbackCount: number;
}> {
  const imageValidationResults = await Promise.allSettled(
    drafts.map(async (draft) => {
      if (!draft.candidate_image_url) return false;
      const upgraded = upgradePublisherImageUrl(draft.candidate_image_url);
      if (isKnownLowResOrGenericImage(upgraded)) return false;
      draft.candidate_image_url = upgraded;
      return verifyPublisherImageUrl(upgraded);
    })
  );

  const items: Array<WireItem | null> = new Array<WireItem | null>(drafts.length).fill(null);
  const needsFallbackIndices: number[] = [];
  const usedImageUrls = new Set<string>();

  for (let i = 0; i < drafts.length; i += 1) {
    const draft = drafts[i];
    const validation = imageValidationResults[i];
    const isValid = validation?.status === "fulfilled" && validation.value === true;
    const { paragraphs, fullBody } = buildStructuredBody(draft.paragraphs, draft.summary);

    if (isValid && draft.candidate_image_url && !usedImageUrls.has(draft.candidate_image_url)) {
      usedImageUrls.add(draft.candidate_image_url);
      items[i] = {
        id: draft.id,
        headline: draft.headline,
        summary: draft.summary,
        full_body: fullBody,
        paragraphs,
        category: draft.category,
        currency_exposure: draft.currency_exposure,
        primary_symbol: draft.primary_symbol,
        impact: draft.impact,
        source_name: draft.source_name,
        source_url: draft.source_url,
        image_url: draft.candidate_image_url,
        image_attribution: "",
        published_at: draft.published_at,
      };
    } else {
      needsFallbackIndices.push(i);
    }
  }

  let resolvedFallbackCount = 0;
  const hasUnsplash = Boolean((process.env.UNSPLASH_ACCESS_KEY || "").trim());

  if (needsFallbackIndices.length > 0) {
    await Promise.allSettled(
      needsFallbackIndices.map(async (idx) => {
        const draft = drafts[idx];
        let finalImageUrl = "";

        if (
          draft.candidate_image_url &&
          !usedImageUrls.has(draft.candidate_image_url) &&
          isAcceptableCandidateImage(draft.candidate_image_url)
        ) {
          const ok = await verifyPublisherImageUrl(draft.candidate_image_url).catch(() => false);
          if (ok) {
            usedImageUrls.add(draft.candidate_image_url);
            finalImageUrl = draft.candidate_image_url;
          }
        }

        if (!finalImageUrl && hasUnsplash) {
          const photo = await Promise.race([
            resolveTopicEditorialImage(
              draft.category,
              draft.headline,
              draft.primary_symbol,
              "IFXTrades Market Desk",
              usedImageUrls
            ).catch(() => null),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
          ]);
          if (photo?.imageUrl && !photo.imageUrl.startsWith("/api/og/blog")) {
            finalImageUrl = photo.imageUrl;
          }
        }

        if (!finalImageUrl) {
          finalImageUrl = getDeterministicCategoryCover(
            draft.category,
            draft.headline,
            usedImageUrls
          );
        }

        const { paragraphs, fullBody } = buildStructuredBody(draft.paragraphs, draft.summary);
        resolvedFallbackCount += 1;
        items[idx] = {
          id: draft.id,
          headline: draft.headline,
          summary: draft.summary,
          full_body: fullBody,
          paragraphs,
          category: draft.category,
          currency_exposure: draft.currency_exposure,
          primary_symbol: draft.primary_symbol,
          impact: draft.impact,
          source_name: draft.source_name,
          source_url: draft.source_url,
          image_url: finalImageUrl,
          image_attribution: "",
          published_at: draft.published_at,
        };
      })
    );
  }

  return {
    items: items.filter((item): item is WireItem => item !== null),
    resolvedFallbackCount,
  };
}

function isValidWireItem(value: unknown): value is WireItem {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    value.id.length > 0 &&
    typeof value.headline === "string" &&
    value.headline.length > 0 &&
    typeof value.summary === "string" &&
    typeof value.full_body === "string" &&
    Array.isArray(value.paragraphs) &&
    typeof value.category === "string" &&
    Array.isArray(value.currency_exposure) &&
    typeof value.primary_symbol === "string" &&
    (value.impact === "HIGH" || value.impact === "MEDIUM" || value.impact === "LOW") &&
    typeof value.source_name === "string" &&
    typeof value.source_url === "string" &&
    typeof value.image_url === "string" &&
    value.image_url.length > 0 &&
    !value.image_url.toLowerCase().endsWith(".svg") &&
    typeof value.image_attribution === "string" &&
    typeof value.published_at === "string"
  );
}

function sanitizeCachedWireItem(item: WireItem): WireItem {
  const headline = stripSourceAttributionText(item.headline);
  const summary = stripSourceAttributionText(item.summary) || headline;
  const full_body = stripSourceAttributionText(item.full_body);
  const paragraphs = (item.paragraphs || []).map((p) => stripSourceAttributionText(p)).filter(Boolean);
  const rawImg = item.image_url ? upgradePublisherImageUrl(item.image_url) : "";
  const image_url =
    rawImg && !isKnownLowResOrGenericImage(rawImg)
      ? rawImg
      : getDeterministicCategoryCover(item.category, headline);

  const { attribution_url: _droppedAttrUrl, ...rest } = item;
  return {
    ...rest,
    headline,
    summary,
    full_body,
    paragraphs,
    image_url,
    image_attribution: "",
  };
}

function parseWireItemsFromJson(rawJson: string): WireItem[] | null {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return null;
    const valid = parsed
      .filter(isValidWireItem)
      .filter((item) => isMarketRelevantStory(item.headline, item.summary))
      .map(sanitizeCachedWireItem);
    return valid.length > 0 ? valid : null;
  } catch {
    return null;
  }
}

async function readTursoWireCacheWithMeta(): Promise<{ items: WireItem[]; isStale: boolean } | null> {
  try {
    await ensureOffloadSchema();
    const db = getOffloadDb();
    if (!db) return null;

    const rows = await db
      .select()
      .from(marketPulseCache)
      .where(eq(marketPulseCache.cacheKey, CACHE_KEY))
      .limit(1);

    if (rows.length === 0) return null;
    const age = Date.now() - new Date(rows[0].updatedAt).getTime();
    const isStale = !Number.isFinite(age) || age >= CACHE_TTL_MS;
    const items = parseWireItemsFromJson(rows[0].payloadJson);
    if (!items || items.length === 0) return null;
    return { items, isStale };
  } catch {
    return null;
  }
}

async function readTursoWireCache(ignoreTtl = false): Promise<WireItem[] | null> {
  const snapshot = await readTursoWireCacheWithMeta();
  if (!snapshot) return null;
  if (!ignoreTtl && snapshot.isStale) return null;
  return snapshot.items;
}

let wireArchiveEnsured = false;

async function ensureWireArchiveTable() {
  await ensureOffloadSchema();
  const client = getOffloadClient();
  if (!client) return null;
  if (!wireArchiveEnsured) {
    await client.execute(`
      CREATE TABLE IF NOT EXISTS wire_news_archive (
        id TEXT PRIMARY KEY,
        headline TEXT NOT NULL,
        category TEXT NOT NULL,
        primary_symbol TEXT NOT NULL,
        impact TEXT NOT NULL,
        source_name TEXT NOT NULL,
        published_at TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        archived_at TEXT NOT NULL
      )
    `);
    await client
      .execute(`CREATE INDEX IF NOT EXISTS idx_wire_archive_published ON wire_news_archive(published_at DESC)`)
      .catch(() => undefined);
    wireArchiveEnsured = true;
  }
  return client;
}

async function upsertWireArchiveItems(items: WireItem[]): Promise<void> {
  if (!items.length) return;
  try {
    const client = await ensureWireArchiveTable();
    if (!client) return;
    const archivedAt = new Date().toISOString();
    await client.batch(
      items.map((item) => ({
        sql: `INSERT OR REPLACE INTO wire_news_archive (
          id, headline, category, primary_symbol, impact, source_name, published_at, payload_json, archived_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          item.id,
          item.headline.slice(0, 240),
          item.category || "macro",
          item.primary_symbol || "XAUUSD",
          item.impact || "MEDIUM",
          item.source_name || "Market Wire",
          item.published_at || archivedAt,
          JSON.stringify(item),
          archivedAt,
        ],
      })),
      "write"
    );
  } catch {
    // Archive upsert is best-effort and never blocks live wire delivery
  }
}

export async function readWireArchiveItems(options?: {
  limit?: number;
  offset?: number;
  category?: string;
  query?: string;
}): Promise<{ items: WireItem[]; total: number }> {
  const limit = Math.min(200, Math.max(1, options?.limit ?? 80));
  const offset = Math.max(0, options?.offset ?? 0);
  try {
    const client = await ensureWireArchiveTable();
    if (!client) return { items: [], total: 0 };

    const whereClauses: string[] = [];
    const args: Array<string | number> = [];

    const cat = (options?.category || "").trim().toLowerCase();
    if (cat && cat !== "all") {
      if (cat === "high_impact" || cat === "high") {
        whereClauses.push(`UPPER(impact) = 'HIGH'`);
      } else if (cat === "majors" || cat === "forex") {
        whereClauses.push(`LOWER(category) IN ('forex', 'majors')`);
      } else if (cat === "central_bank" || cat === "central_banks") {
        whereClauses.push(`LOWER(category) IN ('central_bank', 'central_banks')`);
      } else {
        whereClauses.push(`LOWER(category) = ?`);
        args.push(cat);
      }
    }

    const q = (options?.query || "").trim().toLowerCase();
    if (q) {
      whereClauses.push(
        `(LOWER(headline) LIKE ? OR LOWER(primary_symbol) LIKE ? OR LOWER(source_name) LIKE ? OR LOWER(payload_json) LIKE ?)`
      );
      const pattern = `%${q}%`;
      args.push(pattern, pattern, pattern, pattern);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";
    const countRes = await client.execute({
      sql: `SELECT COUNT(*) AS cnt FROM wire_news_archive ${whereSql}`,
      args,
    });
    const total = Number(countRes.rows[0]?.cnt || 0);

    const rowsRes = await client.execute({
      sql: `SELECT payload_json FROM wire_news_archive ${whereSql} ORDER BY published_at DESC LIMIT ? OFFSET ?`,
      args: [...args, limit, offset],
    });

    const items: WireItem[] = [];
    for (const row of rowsRes.rows) {
      try {
        const parsed = JSON.parse(String(row.payload_json || "{}"));
        if (isValidWireItem(parsed) && isMarketRelevantStory(parsed.headline, parsed.summary)) {
          items.push(sanitizeCachedWireItem(parsed));
        }
      } catch {
        // skip corrupt row
      }
    }
    return { items, total };
  } catch {
    return { items: [], total: 0 };
  }
}

export async function getAllRssFeeds(): Promise<RssFeedConfig[]> {
  const builtIn: RssFeedConfig[] = RSS_FEEDS.map((f) => ({
    ...f,
    id: f.url,
    custom: false,
  }));

  const client = getOffloadClient();
  if (!client) return builtIn;

  try {
    await client.execute(
      `CREATE TABLE IF NOT EXISTS admin_rss_sources (
        id TEXT PRIMARY KEY,
        url TEXT NOT NULL,
        source TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'macro',
        currencies_json TEXT NOT NULL DEFAULT '["USD"]',
        impact TEXT NOT NULL DEFAULT 'MEDIUM',
        created_at TEXT NOT NULL
      )`
    );
    const res = await client.execute(
      `SELECT * FROM admin_rss_sources ORDER BY created_at DESC LIMIT 40`
    );

    const custom: RssFeedConfig[] = [];
    for (const row of res.rows) {
      const id = readRowString(row, "id");
      const url = readRowString(row, "url");
      const source = readRowString(row, "source");
      if (!id || !url || !source) continue;

      const rawCurrencies = readRowString(row, "currencies_json") || '["USD"]';
      let currencies: string[] = ["USD"];
      try {
        const parsed: unknown = JSON.parse(rawCurrencies);
        if (Array.isArray(parsed)) {
          const validCurrencies = parsed.filter(
            (c): c is string => typeof c === "string" && c.trim().length > 0
          );
          if (validCurrencies.length > 0) currencies = validCurrencies;
        }
      } catch {
        currencies = ["USD"];
      }

      const rawImpact = readRowString(row, "impact").toUpperCase();
      const impact: WireImpact =
        rawImpact === "HIGH" || rawImpact === "MEDIUM" || rawImpact === "LOW"
          ? rawImpact
          : "MEDIUM";

      custom.push({
        id,
        url,
        source,
        category: readRowString(row, "category") || "macro",
        currencies,
        impact,
        custom: true,
      });
    }

    return [...custom, ...builtIn];
  } catch {
    return builtIn;
  }
}

async function fetchCryptoCompareNews(): Promise<{ items: DraftWireItem[]; rejected: number }> {
  try {
    const headers: Record<string, string> = {
      "User-Agent": REALISTIC_USER_AGENT,
      Accept: "application/json",
    };
    const key = (process.env.CRYPTOCOMPARE_API_KEY || "").trim();
    if (key) headers.authorization = `Apikey ${key}`;

    const res = await fetch("https://min-api.cryptocompare.com/data/v2/news/?lang=EN", {
      headers,
      signal: AbortSignal.timeout(RSS_TIMEOUT_MS),
    });
    if (!res.ok) return { items: [], rejected: 0 };

    const json: unknown = await res.json();
    if (!isRecord(json) || !Array.isArray(json.Data)) return { items: [], rejected: 0 };

    const items: DraftWireItem[] = [];
    let rejected = 0;
    for (const row of json.Data.slice(0, 14)) {
      if (!isRecord(row)) continue;
      const headline = stripSourceAttributionText(
        stripForbiddenTerms(sanitizeEditorialText(typeof row.title === "string" ? row.title : "", 220))
      );
      const sourceUrl = typeof row.url === "string" ? row.url.trim() : "";
      const rawBody = typeof row.body === "string" ? row.body : "";
      const summary = stripSourceAttributionText(
        stripForbiddenTerms(sanitizeEditorialText(rawBody || headline, 650))
      );
      if (!headline || !sourceUrl.startsWith("https://")) {
        rejected += 1;
        continue;
      }
      const sourceInfo = isRecord(row.source_info) ? row.source_info : null;
      const sourceName =
        (sourceInfo && typeof sourceInfo.name === "string" ? sourceInfo.name : "") ||
        (typeof row.source === "string" ? row.source : "") ||
        "CryptoCompare Wire";
      if (!isMarketRelevantStory(headline, summary, sourceName)) {
        rejected += 1;
        continue;
      }

      const publishedTs = Number(row.published_on || 0);
      const publishedAt =
        Number.isFinite(publishedTs) && publishedTs > 0
          ? new Date(publishedTs * 1000).toISOString()
          : new Date().toISOString();

      const candidateImage =
        typeof row.imageurl === "string" && isAcceptableCandidateImage(row.imageurl)
          ? row.imageurl.trim()
          : undefined;

      const built = buildStructuredBody(
        rawBody ? [rawBody] : [],
        summary || headline
      );

      items.push({
        id: buildWireId(sourceUrl),
        headline,
        summary: summary || headline,
        paragraphs: built.paragraphs,
        category: "crypto",
        currency_exposure: ["BTCUSD", "ETHUSD", "SOLUSD"],
        primary_symbol: "BTCUSD",
        impact: /\b(etf|fed|fomc|sec|hack|liquidation|billion)\b/i.test(headline) ? "HIGH" : "MEDIUM",
        source_name: sourceName,
        source_url: sourceUrl,
        candidate_image_url: candidateImage || "",
        published_at: publishedAt,
      });
    }
    return { items, rejected };
  } catch {
    return { items: [], rejected: 0 };
  }
}

let inFlightWireRefresh: Promise<WireItem[]> | null = null;

function scheduleBackgroundPromise(promise: Promise<unknown>): void {
  try {
    const reqCtx = (globalThis as Record<symbol, unknown>)[
      Symbol.for("@vercel/request-context")
    ] as { get?: () => { waitUntil?: (p: Promise<unknown>) => void } } | undefined;
    const waitUntil = reqCtx?.get?.()?.waitUntil;
    if (typeof waitUntil === "function") {
      waitUntil(promise);
      return;
    }
  } catch {
    // Fallback cleanly outside Vercel runtime
  }
  void promise;
}

function triggerBackgroundWireRefresh(): void {
  if (inFlightWireRefresh) return;
  scheduleBackgroundPromise(refreshFreeNewsWire(true).catch(() => undefined));
}

export async function refreshFreeNewsWire(force = false): Promise<WireItem[]> {
  if (!force && memoryCache.items.length > 0) {
    const expired = Date.now() - memoryCache.fetchedAt >= CACHE_TTL_MS;
    if (expired) {
      triggerBackgroundWireRefresh();
    }
    return memoryCache.items;
  }

  if (!force) {
    const tursoSnapshot = await readTursoWireCacheWithMeta();
    if (tursoSnapshot && tursoSnapshot.items.length > 0) {
      memoryCache = {
        items: tursoSnapshot.items,
        fetchedAt: tursoSnapshot.isStale ? Date.now() - CACHE_TTL_MS - 1000 : Date.now(),
      };
      if (tursoSnapshot.isStale) {
        triggerBackgroundWireRefresh();
      }
      return tursoSnapshot.items;
    }
  }

  if (inFlightWireRefresh) {
    return inFlightWireRefresh;
  }

  inFlightWireRefresh = (async (): Promise<WireItem[]> => {
    const startedAt = Date.now();
    const activeFeeds = await getAllRssFeeds();

  const [finnhubOutcome, cryptoCompareOutcome, rssOutcomes] = await Promise.all([
    fetchFinnhubLiveNews().catch(() => ({ items: [] as DraftWireItem[], rejected: 0 })),
    fetchCryptoCompareNews().catch(() => ({ items: [] as DraftWireItem[], rejected: 0 })),
    Promise.allSettled(
      activeFeeds.map(async (feed) => {
        const res = await fetch(feed.url, {
          headers: {
            "User-Agent": REALISTIC_USER_AGENT,
            Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
          },
          redirect: "follow",
          signal: AbortSignal.timeout(RSS_TIMEOUT_MS),
        });
        if (!res.ok) return { items: [] as DraftWireItem[], rejected: 0 };
        const xml = await res.text();
        return parseRssOrAtomItems(xml, feed);
      })
    ),
  ]);

  let fetchedCount =
    finnhubOutcome.items.length +
    finnhubOutcome.rejected +
    cryptoCompareOutcome.items.length +
    cryptoCompareOutcome.rejected;
  let rejectedCount = finnhubOutcome.rejected + cryptoCompareOutcome.rejected;
  const rawCollected: DraftWireItem[] = [
    ...finnhubOutcome.items,
    ...cryptoCompareOutcome.items,
  ];
  let rssAcceptedCount = 0;

  for (const outcome of rssOutcomes) {
    if (outcome.status !== "fulfilled") continue;
    fetchedCount += outcome.value.items.length + outcome.value.rejected;
    rejectedCount += outcome.value.rejected;
    rssAcceptedCount += outcome.value.items.length;
    rawCollected.push(...outcome.value.items);
  }

  // Deduplicate cleanly by URL and normalized headline
  const deduplicated: DraftWireItem[] = [];
  const seenUrls = new Set<string>();
  const seenHeadlines = new Set<string>();

  rawCollected.sort(
    (a, b) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime()
  );

  for (const item of rawCollected) {
    const urlKey = item.source_url.toLowerCase();
    const headlineKey = item.headline
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .slice(0, 72);

    if (!headlineKey || seenUrls.has(urlKey) || seenHeadlines.has(headlineKey)) {
      continue;
    }
    seenUrls.add(urlKey);
    seenHeadlines.add(headlineKey);
    deduplicated.push(item);
  }

  const topDrafts = deduplicated.slice(0, MAX_WIRE_ITEMS);

  // Enrich items missing images OR lacking full paragraphs with og:image + 6-12 clean <p> paragraphs
  const itemsToEnrich = topDrafts
    .filter((item) => !item.candidate_image_url || item.paragraphs.length < 4)
    .slice(0, MAX_OG_ENRICHMENTS);

  let ogEnrichedCount = 0;
  if (itemsToEnrich.length > 0) {
    const enrichOutcomes = await Promise.allSettled(
      itemsToEnrich.map((item) => enrichMissingImageAndParagraphs(item))
    );
    for (const outcome of enrichOutcomes) {
      if (outcome.status === "fulfilled" && outcome.value) {
        ogEnrichedCount += 1;
      }
    }
  }

  const { items: validatedItems, resolvedFallbackCount } =
    await resolveValidatedWireItems(topDrafts);

  let cacheVerified = false;
  let dbAvailable = false;

  if (validatedItems.length > 0) {
    memoryCache = { items: validatedItems, fetchedAt: Date.now() };
    void upsertWireArchiveItems(validatedItems);
    try {
      await ensureOffloadSchema();
      const db = getOffloadDb();
      if (db) {
        dbAvailable = true;
        const payloadJson = JSON.stringify(validatedItems);
        await db
          .insert(marketPulseCache)
          .values({
            cacheKey: CACHE_KEY,
            payloadJson,
            source: "finnhub_rss_wire_v2",
            updatedAt: new Date().toISOString(),
          })
          .onConflictDoUpdate({
            target: marketPulseCache.cacheKey,
            set: {
              payloadJson,
              source: "finnhub_rss_wire_v2",
              updatedAt: new Date().toISOString(),
            },
          });

        if (force) {
          const readback = await db
            .select({
              cacheKey: marketPulseCache.cacheKey,
              payloadJson: marketPulseCache.payloadJson,
            })
            .from(marketPulseCache)
            .where(eq(marketPulseCache.cacheKey, CACHE_KEY))
            .limit(1);

          if (readback.length > 0 && readback[0].cacheKey === CACHE_KEY) {
            const parsedBack = parseWireItemsFromJson(readback[0].payloadJson);
            cacheVerified = Boolean(parsedBack && parsedBack.length === validatedItems.length);
          }
        }
      }
    } catch {
      cacheVerified = false;
    }
  }

  const healthStatus: "PASS" | "WARN" | "FAIL" =
    validatedItems.length === 0
      ? "FAIL"
      : force && dbAvailable && !cacheVerified
        ? "WARN"
        : "PASS";

  await recordCronRunHealth({
    jobName: "sync_news_media",
    status: healthStatus,
    fetchedCount,
    validatedCount: validatedItems.length,
    rejectedCount,
    verifiedReadback: cacheVerified,
    durationMs: Date.now() - startedAt,
    details: {
      forceRefresh: force,
      finnhubCount: finnhubOutcome.items.length,
      rssCount: rssAcceptedCount,
      feedCount: activeFeeds.length,
      ogEnrichedCount,
      resolvedFallbackImagesCount: resolvedFallbackCount,
      cacheReadbackVerified: cacheVerified,
    },
  }).catch(() => undefined);

    if (validatedItems.length > 0) {
      return validatedItems;
    }

    const staleTurso = await readTursoWireCache(true);
    if (staleTurso && staleTurso.length > 0) {
      memoryCache = { items: staleTurso, fetchedAt: Date.now() };
      return staleTurso;
    }

    return memoryCache.items;
  })().finally(() => {
    inFlightWireRefresh = null;
  });

  return inFlightWireRefresh;
}

export async function getWireItemById(id: string): Promise<WireItem | null> {
  const cleanId = typeof id === "string" ? id.trim() : "";
  if (!cleanId) return null;

  const memMatch = memoryCache.items.find((item) => item.id === cleanId);
  if (memMatch) return memMatch;

  try {
    const client = await ensureWireArchiveTable();
    if (client) {
      const rs = await client.execute({
        sql: `SELECT payload_json FROM wire_news_archive WHERE id = ? LIMIT 1`,
        args: [cleanId],
      });
      if (rs.rows.length > 0) {
        const parsed = JSON.parse(String(rs.rows[0].payload_json || "{}"));
        if (isValidWireItem(parsed) && isMarketRelevantStory(parsed.headline, parsed.summary)) {
          return sanitizeCachedWireItem(parsed);
        }
      }
    }
  } catch {
    // Fall through to Turso cache and live refresh
  }

  const tursoItems = await readTursoWireCache(true);
  if (tursoItems) {
    const tursoMatch = tursoItems.find((item) => item.id === cleanId);
    if (tursoMatch) return tursoMatch;
  }

  const fresh = await refreshFreeNewsWire(false);
  return fresh.find((item) => item.id === cleanId) || null;
}
