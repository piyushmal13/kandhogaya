/**
 * iFXTrades OS — Macro News Controller
 * Location: /server-api/controllers/MacroNewsController.ts
 *
 * Merges live multi-source wire intelligence (`refreshFreeNewsWire`) with verified
 * SEO briefings and Supabase canonical/macro articles.
 *
 * Performance & Brand Guardrails:
 * - Filters all records through `isMarketRelevantStory` (zero celebrity/lifestyle fluff)
 * - Deduplicates, filters, and slices (`offset`/`limit`) BEFORE parallel image resolution
 * - Eliminates blocking per-request Openverse multi-probe stalls (routes verified `https://`
 *   publisher photos via `/api/img-proxy?url=...` and falls back deterministically to
 *   high-res local `/generated/blogs/*.webp` category covers)
 * - Strips external `source` / `sourceUrl` / `sources` from public DTOs (`"IFXTrades Market Desk"`)
 */

import { Request, Response } from "express";
import { supabase } from "../../src/lib/supabase";
import { supabaseAdmin } from "../utils/supabase";
import {
  refreshFreeNewsWire,
  getWireItemById,
  readWireArchiveItems,
  isMarketRelevantStory,
  type WireItem,
  type PrimaryMarketSymbol,
} from "../services/freeNewsWireService";
import {
  formatUnsplashHqUrl,
  isKnownLowResOrGenericImage,
  pickHqCategoryPhoto,
  upgradePublisherImageUrl,
} from "../../src/utils/hqEditorialPhotos";
import {
  listPublishedSeoNewsArticles,
  getSeoNewsArticleBySlugOrWireId,
  ensureRichBriefingForWireItem,
  type SeoNewsArticleRecord,
  type SeoFaqItem,
} from "../services/seoEditorialService";
import {
  sanitizeEditorialText,
  stripForbiddenTerms,
  containsForbiddenBranding,
} from "../services/validationPipeline";
import { resolveTopicEditorialImage } from "../services/mediaAssetService";

export type MacroNewsCategory =
  | "gold"
  | "majors"
  | "crypto"
  | "macro"
  | "commodities"
  | "indices"
  | "central_banks"
  | "regulation";

export interface MacroNewsItem {
  id: string;
  seoSlug?: string;
  headline: string;
  summary: string;
  fullBody: string;
  paragraphs: string[];
  category: MacroNewsCategory;
  impact: "HIGH" | "MEDIUM" | "LOW";
  source: string;
  sourceUrl?: string;
  imageUrl: string;
  imageAttribution?: string;
  attributionNote?: string;
  attributionUrl?: string;
  timestamp: string;
  relatedSymbols: string[];
  primarySymbol: PrimaryMarketSymbol;
  bias: "BULLISH" | "BEARISH" | "NEUTRAL";
  faqs?: SeoFaqItem[];
  wordCount?: number;
  qualityScore?: number;
}

interface InternalDraftMacroNews extends MacroNewsItem {
  _dedupeUrl?: string;
  _candidateImageUrl?: string;
}

const PUBLIC_DESK_ATTRIBUTION = "IFXTrades Market Desk";
const SUPABASE_QUERY_TIMEOUT_MS = 4000;
const MAX_FULL_BODY_CHARS = 18000;

const CATEGORY_MAP: Readonly<Record<string, MacroNewsCategory>> = {
  gold: "gold",
  commodities: "commodities",
  crypto: "crypto",
  forex: "majors",
  majors: "majors",
  central_bank: "central_banks",
  central_banks: "central_banks",
  regulation: "regulation",
  indices: "indices",
  index: "indices",
  equities: "indices",
  economy: "macro",
  macro: "macro",
  industry: "macro",
};

const BLOCKED_IMAGE_PATTERNS: ReadonlyArray<string> = [
  "/assets/images/categories/",
  ".svg",
  "picsum.photos",
  "wikimedia.org",
  "placeholder.com",
  ".supabase.co/storage",
  "reuters_logo",
  "cointelegraph.webp",
  "hmpimage/",
  "social-default",
  "/logo",
  "_logo",
  "-logo",
  "avatar",
  "favicon",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(obj: Record<string, unknown>, key: string): string {
  const val = obj[key];
  return typeof val === "string" ? val.trim() : "";
}

function readStringArray(obj: Record<string, unknown>, key: string): string[] {
  const val = obj[key];
  if (!Array.isArray(val)) return [];
  return val
    .filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0)
    .map((entry) => entry.trim());
}

function stripPublicSourceMarkers(text: string): string {
  if (!text) return "";
  return text
    .replace(/(?:^|\s)\(?Source:\s*[^)\n]{1,100}\)?\.?/gi, "")
    .replace(/(?:^|\s)\[Source:\s*[^\]\n]{1,100}\]/gi, "")
    .replace(/\battribution_url\b\s*[:=]?\s*\S*/gi, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function isAcceptableExternalOrLocalImage(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed || isKnownLowResOrGenericImage(trimmed)) return false;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("/api/og/blog")) return false;
  for (const blocked of BLOCKED_IMAGE_PATTERNS) {
    if (lower.includes(blocked)) return false;
  }
  return (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("/api/img-proxy")
  );
}

