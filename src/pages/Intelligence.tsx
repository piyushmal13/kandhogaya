import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Archive,
  ArrowRight,
  Calendar,
  Clock,
  Filter,
  Flame,
  Newspaper,
  Search,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Minus,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { PageHero } from "../components/institutional/PageHero";
import { ExplainWithAiButton } from "../components/intelligence/AiEventExplainerModal";
import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";
import { proxyNewsImage, getCategoryCoverImage } from "../utils/newsImageProxy";
import { getAttribution } from "../lib/attribution";
import { getAllMdxBlogs } from "../lib/content/mdxEngine";

function buildNewsOgFallback(
  _headline: string,
  category: string,
  _symbol = "MACRO",
  _source = "IFXTrades Desk"
): string {
  return getCategoryCoverImage(category, _headline);
}

export type NewsCategory = | "gold" | "majors" | "indices" | "commodities" | "crypto" | "central_banks" | "macro" | "regulation";

export type CategoryFilter = | "all" | "majors" | "gold" | "indices" | "commodities" | "crypto" | "central_banks" | "high_impact";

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
  _primarySymbol: string,
  _source: string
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
  const primarySymbol = readString(raw, ["primarySymbol", "primary_symbol"]) || toChartSymbol(relatedSymbols[0] || (category === "gold" ? "XAUUSD" : "EURUSD"));

  const faqsRaw = Array.isArray(raw.faqs)
    ? raw.faqs.filter(
        (f): f is { question: string; answer: string } =>
          isRecord(f) && typeof f.question === "string" && typeof f.answer === "string"
      )
    : undefined;
  const wordCount = typeof raw.wordCount === "number" ? raw.wordCount : typeof raw.word_count === "number" ? raw.word_count : undefined;
  const qualityScore = typeof raw.qualityScore === "number" ? raw.qualityScore : typeof raw.quality_score === "number" ? raw.quality_score : undefined;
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
    imageUrl: normalizeImageUrl(rawImage, category, headline, primarySymbol, sourceName),
    imageAttribution: readString(raw, ["imageAttribution", "image_attribution", "photoCredit"]) || undefined,
    timestamp: readString(raw, ["timestamp", "published_at", "created_at"], new Date().toISOString()),
    relatedSymbols,
    primarySymbol,
    bias,
    faqs: faqsRaw && faqsRaw.length > 0 ? faqsRaw : undefined,
    wordCount,
    qualityScore,
  };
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
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
  const [news, setNews] = useState<MacroNewsArticle[]>([]);
  const [squawkEnabled, setSquawkEnabled] = useState<boolean>(false);
  const lastAlertIdRef = React.useRef<string | null>(null);
  const sessionStatus = useMemo(() => getLiveGlobalSessionStatus(), []);
  const [activeFilter, setActiveFilter] = useState<CategoryFilter>("all");
  const [windowMode, setWindowMode] = useState<"all" | "latest" | "archive">("all");
  const [searchInput, setSearchInput] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [offset, setOffset] = useState<number>(0);
  const [hasMoreArchive, setHasMoreArchive] = useState<boolean>(false);
  const [archiveTotal, setArchiveTotal] = useState<number>(0);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [upcomingEvents, setUpcomingEvents] = useState<UpcomingCalendarRelease[]>([]);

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
      } else {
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
          .filter((item): item is MacroNewsArticle => item !== null);

        if (normalized.length === 0 && !append && cat === "all" && !q.trim()) {
          const mdxSeed = getAllMdxBlogs()
            .map((b, idx) =>
              normalizeNewsItem(
                {
                  id: b.slug,
                  headline: b.title,
                  summary: b.excerpt || b.subtitle || b.title,
                  category: b.category || "macro",
                  impact: "HIGH",
                  source: b.author || "IFXTrades Desk",
                  imageUrl: b.image_url,
                  timestamp: b.published_at || new Date().toISOString(),
                },
                idx
              )
            )
            .filter((item): item is MacroNewsArticle => item !== null);
          setNews(mdxSeed);
          setArchiveTotal(mdxSeed.length);
          setHasMoreArchive(false);
          return;
        }

        const metaObj = isRecord(json) && isRecord(json.meta) ? json.meta : {};
        setHasMoreArchive(Boolean(metaObj.hasMore));
        setArchiveTotal(typeof metaObj.total === "number" ? metaObj.total : normalized.length);
        setOffset(pageOffset + normalized.length);

        setNews((prev) => {
          if (!append) return normalized;
          const existingIds = new Set(prev.map((p) => p.id));
          return [...prev, ...normalized.filter((n) => !existingIds.has(n.id))];
        });
      } catch {
        if (!append) {
          const mdxSeed = getAllMdxBlogs()
            .map((b, idx) =>
              normalizeNewsItem(
                {
                  id: b.slug,
                  headline: b.title,
                  summary: b.excerpt || b.subtitle || b.title,
                  category: b.category || "macro",
                  impact: "HIGH",
                  source: b.author || "IFXTrades Desk",
                  imageUrl: b.image_url,
                  timestamp: b.published_at || new Date().toISOString(),
                },
                idx
              )
            )
            .filter((item): item is MacroNewsArticle => item !== null);
          setNews(mdxSeed);
          setArchiveTotal(mdxSeed.length);
        }
      } finally {
        setIsLoading(false);
        setLoadingMore(false);
      }
    },
    []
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
      const previewList = (prioritized.length > 0 ? prioritized : upcoming.length > 0 ? upcoming : normalized).slice(0, 5);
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

  const renderImpactBadge = (impact: MacroNewsArticle["impact"]) => {
    if (impact === "HIGH") {
      return (
        <span className="inline-flex items-center gap-1 rounded border border-rose-500/35 bg-rose-500/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-rose-300">
          <Flame className="h-3 w-3" /> High Impact
        </span>
      );
    }
    if (impact === "MEDIUM") {
      return (
        <span className="inline-flex items-center rounded border border-amber-500/35 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
          Medium
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#38BDF8]">
        Desk Brief
      </span>
    );
  };

  const renderBiasBadge = (bias: MacroNewsArticle["bias"]) => {
    if (bias === "BULLISH") {
      return (
        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#10B981]">
          <TrendingUp className="h-3.5 w-3.5" /> Bullish
        </span>
      );
    }
    if (bias === "BEARISH") {
      return (
        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-rose-400">
          <TrendingDown className="h-3.5 w-3.5" /> Bearish
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#CBD5E1]">
        <Minus className="h-3.5 w-3.5" /> Neutral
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

      <div className="min-h-screen bg-transparent pb-20 text-[#F8FAFC]">
        <PageHero
          eyebrow="Markets & Macro Desk"
          title="Market Intelligence"
          accentTitle="Desk"
          description="Real-time Gold (XAU/USD), FX, commodities & central bank research briefings with Desk Scenario Levels."
          bottomSlot={
            <div className="space-y-3">
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                <span className="mr-1 inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                  <Filter className="h-3.5 w-3.5" /> Desk:
                </span>
                {CATEGORY_TABS.map((tab) => {
                  const isActive = activeFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveFilter(tab.id)}
                      className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        isActive
                          ? "bg-[#D4AF37] font-bold text-[#06080D] shadow-sm shadow-[#D4AF37]/20"
                          : "border border-white/15 bg-[#0E1628] text-[#CBD5E1] hover:border-[#D4AF37]/40 hover:text-white"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2">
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
                        onClick={() => setWindowMode(w.id)}
                        className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 font-mono text-xs font-semibold transition cursor-pointer ${
                          activeWin
                            ? "border border-[#D4AF37] bg-[#D4AF37] text-[#06080D] font-bold shadow-sm"
                            : "border border-white/15 bg-[#0D121D] text-[#CBD5E1] hover:border-[#D4AF37]/50 hover:text-white"
                        }`}
                      >
                        <Archive className="h-3.5 w-3.5" /> {w.label}
                      </button>
                    );
                  })}
                  <span className="ml-1 font-mono text-[11px] text-[#94A3B8]">
                    {archiveTotal} indexed brief{archiveTotal === 1 ? "" : "s"}
                  </span>
                  <span
                    className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold ${
                      sessionStatus.highlight
                        ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                        : "border-white/15 bg-white/5 text-slate-300"
                    }`}
                  >
                    {sessionStatus.label}
                  </span>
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
                    className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-mono text-[10px] font-bold transition cursor-pointer ${
                      squawkEnabled
                        ? "border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#D4AF37]"
                        : "border-white/15 bg-[#0D121D] text-slate-300 hover:border-[#D4AF37]/40"
                    }`}
                    title="Audible alert chime when a new high-impact breaking wire headline arrives"
                  >
                    {squawkEnabled ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
                    Squawk {squawkEnabled ? "ON" : "OFF"}
                  </button>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setSearchQuery(searchInput.trim());
                  }}
                  className="flex items-center gap-2"
                >
                  <div className="relative flex-1 sm:w-64">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
                    <input
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Search archive: XAUUSD, FOMC, CPI..."
                      className="h-9 w-full rounded-lg border border-white/15 bg-[#0D121D] pr-3 pl-8 text-xs text-white placeholder:text-[#94A3B8] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-9 shrink-0 rounded-lg border border-[#D4AF37]/45 bg-[#D4AF37]/15 px-4 font-mono text-xs font-bold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#06080D] transition cursor-pointer"
                  >
                    Filter
                  </button>
                </form>
              </div>
            </div>
          }
        />

        {/* Main 2/3 News + 1/3 Investing.com Rail */}
        <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Left 2/3 Column */}
            <div className="space-y-6 lg:col-span-8">
              {/* Hero Lead Breaking Story */}
              {isLoading && !leadStory ? (
                <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0D121D] p-6">
                  <div className="aspect-video w-full animate-pulse rounded-xl bg-white/5" />
                  <div className="mt-5 h-7 w-3/4 animate-pulse rounded bg-white/5" />
                  <div className="mt-3 h-4 w-full animate-pulse rounded bg-white/5" />
                </div>
              ) : leadStory ? (
                <article
                  className="group overflow-hidden rounded-2xl border border-[#D4AF37]/30 bg-[#0E1628] shadow-xl transition hover:border-[#D4AF37]/55"
                >
                  <Link
                    to={`/intelligence/${encodeURIComponent(leadStory.seoSlug || leadStory.id)}`}
                    state={{ article: leadStory }}
                    className="block"
                  >
                    <div className="relative aspect-video w-full overflow-hidden bg-[#06080D]">
                      <img
                        src={leadStory.imageUrl}
                        alt={leadStory.headline}
                        loading="eager"
                        decoding="async"
                        fetchPriority="high"
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.02]"
                        
                        onError={(e) => {
                          const target = e.currentTarget;
                          target.onerror = null;
                          target.src = buildNewsOgFallback(
                            leadStory.headline,
                            leadStory.category,
                            leadStory.primarySymbol,
                            leadStory.source
                          );
                        }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0D121D] via-[#0D121D]/30 to-transparent" />
                      <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-[#D4AF37] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#06080D]">
                          Lead Briefing
                        </span>
                        {renderImpactBadge(leadStory.impact)}
                      </div>
                    </div>
                  </Link>

                  <div className="p-6 sm:p-7">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2.5 text-xs">
                        <span className="font-semibold text-[#D4AF37]">IFXTrades Market Desk</span>
                        <span className="text-slate-600"> | </span>
                        <span className="font-mono text-[11px] uppercase tracking-wider text-[#38BDF8]">
                          {leadStory.category.replace("_", " ")}
                        </span>
                        <span className="text-slate-600"> | </span>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-400">
                          <Clock className="h-3 w-3" /> {formatRelativeOrDate(leadStory.timestamp)}
                        </span>
                      </div>
                      {renderBiasBadge(leadStory.bias)}
                    </div>

                      <Link
                        to={`/intelligence/${encodeURIComponent(leadStory.seoSlug || leadStory.id)}`}
                        state={{ article: leadStory }}
                        className="block"
                      >
                        <h2 className="text-2xl font-bold leading-snug text-[#F8FAFC] transition group-hover:text-[#D4AF37] sm:text-3xl">
                          {leadStory.headline}
                        </h2>
                      </Link>

                      <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1] sm:text-base">
                        {leadStory.summary}
                      </p>

                      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/intelligence/${encodeURIComponent(leadStory.seoSlug || leadStory.id)}`}
                            state={{ article: leadStory }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#06080D] transition hover:bg-[#e6c86e]"
                          >
                            {leadStory.wordCount && leadStory.wordCount >= 900 ? "Read Full Research Brief" : "Read Briefing"} <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        <ExplainWithAiButton
                          title={leadStory.headline}
                          headline={leadStory.headline}
                          summary={leadStory.summary}
                          category={leadStory.category}
                          currency={leadStory.primarySymbol || leadStory.relatedSymbols[0] || "USD"}
                          impact={leadStory.impact}
                          publishedAt={leadStory.timestamp}
                          sourceName="IFXTrades Market Desk"
                          label="Desk Scenario Brief"
                          size="sm"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {leadStory.relatedSymbols.slice(0, 4).map((sym) => (
                          <span
                            key={sym}
                            className="rounded border border-white/10 bg-[#06080D] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#CBD5E1]"
                          >
                            {sym}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </article>
              ) : null}

              {/* News Stream (Open Editorial Rows) */}
              {streamItems.length > 0 && (
                <div className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
                  {streamItems.map((item, idx) => (
                    <React.Fragment key={item.id}>
                      <article
                        className="group py-6"
                      >
                        <div className="flex flex-col gap-5 sm:flex-row">
                          <Link
                            to={`/intelligence/${encodeURIComponent(item.seoSlug || item.id)}`}
                            state={{ article: item }}
                            className="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl bg-[#06080D] sm:w-56"
                          >
                            <img
                              src={item.imageUrl}
                              alt={item.headline}
                              loading="eager"
                              decoding="async"
                              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                              
                              onError={(e) => {
                                const target = e.currentTarget;
                                target.onerror = null;
                                target.src = buildNewsOgFallback(
                                  item.headline,
                                  item.category,
                                  item.primarySymbol,
                                  item.source
                                );
                              }}
                            />
                          </Link>

                          <div className="flex min-w-0 flex-1 flex-col justify-between">
                            <div>
                              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  {renderImpactBadge(item.impact)}
                                  <span className="rounded bg-white/5 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#38BDF8]">
                                    {item.category.replace("_", " ")}
                                  </span>
                                  <span className="font-mono text-[11px] text-slate-400">
                                    {formatRelativeOrDate(item.timestamp)}
                                  </span>
                                </div>
                                {renderBiasBadge(item.bias)}
                              </div>

                              <Link
                                to={`/intelligence/${encodeURIComponent(item.seoSlug || item.id)}`}
                                state={{ article: item }}
                                className="block"
                              >
                                <h3 className="text-lg font-bold leading-snug text-[#F8FAFC] transition group-hover:text-[#D4AF37]">
                                  {item.headline}
                                </h3>
                              </Link>

                              <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#CBD5E1]">
                                {item.summary}
                              </p>
                            </div>

                            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
                              <div className="flex flex-wrap items-center gap-2.5">
                                <Link
                                  to={`/intelligence/${encodeURIComponent(item.seoSlug || item.id)}`}
                                  state={{ article: item }}
                                  className="inline-flex items-center gap-1 text-xs font-bold text-[#D4AF37] hover:underline"
                                >
                                  {item.wordCount && item.wordCount >= 900 ? `Read Full Research Brief (${Math.max(4, Math.ceil(item.wordCount / 220))}m)` : "Read Briefing"} <ArrowRight className="h-3.5 w-3.5" />
                                </Link>
                                <ExplainWithAiButton
                                  title={item.headline}
                                  headline={item.headline}
                                  summary={item.summary}
                                  category={item.category}
                                  currency={item.primarySymbol || item.relatedSymbols[0] || "USD"}
                                  impact={item.impact}
                                  publishedAt={item.timestamp}
                                  sourceName="IFXTrades Market Desk"
                                  label="Scenario Brief"
                                  size="xs"
                                />
                              </div>

                              <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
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
                    className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/45 bg-[#121D34] px-6 py-2.5 font-mono text-xs font-bold text-[#F8FAFC] transition hover:border-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#06080D] disabled:opacity-50 cursor-pointer"
                  >
                    <Archive className="h-3.5 w-3.5 text-[#D4AF37]" />
                    {loadingMore ? "Loading Older Briefings..." : `Load Older Archived Briefings (${news.length} / ${archiveTotal})`}
                  </button>
                </div>
              )}

              {!isLoading && filteredNews.length === 0 && (
                <div className="rounded-2xl border border-[#D4AF37]/25 bg-[#0E1628] px-6 py-12 text-center space-y-4">
                  <Newspaper className="mx-auto h-8 w-8 text-[#D4AF37]" />
                  <h2 className="text-base sm:text-lg font-bold text-[#F8FAFC]">No briefings match this desk filter right now</h2>
                  <p className="mx-auto max-w-lg text-sm text-[#CBD5E1]">
                    Switch to All Coverage or explore the live Economic Calendar and Research Archive while new institutional releases publish.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                    {activeFilter !== "all" && (
                      <button
                        type="button"
                        onClick={() => setActiveFilter("all")}
                        className="rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-5 py-2 text-xs font-bold text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-[#06080D] cursor-pointer"
                      >
                        Show All Coverage
                      </button>
                    )}
                    <Link
                      to="/calendar"
                      className="rounded-full bg-[#D4AF37] px-5 py-2 font-mono text-xs font-bold uppercase tracking-wider text-[#06080D] hover:bg-[#E8CC91]"
                    >
                      Economic Calendar
                    </Link>
                    <Link
                      to="/blog"
                      className="rounded-full border border-white/20 bg-[#06080D]/60 px-5 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-white hover:border-[#D4AF37]/50"
                    >
                      Research Archive
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Right 1/3 Investing.com Rail */}
            <aside className="space-y-6 lg:col-span-4">
              {/* Upcoming High-Impact Releases Preview */}
              <div className="rounded-2xl border border-white/10 bg-[#0D121D] p-5">
                <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-[#D4AF37]" />
                    <h2 className="text-sm font-bold uppercase tracking-wider text-[#F8FAFC]">
                      Upcoming Releases
                    </h2>
                  </div>
                  <Link to="/calendar" className="font-mono text-[11px] font-semibold text-[#D4AF37] hover:underline">
                    Full Calendar &rarr;
                  </Link>
                </div>

                {upcomingEvents.length > 0 ? (
                  <div className="divide-y divide-white/5">
                    {upcomingEvents.map((ev) => (
                      <div key={ev.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#F8FAFC]">
                              {ev.currency}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${
                                ev.impact === "high"
                                  ? "bg-rose-500/15 text-rose-300"
                                  : ev.impact === "medium"
                                  ? "bg-amber-500/15 text-amber-300"
                                  : "bg-sky-500/15 text-sky-300"
                              }`}
                            >
                              {ev.impact}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] tabular-nums text-slate-400">
                            {new Date(ev.scheduledAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </div>

                        <p className="text-xs font-semibold leading-snug text-[#F8FAFC]">{ev.title}</p>

                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-3 font-mono text-[10px] tabular-nums text-[#CBD5E1]">
                            <span>Fcst: {ev.forecast || " - "}</span>
                            <span className="text-slate-400">Prev: {ev.previous || " - "}</span>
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
                    ))}
                  </div>
                ) : (
                  <p className="text-xs leading-relaxed text-[#CBD5E1]">
                    Scheduled macro releases appear here when the economic calendar feed syncs.{" "}
                    <Link to="/calendar" className="text-[#D4AF37] hover:underline">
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
              <div className="rounded-2xl border border-white/10 bg-[#0D121D] p-5 space-y-3">
                <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
                  Research &amp; Briefings
                </div>
                <h3 className="text-base font-bold text-[#F8FAFC]">Deep Macro Studies</h3>
                <p className="text-xs leading-relaxed text-[#CBD5E1]">
                  Read full institutional research publications, central bank balance-sheet breakdowns, and drawdown frameworks.
                </p>
                <Link
                  to="/blog"
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#D4AF37] hover:underline"
                >
                  Open Research Hub <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {/* Strategy Risk Auditor Card */}
              <div className="rounded-2xl border border-[#38BDF8]/25 bg-gradient-to-br from-[#0D121D] to-[#081322] p-5">
                <span className="inline-flex items-center rounded border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#38BDF8]">
                  Free Risk Audit
                </span>
                <h3 className="mt-3 text-base font-bold text-[#F8FAFC]">Strategy Risk Auditor</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">
                  Audit MQL5 or Pine Script code for prop-firm drawdown compliance (&lt;4.5%), macro event pauses, and spread slippage protection.
                </p>
                <Link
                  to="/auditor"
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#38BDF8] px-4 py-2.5 text-xs font-bold text-[#06080D] transition hover:bg-[#F8FAFC]"
                >
                  <Zap className="h-3.5 w-3.5" /> Audit Strategy Free
                </Link>
              </div>

              {/* Source & Compliance Note */}
              <div className="rounded-2xl border border-white/10 bg-[#0D121D] p-5">
                <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[#10B981]">
                  <ShieldCheck className="h-4 w-4" /> Research &amp; Compliance Disclosure
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">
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
    <div className="fi-terminal-card rounded-2xl border border-[#D4AF37]/30 bg-[#0D121D] p-5 space-y-3">
      <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
        Daily Institutional Brief — Free
      </div>
      <h3 className="text-base font-bold text-[#F8FAFC]">Morning Macro &amp; Catalyst Alerts</h3>
      <p className="text-xs leading-relaxed text-[#CBD5E1]">
        Get pre-London XAUUSD, EURUSD &amp; central bank risk scenarios delivered to your inbox before market open.
      </p>
      {status === "done" ? (
        <div className="rounded-xl border border-[#10B981]/35 bg-[#10B981]/10 px-3 py-2.5 text-xs font-semibold text-[#10B981]">
          {message}
        </div>
      ) : (
        <form onSubmit={handleSubscribe} className="space-y-2.5">
          <select
            value={segment}
            onChange={(e) => setSegment(e.target.value)}
            aria-label="Briefing Focus"
            className="h-9 w-full rounded-lg border border-white/15 bg-[#06080D] px-3 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
          >
            <option value="FX & Gold Desk">FX &amp; Gold Desk</option>
            <option value="Algo & EA Engineering">Algo &amp; EA Engineering</option>
            <option value="Sponsored Live Webinars">Sponsored Live Webinars</option>
          </select>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@domain.com"
            className="h-9 w-full rounded-lg border border-white/15 bg-[#06080D] px-3 text-xs text-white placeholder:text-slate-400 focus:border-[#D4AF37] focus:outline-none"
          />
          <button
            type="submit"
            disabled={status === "submitting"}
            className="h-9 w-full rounded-xl bg-[#D4AF37] px-4 text-xs font-bold text-[#06080D] hover:bg-[#e6c86e] transition cursor-pointer disabled:opacity-60"
          >
            {status === "submitting" ? "Subscribing..." : "Subscribe Free"}
          </button>
          {status === "error" && message && (
            <p className="text-[11px] text-rose-400">{message}</p>
          )}
        </form>
      )}
    </div>
  );
}



