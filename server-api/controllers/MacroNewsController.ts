/**
 * iFXTrades OS — Macro News Controller
 * Location: /server-api/controllers/MacroNewsController.ts
 *
 * Merges live multi-source wire intelligence (`refreshFreeNewsWire`) with verified
 * Supabase canonical/macro articles, guarantees validated editorial photography
 * (zero SVG category placeholders), rich `fullBody` / `paragraphs`, `primarySymbol`,
 * and single-article lookup via `GET /api/news/:id`.
 */

import { Request, Response } from "express";
import { supabase } from "../../src/lib/supabase";
import { supabaseAdmin } from "../utils/supabase";
import {
  refreshFreeNewsWire,
  getWireItemById,
  readWireArchiveItems,
  type WireItem,
  type PrimaryMarketSymbol,
} from "../services/freeNewsWireService";
import { buildDynamicNewsCoverUrl, resolveTopicEditorialImage } from "../services/mediaAssetService";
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

function isAcceptableExternalOrLocalImage(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (lower.includes("/generated/blogs/fomc-liquidity-gold-execution-mechanics.webp")) {
    return false;
  }
  for (const blocked of BLOCKED_IMAGE_PATTERNS) {
    if (lower.includes(blocked)) return false;
  }
  return (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("/generated/") ||
    trimmed.startsWith("/api/og/blog") ||
    trimmed.startsWith("/api/img-proxy")
  );
}