function toProxiedImageUrl(rawUrl: string, category?: MacroNewsCategory): string {
  let working = rawUrl.trim();
  if (!working) return "";

  for (let hop = 0; hop < 3; hop += 1) {
    if (working.startsWith("/api/img-proxy")) {
      try {
        const proxyUrl = new URL(working, "https://www.ifxtrades.com");
        const inner = proxyUrl.searchParams.get("url");
        if (inner && /^https?:\/\//i.test(inner)) {
          working = inner;
          continue;
        }
        return working;
      } catch {
        return working;
      }
    }
    if (/^https?:\/\/[^/]+\/api\/img-proxy/i.test(working)) {
      try {
        const proxyUrl = new URL(working);
        const inner = proxyUrl.searchParams.get("url");
        if (inner && /^https?:\/\//i.test(inner)) {
          working = inner;
          continue;
        }
        return working;
      } catch {
        return working;
      }
    }
    break;
  }

  if (isKnownLowResOrGenericImage(working)) return "";
  if (working.startsWith("/")) return working;
  const upgraded = upgradePublisherImageUrl(working);
  if (isKnownLowResOrGenericImage(upgraded)) return "";
  if (upgraded.startsWith("https://")) {
    try {
      const parsed = new URL(upgraded);
      const host = parsed.hostname.toLowerCase();
      if (
        (host === "ifxtrades.com" || host === "www.ifxtrades.com") &&
        parsed.pathname.startsWith("/generated/")
      ) {
        return `${parsed.pathname}${parsed.search}`;
      }
      if (host === "images.unsplash.com") {
        return formatUnsplashHqUrl(parsed.toString(), 1400, "webp");
      }
      const catParam = category ? `&cat=${encodeURIComponent(category)}` : "";
      return `/api/img-proxy?url=${encodeURIComponent(parsed.toString())}${catParam}`;
    } catch {
      return upgraded;
    }
  }
  return upgraded;
}

function pickLocalCategoryWebp(
  category: MacroNewsCategory,
  headline: string,
  usedUrls?: Set<string>
): string {
  return pickHqCategoryPhoto(category, headline, usedUrls, 1400, "webp");
}

function normalizeCategory(rawCategory: string, headline: string): MacroNewsCategory {
  // Always honor explicit headline asset markers first so FX/Gold aren't misfiled as crypto
  if (/\b(gold|bullion|xau|xauusd)\b/i.test(headline)) return "gold";
  if (/\b(eur\/usd|eurusd|gbp\/usd|gbpusd|usd\/jpy|usdjpy|aud\/usd|usd\/cad|nzd\/usd)\b/i.test(headline)) {
    return "majors";
  }
  if (/\b(fed|fomc|ecb|boe|boj|rba|boc|snb|central bank|rate decision)\b/i.test(headline)) {
    return "central_banks";
  }
  if (/\b(bitcoin|btc|ethereum|eth|crypto|solana|binance)\b/i.test(headline)) return "crypto";
  if (/\b(oil|crude|brent|wti|opec|silver|copper|natural gas)\b/i.test(headline)) return "commodities";
  if (/\b(s&p|spx|nasdaq|ndx|stocks|equities|wall street)\b/i.test(headline)) return "indices";
  if (/\b(sec|cftc|fca|esma|mica|regulation|regulatory)\b/i.test(headline)) return "regulation";

  const lower = rawCategory.trim().toLowerCase().replace(/[\s-]+/g, "_");
  const mapped = CATEGORY_MAP[lower];
  if (mapped === "commodities" && /\b(gold|bullion|xau|xauusd)\b/i.test(headline)) {
    return "gold";
  }
  if (mapped) return mapped;
  if (/\b(forex|fx|currency)\b/i.test(headline)) return "majors";

  return "macro";
}

