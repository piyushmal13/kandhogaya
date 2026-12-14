import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Archive,
  ArrowRight,
  Calendar,
  Clock,
  Filter,
  Flame,
  Minus,
  Newspaper,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { PageHero } from "../components/institutional/PageHero";
import { ExplainWithAiButton } from "../components/intelligence/AiEventExplainerModal";
import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";
import { AdBanner } from "../components/ui/AdBanner";
import { proxyNewsImage, getCategoryCoverImage, buildNewsImageSrcSet } from "../utils/newsImageProxy";
import { getAttribution } from "../lib/attribution";
import { getAllMdxBlogs } from "../lib/content/mdxEngine";
import { readFeedSwr, writeFeedSwr } from "../lib/liveFeedCache";

function buildNewsOgFallback(
  headline: string,
  category: string,
): string {
  return getCategoryCoverImage(category, headline);
}

export type NewsCategory =
  | "gold"
  | "majors"
  | "indices"
  | "commodities"
  | "crypto"
  | "central_banks"
  | "macro"
  | "regulation";

export type CategoryFilter =
  | "all"
  | "majors"
  | "gold"
  | "indices"
  | "commodities"
  | "crypto"
  | "central_banks"
  | "high_impact";

export interface MacroNewsArticle {
  id: string;
  seoSlug?: string;
  headline: string;
  summary: string;
  fullBody?: string;
  paragraphs?: string[];
  category: NewsCategory;
  impact: "HIGH" | "MEDIUM" | "LOW";
  source: string;
  sourceUrl?: string;
  imageUrl: string;
  imageAttribution?: string;
  timestamp: string;
  relatedSymbols: string[];
  primarySymbol?: string;
  bias: "BULLISH" | "BEARISH" | "NEUTRAL";
  faqs?: Array<{ question: string; answer: string }>;
  wordCount?: number;
  qualityScore?: number;
}

interface UpcomingCalendarRelease {
  id: string;
  title: string;
  currency: string;
  impact: "high" | "medium" | "low";
  scheduledAt: string;
  forecast: string | null;
  previous: string | null;
  actual: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(obj: Record<string, unknown>, keys: readonly string[], fallback = ""): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string" && val.trim().length > 0) return val.trim();
  }
  return fallback;
}

function readStringArray(obj: Record<string, unknown>, keys: readonly string[]): string[] {
  for (const key of keys) {
    const val = obj[key];
    if (Array.isArray(val)) {
      return val.filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0);
    }
  }
  return [];
}

function normalizeCategory(raw: string): NewsCategory {
  const lower = raw.toLowerCase();
  if (lower.includes("gold") || lower.includes("xau")) return "gold";
  if (lower.includes("indic") || lower.includes("spx") || lower.includes("nasdaq") || lower.includes("equit")) return "indices";
  if (lower.includes("commodit") || lower.includes("oil") || lower.includes("energy") || lower.includes("metal")) return "commodities";
  if (lower.includes("crypto") || lower.includes("btc") || lower.includes("digital")) return "crypto";
  if (lower.includes("central_bank") || lower.includes("central bank") || lower.includes("fed") || lower.includes("ecb") || lower.includes("boe")) {
    return "central_banks";
  }
  if (lower.includes("regulat")) return "regulation";
  if (lower.includes("major") || lower.includes("forex") || lower.includes("fx")) return "majors";
  return "macro";
}

function normalizeImageUrl(
  raw: string | undefined,
  category: NewsCategory,
  headline: string,
): string {
  if (
    raw &&
    (raw.startsWith("http://") || raw.startsWith("https://") || raw.startsWith("/"))
  ) {
    return proxyNewsImage(raw, category, headline);
  }
  return getCategoryCoverImage(category, headline);
}

function toChartSymbol(symbol: string): string {
  const clean = symbol.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (clean.includes("XAU") || clean.includes("GOLD")) return "XAUUSD";
  if (clean.includes("EURUSD")) return "EURUSD";
  if (clean.includes("GBPUSD")) return "GBPUSD";
  if (clean.includes("USDJPY")) return "USDJPY";
  if (clean.includes("BTC")) return "BTCUSD";
  if (clean.includes("SP500") || clean.includes("SPX") || clean.includes("US500")) return "SPX";
  return clean || "XAUUSD";
}

function normalizeNewsItem(raw: unknown, index: number): MacroNewsArticle | null {
  if (!isRecord(raw)) return null;
  const headline = readString(raw, ["headline", "title", "editorial_headline", "original_title"]);
  if (!headline) return null;

  const rawCategory = readString(raw, ["category"], "macro");
  const category = normalizeCategory(rawCategory);
  const rawImpact = readString(raw, ["impact", "impact_tier"], "MEDIUM").toUpperCase();
  const impact: MacroNewsArticle["impact"] =
    rawImpact === "HIGH" || rawImpact === "EXTREME"
      ? "HIGH"
      : rawImpact === "LOW"
      ? "LOW"
      : "MEDIUM";
  const rawBias = readString(raw, ["bias", "sentiment"], "NEUTRAL").toUpperCase();
  const bias: MacroNewsArticle["bias"] =
    rawBias === "BULLISH" || rawBias === "BEARISH" ? rawBias : "NEUTRAL";

  const relatedSymbols = readStringArray(raw, [
    "relatedSymbols",
    "related_symbols",
    "affected_pairs",
    "currencies",
    "instruments",
    "symbols",
  ]);
  const paragraphs = readStringArray(raw, ["paragraphs", "bodyParagraphs"]);
  const fullBody = readString(raw, ["fullBody", "full_body", "content", "body"]);
  const summary = readString(raw, ["summary", "description", "editorial_summary"], headline);
  const rawImage = readString(raw, ["imageUrl", "image_url", "thumbnailUrl", "thumbnail_url", "coverImage"]);
  const primarySymbol =
    readString(raw, ["primarySymbol", "primary_symbol"]) ||
    toChartSymbol(relatedSymbols[0] || (category === "gold" ? "XAUUSD" : "EURUSD"));

  const faqsRaw = Array.isArray(raw.faqs)
    ? raw.faqs.filter(
        (f): f is { question: string; answer: string } =>
          isRecord(f) && typeof f.question === "string" && typeof f.answer === "string"
      )
    : undefined;
  const wordCount =
    typeof raw.wordCount === "number"
      ? raw.wordCount
      : typeof raw.word_count === "number"
      ? raw.word_count
      : undefined;
  const qualityScore =
    typeof raw.qualityScore === "number"
      ? raw.qualityScore
      : typeof raw.quality_score === "number"
      ? raw.quality_score
      : undefined;
  const seoSlug = readString(raw, ["seoSlug", "seo_slug", "slug"]) || undefined;

  const sourceName = "IFXTrades Market Desk";
  return {
    id: readString(raw, ["id", "external_id"], `brief-${index}`),
    seoSlug,
    headline,
    summary,
    fullBody: fullBody || undefined,
    paragraphs: paragraphs.length > 0 ? paragraphs : undefined,
    category,
    impact,
    source: sourceName,
    sourceUrl: readString(raw, ["sourceUrl", "source_url", "url"]) || undefined,
    imageUrl: normalizeImageUrl(rawImage, category, headline),
    imageAttribution: readString(raw, ["imageAttribution", "image_attribution", "photoCredit"]) || undefined,
    timestamp: readString(raw, ["timestamp", "published_at", "created_at"], ""),
    relatedSymbols,
    primarySymbol,
    bias,
    faqs: faqsRaw && faqsRaw.length > 0 ? faqsRaw : undefined,
    wordCount,
    qualityScore,
  };
}