function normalizeCategory(rawCategory: string, headline: string): MacroNewsCategory {
  const lower = rawCategory.trim().toLowerCase().replace(/[\s-]+/g, "_");
  const mapped = CATEGORY_MAP[lower];
  if (mapped === "commodities" && /\b(gold|bullion|xau|xauusd)\b/i.test(headline)) {
    return "gold";
  }
  if (mapped) return mapped;

  if (/\b(gold|bullion|xau|xauusd)\b/i.test(headline)) return "gold";
  if (/\b(fed|fomc|ecb|boe|boj|central bank|rate decision)\b/i.test(headline)) {
    return "central_banks";
  }
  if (/\b(bitcoin|btc|ethereum|eth|crypto)\b/i.test(headline)) return "crypto";
  if (/\b(oil|crude|brent|wti|opec|silver|copper)\b/i.test(headline)) return "commodities";
  if (/\b(s&p|spx|nasdaq|ndx|stocks|equities)\b/i.test(headline)) return "indices";
  if (/\b(sec|cftc|fca|mica|regulation|regulatory)\b/i.test(headline)) return "regulation";
  if (/\b(eurusd|gbpusd|usdjpy|forex|fx|currency)\b/i.test(headline)) return "majors";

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
  if (/\b(BTCUSD|BTC\/USD|BTC|BITCOIN|ETH|ETHEREUM|CRYPTO)\b/.test(text)) return "BTCUSD";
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
  const cleanText = stripForbiddenTerms(sanitizeEditorialText(rawBody || fallbackSummary, MAX_FULL_BODY_CHARS));
  if (!cleanText) {
    return { paragraphs: [], fullBody: "" };
  }

  const parts = rawBody
    .split(/\n{2,}/)
    .map((chunk) => stripForbiddenTerms(sanitizeEditorialText(chunk, 800)))
    .filter((chunk) => chunk.length >= 20);

  const paragraphs =
    parts.length > 0
      ? parts
      : cleanText
          .split(/(?<=[.!?])\s+(?=[A-Z])/)
          .reduce<string[]>((acc, sentence) => {
            const last = acc[acc.length - 1];
            if (!last || last.length > 220) {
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

async function resolveSafeImage(
  candidateUrl: string,
  candidateAttribution: string,
  category: MacroNewsCategory,
  headline: string,
  sourceName: string,
  sourceUrl?: string,
  symbol?: string
): Promise<{
  imageUrl: string;
  imageAttribution: string;
  attributionUrl?: string;
}> {
  if (isAcceptableExternalOrLocalImage(candidateUrl)) {
    return {
      imageUrl: candidateUrl.trim(),
      imageAttribution: candidateAttribution || `Source: ${sourceName}`,
      attributionUrl: sourceUrl || undefined,
    };
  }

  const resolved = await resolveTopicEditorialImage(category, headline, symbol, sourceName).catch(() => ({
    imageUrl: buildDynamicNewsCoverUrl({ headline, category, symbol, source: sourceName }),
    attribution: "IFXTrades Desk Dynamic Visual",
    attributionUrl: sourceUrl,
  }));
  return {
    imageUrl: resolved.imageUrl,
    imageAttribution: resolved.attribution || `${sourceName} / Editorial Desk`,
    attributionUrl: resolved.attributionUrl || sourceUrl || undefined,
  };
}

async function mapWireItemToMacroNews(wire: WireItem): Promise<MacroNewsItem> {
  const category = normalizeCategory(wire.category, wire.headline);
  const headline = stripForbiddenTerms(sanitizeEditorialText(wire.headline, 240));
  const summary = stripForbiddenTerms(sanitizeEditorialText(wire.summary, 320)) || headline;
  const paragraphs =
    wire.paragraphs.length > 0
      ? wire.paragraphs
      : buildParagraphsAndBody(wire.full_body, summary).paragraphs;
  const fullBody =
    wire.full_body && wire.full_body.length > 0
      ? wire.full_body.slice(0, MAX_FULL_BODY_CHARS)
      : paragraphs.join("\n\n").slice(0, MAX_FULL_BODY_CHARS);

  const image = await resolveSafeImage(
    wire.image_url,
    wire.image_attribution,
    category,
    headline,
    wire.source_name,
    wire.attribution_url || wire.source_url,
    wire.primary_symbol
  );

  return {
    id: wire.id,
    headline,
    summary,
    fullBody,
    paragraphs,
    category,
    impact: wire.impact,
    source: wire.source_name,
    sourceUrl: wire.source_url,
    imageUrl: image.imageUrl,
    imageAttribution: image.imageAttribution,
    attributionNote: image.imageAttribution,
    attributionUrl: image.attributionUrl,
    timestamp: wire.published_at,
    relatedSymbols: wire.currency_exposure,
    primarySymbol: wire.primary_symbol,
    bias: inferBias(headline, summary),
  };
}

async function mapCanonicalRowToMacroNews(row: Record<string, unknown>): Promise<MacroNewsItem | null> {
  const id = readString(row, "id");
  const rawHeadline = readString(row, "editorial_headline") || readString(row, "original_title");
  const rawSummary = readString(row, "editorial_summary");
  if (!id || !rawHeadline || containsForbiddenBranding(rawHeadline)) {
    return null;
  }

  const headline = stripForbiddenTerms(sanitizeEditorialText(rawHeadline, 240));
  const summary = stripForbiddenTerms(sanitizeEditorialText(rawSummary, 320)) || headline;
  const category = normalizeCategory(readString(row, "category") || "macro", headline);

  const rawPublishers = row.publishers;
  const pubObj = Array.isArray(rawPublishers)
    ? isRecord(rawPublishers[0])
      ? rawPublishers[0]
      : null
    : isRecord(rawPublishers)
      ? rawPublishers
      : null;

  const sourceName =
    (pubObj ? readString(pubObj, "name") || readString(pubObj, "attribution_text") : "") ||
    "Institutional Macro Desk";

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
  const candidateAttr = mediaObj ? readString(mediaObj, "creator_attribution") : "";
  const sourceUrl = readString(row, "canonical_url") || readString(row, "original_url") || undefined;

  const currencies = readStringArray(row, "currencies");
  const instruments = readStringArray(row, "instruments");
  const relatedSymbols = currencies.length > 0 ? currencies : instruments;
  const primarySymbol = inferPrimarySymbol(headline, summary, relatedSymbols, category);

  const { paragraphs, fullBody } = buildParagraphsAndBody(rawSummary, summary);
  const image = await resolveSafeImage(
    candidateImage,
    candidateAttr,
    category,
    headline,
    sourceName,
    sourceUrl
  );

  return {
    id,
    headline,
    summary,
    fullBody,
    paragraphs,
    category,
    impact: normalizeImpact(readString(row, "impact")),
    source: sourceName,
    sourceUrl,
    imageUrl: image.imageUrl,
    imageAttribution: image.imageAttribution,
    attributionNote: image.imageAttribution,
    attributionUrl: image.attributionUrl,
    timestamp: readString(row, "published_at") || new Date().toISOString(),
    relatedSymbols,
    primarySymbol,
    bias: inferBias(headline, summary, readString(row, "bias")),
  };
}

async function mapLegacyRowToMacroNews(row: Record<string, unknown>): Promise<MacroNewsItem | null> {
  const rawHeadline = readString(row, "headline") || readString(row, "title");
  if (!rawHeadline || containsForbiddenBranding(rawHeadline)) return null;

  const headline = stripForbiddenTerms(sanitizeEditorialText(rawHeadline, 240));
  const rawBody =
    readString(row, "full_body") ||
    readString(row, "content") ||
    readString(row, "description") ||
    readString(row, "summary");
  const summary = stripForbiddenTerms(sanitizeEditorialText(rawBody, 320)) || headline;
  const source = readString(row, "source_name") || readString(row, "source") || "Institutional Wire";
  const timestamp =
    readString(row, "published_at") || readString(row, "created_at") || new Date().toISOString();
  const id =
    readString(row, "id") ||
    readString(row, "external_id") ||
    `${source.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${timestamp}`;

  const category = normalizeCategory(readString(row, "category") || "macro", headline);
  const relatedSymbols = (() => {
    const affected = readStringArray(row, "affected_pairs");
    if (affected.length > 0) return affected;
    const rel = readStringArray(row, "related_symbols");
    if (rel.length > 0) return rel;
    return readStringArray(row, "symbols");
  })();

  const primarySymbol = inferPrimarySymbol(headline, summary, relatedSymbols, category);
  const sourceUrl = readString(row, "source_url") || readString(row, "url") || undefined;
  const candidateImage = readString(row, "image_url");
  const candidateAttr = readString(row, "image_attribution");
  const { paragraphs, fullBody } = buildParagraphsAndBody(rawBody, summary);
  const image = await resolveSafeImage(
    candidateImage,
    candidateAttr,
    category,
    headline,
    source,
    sourceUrl
  );

  return {
    id,
    headline,
    summary,
    fullBody,
    paragraphs,
    category,
    impact: normalizeImpact(readString(row, "impact")),
    source,
    sourceUrl,
    imageUrl: image.imageUrl,
    imageAttribution: image.imageAttribution,
    attributionNote: image.imageAttribution,
    attributionUrl: image.attributionUrl,
    timestamp,
    relatedSymbols,
    primarySymbol,
    bias: inferBias(headline, summary, readString(row, "sentiment") || readString(row, "bias")),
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

async function fetchSupabaseMacroItems(limit: number): Promise<MacroNewsItem[]> {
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
          publishers:publisher_id (
            name,
            attribution_text
          ),
          article_media (
            media_url,
            thumbnail_url,
            creator_attribution,
            license_type
          )
        `
        )
        .order("published_at", { ascending: false })
        .limit(limit * 2),
      SUPABASE_QUERY_TIMEOUT_MS
    );

    const rawCanonical: unknown = canonicalResult.data;
    if (!canonicalResult.error && Array.isArray(rawCanonical) && rawCanonical.length > 0) {
      const mapped = await Promise.all(
        rawCanonical
          .filter(isRecord)
          .map((row) => mapCanonicalRowToMacroNews(row))
      );
      const valid = mapped.filter((item): item is MacroNewsItem => item !== null);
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
      const mapped = await Promise.all(
        rawLegacy
          .filter(isRecord)
          .map((row) => mapLegacyRowToMacroNews(row))
      );
      return mapped.filter((item): item is MacroNewsItem => item !== null);
    }

    return [];
  } catch {
    return [];
  }
}

function filterItemsByCategory(items: MacroNewsItem[], rawCategory: string): MacroNewsItem[] {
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

async function mapSeoArticleToMacroNews(record: SeoNewsArticleRecord): Promise<MacroNewsItem> {
  const category = normalizeCategory(record.category || "macro", record.title);
  const headline = stripForbiddenTerms(sanitizeEditorialText(record.title, 240));
  const summary = stripForbiddenTerms(sanitizeEditorialText(record.summary, 320)) || headline;
  const fullBody = stripForbiddenTerms(record.markdown_body || summary).slice(0, MAX_FULL_BODY_CHARS).trim();
  const paragraphs = fullBody
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const primary = (record.primary_symbol || "XAUUSD") as PrimaryMarketSymbol;
  const image = await resolveSafeImage(
    record.image_url,
    "IFXTrades Quantitative Research Desk",
    category,
    headline,
    record.source_name || "IFXTrades Research Desk",
    record.source_url || undefined,
    primary
  );

  return {
    id: record.slug || record.id,
    seoSlug: record.slug,
    headline,
    summary,
    fullBody,
    paragraphs,
    category,
    impact: record.impact || "HIGH",
    source: record.source_name || "IFXTrades Research Desk",
    sourceUrl: record.source_url || undefined,
    imageUrl: image.imageUrl,
    imageAttribution: image.imageAttribution,
    attributionNote: image.imageAttribution,
    attributionUrl: image.attributionUrl,
    timestamp: record.published_at || new Date().toISOString(),
    relatedSymbols: Array.from(new Set([primary, ...(record.keywords || []).slice(0, 3)])),
    primarySymbol: primary,
    bias: record.bias || "NEUTRAL",
    faqs: record.faqs,
    wordCount: record.word_count,
    qualityScore: record.quality_score,
  };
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
        new Promise<WireItem[]>((resolve) => setTimeout(() => resolve([]), 2800)),
      ]);
      const [seoOutcome, wireOutcome, archiveOutcome, supabaseOutcome] = await Promise.allSettled([
        listPublishedSeoNewsArticles(100),
        wireFastRace,
        readWireArchiveItems({ limit: 180, offset: 0, category, query: searchQuery }),
        fetchSupabaseMacroItems(limit),
      ]);

      const seoRaw = seoOutcome.status === "fulfilled" ? seoOutcome.value : [];
      const wireRaw = wireOutcome.status === "fulfilled" ? wireOutcome.value : [];
      const archiveData =
        archiveOutcome.status === "fulfilled" ? archiveOutcome.value : { items: [], total: 0 };
      const supabaseItems = supabaseOutcome.status === "fulfilled" ? supabaseOutcome.value : [];

      const [seoItems, wireItems, archiveMapped] = await Promise.all([
        Promise.all(seoRaw.map((item) => mapSeoArticleToMacroNews(item))),
        Promise.all(wireRaw.map((item) => mapWireItemToMacroNews(item))),
        Promise.all(archiveData.items.map((item) => mapWireItemToMacroNews(item))),
      ]);

      // Attach SEO slug onto matching live/archived wire item if an expanded 1,400-2,200w brief exists
      const slugByWireId = new Map(
        seoRaw.filter((s) => s.source_wire_id).map((s) => [s.source_wire_id!, s.slug])
      );
      const linkSlug = (w: MacroNewsItem) => {
        const matchedSlug = slugByWireId.get(w.id);
        return matchedSlug ? { ...w, seoSlug: matchedSlug } : w;
      };

      const linkedWireItems = wireItems.map(linkSlug);
      const linkedArchiveItems = archiveMapped.map(linkSlug);

      // Merge SEO Desk Briefings, Supabase canonical articles, live wire, and multi-week Turso archive
      const combined = [...seoItems, ...supabaseItems, ...linkedWireItems, ...linkedArchiveItems];
      const deduplicated: MacroNewsItem[] = [];
      const seenHeadlines = new Set<string>();
      const seenUrls = new Set<string>();

      combined.sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );

      for (const item of combined) {
        const headlineKey = item.headline
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, " ")
          .trim()
          .slice(0, 72);
        const urlKey = (item.sourceUrl || "").trim().toLowerCase();

        if (!headlineKey || seenHeadlines.has(headlineKey)) continue;
        if (urlKey && seenUrls.has(urlKey)) continue;

        seenHeadlines.add(headlineKey);
        if (urlKey) seenUrls.add(urlKey);
        deduplicated.push(item);
      }

      let filtered = filterItemsByCategory(deduplicated, category);
      if (searchQuery) {
        filtered = filtered.filter((item) => {
          const hay = `${item.headline} ${item.summary} ${item.category} ${item.source} ${item.relatedSymbols.join(" ")}`.toLowerCase();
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
      const seenImageUrls = new Set<string>();
      const finalItems: MacroNewsItem[] = [];
      for (const item of sliced) {
        let finalImageUrl = item.imageUrl;
        let finalAttribution = item.imageAttribution;
        let finalAttributionUrl = item.attributionUrl;

        if (finalImageUrl && seenImageUrls.has(finalImageUrl)) {
          const replacement = await resolveTopicEditorialImage(
            item.category,
            item.headline,
            item.primarySymbol,
            item.source,
            seenImageUrls
          );
          finalImageUrl = replacement.imageUrl;
          finalAttribution = replacement.attribution;
          finalAttributionUrl = replacement.attributionUrl;
        }
        if (finalImageUrl) seenImageUrls.add(finalImageUrl);
        finalItems.push({
          ...item,
          imageUrl: finalImageUrl,
          imageAttribution: finalAttribution,
          attributionNote: finalAttribution,
          attributionUrl: finalAttributionUrl,
        });
      }

      res.setHeader("Cache-Control", "public, max-age=60, s-maxage=120");
      res.status(200).json({
        success: true,
        count: finalItems.length,
        category,
        status: finalItems.length > 0 ? "available" : "unavailable",
        sources: [...new Set(finalItems.map((item) => item.source))],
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
        sources: [],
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
      // 0. Check expanded 1,400–2,200w SEO News Desk Briefing first (slug, id, or source_wire_id)
      const seoArticle = await getSeoNewsArticleBySlugOrWireId(rawId).catch(() => null);
      if (seoArticle) {
        const mapped = await mapSeoArticleToMacroNews(seoArticle);
        res.setHeader("Cache-Control", "public, max-age=120, s-maxage=300");
        res.status(200).json({
          success: true,
          data: mapped,
          news: mapped,
          error: null,
          meta: { source: "seo_news_desk", word_count: seoArticle.word_count },
        });
        return;
      }

      // 1. Check live news wire cache / persistent archive next & expand thin stubs automatically
      const wireItem = await getWireItemById(rawId).catch(() => null);
      if (wireItem) {
        const enrichedRecord = await ensureRichBriefingForWireItem(wireItem).catch(() => null);
        const mapped = enrichedRecord
          ? await mapSeoArticleToMacroNews(enrichedRecord)
          : await mapWireItemToMacroNews(wireItem);
        res.setHeader("Cache-Control", "public, max-age=120, s-maxage=300");
        res.status(200).json({
          success: true,
          data: mapped,
          news: mapped,
          error: null,
          meta: { source: enrichedRecord ? "enriched_archive_desk" : "live_wire" },
        });
        return;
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
            publishers:publisher_id (
              name,
              attribution_text
            ),
            article_media (
              media_url,
              thumbnail_url,
              creator_attribution,
              license_type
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
        const mapped = await mapCanonicalRowToMacroNews(canonicalRows[0]);
        if (mapped) {
          let finalItem = mapped;
          if (!mapped.fullBody || mapped.fullBody.length < 650) {
            const syntheticWire: WireItem = {
              id: mapped.id,
              headline: mapped.headline,
              summary: mapped.summary,
              full_body: mapped.fullBody,
              paragraphs: mapped.paragraphs,
              category: mapped.category,
              currency_exposure: mapped.relatedSymbols,
              primary_symbol: mapped.primarySymbol,
              impact: mapped.impact,
              source_name: mapped.source,
              source_url: mapped.sourceUrl || "",
              image_url: mapped.imageUrl,
              image_attribution: mapped.imageAttribution || "",
              published_at: mapped.timestamp,
            };
            const enriched = await ensureRichBriefingForWireItem(syntheticWire).catch(() => null);
            if (enriched) {
              finalItem = await mapSeoArticleToMacroNews(enriched);
            }
          }
          res.setHeader("Cache-Control", "public, max-age=120, s-maxage=300");
          res.status(200).json({
            success: true,
            data: finalItem,
            news: finalItem,
            error: null,
            meta: { source: "canonical_articles_enriched" },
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
        const mapped = await mapLegacyRowToMacroNews(legacyRow);
        if (mapped) {
          let finalItem = mapped;
          if (!mapped.fullBody || mapped.fullBody.length < 650) {
            const syntheticWire: WireItem = {
              id: mapped.id,
              headline: mapped.headline,
              summary: mapped.summary,
              full_body: mapped.fullBody,
              paragraphs: mapped.paragraphs,
              category: mapped.category,
              currency_exposure: mapped.relatedSymbols,
              primary_symbol: mapped.primarySymbol,
              impact: mapped.impact,
              source_name: mapped.source,
              source_url: mapped.sourceUrl || "",
              image_url: mapped.imageUrl,
              image_attribution: mapped.imageAttribution || "",
              published_at: mapped.timestamp,
            };
            const enriched = await ensureRichBriefingForWireItem(syntheticWire).catch(() => null);
            if (enriched) {
              finalItem = await mapSeoArticleToMacroNews(enriched);
            }
          }
          res.setHeader("Cache-Control", "public, max-age=120, s-maxage=300");
          res.status(200).json({
            success: true,
            data: finalItem,
            news: finalItem,
            error: null,
            meta: { source: "macro_news_enriched" },
          });
          return;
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