function inferPrimarySymbol(
  headline: string,
  summary: string,
  relatedSymbols: string[],
  category: MacroNewsCategory
): PrimaryMarketSymbol {
  const text = `${headline} ${summary}`.toUpperCase();

  if (/\b(XAUUSD|XAU\/USD|XAU|GOLD|BULLION)\b/.test(text)) return "XAUUSD";
  if (/\b(BTCUSD|BTC\/USD|BTC|BITCOIN|ETH|ETHEREUM|CRYPTO|SOLANA)\b/.test(text)) return "BTCUSD";
  if (/\b(WTI|CRUDE|BRENT|OPEC|OIL)\b/.test(text)) return "WTI";
  if (/\b(S&P|SPX|NASDAQ|NDX|EQUITIES|STOCKS)\b/.test(text)) return "SPX";
  if (/\b(GBPUSD|GBP\/USD|GBP|STERLING|POUND|BOE)\b/.test(text)) return "GBPUSD";
  if (/\b(USDJPY|USD\/JPY|JPY|YEN|BOJ)\b/.test(text)) return "USDJPY";
  if (/\b(EURUSD|EUR\/USD|EUR|EURO|ECB)\b/.test(text)) return "EURUSD";

  for (const sym of relatedSymbols) {
    const clean = sym.toUpperCase().replace(/\//g, "");
    if (
      clean === "XAUUSD" ||
      clean === "EURUSD" ||
      clean === "GBPUSD" ||
      clean === "USDJPY" ||
      clean === "BTCUSD" ||
      clean === "SPX" ||
      clean === "WTI"
    ) {
      return clean;
    }
    if (clean === "XAU" || clean === "GOLD") return "XAUUSD";
    if (clean === "BTC" || clean === "ETH") return "BTCUSD";
    if (clean === "GBP") return "GBPUSD";
    if (clean === "JPY") return "USDJPY";
    if (clean === "EUR") return "EURUSD";
  }

  if (category === "gold") return "XAUUSD";
  if (category === "crypto") return "BTCUSD";
  if (category === "commodities") return "WTI";
  if (category === "indices") return "SPX";
  return "EURUSD";
}

function inferBias(headline: string, summary: string, explicitBias?: string): MacroNewsItem["bias"] {
  const upperExplicit = (explicitBias || "").trim().toUpperCase();
  if (upperExplicit === "BULLISH" || upperExplicit === "BEARISH" || upperExplicit === "NEUTRAL") {
    return upperExplicit;
  }

  const text = `${headline} ${summary}`.toLowerCase();
  const bullishMatches =
    text.match(/\b(rally|surge|soar|gain|climb|jump|hawkish|beat|upside|rebound|advance|record high)\b/g)
      ?.length || 0;
  const bearishMatches =
    text.match(/\b(drop|plunge|fall|slump|decline|tumble|dovish|miss|downside|selloff|weakens)\b/g)
      ?.length || 0;

  if (bullishMatches > bearishMatches) return "BULLISH";
  if (bearishMatches > bullishMatches) return "BEARISH";
  return "NEUTRAL";
}

function normalizeImpact(raw: string): MacroNewsItem["impact"] {
  const upper = raw.trim().toUpperCase();
  if (upper === "HIGH" || upper === "MEDIUM" || upper === "LOW") return upper;
  return "MEDIUM";
}

function buildParagraphsAndBody(rawBody: string, fallbackSummary: string): {
  paragraphs: string[];
  fullBody: string;
} {
  const cleanText = stripPublicSourceMarkers(
    stripForbiddenTerms(sanitizeEditorialText(rawBody || fallbackSummary, MAX_FULL_BODY_CHARS))
  );
  if (!cleanText) {
    return { paragraphs: [], fullBody: "" };
  }

  const parts = rawBody
    .split(/\n{2,}/)
    .map((chunk) => stripPublicSourceMarkers(stripForbiddenTerms(sanitizeEditorialText(chunk, 2000))))
    .filter((chunk) => chunk.length >= 20);

  const paragraphs =
    parts.length > 0
      ? parts
      : cleanText
          .split(/(?<=[.!?])\s+(?=[A-Z])/)
          .reduce<string[]>((acc, sentence) => {
            const last = acc[acc.length - 1];
            if (!last || last.length > 260) {
              acc.push(sentence);
            } else {
              acc[acc.length - 1] = `${last} ${sentence}`;
            }
            return acc;
          }, []);

  const kept: string[] = [];
  let lengthSum = 0;
  for (const p of paragraphs) {
    const sep = kept.length > 0 ? 2 : 0;
    if (lengthSum + sep + p.length <= MAX_FULL_BODY_CHARS) {
      kept.push(p);
      lengthSum += sep + p.length;
    } else if (kept.length === 0) {
      kept.push(sanitizeEditorialText(p, MAX_FULL_BODY_CHARS));
      break;
    } else {
      break;
    }
  }

  return {
    paragraphs: kept,
    fullBody: kept.join("\n\n").slice(0, MAX_FULL_BODY_CHARS).trim(),
  };
}

/**
 * Resolves images in parallel ONLY for the sliced response page.
 * Prefers verified RSS/OG image proxied via `/api/img-proxy`, optional fast Unsplash when key is set,
 * and deterministic local category `.webp` covers (zero blocking Openverse multi-probe stalls).
 */
async function resolveImagesForPage(items: InternalDraftMacroNews[]): Promise<MacroNewsItem[]> {
  const usedImageUrls = new Set<string>();
  const hasUnsplashKey = Boolean((process.env.UNSPLASH_ACCESS_KEY || "").trim());

  const resolved = await Promise.all(
    items.map(async (item) => {
      const candidate = (item._candidateImageUrl || item.imageUrl || "").trim();
      let finalImageUrl = "";

      if (candidate && isAcceptableExternalOrLocalImage(candidate)) {
        const proxied = toProxiedImageUrl(candidate, item.category);
        if (!usedImageUrls.has(proxied)) {
          usedImageUrls.add(proxied);
          finalImageUrl = proxied;
        }
      }

      if (!finalImageUrl && hasUnsplashKey) {
        const unsplash = await Promise.race([
          resolveTopicEditorialImage(
            item.category,
            item.headline,
            item.primarySymbol,
            PUBLIC_DESK_ATTRIBUTION,
            usedImageUrls
          ).catch(() => null),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 550)),
        ]);
        if (unsplash?.imageUrl && !isKnownLowResOrGenericImage(unsplash.imageUrl)) {
          finalImageUrl = toProxiedImageUrl(unsplash.imageUrl, item.category);
          usedImageUrls.add(finalImageUrl);
        }
      }

      if (!finalImageUrl) {
        finalImageUrl = pickLocalCategoryWebp(item.category, item.headline, usedImageUrls);
      }

      const {
        _dedupeUrl: _dropUrl,
        _candidateImageUrl: _dropCandidate,
        sourceUrl: _dropSourceUrl,
        attributionUrl: _dropAttrUrl,
        ...publicFields
      } = item;

      return {
        ...publicFields,
        source: PUBLIC_DESK_ATTRIBUTION,
        imageUrl: finalImageUrl,
        imageAttribution: "",
        attributionNote: "",
      } satisfies MacroNewsItem;
    })
  );

  return resolved;
}