function buildFallbackDeskBriefings(): MacroNewsArticle[] {
  const mdxRows = getAllMdxBlogs().map((b, idx) => {
    const inferredCat = b.tags.some((t) => /xau|gold/i.test(t))
      ? "gold"
      : b.tags.some((t) => /fomc|fed|macro/i.test(t))
      ? "central_banks"
      : b.tags.some((t) => /ecn|spread|fx/i.test(t))
      ? "majors"
      : b.tags.some((t) => /btc|crypto/i.test(t))
      ? "crypto"
      : b.category || "macro";

    return normalizeNewsItem(
      {
        id: b.slug,
        seoSlug: b.slug,
        headline: b.title,
        summary: b.subtitle || b.excerpt || b.title,
        fullBody: b.body,
        category: inferredCat,
        impact: idx < 2 ? "HIGH" : "MEDIUM",
        source: "IFXTrades Market Desk",
        imageUrl: b.image_url,
        timestamp: b.published_at || new Date().toISOString(),
        relatedSymbols: b.tags.length > 0 ? b.tags : ["XAUUSD", "EURUSD"],
        bias: "NEUTRAL",
        wordCount: b.body ? b.body.split(/\s+/).length : 850,
      },
      idx
    );
  });

  const curatedDeskSeeds: Array<Record<string, unknown>> = [
    {
      id: "desk-xau-real-yields",
      headline: "Spot Gold (XAU/USD) Liquidity Regimes Around Real Yield Repricing",
      summary:
        "Institutional desk scenarios examining US 10Y TIPS real yields, London AM/PM fixing depth, and volatility-normalized stop sizing on XAU/USD.",
      category: "gold",
      impact: "HIGH",
      relatedSymbols: ["XAUUSD", "DXY", "US10Y"],
      primarySymbol: "XAUUSD",
      bias: "NEUTRAL",
      timestamp: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
      imageUrl: getCategoryCoverImage("gold", "desk-xau-real-yields"),
      wordCount: 920,
    },
    {
      id: "desk-g10-rate-path",
      headline: "G10 Central Bank Policy Divergence: FOMC, ECB & BoJ Rate Expectations",
      summary:
        "Mapping front-end OIS swap pricing against EUR/USD and USD/JPY cross-currency basis ahead of scheduled rate decisions.",
      category: "central_banks",
      impact: "HIGH",
      relatedSymbols: ["EURUSD", "USDJPY", "GBPUSD"],
      primarySymbol: "EURUSD",
      bias: "NEUTRAL",
      timestamp: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
      imageUrl: getCategoryCoverImage("central_banks", "desk-g10-rate-path"),
      wordCount: 980,
    },
    {
      id: "desk-indices-vol-regime",
      headline: "US Cash Open Index Liquidity & Volatility Clustering Across SPX & NAS100",
      summary:
        "Empirical breakdown of 15-minute opening range expansion, macro release sensitivity, and intraday drawdown guardrails for index futures.",
      category: "indices",
      impact: "MEDIUM",
      relatedSymbols: ["SPX", "NAS100", "VIX"],
      primarySymbol: "SPX",
      bias: "NEUTRAL",
      timestamp: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
      imageUrl: getCategoryCoverImage("indices", "desk-indices-vol-regime"),
      wordCount: 740,
    },
  ];

  const curatedNormalized = curatedDeskSeeds
    .map((seed, idx) => normalizeNewsItem(seed, 100 + idx))
    .filter((item): item is MacroNewsArticle => item !== null);

  const validMdx = mdxRows.filter((item): item is MacroNewsArticle => item !== null);
  const seen = new Set<string>();
  const combined: MacroNewsArticle[] = [];
  for (const item of [...curatedNormalized, ...validMdx]) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    combined.push(item);
  }
  return combined.sort((a, b) => {
    const ta = Date.parse(a.timestamp);
    const tb = Date.parse(b.timestamp);
    return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0);
  });
}

function formatRelativeOrDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recent update";
  const diffMins = Math.floor((Date.now() - date.getTime()) / 60000);
  if (diffMins >= 0 && diffMins < 60) return `${Math.max(1, diffMins)}m ago`;
  if (diffMins >= 60 && diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

const CATEGORY_TABS: ReadonlyArray<{ id: CategoryFilter; label: string }> = [
  { id: "all", label: "All Coverage" },
  { id: "majors", label: "FX Majors" },
  { id: "gold", label: "Gold (XAU)" },
  { id: "indices", label: "Indices" },
  { id: "commodities", label: "Commodities" },
  { id: "crypto", label: "Crypto" },
  { id: "central_banks", label: "Central Banks" },
  { id: "high_impact", label: "High Impact" },
];

function getLiveGlobalSessionStatus(): { label: string; highlight: boolean } {
  const utcHour = new Date().getUTCHours();
  if (utcHour >= 12 && utcHour < 16) {
    return { label: "LONDON-NY PEAK OVERLAP · HIGH LIQUIDITY", highlight: true };
  }
  if (utcHour >= 7 && utcHour < 16) {
    return { label: "LONDON SESSION OPEN", highlight: true };
  }
  if (utcHour >= 13 && utcHour < 21) {
    return { label: "NEW YORK SESSION OPEN", highlight: true };
  }
  if (utcHour >= 0 && utcHour < 9) {
    return { label: "TOKYO / APAC SESSION ACTIVE", highlight: false };
  }
  return { label: "SYDNEY / ROLLOVER WINDOW", highlight: false };
}

function playSquawkAlertTone() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [880, 1174.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.06, ctx.currentTime + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.12 + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.12);
      osc.stop(ctx.currentTime + i * 0.12 + 0.12);
    });
  } catch {
    // Browser autoplay guard
  }
}

