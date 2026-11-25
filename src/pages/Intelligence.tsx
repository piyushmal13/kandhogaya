import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import {
  Activity,
  ArrowRight,
  Calendar,
  Clock,
  Filter,
  Flame,
  Newspaper,
  RefreshCw,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Minus,
  Zap,
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { InteractiveSymbolChart } from "../components/charts/InteractiveSymbolChart";
import { ExplainWithAiButton } from "../components/intelligence/AiEventExplainerModal";
import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";

const DEFAULT_FALLBACK_IMAGE = "/generated/blogs/fomc-liquidity-gold-execution-mechanics.webp";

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
}

interface MarketBoardQuote {
  symbol: string;
  label: string;
  price: number | null;
  changePct: number | null;
  status: string;
  chartSymbol: string;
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

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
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

function normalizeImageUrl(raw: string | undefined, category: NewsCategory): string {
  if (raw && (raw.startsWith("http://") || raw.startsWith("https://") || raw.startsWith("/"))) {
    return raw;
  }
  if (category === "gold" || category === "central_banks") {
    return "/generated/blogs/fomc-liquidity-gold-execution-mechanics.webp";
  }
  if (category === "majors") {
    return "/generated/blogs/raw-ecn-spreads-vs-market-maker-books.webp";
  }
  if (category === "indices") {
    return "/generated/blogs/prop-firm-drawdown-mathematics.webp";
  }
  return DEFAULT_FALLBACK_IMAGE;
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

  return {
    id: readString(raw, ["id", "external_id"], `brief-${index}`),
    headline,
    summary,
    fullBody: fullBody || undefined,
    paragraphs: paragraphs.length > 0 ? paragraphs : undefined,
    category,
    impact,
    source: readString(raw, ["source", "source_name", "publisher"], "IFXTrades Market Desk"),
    sourceUrl: readString(raw, ["sourceUrl", "source_url", "url"]) || undefined,
    imageUrl: normalizeImageUrl(rawImage, category),
    imageAttribution: readString(raw, ["imageAttribution", "image_attribution", "photoCredit"]) || undefined,
    timestamp: readString(raw, ["timestamp", "published_at", "created_at"], new Date().toISOString()),
    relatedSymbols,
    primarySymbol,
    bias,
  };
}

function parseMarketBoardPayload(payload: unknown): MarketBoardQuote[] {
  const list = Array.isArray(payload)
    ? payload
    : isRecord(payload) && Array.isArray(payload.data)
    ? payload.data
    : isRecord(payload) && Array.isArray(payload.quotes)
    ? payload.quotes
    : isRecord(payload) && Array.isArray(payload.board)
    ? payload.board
    : isRecord(payload) && Array.isArray(payload.items)
    ? payload.items
    : [];

  const quotes: MarketBoardQuote[] = [];
  for (const item of list) {
    if (!isRecord(item)) continue;
    const symbol = readString(item, ["symbol", "pair", "ticker"]);
    if (!symbol) continue;
    const label = readString(item, ["label", "displayName", "name"], symbol);
    const price = toFiniteNumber(item.price ?? item.last ?? item.close ?? item.bid);
    const changePct = toFiniteNumber(item.change_24h_pct ?? item.changePct ?? item.change_pct ?? item.change24h);
    const status = readString(item, ["status"], price !== null ? "live" : "unavailable");
    quotes.push({
      symbol,
      label,
      price,
      changePct,
      status,
      chartSymbol: toChartSymbol(symbol),
    });
  }
  return quotes;
}

function formatQuotePrice(symbol: string, price: number | null): string {
  if (price === null) return "—";
  const upper = symbol.toUpperCase();
  if (upper.includes("JPY")) return price.toFixed(2);
  if (upper.includes("XAU") || upper.includes("BTC") || upper.includes("S&P") || upper.includes("SPX") || upper.includes("SP500")) {
    return price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  return price.toFixed(4);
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

export const Intelligence: React.FC = () => {
  const [news, setNews] = useState<MacroNewsArticle[]>([]);
  const [activeFilter, setActiveFilter] = useState<CategoryFilter>("all");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [feedStatus, setFeedStatus] = useState<"loading" | "available" | "unavailable">("loading");
  const [lastUpdated, setLastUpdated] = useState<string>("Checking feed");

  const [marketQuotes, setMarketQuotes] = useState<MarketBoardQuote[]>([]);
  const [boardLoading, setBoardLoading] = useState<boolean>(true);
  const [selectedChartSymbol, setSelectedChartSymbol] = useState<string>("XAUUSD");

  const [upcomingEvents, setUpcomingEvents] = useState<UpcomingCalendarRelease[]>([]);

  const fetchMarketBoard = useCallback(async () => {
    setBoardLoading(true);
    try {
      let parsed: MarketBoardQuote[] = [];
      const res = await fetch("/api/intelligence/market-board", { headers: { Accept: "application/json" } });
      if (res.ok) {
        const json: unknown = await res.json();
        parsed = parseMarketBoardPayload(json);
      }
      if (parsed.length === 0) {
        const fallbackRes = await fetch("/api/intelligence/market", { headers: { Accept: "application/json" } });
        if (fallbackRes.ok) {
          const fallbackJson: unknown = await fallbackRes.json();
          parsed = parseMarketBoardPayload(fallbackJson);
        }
      }
      setMarketQuotes(parsed.slice(0, 8));
    } catch {
      setMarketQuotes([]);
    } finally {
      setBoardLoading(false);
    }
  }, []);

  const fetchNews = useCallback(async (cat: CategoryFilter) => {
    setIsLoading(true);
    try {
      const param = cat === "all" ? "" : `?category=${encodeURIComponent(cat)}`;
      const res = await fetch(`/api/news${param}`, {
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
        .map((row, idx) => normalizeNewsItem(row, idx))
        .filter((item): item is MacroNewsArticle => item !== null);

      setNews(normalized);
      setFeedStatus(normalized.length > 0 ? "available" : "unavailable");
      setLastUpdated(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    } catch {
      setNews([]);
      setFeedStatus("unavailable");
      setLastUpdated("Feed unavailable");
    } finally {
      setIsLoading(false);
    }
  }, []);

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
    void fetchMarketBoard();
    void fetchCalendarPreview();
  }, [fetchMarketBoard, fetchCalendarPreview]);

  useEffect(() => {
    void fetchNews(activeFilter);
  }, [activeFilter, fetchNews]);

  const filteredNews = useMemo(() => {
    if (activeFilter === "all") return news;
    if (activeFilter === "high_impact") return news.filter((item) => item.impact === "HIGH");
    return news.filter((item) => item.category === activeFilter);
  }, [news, activeFilter]);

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

      <div className="min-h-screen bg-[#06080D] pt-20 pb-20 text-[#F8FAFC]">
        {/* Top Live Multi-Asset Strip */}
        <div className="border-y border-white/10 bg-[#0D121D]/90 backdrop-blur-md">
          <div className="mx-auto max-w-7xl px-4 py-2.5 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between gap-4 overflow-x-auto scrollbar-none">
              <div className="flex shrink-0 items-center gap-2 pr-2">
                <span className="h-2 w-2 rounded-full bg-[#10B981] animate-pulse" />
                <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#D4AF37]">
                  Live Market Board
                </span>
              </div>

              {boardLoading && marketQuotes.length === 0 ? (
                <div className="flex items-center gap-4">
                  {["q1", "q2", "q3", "q4", "q5"].map((key) => (
                    <div key={key} className="h-7 w-32 animate-pulse rounded-lg bg-white/5" />
                  ))}
                </div>
              ) : marketQuotes.length > 0 ? (
                <div className="flex items-center gap-2.5">
                  {marketQuotes.map((quote) => {
                    const isPositive = quote.changePct !== null && quote.changePct >= 0;
                    const isSelected = selectedChartSymbol === quote.chartSymbol;
                    return (
                      <button
                        key={quote.symbol}
                        type="button"
                        onClick={() => setSelectedChartSymbol(quote.chartSymbol)}
                        className={`flex shrink-0 items-center gap-2.5 rounded-lg border px-3 py-1.5 text-left transition ${
                          isSelected
                            ? "border-[#D4AF37]/50 bg-[#D4AF37]/10"
                            : "border-white/10 bg-[#06080D]/60 hover:border-white/20"
                        }`}
                      >
                        <span className="font-mono text-[11px] font-bold text-[#F8FAFC]">{quote.label}</span>
                        <span className="font-mono text-xs font-semibold tabular-nums text-[#CBD5E1]">
                          {formatQuotePrice(quote.symbol, quote.price)}
                        </span>
                        {quote.changePct !== null && (
                          <span
                            className={`font-mono text-[10px] font-bold tabular-nums ${
                              isPositive ? "text-[#10B981]" : "text-rose-400"
                            }`}
                          >
                            {isPositive ? "+" : ""}
                            {quote.changePct.toFixed(2)}%
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <span className="font-mono text-[11px] text-slate-400">
                  Live multi-asset quotes reconnect automatically when market feeds update.
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Editorial Desk Masthead */}
        <section className="border-b border-white/10 bg-[radial-gradient(ellipse_at_top,rgba(212,175,55,0.06),transparent_65%)] pt-8 pb-6">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-[#D4AF37]">
                    <Newspaper className="h-3 w-3" /> IFXTrades Market Desk · Est. 2018
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                      feedStatus === "available"
                        ? "border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]"
                        : feedStatus === "loading"
                        ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                        : "border-white/10 bg-white/5 text-[#CBD5E1]"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        feedStatus === "available"
                          ? "bg-[#10B981]"
                          : feedStatus === "loading"
                          ? "bg-amber-400 animate-pulse"
                          : "bg-slate-400"
                      }`}
                    />
                    {feedStatus === "loading"
                      ? "Syncing Desk Wire"
                      : feedStatus === "available"
                      ? `${filteredNews.length} Briefings Ready`
                      : "Awaiting Fresh Wire"}
                  </span>
                </div>

                <h1 className="text-3xl font-bold tracking-tight text-[#F8FAFC] sm:text-4xl">
                  Global Macro Intelligence &amp; Market Wire
                </h1>
                <p className="max-w-2xl text-sm leading-relaxed text-[#CBD5E1]">
                  Source-attributed macro briefings, central bank rate sensitivity notes, and cross-asset price telemetry reviewed by the IFXTrades Market Desk.
                </p>
              </div>

              <div className="flex items-center gap-3 self-start rounded-xl border border-white/10 bg-[#0D121D] px-4 py-2.5 md:self-auto">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                    Desk Sync
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-xs font-semibold tabular-nums text-[#38BDF8]">
                    <Activity className="h-3.5 w-3.5" /> {lastUpdated}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void fetchNews(activeFilter);
                    void fetchMarketBoard();
                  }}
                  disabled={isLoading}
                  aria-label="Refresh market intelligence wire"
                  className="rounded-lg border border-white/10 bg-white/5 p-2 text-[#CBD5E1] transition hover:border-[#D4AF37]/40 hover:text-[#F8FAFC]"
                >
                  <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin text-[#D4AF37]" : ""}`} />
                </button>
              </div>
            </div>

            {/* Category Filter Strip */}
            <div className="mt-6 flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              <span className="mr-1 inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <Filter className="h-3.5 w-3.5" /> Desk:
              </span>
              {CATEGORY_TABS.map((tab) => {
                const isActive = activeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveFilter(tab.id)}
                    className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                      isActive
                        ? "bg-[#D4AF37] font-bold text-[#06080D] shadow-sm shadow-[#D4AF37]/20"
                        : "border border-white/10 bg-[#0D121D] text-[#CBD5E1] hover:border-[#D4AF37]/30 hover:text-[#F8FAFC]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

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
                <motion.article
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className="group overflow-hidden rounded-2xl border border-[#D4AF37]/25 bg-[#0D121D] shadow-xl transition hover:border-[#D4AF37]/50"
                >
                  <Link
                    to={`/intelligence/${encodeURIComponent(leadStory.id)}`}
                    state={{ article: leadStory }}
                    className="block"
                  >
                    <div className="relative aspect-video w-full overflow-hidden bg-[#06080D]">
                      <img
                        src={leadStory.imageUrl}
                        alt={leadStory.headline}
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.02]"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          const target = e.currentTarget;
                          target.onerror = null;
                          target.src = DEFAULT_FALLBACK_IMAGE;
                        }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0D121D] via-[#0D121D]/30 to-transparent" />
                      <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-[#D4AF37] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#06080D]">
                          Lead Briefing
                        </span>
                        {renderImpactBadge(leadStory.impact)}
                      </div>
                      {leadStory.imageAttribution && (
                        <span className="absolute right-3 bottom-2 rounded bg-black/60 px-2 py-0.5 text-[10px] text-slate-500 opacity-80 backdrop-blur-sm">
                          {leadStory.imageAttribution}
                        </span>
                      )}
                    </div>
                  </Link>

                  <div className="p-6 sm:p-7">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2.5 text-xs">
                        <span className="font-semibold text-[#D4AF37]">IFXTrades Market Desk</span>
                        <span className="text-slate-600">·</span>
                        <span className="font-mono text-[11px] uppercase tracking-wider text-[#38BDF8]">
                          {leadStory.category.replace("_", " ")}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-400">
                          <Clock className="h-3 w-3" /> {formatRelativeOrDate(leadStory.timestamp)}
                        </span>
                      </div>
                      {renderBiasBadge(leadStory.bias)}
                    </div>

                    <Link
                      to={`/intelligence/${encodeURIComponent(leadStory.id)}`}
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
                          to={`/intelligence/${encodeURIComponent(leadStory.id)}`}
                          state={{ article: leadStory }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#06080D] transition hover:bg-[#e6c86e]"
                        >
                          Read Briefing <ArrowRight className="h-3.5 w-3.5" />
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
                          label="Explain With AI Desk"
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
                        <span className="text-[10px] text-slate-500">Source: {leadStory.source}</span>
                      </div>
                    </div>
                  </div>
                </motion.article>
              ) : null}

              {/* News Stream */}
              {streamItems.length > 0 && (
                <div className="space-y-4">
                  {streamItems.map((item, idx) => (
                    <React.Fragment key={item.id}>
                      <motion.article
                        initial={{ opacity: 0, y: 12 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.15 }}
                        transition={{ duration: 0.25 }}
                        className="group overflow-hidden rounded-2xl border border-white/10 bg-[#0D121D] p-4 transition hover:border-[#D4AF37]/35 sm:p-5"
                      >
                        <div className="flex flex-col gap-5 sm:flex-row">
                          <Link
                            to={`/intelligence/${encodeURIComponent(item.id)}`}
                            state={{ article: item }}
                            className="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl bg-[#06080D] sm:w-56"
                          >
                            <img
                              src={item.imageUrl}
                              alt={item.headline}
                              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                const target = e.currentTarget;
                                target.onerror = null;
                                target.src = DEFAULT_FALLBACK_IMAGE;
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
                                to={`/intelligence/${encodeURIComponent(item.id)}`}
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
                                  to={`/intelligence/${encodeURIComponent(item.id)}`}
                                  state={{ article: item }}
                                  className="inline-flex items-center gap-1 text-xs font-bold text-[#D4AF37] hover:underline"
                                >
                                  Read Briefing <ArrowRight className="h-3.5 w-3.5" />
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
                                  label="Explain With AI Desk"
                                  size="xs"
                                />
                              </div>

                              <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                                <span>IFXTrades Market Desk</span>
                                {item.source && item.source !== "IFXTrades Market Desk" && (
                                  <span>· Ref: {item.source}</span>
                                )}
                                {item.imageAttribution && <span>· Photo: {item.imageAttribution}</span>}
                              </div>
                            </div>
                          </div>
                        </div>
                      </motion.article>

                      {(idx === 2 || idx === 7) && (
                        <BrokerSponsorSlot placement="news_feed_inline" category={activeFilter} />
                      )}
                    </React.Fragment>
                  ))}
                </div>
              )}

              {!isLoading && filteredNews.length === 0 && (
                <div className="rounded-2xl border border-white/10 bg-[#0D121D] px-6 py-16 text-center">
                  <Newspaper className="mx-auto mb-3 h-8 w-8 text-slate-500" />
                  <h2 className="text-base font-bold text-[#F8FAFC]">No briefings in this desk filter yet</h2>
                  <p className="mt-1.5 text-sm text-[#CBD5E1]">
                    Switch to All Coverage or refresh the wire to view the latest market desk releases.
                  </p>
                  {activeFilter !== "all" && (
                    <button
                      type="button"
                      onClick={() => setActiveFilter("all")}
                      className="mt-4 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 py-2 text-xs font-bold text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-[#06080D]"
                    >
                      Show All Coverage
                    </button>
                  )}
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
                    Full Calendar →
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
                            <span>Fcst: {ev.forecast || "—"}</span>
                            <span className="text-slate-400">Prev: {ev.previous || "—"}</span>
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
                            label="Explain"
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

              {/* Sidebar CRM Sponsor Rail */}
              <BrokerSponsorSlot placement="news_sidebar_rail" />

              {/* Interactive Quick Chart */}
              <InteractiveSymbolChart
                key={selectedChartSymbol}
                defaultSymbol={selectedChartSymbol}
                compact
                height={240}
              />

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