function normalizeCompareKey(text: string): string {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function stripMarkdownPlainText(text: string): string {
  return String(text || "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/(?:^|\s)[-*•]\s+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function buildInstitutionalSummary(
  headline: string,
  rawSummary: string,
  paragraphs: string[],
  category: MacroNewsCategory,
  primarySymbol: PrimaryMarketSymbol
): string {
  const headKey = normalizeCompareKey(headline);
  const cleanSummary = stripMarkdownPlainText(
    stripPublicSourceMarkers(stripForbiddenTerms(sanitizeEditorialText(rawSummary, 650)))
  );
  const sumKey = normalizeCompareKey(cleanSummary);

  if (cleanSummary && sumKey.length >= 42 && sumKey !== headKey && !sumKey.startsWith(headKey.slice(0, 48))) {
    return cleanSummary;
  }

  for (const para of paragraphs) {
    const cleanPara = stripMarkdownPlainText(
      stripPublicSourceMarkers(stripForbiddenTerms(sanitizeEditorialText(para, 650)))
    );
    const pKey = normalizeCompareKey(cleanPara);
    if (pKey.length >= 48 && pKey !== headKey && !pKey.startsWith(headKey.slice(0, 48))) {
      return cleanPara.slice(0, 320);
    }
  }

  const categoryLabels: Record<MacroNewsCategory, string> = {
    gold: "precious metals & sovereign real yields",
    majors: "G10 currency rate differentials",
    crypto: "digital-asset spot flows & perp funding",
    macro: "cross-asset macro liquidity & bond yields",
    commodities: "energy supply balances & inflation pass-through",
    indices: "equity index breadth & volatility pricing",
    central_banks: "central bank rate-path expectations",
    regulation: "market-structure compliance & exchange rules",
  };
  const theme = categoryLabels[category] || "global macro liquidity";
  return `Desk focus tracks ${primarySymbol} order-flow sensitivity across ${theme}. Monitor session liquidity overlap and ATR stop distances before committing size around this catalyst.`;
}

function ensureSubstantialParagraphs(
  rawParagraphs: string[],
  summary: string,
  headline: string,
  primarySymbol: PrimaryMarketSymbol,
  relatedSymbols: string[]
): string[] {
  const headKey = normalizeCompareKey(headline);
  const filtered = rawParagraphs
    .map((p) => stripPublicSourceMarkers(stripForbiddenTerms(sanitizeEditorialText(p, 2000))))
    .filter((p) => p.length >= 25 && normalizeCompareKey(p) !== headKey);

  if (filtered.length >= 2) return filtered;

  const symbolsList = relatedSymbols.slice(0, 4).join(", ") || primarySymbol;
  const out = [...filtered];
  if (summary && normalizeCompareKey(summary) !== headKey && !out.some((p) => normalizeCompareKey(p) === normalizeCompareKey(summary))) {
    out.unshift(summary);
  }
  if (out.length < 2) {
    out.push(
      `Primary liquidity watch spans ${symbolsList}, with intraday repricing driven by London–New York session overlap volume and top-of-book spread depth on ${primarySymbol}.`,
      `Execution protocol: confirm current ATR stop distance, check scheduled high-impact calendar releases, and cap single-ticket risk within funded daily drawdown limits.`
    );
  }
  return out;
}

function mapWireItemToDraftNews(wire: WireItem): InternalDraftMacroNews | null {
  const headline = stripPublicSourceMarkers(stripForbiddenTerms(sanitizeEditorialText(wire.headline, 240)));
  if (!headline) return null;

  const category = normalizeCategory(wire.category, headline);
  const primarySymbol = wire.primary_symbol || inferPrimarySymbol(headline, wire.summary, wire.currency_exposure, category);
  const rawParagraphs =
    wire.paragraphs.length > 0
      ? wire.paragraphs.map((p) => stripPublicSourceMarkers(stripForbiddenTerms(p))).filter(Boolean)
      : buildParagraphsAndBody(wire.full_body, wire.summary).paragraphs;

  const summary = buildInstitutionalSummary(headline, wire.summary, rawParagraphs, category, primarySymbol);
  if (!isMarketRelevantStory(headline, summary)) {
    return null;
  }

  const paragraphs = ensureSubstantialParagraphs(rawParagraphs, summary, headline, primarySymbol, wire.currency_exposure);
  const fullBody =
    wire.full_body && wire.full_body.length > 260 && normalizeCompareKey(wire.full_body) !== normalizeCompareKey(headline)
      ? stripPublicSourceMarkers(stripForbiddenTerms(wire.full_body)).slice(0, MAX_FULL_BODY_CHARS)
      : paragraphs.join("\n\n").slice(0, MAX_FULL_BODY_CHARS);

  return {
    id: wire.id,
    headline,
    summary,
    fullBody,
    paragraphs,
    category,
    impact: wire.impact,
    source: PUBLIC_DESK_ATTRIBUTION,
    imageUrl: "",
    imageAttribution: "",
    attributionNote: "",
    timestamp: wire.published_at,
    relatedSymbols: wire.currency_exposure,
    primarySymbol,
    bias: inferBias(headline, summary),
    _dedupeUrl: wire.source_url,
    _candidateImageUrl: wire.image_url,
  };
}

function mapCanonicalRowToDraftNews(
  row: Record<string, unknown>
): { dto: InternalDraftMacroNews; internalSourceUrl?: string } | null {
  const id = readString(row, "id");
  const rawHeadline = readString(row, "editorial_headline") || readString(row, "original_title");
  const rawSummary = readString(row, "editorial_summary");
  if (!id || !rawHeadline || containsForbiddenBranding(rawHeadline)) {
    return null;
  }

  const headline = stripPublicSourceMarkers(stripForbiddenTerms(sanitizeEditorialText(rawHeadline, 240)));
  const summary =
    stripPublicSourceMarkers(stripForbiddenTerms(sanitizeEditorialText(rawSummary, 650))) || headline;
  if (!isMarketRelevantStory(headline, summary)) {
    return null;
  }

  const category = normalizeCategory(readString(row, "category") || "macro", headline);
  const rawMedia = row.article_media;
  const mediaObj = Array.isArray(rawMedia)
    ? isRecord(rawMedia[0])
      ? rawMedia[0]
      : null
    : isRecord(rawMedia)
      ? rawMedia
      : null;

  const candidateImage = mediaObj
    ? readString(mediaObj, "media_url") || readString(mediaObj, "thumbnail_url")
    : "";
  const internalSourceUrl = readString(row, "canonical_url") || readString(row, "original_url") || undefined;

  const currencies = readStringArray(row, "currencies");
  const instruments = readStringArray(row, "instruments");
  const relatedSymbols = currencies.length > 0 ? currencies : instruments;
  const primarySymbol = inferPrimarySymbol(headline, summary, relatedSymbols, category);
  const { paragraphs, fullBody } = buildParagraphsAndBody(rawSummary, summary);

  return {
    internalSourceUrl,
    dto: {
      id,
      headline,
      summary,
      fullBody,
      paragraphs,
      category,
      impact: normalizeImpact(readString(row, "impact")),
      source: PUBLIC_DESK_ATTRIBUTION,
      imageUrl: "",
      imageAttribution: "",
      attributionNote: "",
      timestamp: readString(row, "published_at") || new Date(0).toISOString(),
      relatedSymbols,
      primarySymbol,
      bias: inferBias(headline, summary, readString(row, "bias")),
      _dedupeUrl: internalSourceUrl,
      _candidateImageUrl: candidateImage,
    },
  };
}

function mapLegacyRowToDraftNews(
  row: Record<string, unknown>
): { dto: InternalDraftMacroNews; internalSourceUrl?: string } | null {
  const rawHeadline = readString(row, "headline") || readString(row, "title");
  if (!rawHeadline || containsForbiddenBranding(rawHeadline)) return null;

  const headline = stripPublicSourceMarkers(stripForbiddenTerms(sanitizeEditorialText(rawHeadline, 240)));
  const rawBody =
    readString(row, "full_body") ||
    readString(row, "content") ||
    readString(row, "description") ||
    readString(row, "summary");
  const summary =
    stripPublicSourceMarkers(stripForbiddenTerms(sanitizeEditorialText(rawBody, 650))) || headline;
  if (!isMarketRelevantStory(headline, summary)) {
    return null;
  }

  const timestamp =
    readString(row, "published_at") || readString(row, "created_at") || new Date(0).toISOString();
  const id =
    readString(row, "id") ||
    readString(row, "external_id") ||
    `brief-${Buffer.from(`${headline}-${timestamp}`).toString("hex").slice(0, 12)}`;

  const category = normalizeCategory(readString(row, "category") || "macro", headline);
  const relatedSymbols = (() => {
    const affected = readStringArray(row, "affected_pairs");
    if (affected.length > 0) return affected;
    const rel = readStringArray(row, "related_symbols");
    if (rel.length > 0) return rel;
    return readStringArray(row, "symbols");
  })();

  const primarySymbol = inferPrimarySymbol(headline, summary, relatedSymbols, category);
  const internalSourceUrl = readString(row, "source_url") || readString(row, "url") || undefined;
  const candidateImage = readString(row, "image_url");
  const { paragraphs, fullBody } = buildParagraphsAndBody(rawBody, summary);

  return {
    internalSourceUrl,
    dto: {
      id,
      headline,
      summary,
      fullBody,
      paragraphs,
      category,
      impact: normalizeImpact(readString(row, "impact")),
      source: PUBLIC_DESK_ATTRIBUTION,
      imageUrl: "",
      imageAttribution: "",
      attributionNote: "",
      timestamp,
      relatedSymbols,
      primarySymbol,
      bias: inferBias(headline, summary, readString(row, "sentiment") || readString(row, "bias")),
      _dedupeUrl: internalSourceUrl,
      _candidateImageUrl: candidateImage,
    },
  };
}

function mapSeoArticleToDraftNews(record: SeoNewsArticleRecord): InternalDraftMacroNews | null {
  const headline = stripPublicSourceMarkers(stripForbiddenTerms(sanitizeEditorialText(record.title, 240)));
  if (!headline) return null;

  const category = normalizeCategory(record.category || "macro", headline);
  const rawBody = stripPublicSourceMarkers(stripForbiddenTerms(record.markdown_body || record.summary || ""))
    .slice(0, MAX_FULL_BODY_CHARS)
    .trim();
  const paragraphs = rawBody
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const proseParagraphs = paragraphs.filter((p) => !p.startsWith("#") && !p.startsWith("|") && !p.startsWith("- "));
  const primary = (record.primary_symbol || "XAUUSD") as PrimaryMarketSymbol;
  const summary = buildInstitutionalSummary(headline, record.summary, proseParagraphs, category, primary);
  if (!isMarketRelevantStory(headline, summary)) {
    return null;
  }
  const fullBody = rawBody || summary;

  return {
    id: record.slug || record.id,
    seoSlug: record.slug,
    headline,
    summary,
    fullBody,
    paragraphs,
    category,
    impact: record.impact || "HIGH",
    source: PUBLIC_DESK_ATTRIBUTION,
    imageUrl: "",
    imageAttribution: "",
    attributionNote: "",
    timestamp: record.published_at || new Date(0).toISOString(),
    relatedSymbols: Array.from(new Set([primary, ...(record.keywords || []).slice(0, 3)])),
    primarySymbol: primary,
    bias: record.bias || "NEUTRAL",
    faqs: record.faqs,
    wordCount: record.word_count,
    qualityScore: record.quality_score,
    _candidateImageUrl: record.image_url,
  };
}

interface SupabaseQueryResult {
  data: unknown;
  error: unknown;
}

async function runSupabaseQueryWithTimeout(
  query: PromiseLike<SupabaseQueryResult>,
  timeoutMs: number
): Promise<SupabaseQueryResult> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(query),
      new Promise<SupabaseQueryResult>((resolve) => {
        timer = setTimeout(
          () => resolve({ data: null, error: new Error("Supabase query timeout") }),
          timeoutMs
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function fetchSupabaseMacroDrafts(limit: number): Promise<InternalDraftMacroNews[]> {
  const client = supabaseAdmin || supabase;
  try {
    const canonicalResult = await runSupabaseQueryWithTimeout(
      client
        .from("canonical_articles")
        .select(
          `
          id,
          editorial_headline,
          editorial_summary,
          original_title,
          category,
          impact,
          bias,
          canonical_url,
          original_url,
          currencies,
          instruments,
          published_at,
          article_media (
            media_url,
            thumbnail_url
          )
        `
        )
        .order("published_at", { ascending: false })
        .limit(limit * 2),
      SUPABASE_QUERY_TIMEOUT_MS
    );

    const rawCanonical: unknown = canonicalResult.data;
    if (!canonicalResult.error && Array.isArray(rawCanonical) && rawCanonical.length > 0) {
      const valid = rawCanonical
        .filter(isRecord)
        .map((row) => mapCanonicalRowToDraftNews(row)?.dto ?? null)
        .filter((item): item is InternalDraftMacroNews => item !== null);
      if (valid.length > 0) return valid;
    }

    const legacyResult = await runSupabaseQueryWithTimeout(
      client
        .from("macro_news")
        .select("*")
        .order("published_at", { ascending: false })
        .limit(limit),
      SUPABASE_QUERY_TIMEOUT_MS
    );

    const rawLegacy: unknown = legacyResult.data;
    if (!legacyResult.error && Array.isArray(rawLegacy) && rawLegacy.length > 0) {
      return rawLegacy
        .filter(isRecord)
        .map((row) => mapLegacyRowToDraftNews(row)?.dto ?? null)
        .filter((item): item is InternalDraftMacroNews => item !== null);
    }

    return [];
  } catch {
    return [];
  }
}

function filterItemsByCategory(
  items: InternalDraftMacroNews[],
  rawCategory: string
): InternalDraftMacroNews[] {
  const category = rawCategory.trim().toLowerCase();
  if (!category || category === "all") return items;

  if (category === "high_impact" || category === "high") {
    return items.filter((item) => item.impact === "HIGH");
  }

  const normalizedFilter =
    category === "forex"
      ? "majors"
      : category === "central_bank"
        ? "central_banks"
        : category;

  return items.filter((item) => item.category === normalizedFilter);
}

export class MacroNewsController {
  static async getNews(req: Request, res: Response): Promise<void> {
    const category =
      typeof req.query.category === "string"
        ? req.query.category.trim().toLowerCase()
        : "all";
    const parsedLimit = Number.parseInt(
      typeof req.query.limit === "string" ? req.query.limit : "48",
      10
    );
    const parsedOffset = Number.parseInt(
      typeof req.query.offset === "string" ? req.query.offset : "0",
      10
    );
    const limit = Math.min(100, Math.max(1, Number.isFinite(parsedLimit) ? parsedLimit : 48));
    const offset = Math.max(0, Number.isFinite(parsedOffset) ? parsedOffset : 0);
    const searchQuery = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";
    const windowFilter =
      typeof req.query.window === "string" ? req.query.window.trim().toLowerCase() : "all";

    try {
      const wireFastRace = Promise.race([
        refreshFreeNewsWire(false),
        new Promise<WireItem[]>((resolve) => setTimeout(() => resolve([]), 2400)),
      ]);
      const [seoOutcome, wireOutcome, archiveOutcome, supabaseOutcome] = await Promise.allSettled([
        listPublishedSeoNewsArticles(100),
        wireFastRace,
        readWireArchiveItems({ limit: 180, offset: 0, category, query: searchQuery }),
        fetchSupabaseMacroDrafts(limit),
      ]);

      const seoRaw = seoOutcome.status === "fulfilled" ? seoOutcome.value : [];
      const wireRaw = wireOutcome.status === "fulfilled" ? wireOutcome.value : [];
      const archiveData =
        archiveOutcome.status === "fulfilled" ? archiveOutcome.value : { items: [], total: 0 };
      const supabaseItems = supabaseOutcome.status === "fulfilled" ? supabaseOutcome.value : [];

      const seoItems = seoRaw
        .map((item) => mapSeoArticleToDraftNews(item))
        .filter((item): item is InternalDraftMacroNews => item !== null);
      const wireItems = wireRaw
        .map((item) => mapWireItemToDraftNews(item))
        .filter((item): item is InternalDraftMacroNews => item !== null);
      const archiveMapped = archiveData.items
        .map((item) => mapWireItemToDraftNews(item))
        .filter((item): item is InternalDraftMacroNews => item !== null);

      // Attach SEO slug onto matching live/archived wire item if an expanded brief exists
      const slugByWireId = new Map(
        seoRaw.filter((s) => s.source_wire_id).map((s) => [s.source_wire_id!, s.slug])
      );
      const linkSlug = (w: InternalDraftMacroNews): InternalDraftMacroNews => {
        const matchedSlug = slugByWireId.get(w.id);
        return matchedSlug ? { ...w, seoSlug: matchedSlug } : w;
      };

      const combined = [
        ...seoItems,
        ...supabaseItems,
        ...wireItems.map(linkSlug),
        ...archiveMapped.map(linkSlug),
      ];
      const deduplicated: InternalDraftMacroNews[] = [];
      const seenHeadlines = new Set<string>();
      const seenUrls = new Set<string>();

      const categoryRankWeight = (cat: MacroNewsCategory, impact: string): number => {
        let weight = 0;
        if (cat === "gold" || cat === "central_banks") weight = 3;
        else if (cat === "majors" || cat === "macro") weight = 2;
        else if (cat === "commodities" || cat === "crypto") weight = 1;
        if (impact === "HIGH") weight += 1;
        return weight;
      };

      const nowTime = Date.now();
      combined.sort((a, b) => {
        const ta = Date.parse(a.timestamp);
        const tb = Date.parse(b.timestamp);
        const timeA = Number.isFinite(ta) ? ta : 0;
        const timeB = Number.isFinite(tb) ? tb : 0;
        const freshWindowMs = 36 * 3600 * 1000;
        const scoreA =
          nowTime - timeA <= freshWindowMs
            ? timeA + categoryRankWeight(a.category, a.impact) * 75 * 60 * 1000
            : timeA;
        const scoreB =
          nowTime - timeB <= freshWindowMs
            ? timeB + categoryRankWeight(b.category, b.impact) * 75 * 60 * 1000
            : timeB;
        return scoreB - scoreA;
      });

      for (const item of combined) {
        const headlineKey = item.headline
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, " ")
          .trim()
          .slice(0, 72);
        const urlKey = (item._dedupeUrl || "").trim().toLowerCase();

        if (!headlineKey || seenHeadlines.has(headlineKey)) continue;
        if (urlKey && seenUrls.has(urlKey)) continue;

        seenHeadlines.add(headlineKey);
        if (urlKey) seenUrls.add(urlKey);
        deduplicated.push(item);
      }

      let filtered = filterItemsByCategory(deduplicated, category);
      if (searchQuery) {
        filtered = filtered.filter((item) => {
          const hay = `${item.headline} ${item.summary} ${item.category} ${item.relatedSymbols.join(" ")}`.toLowerCase();
          return hay.includes(searchQuery);
        });
      }

      const nowMs = Date.now();
      if (windowFilter === "latest") {
        filtered = filtered.filter((item) => {
          const ts = new Date(item.timestamp).getTime();
          return Number.isFinite(ts) && nowMs - ts <= 12 * 3600 * 1000;
        });
      } else if (windowFilter === "archive") {
        filtered = filtered.filter((item) => {
          const ts = new Date(item.timestamp).getTime();
          return Number.isFinite(ts) && nowMs - ts > 6 * 3600 * 1000;
        });
      }

      const totalAvailable = filtered.length;
      const sliced = filtered.slice(offset, offset + limit);

      // Parallel image resolution ONLY for the paginated slice
      const finalItems = await resolveImagesForPage(sliced);

      res.setHeader("Cache-Control", "public, max-age=15, s-maxage=45, stale-while-revalidate=300");
      res.status(200).json({
        success: true,
        count: finalItems.length,
        category,
        status: finalItems.length > 0 ? "available" : "unavailable",
        news: finalItems,
        data: finalItems,
        error: null,
        meta: {
          count: finalItems.length,
          total: totalAvailable,
          archiveTotal: archiveData.total,
          offset,
          limit,
          hasMore: offset + finalItems.length < totalAvailable,
          category,
          window: windowFilter,
        },
      });
    } catch {
      res.setHeader("Cache-Control", "public, max-age=30");
      res.status(200).json({
        success: true,
        count: 0,
        category,
        status: "unavailable",
        news: [],
        data: [],
        error: null,
        meta: {
          count: 0,
          category,
        },
      });
    }
  }

  static async getNewsById(req: Request, res: Response): Promise<void> {
    const rawId = typeof req.params.id === "string" ? req.params.id.trim() : "";
    if (!rawId) {
      res.status(400).json({
        success: false,
        data: null,
        error: "Article id parameter is required",
        meta: {},
      });
      return;
    }

    try {
      // 0. Check expanded SEO News Desk Briefing first (slug, id, or source_wire_id)
      const seoArticle = await getSeoNewsArticleBySlugOrWireId(rawId).catch(() => null);
      if (seoArticle) {
        const draft = mapSeoArticleToDraftNews(seoArticle);
        if (draft) {
          const [mapped] = await resolveImagesForPage([draft]);
          res.setHeader("Cache-Control", "public, max-age=120, s-maxage=300");
          res.status(200).json({
            success: true,
            data: mapped,
            news: mapped,
            error: null,
            meta: { desk: "seo_news_desk", word_count: seoArticle.word_count },
          });
          return;
        }
      }

      // 1. Check live news wire cache / persistent archive next & expand thin stubs automatically
      const wireItem = await getWireItemById(rawId).catch(() => null);
      if (wireItem) {
        const enrichPromise = ensureRichBriefingForWireItem(wireItem).catch(() => null);
        const enrichedRecord = await Promise.race([
          enrichPromise,
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
        ]);
        const draft = enrichedRecord
          ? mapSeoArticleToDraftNews(enrichedRecord)
          : mapWireItemToDraftNews(wireItem);
        if (draft) {
          const [mapped] = await resolveImagesForPage([draft]);
          res.setHeader("Cache-Control", "public, max-age=120, s-maxage=300");
          res.status(200).json({
            success: true,
            data: mapped,
            news: mapped,
            error: null,
            meta: { desk: enrichedRecord ? "enriched_archive_desk" : "live_wire" },
          });
          return;
        }
      }

      const client = supabaseAdmin || supabase;

      // 2. Check Supabase canonical_articles by id
      const canonicalLookup = await runSupabaseQueryWithTimeout(
        client
          .from("canonical_articles")
          .select(
            `
            id,
            editorial_headline,
            editorial_summary,
            original_title,
            category,
            impact,
            bias,
            canonical_url,
            original_url,
            currencies,
            instruments,
            published_at,
            article_media (
              media_url,
              thumbnail_url
            )
          `
          )
          .eq("id", rawId)
          .limit(1),
        SUPABASE_QUERY_TIMEOUT_MS
      );

      const canonicalRows: unknown = canonicalLookup.data;
      if (
        !canonicalLookup.error &&
        Array.isArray(canonicalRows) &&
        canonicalRows.length > 0 &&
        isRecord(canonicalRows[0])
      ) {
        const mappedResult = mapCanonicalRowToDraftNews(canonicalRows[0]);
        if (mappedResult) {
          let draftItem = mappedResult.dto;
          if (!draftItem.fullBody || draftItem.fullBody.length < 900) {
            const syntheticWire: WireItem = {
              id: draftItem.id,
              headline: draftItem.headline,
              summary: draftItem.summary,
              full_body: draftItem.fullBody,
              paragraphs: draftItem.paragraphs,
              category: draftItem.category,
              currency_exposure: draftItem.relatedSymbols,
              primary_symbol: draftItem.primarySymbol,
              impact: draftItem.impact,
              source_name: PUBLIC_DESK_ATTRIBUTION,
              source_url: mappedResult.internalSourceUrl || "",
              image_url: draftItem._candidateImageUrl || "",
              image_attribution: "",
              published_at: draftItem.timestamp,
            };
            const enriched = await ensureRichBriefingForWireItem(syntheticWire).catch(() => null);
            const enrichedDraft = enriched ? mapSeoArticleToDraftNews(enriched) : null;
            if (enrichedDraft) draftItem = enrichedDraft;
          }
          const [finalItem] = await resolveImagesForPage([draftItem]);
          res.setHeader("Cache-Control", "public, max-age=120, s-maxage=300");
          res.status(200).json({
            success: true,
            data: finalItem,
            news: finalItem,
            error: null,
            meta: { desk: "canonical_articles_enriched" },
          });
          return;
        }
      }

      // 3. Check Supabase macro_news by id (or external_id)
      const legacyById = await runSupabaseQueryWithTimeout(
        client.from("macro_news").select("*").eq("id", rawId).limit(1),
        SUPABASE_QUERY_TIMEOUT_MS
      );

      let legacyRow: Record<string, unknown> | null =
        !legacyById.error && Array.isArray(legacyById.data) && isRecord(legacyById.data[0])
          ? legacyById.data[0]
          : null;

      if (!legacyRow) {
        const legacyByExt = await runSupabaseQueryWithTimeout(
          client.from("macro_news").select("*").eq("external_id", rawId).limit(1),
          SUPABASE_QUERY_TIMEOUT_MS
        );
        if (
          !legacyByExt.error &&
          Array.isArray(legacyByExt.data) &&
          isRecord(legacyByExt.data[0])
        ) {
          legacyRow = legacyByExt.data[0];
        }
      }

      if (legacyRow) {
        const mappedResult = mapLegacyRowToDraftNews(legacyRow);
        if (mappedResult) {
          let draftItem = mappedResult.dto;
          if (!draftItem.fullBody || draftItem.fullBody.length < 900) {
            const syntheticWire: WireItem = {
              id: draftItem.id,
              headline: draftItem.headline,
              summary: draftItem.summary,
              full_body: draftItem.fullBody,
              paragraphs: draftItem.paragraphs,
              category: draftItem.category,
              currency_exposure: draftItem.relatedSymbols,
              primary_symbol: draftItem.primarySymbol,
              impact: draftItem.impact,
              source_name: PUBLIC_DESK_ATTRIBUTION,
              source_url: mappedResult.internalSourceUrl || "",
              image_url: draftItem._candidateImageUrl || "",
              image_attribution: "",
              published_at: draftItem.timestamp,
            };
            const enriched = await ensureRichBriefingForWireItem(syntheticWire).catch(() => null);
            const enrichedDraft = enriched ? mapSeoArticleToDraftNews(enriched) : null;
            if (enrichedDraft) draftItem = enrichedDraft;
          }
          const [finalItem] = await resolveImagesForPage([draftItem]);
          res.setHeader("Cache-Control", "public, max-age=120, s-maxage=300");
          res.status(200).json({
            success: true,
            data: finalItem,
            news: finalItem,
            error: null,
            meta: { desk: "macro_news_enriched" },
          });
          return;
        }
      }

      // 4. Recover dispatched Telegram wire headlines from social memory / notification queue so clicked Telegram links never 404
      if (rawId.startsWith("wire_")) {
        try {
          const { readSocialMemory } = await import("../services/socialMemoryService");
          const mem = await readSocialMemory().catch(() => []);
          const memMatch = mem.find((m) => m.dedup_key === `wire:${rawId}` || m.dedup_key === rawId);
          if (memMatch && memMatch.headline) {
            const sym = (memMatch.asset_scope || "XAUUSD").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
            const cat = /BTC|ETH|CRYPTO/i.test(`${sym} ${memMatch.headline}`)
              ? "crypto"
              : /XAU|GOLD/i.test(`${sym} ${memMatch.headline}`)
                ? "gold"
                : "macro";
            const recoveredWire: WireItem = {
              id: rawId,
              headline: memMatch.headline,
              summary: memMatch.excerpt || memMatch.headline,
              full_body: memMatch.excerpt || memMatch.headline,
              paragraphs: memMatch.excerpt ? [memMatch.excerpt] : [memMatch.headline],
              category: cat,
              currency_exposure: [sym || "USD", "XAUUSD", "EURUSD"],
              primary_symbol: (["XAUUSD", "EURUSD", "GBPUSD", "USDJPY", "BTCUSD", "SPX", "WTI"].includes(sym) ? sym : "XAUUSD") as PrimaryMarketSymbol,
              impact: "HIGH",
              source_name: PUBLIC_DESK_ATTRIBUTION,
              source_url: "",
              image_url: "",
              image_attribution: "",
              published_at: memMatch.sent_at || new Date().toISOString(),
            };
            const enriched = await ensureRichBriefingForWireItem(recoveredWire).catch(() => null);
            const draft = enriched ? mapSeoArticleToDraftNews(enriched) : mapWireItemToDraftNews(recoveredWire);
            if (draft) {
              const [finalItem] = await resolveImagesForPage([draft]);
              res.setHeader("Cache-Control", "public, max-age=120, s-maxage=300");
              res.status(200).json({
                success: true,
                data: finalItem,
                news: finalItem,
                error: null,
                meta: { desk: "telegram_archive_recovered" },
              });
              return;
            }
          }
        } catch {
          // fall through to 404
        }
      }

      res.status(404).json({
        success: false,
        data: null,
        error: "News article not found",
        meta: { id: rawId },
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to fetch news article";
      res.status(500).json({
        success: false,
        data: null,
        error: message,
        meta: { id: rawId },
      });
    }
  }
}