export const Intelligence: React.FC = () => {
  const initialSwrNews = useMemo(() => {
    const cached = readFeedSwr<unknown[]>("news_top_16");
    if (!Array.isArray(cached) || cached.length === 0) return [];
    return cached
      .map((row, idx) => normalizeNewsItem(row, idx))
      .filter((item): item is MacroNewsArticle => item !== null);
  }, []);
  const [news, setNews] = useState<MacroNewsArticle[]>(initialSwrNews);
  const [squawkEnabled, setSquawkEnabled] = useState<boolean>(false);
  const lastAlertIdRef = useRef<string | null>(null);
  const sessionStatus = useMemo(() => getLiveGlobalSessionStatus(), []);
  const [activeFilter, setActiveFilter] = useState<CategoryFilter>("all");
  const [windowMode, setWindowMode] = useState<"all" | "latest" | "archive">("all");
  const [searchInput, setSearchInput] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [offset, setOffset] = useState<number>(0);
  const [hasMoreArchive, setHasMoreArchive] = useState<boolean>(false);
  const [archiveTotal, setArchiveTotal] = useState<number>(initialSwrNews.length);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(initialSwrNews.length === 0);
  const [usingFallbackArchive, setUsingFallbackArchive] = useState<boolean>(false);
  const [upcomingEvents, setUpcomingEvents] = useState<UpcomingCalendarRelease[]>([]);

  const fallbackBriefings = useMemo(() => buildFallbackDeskBriefings(), []);

  const resetAllFilters = useCallback(() => {
    setActiveFilter("all");
    setWindowMode("all");
    setSearchInput("");
    setSearchQuery("");
  }, []);

  const filterFallbackPool = useCallback(
    (cat: CategoryFilter, q: string) => {
      const queryLower = q.trim().toLowerCase();
      return fallbackBriefings.filter((item) => {
        if (cat === "high_impact" && item.impact !== "HIGH") return false;
        if (cat !== "all" && cat !== "high_impact" && item.category !== cat) return false;
        if (queryLower) {
          const hay = `${item.headline} ${item.summary} ${item.category} ${item.relatedSymbols.join(" ")}`.toLowerCase();
          return hay.includes(queryLower);
        }
        return true;
      });
    },
    [fallbackBriefings]
  );

  const fetchNews = useCallback(
    async (
      cat: CategoryFilter,
      win: "all" | "latest" | "archive",
      q: string,
      pageOffset = 0,
      append = false
    ) => {
      if (append) {
        setLoadingMore(true);
      } else if (news.length === 0) {
        setIsLoading(true);
      }
      try {
        const params = new URLSearchParams({
          limit: "16",
          offset: String(pageOffset),
          window: win,
        });
        if (cat !== "all") params.set("category", cat);
        if (q.trim()) params.set("q", q.trim());

        const res = await fetch(`/api/news?${params.toString()}`, {
          headers: { Accept: "application/json" },
        });
        if (!res.ok) throw new Error(`News endpoint returned ${res.status}`);
        const json: unknown = await res.json();
        const rows = isRecord(json)
          ? Array.isArray(json.news)
            ? json.news
            : Array.isArray(json.data)
            ? json.data
            : []
          : Array.isArray(json)
          ? json
          : [];

        const normalized = rows
          .map((row, idx) => normalizeNewsItem(row, pageOffset + idx))
          .filter((item): item is MacroNewsArticle => item !== null)
          .sort((a, b) => {
            const ta = Date.parse(a.timestamp);
            const tb = Date.parse(b.timestamp);
            return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0);
          });

        if (normalized.length === 0 && !append && cat === "all" && !q.trim()) {
          setNews(fallbackBriefings);
          setArchiveTotal(fallbackBriefings.length);
          setHasMoreArchive(false);
          setUsingFallbackArchive(true);
          return;
        }

        const metaObj = isRecord(json) && isRecord(json.meta) ? json.meta : {};
        setHasMoreArchive(Boolean(metaObj.hasMore));
        setArchiveTotal(typeof metaObj.total === "number" ? metaObj.total : normalized.length);
        setOffset(pageOffset + normalized.length);
        setUsingFallbackArchive(false);

        setNews((prev) => {
          if (!append) {
            if (cat === "all" && !q.trim() && win === "all" && rows.length > 0) {
              writeFeedSwr("news_top_16", rows);
            }
            return normalized;
          }
          const existingIds = new Set(prev.map((p) => p.id));
          return [...prev, ...normalized.filter((n) => !existingIds.has(n.id))];
        });
      } catch {
        if (!append) {
          const matchedFallback = filterFallbackPool(cat, q);
          setNews(matchedFallback);
          setArchiveTotal(matchedFallback.length);
          setHasMoreArchive(false);
          setUsingFallbackArchive(true);
        }
      } finally {
        setIsLoading(false);
        setLoadingMore(false);
      }
    },
    [fallbackBriefings, filterFallbackPool]
  );

  const fetchCalendarPreview = useCallback(async () => {
    try {
      const res = await fetch("/api/intelligence/calendar", { headers: { Accept: "application/json" } });
      if (!res.ok) return;
      const json: unknown = await res.json();
      const rows = Array.isArray(json)
        ? json
        : isRecord(json) && Array.isArray(json.data)
        ? json.data
        : [];

      const now = Date.now();
      const normalized: UpcomingCalendarRelease[] = [];
      for (let i = 0; i < rows.length; i += 1) {
        const item = rows[i];
        if (!isRecord(item)) continue;
        const title = readString(item, ["title", "event_name", "headline"]);
        const currency = readString(item, ["currency"], "USD");
        const scheduledAt = readString(item, ["scheduled_at", "scheduled_time"]);
        if (!title || !scheduledAt) continue;

        const impactRaw = readString(item, ["impact"], "medium").toLowerCase();
        const impact: UpcomingCalendarRelease["impact"] =
          impactRaw === "high" || impactRaw === "extreme"
            ? "high"
            : impactRaw === "low"
            ? "low"
            : "medium";

        normalized.push({
          id: readString(item, ["id"], `cal-preview-${i}`),
          title,
          currency,
          impact,
          scheduledAt,
          forecast: item.forecast !== null && item.forecast !== undefined ? String(item.forecast) : null,
          previous: item.previous !== null && item.previous !== undefined ? String(item.previous) : null,
          actual: item.actual !== null && item.actual !== undefined ? String(item.actual) : null,
        });
      }

      const upcoming = normalized
        .filter((ev) => {
          const ts = new Date(ev.scheduledAt).getTime();
          return !Number.isNaN(ts) && ts >= now - 2 * 3600 * 1000;
        })
        .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());

      const prioritized = upcoming.filter((ev) => ev.impact === "high");
      const previewList = (
        prioritized.length > 0 ? prioritized : upcoming.length > 0 ? upcoming : normalized
      ).slice(0, 5);
      setUpcomingEvents(previewList);
    } catch {
      setUpcomingEvents([]);
    }
  }, []);

  useEffect(() => {
    void fetchCalendarPreview();
  }, [fetchCalendarPreview]);

  useEffect(() => {
    setOffset(0);
    void fetchNews(activeFilter, windowMode, searchQuery, 0, false);
  }, [activeFilter, windowMode, searchQuery, fetchNews]);

  useEffect(() => {
    const topHigh = news.find((item) => item.impact === "HIGH");
    if (lastAlertIdRef.current === null) {
      if (news.length > 0) {
        lastAlertIdRef.current = topHigh?.id ?? "__initialized__";
      }
      return;
    }
    if (topHigh && topHigh.id !== lastAlertIdRef.current) {
      lastAlertIdRef.current = topHigh.id;
      if (squawkEnabled) {
        playSquawkAlertTone();
      }
    }
  }, [news, squawkEnabled]);

  useEffect(() => {
    if (!squawkEnabled) return;
    const interval = window.setInterval(() => {
      void fetchNews(activeFilter, windowMode, searchQuery, 0, false);
    }, 45_000);
    return () => window.clearInterval(interval);
  }, [squawkEnabled, activeFilter, windowMode, searchQuery, fetchNews]);

  const filteredNews = news;
  const leadStory = filteredNews[0] || null;
  const streamItems = filteredNews.length > 1 ? filteredNews.slice(1) : [];
  const activeTabLabel = CATEGORY_TABS.find((t) => t.id === activeFilter)?.label || "All Coverage";
  const hasNarrowFilter = activeFilter !== "all" || windowMode !== "all" || searchQuery.trim().length > 0;

  const renderImpactBadge = (impact: MacroNewsArticle["impact"]) => {
    if (impact === "HIGH") {
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-rose-500/50 bg-rose-600 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
          <Flame className="h-3 w-3" aria-hidden="true" /> High Impact
        </span>
      );
    }
    if (impact === "MEDIUM") {
      return (
        <span className="inline-flex items-center rounded-md border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]">
          Medium Impact
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded-md border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#38BDF8] [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-sky-700">
        Desk Brief
      </span>
    );
  };

  const renderBiasBadge = (bias: MacroNewsArticle["bias"]) => {
    if (bias === "BULLISH") {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700">
          <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" /> Bullish
        </span>
      );
    }
    if (bias === "BEARISH") {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-400 [[data-theme=pearl]_&]:text-rose-700">
          <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" /> Bearish
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
        <Minus className="h-3.5 w-3.5 text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600" aria-hidden="true" /> Neutral
      </span>
    );
  };

  return (
    <>
      <PageMeta
        title="Market Intelligence Wire & Live Asset Desk | IFXTrades"
        description="Real-time market news briefings, central bank policy breakdowns, economic release previews, and interactive multi-asset charts curated by the IFXTrades Market Desk."
        path="/intelligence"
        keywords={[
          "institutional macro intelligence",
          "forex news wire",
          "XAUUSD market analysis",
          "central bank interest rates",
          "economic calendar briefings",
        ]}
      />

      <div className="min-h-screen bg-[#05070B] pb-20 text-[#F8FAFC] selection:bg-[#D4AF37]/30 selection:text-[#F8FAFC] [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-900">
        <PageHero
          eyebrow="Markets & Macro Desk"
          title="Market Intelligence"
          accentTitle="Desk"
          description="Real-time Gold (XAU/USD), FX, commodities & central bank research briefings with Desk Scenario Levels."
          badge={
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-0.5 text-[11px] font-semibold ${
                sessionStatus.highlight
                  ? "border-[#10B981]/35 bg-[#10B981]/10 text-[#10B981] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-700"
                  : "border-white/[0.12] bg-[#0B101B] text-[#D1D5DB] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700"
              }`}
            >
              {sessionStatus.label}
            </span>
          }
          actions={
            <button
              type="button"
              onClick={() => {
                const next = !squawkEnabled;
                setSquawkEnabled(next);
                if (next) {
                  playSquawkAlertTone();
                  if (news[0]?.id) lastAlertIdRef.current = news[0].id;
                }
              }}
              aria-pressed={squawkEnabled}
              className={`inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] ${
                squawkEnabled
                  ? "border-[#D4AF37] bg-[#D4AF37] text-[#05070B] hover:bg-[#E6C25A]"
                  : "border-white/[0.14] bg-[#0B101B] text-[#D1D5DB] hover:border-[#D4AF37]/60 hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:border-[#9A6F0C] [[data-theme=pearl]_&]:hover:text-slate-900"
              }`}
              title="Audible alert chime when a new high-impact breaking wire headline arrives"
            >
              {squawkEnabled ? (
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Squawk {squawkEnabled ? "ON" : "OFF"}</span>
            </button>
          }
          bottomSlot={
            <div className="no-scrollbar flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0" role="group" aria-label="Asset Coverage Filter">
              <span className="mr-1 inline-flex shrink-0 items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                <Filter className="h-3.5 w-3.5 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
                Desk:
              </span>
              {CATEGORY_TABS.map((tab) => {
                const isActive = activeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setActiveFilter(tab.id)}
                    className={`inline-flex min-h-[36px] shrink-0 cursor-pointer items-center rounded-full px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] ${
                      isActive
                        ? "border border-[#D4AF37] bg-[#D4AF37] font-bold text-[#05070B] hover:bg-[#E6C25A]"
                        : "border border-white/[0.10] bg-[#0B101B] text-[#D1D5DB] hover:border-[#D4AF37]/60 hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:border-[#9A6F0C] [[data-theme=pearl]_&]:hover:text-slate-900"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          }
        />

        {/* Search & Window Control Strip */}
        <div className="border-b border-white/[0.08] bg-[#05070B]/95 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-[#F5F7FB]">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
            <div className="no-scrollbar flex min-w-0 flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
              {([
                { id: "all", label: "All Saved News" },
                { id: "latest", label: "Latest (12h)" },
                { id: "archive", label: "Historical Archive" },
              ] as const).map((w) => {
                const activeWin = windowMode === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    aria-pressed={activeWin}
                    onClick={() => setWindowMode(w.id)}
                    className={`inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] ${
                      activeWin
                        ? "border border-[#D4AF37] bg-[#D4AF37] font-bold text-[#05070B] hover:bg-[#E6C25A]"
                        : "border border-white/[0.12] bg-[#0B101B] text-[#D1D5DB] hover:border-[#D4AF37]/60 hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:border-[#9A6F0C] [[data-theme=pearl]_&]:hover:text-slate-900"
                    }`}
                  >
                    <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{w.label}</span>
                  </button>
                );
              })}

              <span className="ml-1 shrink-0 whitespace-nowrap font-mono text-xs text-[#9CA3AF] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
                {archiveTotal} indexed brief{archiveTotal === 1 ? "" : "s"}
              </span>

              {usingFallbackArchive && (
                <button
                  type="button"
                  onClick={() => void fetchNews(activeFilter, windowMode, searchQuery, 0, false)}
                  className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-lg border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-3 text-[11px] font-semibold text-[#38BDF8] transition-colors hover:border-[#38BDF8]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-sky-700"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  <span>Desk Archive · Retry Live</span>
                </button>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSearchQuery(searchInput.trim());
              }}
              className="flex w-full items-center gap-2 lg:w-auto"
            >
              <div className="relative flex-1 sm:w-72">
                <label htmlFor="intel-archive-search" className="sr-only">
                  Search market briefings
                </label>
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-500"
                  aria-hidden="true"
                />
                <input
                  id="intel-archive-search"
                  type="text"
                  value={searchInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSearchInput(val);
                    if (val === "" && searchQuery !== "") {
                      setSearchQuery("");
                    }
                  }}
                  placeholder="Search XAUUSD, FOMC, CPI, EURUSD..."
                  className="min-h-[40px] w-full rounded-xl border border-white/[0.12] bg-[#0B101B] pr-8 pl-9 text-xs text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput("");
                      setSearchQuery("");
                    }}
                    aria-label="Clear search query"
                    className="absolute top-1/2 right-2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-[#9CA3AF] transition-colors hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-slate-600 [[data-theme=pearl]_&]:hover:text-slate-900"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                className="min-h-[40px] shrink-0 cursor-pointer rounded-xl border border-[#D4AF37] bg-[#D4AF37] px-4 text-xs font-bold uppercase tracking-wider text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
              >
                Filter
              </button>
              {hasNarrowFilter && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  title="Reset all filters"
                  className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-white/[0.12] bg-[#0B101B] px-3 text-xs font-semibold text-[#D1D5DB] transition-colors hover:border-[#D4AF37]/60 hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:border-[#9A6F0C] [[data-theme=pearl]_&]:hover:text-slate-900"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Reset</span>
                </button>
              )}
            </form>
          </div>
        </div>

        {/* Main 2/3 News + 1/3 Macro Rail */}
        <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Left 2/3 Column */}
            <div className="space-y-6 lg:col-span-8">
              {/* Loading Skeleton State */}
              {isLoading && !leadStory ? (
                <div className="space-y-6" aria-busy="true" aria-label="Loading market briefings">
                  <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                    <div className="skeleton aspect-video w-full rounded-xl" />
                    <div className="skeleton mt-5 h-7 w-3/4 rounded-lg" />
                    <div className="skeleton mt-3 h-4 w-full rounded" />
                    <div className="skeleton mt-2 h-4 w-2/3 rounded" />
                  </div>
                  {[1, 2, 3].map((rowKey) => (
                    <div
                      key={rowKey}
                      className="flex flex-col gap-5 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-5 sm:flex-row [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white"
                    >
                      <div className="skeleton aspect-[16/10] w-full shrink-0 self-stretch rounded-xl sm:aspect-auto sm:min-h-[164px] sm:w-56 md:w-64" />
                      <div className="flex-1 space-y-3">
                        <div className="skeleton h-4 w-1/3 rounded" />
                        <div className="skeleton h-6 w-5/6 rounded" />
                        <div className="skeleton h-4 w-full rounded" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : leadStory ? (
                <article className="group scroll-mt-40 overflow-hidden rounded-2xl border border-[#D4AF37]/30 bg-[#0B101B] transition-colors hover:border-[#D4AF37]/55 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:hover:border-[#9A6F0C]/60">
                  <Link
                    to={`/intelligence/${encodeURIComponent(leadStory.seoSlug || leadStory.id)}`}
                    state={{ article: leadStory }}
                    className="block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
                  >
                    <div className="relative aspect-video w-full overflow-hidden bg-slate-900 sm:max-h-[420px] [[data-theme=pearl]_&]:bg-slate-200">
                      <img
                        src={leadStory.imageUrl}
                        srcSet={buildNewsImageSrcSet(leadStory.imageUrl)}
                        sizes="(max-width: 1024px) 100vw, 760px"
                        alt={leadStory.headline}
                        width={1200}
                        height={675}
                        loading="eager"
                        decoding="async"
                        fetchPriority="high"
                        className="absolute inset-0 block h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                        onError={(e) => {
                          const target = e.currentTarget;
                          target.onerror = null;
                          target.src = buildNewsOgFallback(leadStory.headline, leadStory.category);
                        }}
                      />
                    </div>
                  </Link>

                  <div className="p-6 sm:p-8">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-[#D4AF37] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#05070B]">
                        Lead Briefing
                      </span>
                      {renderImpactBadge(leadStory.impact)}
                    </div>
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                          IFXTrades Market Desk
                        </span>
                        <span className="text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600" aria-hidden="true">·</span>
                        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#38BDF8] [[data-theme=pearl]_&]:text-sky-700">
                          {(leadStory.category || "macro").replace(/_/g, " ")}
                        </span>
                        <span className="text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600" aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#9CA3AF] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
                          <Clock className="h-3 w-3 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
                          {formatRelativeOrDate(leadStory.timestamp)}
                        </span>
                      </div>
                      {renderBiasBadge(leadStory.bias)}
                    </div>

                    <Link
                      to={`/intelligence/${encodeURIComponent(leadStory.seoSlug || leadStory.id)}`}
                      state={{ article: leadStory }}
                      className="block rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
                    >
                      <h2 className="text-balance text-2xl font-extrabold leading-[1.2] tracking-tight text-[#F8FAFC] transition-colors group-hover:text-[#D4AF37] sm:text-3xl [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:group-hover:text-[#7C5806]">
                        {leadStory.headline}
                      </h2>
                    </Link>

                    <p className="mt-3 max-w-[68ch] text-sm leading-[1.7] text-[#D1D5DB] sm:text-base [[data-theme=pearl]_&]:text-slate-700">
                      {leadStory.summary}
                    </p>

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] pt-5 [[data-theme=pearl]_&]:border-slate-200">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/intelligence/${encodeURIComponent(leadStory.seoSlug || leadStory.id)}`}
                          state={{ article: leadStory }}
                          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
                        >
                          <span>
                            {leadStory.wordCount && leadStory.wordCount >= 900
                              ? "Read Full Research Brief"
                              : "Read Briefing"}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                        <ExplainWithAiButton
                          title={leadStory.headline}
                          headline={leadStory.headline}
                          summary={leadStory.summary}
                          category={leadStory.category}
                          currency={leadStory.primarySymbol || (Array.isArray(leadStory.relatedSymbols) ? leadStory.relatedSymbols[0] : undefined) || "USD"}
                          impact={leadStory.impact}
                          publishedAt={leadStory.timestamp}
                          sourceName="IFXTrades Market Desk"
                          label="Desk Scenario Brief"
                          size="sm"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {(Array.isArray(leadStory.relatedSymbols) ? leadStory.relatedSymbols : []).slice(0, 4).map((sym) => (
                          <span
                            key={sym}
                            className="rounded-md border border-white/[0.08] bg-[#05070B] px-2 py-1 font-mono text-[11px] font-semibold text-[#D1D5DB] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-700"
                          >
                            {sym}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </article>
              ) : null}

              {/* CRM-Managed Market Intelligence Banner */}
              <AdBanner placement="intelligence" randomize={true} />

              {/* News Stream (Clean Institutional Editorial Rows) */}
              {streamItems.length > 0 && (
                <div className="space-y-4">
                  {streamItems.map((item, idx) => (
                    <React.Fragment key={item.id}>
                      <article className="group rounded-2xl border border-white/[0.08] bg-[#0B101B] p-4 transition-colors hover:border-[#D4AF37]/35 sm:p-5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:hover:border-[#9A6F0C]/50">
                        <div className="flex flex-col gap-5 sm:flex-row">
                          <Link
                            to={`/intelligence/${encodeURIComponent(item.seoSlug || item.id)}`}
                            state={{ article: item }}
                            className="relative block aspect-[16/10] w-full shrink-0 self-stretch overflow-hidden rounded-xl border border-white/[0.08] bg-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] sm:aspect-auto sm:min-h-[164px] sm:w-56 md:w-64 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-200"
                          >
                            <img
                              src={item.imageUrl}
                              srcSet={buildNewsImageSrcSet(item.imageUrl)}
                              sizes="(max-width: 640px) 100vw, (max-width: 768px) 224px, 256px"
                              alt={item.headline}
                              width={640}
                              height={360}
                              loading={idx < 12 ? "eager" : "lazy"}
                              decoding="async"
                              className="absolute inset-0 block h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                              onError={(e) => {
                                const target = e.currentTarget;
                                target.onerror = null;
                                target.src = buildNewsOgFallback(item.headline, item.category);
                              }}
                            />
                          </Link>

                          <div className="flex min-w-0 flex-1 flex-col justify-between">
                            <div>
                              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  {renderImpactBadge(item.impact)}
                                  <span className="rounded-md border border-white/[0.08] bg-[#05070B] px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#38BDF8] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-sky-700">
                                    {(item.category || "macro").replace(/_/g, " ")}
                                  </span>
                                  <span className="font-mono text-[11px] text-[#9CA3AF] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
                                    {formatRelativeOrDate(item.timestamp)}
                                  </span>
                                </div>
                                {renderBiasBadge(item.bias)}
                              </div>

                              <Link
                                to={`/intelligence/${encodeURIComponent(item.seoSlug || item.id)}`}
                                state={{ article: item }}
                                className="block rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
                              >
                                <h3 className="text-lg font-bold leading-[1.3] text-[#F8FAFC] transition-colors group-hover:text-[#D4AF37] [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:group-hover:text-[#7C5806]">
                                  {item.headline}
                                </h3>
                              </Link>

                              <p className="mt-2 line-clamp-3 text-sm leading-[1.65] text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                                {item.summary}
                              </p>
                            </div>

                            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-3 [[data-theme=pearl]_&]:border-slate-200">
                              <div className="flex flex-wrap items-center gap-2">
                                <Link
                                  to={`/intelligence/${encodeURIComponent(item.seoSlug || item.id)}`}
                                  state={{ article: item }}
                                  className="inline-flex min-h-[32px] items-center gap-1 rounded-md px-1 text-xs font-bold text-[#D4AF37] transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]"
                                >
                                  <span>
                                    {item.wordCount && item.wordCount >= 900
                                      ? `Read Full Brief (${Math.max(4, Math.ceil(item.wordCount / 220))}m)`
                                      : "Read Briefing"}
                                  </span>
                                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                                </Link>
                                <ExplainWithAiButton
                                  title={item.headline}
                                  headline={item.headline}
                                  summary={item.summary}
                                  category={item.category}
                                  currency={item.primarySymbol || (Array.isArray(item.relatedSymbols) ? item.relatedSymbols[0] : undefined) || "USD"}
                                  impact={item.impact}
                                  publishedAt={item.timestamp}
                                  sourceName="IFXTrades Market Desk"
                                  label="Scenario Brief"
                                  size="xs"
                                />
                              </div>

                              <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                                <span>IFXTrades Market Desk</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </article>

                      {(idx === 2 || idx === 7) && (
                        <BrokerSponsorSlot placement="news_feed_inline" category={activeFilter} />
                      )}
                    </React.Fragment>
                  ))}
                </div>
              )}

              {hasMoreArchive && (
                <div className="flex justify-center pt-4">
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() => void fetchNews(activeFilter, windowMode, searchQuery, offset, true)}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-[#D4AF37]/55 bg-[#0B101B] px-6 py-2 font-mono text-xs font-bold text-[#F8FAFC] tabular-nums transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] disabled:opacity-50 [[data-theme=pearl]_&]:border-[#9A6F0C]/50 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:hover:border-[#9A6F0C] [[data-theme=pearl]_&]:hover:text-[#7C5806]"
                  >
                    <Archive className="h-3.5 w-3.5 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
                    <span>
                      {loadingMore
                        ? "Loading Older Briefings..."
                        : `Load Older Archived Briefings (${news.length} / ${archiveTotal})`}
                    </span>
                  </button>
                </div>
              )}

              {/* Narrow Query / Empty Filter State + Instant Fallback Briefing Showcase */}
              {!isLoading && filteredNews.length === 0 && (
                <div className="space-y-6">
                  <div className="space-y-4 rounded-2xl border border-[#D4AF37]/30 bg-[#0B101B] px-6 py-10 text-center [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                    <Newspaper className="mx-auto h-8 w-8 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
                    <div className="space-y-2">
                      <h2 className="text-lg font-bold text-[#F8FAFC] sm:text-xl [[data-theme=pearl]_&]:text-slate-900">
                        No live wire items match{" "}
                        <span className="text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                          {searchQuery ? `“${searchQuery}”` : activeTabLabel}
                        </span>
                      </h2>
                      <p className="mx-auto max-w-lg text-sm leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                        Reset filters for full institutional coverage, or explore our evergreen desk research briefings directly below while new live wire headlines publish.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={resetAllFilters}
                        className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2 text-xs font-bold uppercase tracking-wider text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Show All Coverage</span>
                      </button>
                      <Link
                        to="/calendar"
                        className="inline-flex min-h-[42px] items-center rounded-xl border border-white/[0.14] bg-[#05070B] px-5 py-2 text-xs font-semibold uppercase tracking-wider text-[#F8FAFC] transition-colors hover:border-[#D4AF37]/60 hover:text-[#D4AF37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:hover:border-[#9A6F0C] [[data-theme=pearl]_&]:hover:text-[#7C5806]"
                      >
                        Economic Calendar
                      </Link>
                      <Link
                        to="/blog"
                        className="inline-flex min-h-[42px] items-center rounded-xl border border-white/[0.14] bg-[#05070B] px-5 py-2 text-xs font-semibold uppercase tracking-wider text-[#F8FAFC] transition-colors hover:border-[#D4AF37]/60 hover:text-[#D4AF37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:hover:border-[#9A6F0C] [[data-theme=pearl]_&]:hover:text-[#7C5806]"
                      >
                        Research Archive
                      </Link>
                    </div>
                  </div>

                  {/* Instant Fallback Briefing Showcase */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                        Featured Institutional Desk Briefings
                      </h3>
                      <span className="text-xs text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Always Available</span>
                    </div>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {fallbackBriefings.slice(0, 4).map((fb) => (
                        <article
                          key={fb.id}
                          className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B101B] transition-colors hover:border-[#D4AF37]/40 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:hover:border-[#9A6F0C]/50"
                        >
                          <Link
                            to={`/intelligence/${encodeURIComponent(fb.seoSlug || fb.id)}`}
                            state={{ article: fb }}
                            className="block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
                          >
                            <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-900 [[data-theme=pearl]_&]:bg-slate-200">
                              <img
                                src={fb.imageUrl}
                                alt={fb.headline}
                                width={640}
                                height={360}
                                loading="eager"
                                decoding="async"
                                className="absolute inset-0 block h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                onError={(e) => {
                                  const target = e.currentTarget;
                                  target.onerror = null;
                                  target.src = buildNewsOgFallback(fb.headline, fb.category);
                                }}
                              />
                            </div>
                          </Link>
                          <div className="flex flex-1 flex-col justify-between space-y-3 p-4">
                            <div className="space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="rounded bg-[#05070B] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#38BDF8] [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-sky-700">
                                  {(fb.category || "macro").replace(/_/g, " ")}
                                </span>
                                {renderImpactBadge(fb.impact)}
                              </div>
                              <Link
                                to={`/intelligence/${encodeURIComponent(fb.seoSlug || fb.id)}`}
                                state={{ article: fb }}
                                className="block rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
                              >
                                <h4 className="text-sm font-bold leading-snug text-[#F8FAFC] transition-colors group-hover:text-[#D4AF37] [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:group-hover:text-[#7C5806]">
                                  {fb.headline}
                                </h4>
                              </Link>
                              <p className="line-clamp-2 text-xs leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
                                {fb.summary}
                              </p>
                            </div>
                            <Link
                              to={`/intelligence/${encodeURIComponent(fb.seoSlug || fb.id)}`}
                              state={{ article: fb }}
                              className="inline-flex items-center gap-1 rounded-md px-1 text-xs font-bold text-[#D4AF37] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]"
                            >
                              <span>Open Desk Briefing</span>
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right 1/3 Macro Rail */}
            <aside className="space-y-6 lg:col-span-4">
              {/* Upcoming High-Impact Releases Preview */}
              <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                <div className="mb-4 flex items-center justify-between border-b border-white/[0.08] pb-3 [[data-theme=pearl]_&]:border-slate-200">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
                    <h2 className="text-sm font-bold uppercase tracking-wider text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                      Upcoming Releases
                    </h2>
                  </div>
                  <Link
                    to="/calendar"
                    className="rounded px-1 text-xs font-semibold text-[#D4AF37] transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]"
                  >
                    Full Calendar &rarr;
                  </Link>
                </div>

                {upcomingEvents.length > 0 ? (
                  <div className="divide-y divide-white/[0.08] [[data-theme=pearl]_&]:divide-slate-200">
                    {upcomingEvents.map((ev) => {
                      const schedDate = new Date(ev.scheduledAt);
                      const timeText = Number.isNaN(schedDate.getTime())
                        ? "Scheduled"
                        : schedDate.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
                      return (
                        <div key={ev.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="rounded border border-white/[0.08] bg-[#05070B] px-2 py-0.5 font-mono text-[10px] font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900">
                                {ev.currency}
                              </span>
                              <span
                                className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                                  ev.impact === "high"
                                    ? "bg-rose-600 text-white"
                                    : ev.impact === "medium"
                                    ? "bg-[#D4AF37]/15 text-[#D4AF37] [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]"
                                    : "bg-[#38BDF8]/15 text-[#38BDF8] [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-sky-700"
                                }`}
                              >
                                {ev.impact}
                              </span>
                            </div>
                            <span className="font-mono text-[11px] text-[#9CA3AF] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
                              {timeText}
                            </span>
                          </div>

                          <p className="text-xs font-semibold leading-snug text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">{ev.title}</p>

                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-3 font-mono text-[11px] text-[#D1D5DB] tabular-nums [[data-theme=pearl]_&]:text-slate-700">
                              <span>Fcst: {ev.forecast || " - "}</span>
                              <span className="text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Prev: {ev.previous || " - "}</span>
                            </div>
                            <ExplainWithAiButton
                              title={ev.title}
                              eventName={ev.title}
                              currency={ev.currency}
                              impact={ev.impact}
                              forecast={ev.forecast}
                              previous={ev.previous}
                              actual={ev.actual}
                              scheduledTime={ev.scheduledAt}
                              label="Scenario Brief"
                              size="xs"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                    Scheduled macro releases appear here when the economic calendar feed syncs.{" "}
                    <Link
                      to="/calendar"
                      className="font-semibold text-[#D4AF37] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]"
                    >
                      Open economic calendar
                    </Link>
                    .
                  </p>
                )}
              </div>

              {/* Daily Morning Brief & Catalyst Capture Card */}
              <IntelligenceNewsletterCard />

              {/* Sidebar CRM Sponsor Rail */}
              <BrokerSponsorSlot placement="news_sidebar_rail" />

              {/* Research & Quantitative Playbooks Link Card */}
              <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                  Research &amp; Briefings
                </div>
                <h3 className="text-base font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">Deep Macro Studies</h3>
                <p className="text-xs leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  Read full institutional research publications, central bank balance-sheet breakdowns, and drawdown frameworks.
                </p>
                <Link
                  to="/blog"
                  className="inline-flex items-center gap-2 rounded-md px-1 text-xs font-semibold text-[#D4AF37] transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]"
                >
                  <span>Open Research Hub</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              {/* Strategy Risk Auditor Card */}
              <div className="rounded-2xl border border-[#38BDF8]/30 bg-[#0B101B] p-5 [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-white">
                <span className="inline-flex items-center rounded-md border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#38BDF8] [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-sky-700">
                  Free Risk Audit
                </span>
                <h3 className="mt-3 text-base font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">Strategy Risk Auditor</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  Audit MQL5 or Pine Script code for prop-firm drawdown compliance (&lt;4.5%), macro event pauses, and spread slippage protection.
                </p>
                <Link
                  to="/auditor"
                  className="mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#38BDF8] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#05070B] transition-colors hover:bg-[#7DD3FC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
                >
                  <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Audit Strategy Free</span>
                </Link>
              </div>

              {/* Source & Compliance Note */}
              <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Research &amp; Compliance Disclosure</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.
                </p>
              </div>
            </aside>
          </div>
        </section>
      </div>
    </>
  );
};

export default Intelligence;

function IntelligenceNewsletterCard() {
  const [email, setEmail] = useState("");
  const [segment, setSegment] = useState("FX & Gold Desk");
  const [status, setStatus] = useState<"idle" | "submitting" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus("submitting");
    setMessage("");
    try {
      const res = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          segment,
          source_page: "/intelligence",
          attribution: getAttribution(),
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setStatus("done");
        setMessage("Confirmed. Daily brief & high-impact alerts enabled.");
        setEmail("");
      } else {
        setStatus("error");
        setMessage(json?.error || "Please enter a valid email address.");
      }
    } catch {
      setStatus("error");
      setMessage("Unable to subscribe right now.");
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[#D4AF37]/30 bg-[#0B101B] p-5 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-white">
      <div className="text-[11px] font-bold uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
        Daily Institutional Brief — Free
      </div>
      <h3 className="text-base font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
        Morning Macro &amp; Catalyst Alerts
      </h3>
      <p className="text-xs leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
        Get pre-London XAUUSD, EURUSD &amp; central bank risk scenarios delivered to your inbox before market open.
      </p>
      {status === "done" ? (
        <div
          role="status"
          className="rounded-xl border border-[#10B981]/35 bg-[#10B981]/10 px-3 py-2 text-xs font-semibold text-[#10B981] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800"
        >
          {message}
        </div>
      ) : (
        <form onSubmit={handleSubscribe} className="space-y-3">
          <select
            value={segment}
            onChange={(e) => setSegment(e.target.value)}
            aria-label="Briefing Focus"
            className="min-h-[40px] w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3 text-xs text-[#F8FAFC] [color-scheme:dark] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:[color-scheme:light]"
          >
            <option className="bg-[#0B101B] text-[#F8FAFC] [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900" value="FX & Gold Desk">
              FX &amp; Gold Desk
            </option>
            <option className="bg-[#0B101B] text-[#F8FAFC] [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900" value="Algo & EA Engineering">
              Algo &amp; EA Engineering
            </option>
            <option className="bg-[#0B101B] text-[#F8FAFC] [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900" value="Sponsored Live Webinars">
              Sponsored Live Webinars
            </option>
          </select>
          <input
            type="email"
            required
            aria-label="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@domain.com"
            className="min-h-[40px] w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3 text-xs text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
          />
          <button
            type="submit"
            disabled={status === "submitting"}
            className="min-h-[40px] w-full cursor-pointer rounded-xl bg-[#D4AF37] px-4 text-xs font-bold uppercase tracking-wider text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] disabled:opacity-60"
          >
            {status === "submitting" ? "Subscribing..." : "Subscribe Free"}
          </button>
          {status === "error" && message && (
            <p role="alert" className="text-xs text-rose-400 [[data-theme=pearl]_&]:text-rose-700">
              {message}
            </p>
          )}
        </form>
      )}
    </div>
  );
}



