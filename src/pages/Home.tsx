import React, { Suspense, lazy, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  MessageSquare,
  Radio,
  Video,
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { resolveApiUrl } from "../lib/installApiBase";
import { proxyNewsImage, getCategoryCoverImage, buildNewsImageSrcSet } from "../utils/newsImageProxy";
import { fetchPublicSiteConfigShared, fetchPublicWebinarsShared } from "../lib/siteConfigCache";
import { readFeedSwr, writeFeedSwr } from "../lib/liveFeedCache";
import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";
import { ProjectReviewIntake } from "../components/algo/ProjectReviewIntake";
import { TradebookHeroWidget } from "../components/home/TradebookHeroWidget";
import { InstitutionalSuiteBento } from "../components/home/InstitutionalSuiteBento";
import { IphoneShowcase3D } from "../components/home/IphoneShowcase3D";
import {
  organizationSchema,
  websiteSchema,
  siteNavigationSchema,
} from "../utils/structuredData";
import { getAllMdxBlogs } from "../lib/content/mdxEngine";
import { useProStatus } from "../hooks/useProStatus";
import { useLanguage } from "../contexts/LanguageContext";
import type { MacroNewsArticle, NewsCategory } from "./Intelligence";

const CompetitiveMatrix = lazy(() =>
  import("../components/home/v2/CompetitiveMatrix").then((m) => ({ default: m.CompetitiveMatrix }))
);
const HomeCoursesShowcase = lazy(() =>
  import("../components/home/HomeCoursesShowcase").then((m) => ({ default: m.HomeCoursesShowcase }))
);
const VerifiedTrustpilotReviews = lazy(() =>
  import("../components/home/VerifiedTrustpilotReviews").then((m) => ({ default: m.VerifiedTrustpilotReviews }))
);

interface UpcomingRelease {
  id: string;
  title?: string;
  event_name?: string;
  currency: string;
  impact: string;
  scheduled_at?: string;
  scheduled_time?: string;
}

function normalizeHomeNewsCategory(raw: string): NewsCategory {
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

function toHomeChartSymbol(symbol: string): string {
  const clean = symbol.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (clean.includes("XAU") || clean.includes("GOLD")) return "XAUUSD";
  if (clean.includes("EURUSD")) return "EURUSD";
  if (clean.includes("GBPUSD")) return "GBPUSD";
  if (clean.includes("USDJPY")) return "USDJPY";
  if (clean.includes("BTC")) return "BTCUSD";
  if (clean.includes("SP500") || clean.includes("SPX") || clean.includes("US500")) return "SPX";
  return clean || "XAUUSD";
}

function normalizeHomeNewsItem(raw: unknown, index: number): MacroNewsArticle | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const readStr = (keys: readonly string[], fallback = "") => {
    for (const k of keys) {
      const v = obj[k];
      if (typeof v === "string" && v.trim().length > 0) return v.trim();
    }
    return fallback;
  };
  const readArr = (keys: readonly string[]) => {
    for (const k of keys) {
      const v = obj[k];
      if (Array.isArray(v)) {
        return v.filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0);
      }
    }
    return [] as string[];
  };

  const headline = readStr(["headline", "title", "editorial_headline", "original_title"]);
  if (!headline) return null;

  const category = normalizeHomeNewsCategory(readStr(["category"], "macro"));
  const rawImpact = readStr(["impact", "impact_tier"], "MEDIUM").toUpperCase();
  const impact: MacroNewsArticle["impact"] =
    rawImpact === "HIGH" || rawImpact === "EXTREME"
      ? "HIGH"
      : rawImpact === "LOW"
      ? "LOW"
      : "MEDIUM";
  const rawBias = readStr(["bias", "sentiment"], "NEUTRAL").toUpperCase();
  const bias: MacroNewsArticle["bias"] =
    rawBias === "BULLISH" || rawBias === "BEARISH" ? rawBias : "NEUTRAL";

  const relatedSymbols = readArr([
    "relatedSymbols",
    "related_symbols",
    "affected_pairs",
    "currencies",
    "instruments",
    "symbols",
  ]);
  const paragraphs = readArr(["paragraphs", "bodyParagraphs"]);
  const fullBody = readStr(["fullBody", "full_body", "content", "body"]) || undefined;
  const summary = readStr(["summary", "description", "editorial_summary"], headline);
  const rawImg = readStr(["imageUrl", "image_url", "thumbnailUrl", "thumbnail_url", "coverImage"]);
  const imageUrl =
    rawImg && (rawImg.startsWith("http://") || rawImg.startsWith("https://") || rawImg.startsWith("/"))
      ? proxyNewsImage(rawImg, category, headline) || getCategoryCoverImage(category, headline)
      : getCategoryCoverImage(category, headline);
  const primarySymbol =
    readStr(["primarySymbol", "primary_symbol"]) ||
    toHomeChartSymbol(relatedSymbols[0] || (category === "gold" ? "XAUUSD" : "EURUSD"));
  const seoSlug = readStr(["seoSlug", "seo_slug", "slug"]) || undefined;
  const faqs = Array.isArray(obj.faqs)
    ? obj.faqs.filter(
        (f): f is { question: string; answer: string } =>
          typeof f === "object" &&
          f !== null &&
          typeof (f as Record<string, unknown>).question === "string" &&
          typeof (f as Record<string, unknown>).answer === "string"
      )
    : undefined;
  const wordCount =
    typeof obj.wordCount === "number"
      ? obj.wordCount
      : typeof obj.word_count === "number"
      ? obj.word_count
      : undefined;

  return {
    id: readStr(["id", "external_id"], `home-news-${index}`),
    seoSlug,
    headline,
    summary,
    fullBody,
    paragraphs: paragraphs.length > 0 ? paragraphs : undefined,
    category,
    impact,
    source: "IFXTrades Market Desk",
    sourceUrl: readStr(["sourceUrl", "source_url", "url"]) || undefined,
    imageUrl,
    imageAttribution: readStr(["imageAttribution", "image_attribution", "photoCredit"]) || undefined,
    timestamp: readStr(["timestamp", "published_at", "created_at"], new Date().toISOString()),
    relatedSymbols: relatedSymbols.length > 0 ? relatedSymbols : [primarySymbol],
    primarySymbol,
    bias,
    faqs: faqs && faqs.length > 0 ? faqs : undefined,
    wordCount,
  };
}

interface HomeWebinarItem {
  id: string;
  slug?: string;
  title: string;
  summary?: string;
  speaker_name?: string;
  sponsor_broker_name?: string;
  sponsor_brand_name?: string;
  status?: string;
  scheduled_at?: string;
  duration_mins?: number;
  featured_on_home?: boolean;
  show_countdown?: boolean;
  cover_image_url?: string | null;
  webinar_image_url?: string | null;
  banner_image_url?: string | null;
  sponsor_banner_url?: string | null;
  brand_logo_url?: string | null;
  sponsor_logos?: unknown;
  sponsor_logos_json?: unknown;
  sponsors?: unknown;
}

function resolveHomeWebinarMedia(url: string | null | undefined, fallback: string): string {
  const trimmed = typeof url === "string" ? url.trim() : "";
  if (!trimmed || /founder-expo|picsum\.photos|placeholder\.com/i.test(trimmed)) {
    return fallback;
  }
  if (trimmed.startsWith("data:image/")) return trimmed;
  if (trimmed.startsWith("/") || trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return resolveApiUrl(trimmed);
  }
  return fallback;
}

function extractHomeSponsorLogos(webinar: HomeWebinarItem): string[] {
  const seen = new Set<string>();
  const urls: string[] = [];
  const push = (rawUrl: unknown) => {
    if (typeof rawUrl !== "string") return;
    const trimmed = rawUrl.trim();
    if (
      !trimmed ||
      /founder-expo|picsum\.photos|placeholder\.com/i.test(trimmed) ||
      /\.(html?|php|aspx?|jsp)(\?|$|#)/i.test(trimmed)
    ) {
      return;
    }
    const resolved = trimmed.startsWith("/") ? resolveApiUrl(trimmed) : trimmed;
    if (!seen.has(resolved)) {
      seen.add(resolved);
      urls.push(resolved);
    }
  };
  for (const source of [webinar.sponsor_logos, webinar.sponsor_logos_json, webinar.sponsors]) {
    if (!Array.isArray(source)) continue;
    for (const entry of source) {
      if (typeof entry === "string") {
        push(entry);
      } else if (typeof entry === "object" && entry !== null) {
        const rec = entry as Record<string, unknown>;
        push(rec.logoUrl ?? rec.logo_url ?? rec.url ?? rec.src ?? rec.imageUrl);
      }
    }
  }
  push(webinar.brand_logo_url);
  push(webinar.sponsor_banner_url);
  push(webinar.banner_image_url);
  return urls.slice(0, 3);
}

interface HomeCmsConfig {
  hero_eyebrow: string;
  hero_title: string;
  hero_subtitle: string;
  primary_cta_label: string;
  primary_cta_url: string;
  secondary_cta_label: string;
  secondary_cta_url: string;
  show_webinar_spotlight: boolean;
  show_ai_briefings_block: boolean;
  show_calendar_block: boolean;
  show_pro_tradebook_block: boolean;
}

const DEFAULT_HOME_CMS: HomeCmsConfig = {
  hero_eyebrow: "Institutional Trading Desk & Macro Wire",
  hero_title: "Journal every trade, size risk safely, and stop losing accounts to tilt.",
  hero_subtitle:
    "Auto-sync MT4/MT5 executions into Tradebook Pro ($10 / 30 days), calculate exact lot size before entering, and follow live CPI, FOMC & Gold market intelligence in one clear workspace.",
  primary_cta_label: "Open Tradebook Pro",
  primary_cta_url: "/journal",
  secondary_cta_label: "Market Intelligence",
  secondary_cta_url: "/intelligence",
  show_webinar_spotlight: true,
  show_ai_briefings_block: true,
  show_calendar_block: true,
  show_pro_tradebook_block: true,
};

const TRADEBOOK_COMPARISON = [
  {
    tier: "Free Starter",
    price: "$0",
    cadence: "5 sandbox trades",
    highlight: false,
    features: [
      "Interactive 20-trade Sample Cockpit preview",
      "Up to 5 starter trades with basic KPIs & equity curve",
      "Pre-trade lot size & risk calculator across FX, Gold, Crypto & Stocks",
      "Fast responsive web workspace across desktop and phone",
    ],
    ctaLabel: "Open free sandbox",
    ctaTo: "/journal",
  },
  {
    tier: "Tradebook Pro Pass",
    price: "$10",
    cadence: "per 30 days · zero lock-in",
    highlight: true,
    features: [
      "Unlimited cloud logs + MT4/MT5 Investor Bridge & Gateway EA auto-sync",
      "Playbook matrices, Time-of-Day edge heatmaps & MAE/MFE stop optimizer",
      "Prop-firm drawdown guardrails (<4.5% DD), Monte Carlo & tilt circuit breakers",
      "30/month AI Quant Debriefs, verified share cards & 15m pre-news alerts",
    ],
    ctaLabel: "Get Pro Pass ($10/mo)",
    ctaTo: "/journal?upgrade=pro",
  },
];

const PAIR_CALCULATOR_LINKS = [
  { label: "Crypto Perps & Liq", to: "/calculators/crypto" },
  { label: "BTCUSD Risk Sizer", to: "/calculators/lot/btcusd" },
  { label: "ETHUSD Position Size", to: "/calculators/lot/ethusd" },
  { label: "XAUUSD Lot Size", to: "/calculators/lot/xauusd" },
  { label: "EURUSD Lot Size", to: "/calculators/lot/eurusd" },
  { label: "USDJPY Pip Calculator", to: "/calculators/lot/usdjpy" },
  { label: "USD News Calendar", to: "/calendar/usd" },
];

const CUSTOM_ALGO_STEPS = [
  { n: "01", title: "Send your rules", detail: "List entries, exits, lot sizing, and risk limits." },
  { n: "02", title: "Check edge cases", detail: "Confirm spread filters, session hours, and invalidation rules." },
  { n: "03", title: "Written quote", detail: "Approve the technical spec, timeline, and test criteria first." },
  { n: "04", title: "Source delivery", detail: "Get the compiled binary, commented source files, and setup notes." },
];

const DEFAULT_FALLBACK_COVER = getCategoryCoverImage("macro", "featured institutional webinar");

function formatCountdownParts(targetIso?: string) {
  if (!targetIso) return null;
  const targetMs = Date.parse(targetIso);
  if (Number.isNaN(targetMs)) return null;
  const diffMs = targetMs - Date.now();
  if (diffMs <= 0) return { days: "00", hours: "00", mins: "00", secs: "00", isLiveNow: true };
  const totalSec = Math.floor(diffMs / 1000);
  const days = String(Math.floor(totalSec / 86400)).padStart(2, "0");
  const hours = String(Math.floor((totalSec % 86400) / 3600)).padStart(2, "0");
  const mins = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
  const secs = String(totalSec % 60).padStart(2, "0");
  return { days, hours, mins, secs, isLiveNow: false };
}

const HOME_NEWS_CACHE_KEY = "ifx_home_news_cache_v2";
const HOME_NEWS_CACHE_TTL_MS = 20 * 60 * 1000;

function readCachedHomeNews(): MacroNewsArticle[] {
  const shared = readFeedSwr<unknown[]>("news_top_16");
  if (Array.isArray(shared) && shared.length > 0) {
    const mapped = shared
      .slice(0, 5)
      .map((row, idx) => normalizeHomeNewsItem(row, idx))
      .filter((item): item is MacroNewsArticle => item !== null);
    if (mapped.length > 0) return mapped;
  }
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(HOME_NEWS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { ts?: number; items?: MacroNewsArticle[] };
    if (
      typeof parsed?.ts === "number" &&
      Date.now() - parsed.ts <= HOME_NEWS_CACHE_TTL_MS &&
      Array.isArray(parsed.items) &&
      parsed.items.length > 0
    ) {
      return parsed.items;
    }
  } catch {
    // Ignore storage read errors
  }
  return [];
}

function writeCachedHomeNews(items: MacroNewsArticle[]): void {
  if (typeof window === "undefined" || items.length === 0) return;
  try {
    window.localStorage.setItem(
      HOME_NEWS_CACHE_KEY,
      JSON.stringify({ ts: Date.now(), items: items.slice(0, 5) })
    );
  } catch {
    // Ignore quota errors
  }
}

export const Home: React.FC = () => {
  const isProMember = useProStatus();
  const { language, t } = useLanguage();
  const [cms, setCms] = useState<HomeCmsConfig>(DEFAULT_HOME_CMS);
  const [calendarPreview, setCalendarPreview] = useState<UpcomingRelease[]>([]);
  const blogs = getAllMdxBlogs().slice(0, 5);
  const mdxFallbackNews: MacroNewsArticle[] = blogs
    .map((b, idx) =>
      normalizeHomeNewsItem(
        {
          id: b.slug,
          seoSlug: b.slug,
          headline: b.title,
          summary: b.excerpt || b.subtitle || b.title,
          fullBody: b.body,
          category: b.category || "macro",
          impact: "HIGH",
          source: b.author || "IFXTrades Desk",
          imageUrl: b.image_url,
          timestamp: b.published_at || new Date().toISOString(),
          relatedSymbols: b.tags.length > 0 ? b.tags : ["XAUUSD", "EURUSD"],
          bias: "NEUTRAL",
        },
        idx
      )
    )
    .filter((item): item is MacroNewsArticle => item !== null);
  const [newsPreview, setNewsPreview] = useState<MacroNewsArticle[]>(() => readCachedHomeNews());
  const [newsLoading, setNewsLoading] = useState<boolean>(() => readCachedHomeNews().length === 0);
  const [featuredWebinar, setFeaturedWebinar] = useState<HomeWebinarItem | null>(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    let active = true;

    void fetchPublicSiteConfigShared().then((cfg) => {
      if (active && cfg?.homepage) {
        setCms((prev) => ({ ...prev, ...cfg.homepage }));
      }
    });

    fetch("/api/intelligence/calendar")
      .then((res) => (res.ok ? res.json() : []))
      .then((rows) => {
        const list = Array.isArray(rows)
          ? rows
          : Array.isArray(rows?.data?.events)
            ? rows.data.events
            : Array.isArray(rows?.events)
              ? rows.events
              : Array.isArray(rows?.data)
                ? rows.data
                : [];
        if (active) setCalendarPreview(list.slice(0, 4));
      })
      .catch(() => { });

    fetch(resolveApiUrl("/api/news?limit=5"))
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        const rawItems = Array.isArray(json?.data)
          ? json.data
          : Array.isArray(json?.news)
            ? json.news
            : [];
        const normalized = rawItems
          .map((row: unknown, idx: number) => normalizeHomeNewsItem(row, idx))
          .filter((item: MacroNewsArticle | null): item is MacroNewsArticle => item !== null);
        if (!active) return;
        if (normalized.length > 0) {
          setNewsPreview(normalized);
          writeCachedHomeNews(normalized);
          if (rawItems.length > 0) {
            writeFeedSwr("news_top_16", rawItems);
          }
        } else {
          setNewsPreview((prev) => (prev.length > 0 ? prev : mdxFallbackNews));
        }
        setNewsLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setNewsPreview((prev) => (prev.length > 0 ? prev : mdxFallbackNews));
        setNewsLoading(false);
      });

    fetchPublicWebinarsShared()
      .then((rawList) => {
        const list = Array.isArray(rawList) ? (rawList as HomeWebinarItem[]) : [];
        const now = Date.now();
        const eligible = list.filter((w) => {
          const st = (w.status || "").toLowerCase();
          if (st === "past") return false;
          if (st === "live") return true;
          const ts = w.scheduled_at ? Date.parse(w.scheduled_at) : Number.NaN;
          return !Number.isNaN(ts) && ts >= now - 60 * 60 * 1000;
        });
        const picked =
          eligible.find((w) => w.featured_on_home) ||
          eligible.find((w) => (w.status || "").toLowerCase() === "live") ||
          eligible[0] ||
          null;
        if (active) setFeaturedWebinar(picked);
      })
      .catch(() => { });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!featuredWebinar || featuredWebinar.show_countdown === false) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [featuredWebinar]);

  const countdown = featuredWebinar ? formatCountdownParts(featuredWebinar.scheduled_at) : null;
  const leadNews = newsPreview[0];
  const secondaryNews = newsPreview.slice(1, 5);
  // A CMS campaign may point the primary CTA straight at checkout. Keep the
  // sample desk as the first step for visitors who have not tried the product.
  const primaryCtaIsUpgrade = !isProMember && (
    /[?&]upgrade=pro(?:&|$)/.test(cms.primary_cta_url) ||
    /\b(?:unlock|upgrade|buy)\b.*\bpro\b/i.test(cms.primary_cta_label)
  );
  const upgradeCtaUrl = /[?&]upgrade=pro(?:&|$)/.test(cms.primary_cta_url)
    ? cms.primary_cta_url
    : "/journal?upgrade=pro";

  return (
    <>
      <PageMeta
        title="IFXTrades | Tradebook Pro, Trading Journal, Live Macro News & Quant Tools"
        description="Log MT4/MT5 trades automatically in Tradebook Pro ($10/mo), learn how to trade Forex & Gold step by step, track live CPI/FOMC news, audit strategy risk free, and size lots accurately."
        path="/"
        keywords={[
          "IFXTrades",
          "Tradebook",
          "Tradebook Pro",
          "trading journal",
          "how to trade forex",
          "MT5 trading journal",
          "forex economic calendar",
          "macro market intelligence",
          "XAUUSD position size calculator",
          "custom MQL5 algorithm development",
        ]}
        structuredData={[organizationSchema(), websiteSchema(), siteNavigationSchema()]}
      />

      <div className="min-h-screen bg-transparent text-[#F8FAFC]">
        {/* Sleek 36px Sponsored Partner Bar */}
        <BrokerSponsorSlot placement="top_liquidity_bar" />

        {/* =====================================================================
            HERO: DUAL CLIENT FUNNEL + INTERACTIVE MT5 TRADEBOOK PRO SHOWCASE
           ===================================================================== */}
        <section className="relative overflow-hidden border-b border-white/[0.08] bg-transparent [[data-theme=pearl]_&]:border-slate-200/90">
          {/* Obsidian Dark Architectural Studio Depth (Gridless radial champagne & sapphire glow) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden [[data-theme=pearl]_&]:hidden"
          >
            <div
              className="absolute inset-0"
              style={{
                background:
                  "radial-gradient(ellipse 68% 58% at 16% 8%, rgba(212, 175, 55, 0.12), transparent 62%), radial-gradient(ellipse 52% 48% at 84% 20%, rgba(56, 189, 248, 0.085), transparent 60%), linear-gradient(180deg, rgba(11, 16, 27, 0.56) 0%, rgba(5, 7, 11, 0.14) 48%, rgba(5, 7, 11, 0.90) 100%)",
              }}
            />
            <div
              className="absolute inset-x-0 bottom-0 h-px"
              style={{
                background:
                  "linear-gradient(90deg, transparent 8%, rgba(212, 175, 55, 0.28) 50%, transparent 92%)",
              }}
            />
          </div>

          {/* Pearl Institutional Light Studio Luminosity */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hidden overflow-hidden [[data-theme=pearl]_&]:block"
          >
            <div
              className="absolute inset-0"
              style={{
                background:
                  "radial-gradient(ellipse 62% 52% at 14% 6%, rgba(212, 175, 55, 0.11), transparent 60%), radial-gradient(ellipse 56% 50% at 84% 10%, rgba(2, 132, 199, 0.085), transparent 62%), linear-gradient(180deg, #FFFFFF 0%, #F7F9FD 56%, #EDF2F9 100%)",
              }}
            />
            <div
              className="absolute inset-x-0 bottom-0 h-px"
              style={{
                background:
                  "linear-gradient(90deg, transparent 10%, rgba(154, 111, 12, 0.22) 50%, transparent 90%)",
              }}
            />
          </div>

          <div className="relative z-10 mx-auto grid max-w-[1440px] gap-6 px-4 py-6 sm:gap-8 sm:px-8 sm:py-12 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-12 lg:px-10 lg:py-14">
            {/* Left Column: Clear Positioning, Capabilities Strip & Webinar Spotlight */}
            <div className="min-w-0 flex flex-col justify-between gap-5 sm:gap-7">
              <div className="space-y-4 sm:space-y-5">
                <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#D4AF37]/25 bg-[#0B101B]/90 px-3 py-1 text-xs font-medium text-[#E6C25A] [[data-theme=pearl]_&]:border-slate-200/90 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-[#684804] [[data-theme=pearl]_&]:shadow-[0_2px_8px_rgba(15,23,42,0.05)]">
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400 [[data-theme=pearl]_&]:bg-emerald-600"
                    aria-hidden="true"
                  />
                  <span className="truncate">
                    {language === "en" ? `${cms.hero_eyebrow} · Est. 2018` : `${t("badge_research")} · Est. 2018`}
                  </span>
                </div>

                <h1 className="max-w-xl text-[28px] font-bold leading-[1.08] tracking-[-0.025em] text-[#F8FAFC] sm:text-4xl lg:text-[46px]">
                  {language === "en" ? cms.hero_title : `${t("hero_world_class")} ${t("hero_inst_fx")} ${t("hero_macro")}`}
                </h1>
                <p className="max-w-[54ch] text-sm leading-[1.65] text-[#D1D5DB] sm:text-[15px]">
                  {language === "en" ? cms.hero_subtitle : t("hero_sub")}
                </p>
                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
                  <Link
                    to={isProMember || primaryCtaIsUpgrade ? "/journal" : cms.primary_cta_url}
                    className="fi-btn-gold inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-4 sm:px-5 text-sm font-semibold text-[#05070B] shadow-[0_6px_22px_rgba(212,175,55,0.20)] transition-colors duration-150 hover:bg-[#E6C25A]"
                  >
                    <span className="text-[#05070B]">
                      {isProMember
                        ? "Open Tradebook Pro"
                        : primaryCtaIsUpgrade
                          ? "Explore Tradebook Pro"
                          : language === "en"
                            ? cms.primary_cta_label
                            : t("cta_request")}
                    </span>
                    {!isProMember && (
                      <span className="rounded-md border border-[#05070B]/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#05070B] tabular-nums">
                        $10/30d
                      </span>
                    )}
                    <ArrowRight className="h-4 w-4 shrink-0 text-[#05070B]" strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                  <Link
                    to={primaryCtaIsUpgrade ? upgradeCtaUrl : cms.secondary_cta_url}
                    className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0B101B]/95 px-4 sm:px-5 text-sm font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/50 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-[0_2px_8px_rgba(15,23,42,0.05)] [[data-theme=pearl]_&]:hover:border-[#9A6F0C]/50 [[data-theme=pearl]_&]:hover:bg-slate-50"
                  >
                    <span className="truncate">
                      {primaryCtaIsUpgrade
                        ? "Pro Pass ($10/30d)"
                        : language === "en"
                          ? cms.secondary_cta_label
                          : t("cta_results")}
                    </span>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-[#D4AF37]" strokeWidth={1.5} aria-hidden="true" />
                  </Link>
                  {primaryCtaIsUpgrade && (
                    <Link
                      to="/intelligence"
                      className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0B101B]/95 px-3.5 text-sm font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/50 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white"
                    >
                      <span className="truncate">Market Intelligence</span>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-[#38BDF8]" strokeWidth={1.5} aria-hidden="true" />
                    </Link>
                  )}
                  <Link
                    to="/calendar"
                    className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-medium text-[#D1D5DB] transition-colors duration-150 hover:text-[#F8FAFC]"
                  >
                    <CalendarDays className="h-4 w-4 shrink-0 text-[#D4AF37]" strokeWidth={1.5} aria-hidden="true" />
                    <span className="truncate">{language === "en" ? "Calendar" : t("cta_calendar")}</span>
                  </Link>
                </div>

                {/* Crisp Architectural Workflow Strip (Unified bordered cards across Obsidian Dark & Pearl Light) */}
                <div className="grid grid-cols-3 gap-2 sm:gap-3.5 border-t border-white/[0.08] pt-4 sm:pt-5 [[data-theme=pearl]_&]:border-slate-200/90">
                  <Link
                    to="/journal"
                    className="group flex min-h-[44px] flex-col justify-between rounded-xl border border-white/[0.09] bg-[#0B101B]/85 p-2.5 sm:p-3.5 transition-colors duration-150 hover:border-[#D4AF37]/50 [[data-theme=pearl]_&]:border-slate-200/90 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-[0_4px_14px_rgba(15,23,42,0.045)]"
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs font-semibold text-[#E6C25A]">
                      <span className="truncate">
                        {language === "en" ? "Tradebook" : t("wf_mt5_title")}
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 opacity-75 transition-opacity duration-150 group-hover:opacity-100" strokeWidth={1.5} aria-hidden="true" />
                    </div>
                    <p className="mt-1.5 hidden sm:block text-[12.5px] leading-snug text-[#D1D5DB]">
                      {language === "en"
                        ? "Read-only MT5 sync & prop risk logging ($10/30d)."
                        : t("wf_mt5_desc")}
                    </p>
                  </Link>
                  <Link
                    to="/calculators/crypto"
                    className="group flex min-h-[44px] flex-col justify-between rounded-xl border border-white/[0.09] bg-[#0B101B]/85 p-2.5 sm:p-3.5 transition-colors duration-150 hover:border-[#38BDF8]/50 [[data-theme=pearl]_&]:border-slate-200/90 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-[0_4px_14px_rgba(15,23,42,0.045)]"
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs font-semibold text-[#38BDF8]">
                      <span className="truncate">{language === "en" ? "Risk Audit" : t("wf_audit_title")}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 opacity-75 transition-opacity duration-150 group-hover:opacity-100" strokeWidth={1.5} aria-hidden="true" />
                    </div>
                    <p className="mt-1.5 hidden sm:block text-[12.5px] leading-snug text-[#D1D5DB]">
                      {language === "en"
                        ? "Lot sizing, liquidation buffers & <4.5% DD guardrails."
                        : t("wf_audit_desc")}
                    </p>
                  </Link>
                  <Link
                    to="/intelligence"
                    className="group flex min-h-[44px] flex-col justify-between rounded-xl border border-white/[0.09] bg-[#0B101B]/85 p-2.5 sm:p-3.5 transition-colors duration-150 hover:border-emerald-400/50 [[data-theme=pearl]_&]:border-slate-200/90 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-[0_4px_14px_rgba(15,23,42,0.045)]"
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs font-semibold text-emerald-400">
                      <span className="truncate">{language === "en" ? "Market Wire" : t("wf_wire_title")}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 opacity-75 transition-opacity duration-150 group-hover:opacity-100" strokeWidth={1.5} aria-hidden="true" />
                    </div>
                    <p className="mt-1.5 hidden sm:block text-[12.5px] leading-snug text-[#D1D5DB]">
                      {language === "en"
                        ? "CPI, FOMC, and gold briefings with scenario levels."
                        : t("wf_wire_desc")}
                    </p>
                  </Link>
                </div>
              </div>

              {/* CRM-Controlled Upcoming/Live Webinar Spotlight + Countdown */}
              {cms.show_webinar_spotlight && Boolean(featuredWebinar) && featuredWebinar && (
                <div className="border-t border-white/[0.08] pt-5">
                  <div className="grid items-center gap-4 sm:grid-cols-[176px_1fr]">
                    <Link
                      to={`/webinars/${encodeURIComponent(featuredWebinar.slug || featuredWebinar.id)}`}
                      className="relative aspect-video overflow-hidden rounded-xl border border-white/10 bg-[#0D121D] [[data-theme=pearl]_&]:border-slate-200"
                    >
                      <img
                        src={resolveHomeWebinarMedia(
                          featuredWebinar.cover_image_url || featuredWebinar.webinar_image_url,
                          DEFAULT_FALLBACK_COVER
                        )}
                        alt={featuredWebinar.title}
                        loading="eager"
                        decoding="async"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = DEFAULT_FALLBACK_COVER;
                        }}
                        className="h-full w-full object-cover"
                      />
                      <span className="fi-btn-gold absolute left-2 top-2 rounded-md bg-[#D4AF37] px-2 py-0.5 font-mono text-[10px] font-medium text-[#05070B]">
                        {featuredWebinar.status === "live" || countdown?.isLiveNow ? "Live now" : "Next session"}
                      </span>
                    </Link>

                    <div className="flex flex-col justify-between gap-2">
                      <div className="space-y-1.5">
                        {(() => {
                          const sponsorLogos = extractHomeSponsorLogos(featuredWebinar);
                          const sponsorName =
                            featuredWebinar.sponsor_brand_name || featuredWebinar.sponsor_broker_name;
                          if (!sponsorName && sponsorLogos.length === 0) return null;
                          return (
                            <div className="flex flex-wrap items-center gap-2">
                              {sponsorLogos.map((logoUrl, idx) => (
                                <img
                                  key={`${logoUrl}-${idx}`}
                                  src={logoUrl}
                                  alt={sponsorName || `Sponsor ${idx + 1}`}
                                  onError={(e) => {
                                    e.currentTarget.style.display = "none";
                                  }}
                                  className="h-5 w-auto max-w-[96px] rounded border border-slate-200/80 bg-white/95 px-1.5 py-0.5 object-contain"
                                />
                              ))}
                              {sponsorName && (
                                <div className="font-mono text-xs text-[#38BDF8]">
                                  Sponsor: {sponsorName}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                        <h2 className="text-sm sm:text-base font-semibold leading-snug text-white">
                          {featuredWebinar.title}
                        </h2>
                        {featuredWebinar.show_countdown !== false && countdown && !countdown.isLiveNow && (
                          <div className="inline-flex items-center gap-2 font-mono text-xs tabular-nums text-[#D4AF37]">
                            <Clock className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                            <span>
                              Starts in {countdown.days}d {countdown.hours}h {countdown.mins}m {countdown.secs}s
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/webinars/${featuredWebinar.id}`}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D4AF37]/45 bg-[#D4AF37]/10 px-3 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:bg-[#D4AF37] hover:text-[#05070B] [[data-theme=pearl]_&]:border-[#9A6F0C]/40 [[data-theme=pearl]_&]:bg-amber-50"
                        >
                          {featuredWebinar.status === "live" ? "Join live" : "Reserve seat"} <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                        </Link>
                        <Link
                          to="/academy"
                          className="inline-flex h-9 items-center rounded-lg border border-white/15 bg-[#0B101B] px-3 text-xs font-medium text-[#CBD5E1] transition-colors duration-150 hover:border-white/30 hover:text-white [[data-theme=pearl]_&]:border-slate-300"
                        >
                          Free Track 01 course
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right Column: Live Interactive Tradebook Pro Widget + High-Impact Calendar */}
            <div className="min-w-0 space-y-4 sm:space-y-5">
              <TradebookHeroWidget />

              {cms.show_calendar_block && (
                <div className="rounded-2xl border border-white/10 bg-[#0B101B]/95 p-4 sm:p-5 shadow-[0_12px_28px_rgba(0,0,0,0.35)] [[data-theme=pearl]_&]:border-slate-200/90 [[data-theme=pearl]_&]:shadow-[0_8px_24px_rgba(15,23,42,0.06)]">
                  <div className="flex items-center justify-between border-b border-white/[0.08] pb-3 [[data-theme=pearl]_&]:border-slate-200">
                    <span className="font-mono text-xs font-medium text-[#F8FAFC]">
                      Upcoming macro releases
                    </span>
                    <Link
                      to="/calendar"
                      className="font-mono text-xs font-medium text-[#D4AF37] hover:underline"
                    >
                      Full calendar &rarr;
                    </Link>
                  </div>

                  <div className="mt-2 divide-y divide-white/[0.06] text-xs [[data-theme=pearl]_&]:divide-slate-200">
                    {calendarPreview.length === 0 ? (
                      <Link to="/calendar" className="block py-3 text-[#D1D5DB] hover:text-[#D4AF37]">
                        See the weekly and monthly economic calendar &rarr;
                      </Link>
                    ) : (
                      calendarPreview.map((ev) => {
                        const title = ev.title || ev.event_name || "Macro Release";
                        const dateStr = ev.scheduled_at || ev.scheduled_time;
                        const parsedTs = dateStr ? Date.parse(dateStr) : Number.NaN;
                        const formattedTime =
                          dateStr && !Number.isNaN(parsedTs)
                            ? new Date(parsedTs).toLocaleString("en-US", {
                                month: "short",
                                day: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : dateStr || "Scheduled";
                        return (
                          <Link
                            key={ev.id}
                            to={`/calendar/${(ev.currency || "usd").toLowerCase()}`}
                            className="group flex items-center justify-between gap-3 py-2.5 transition-colors duration-150 hover:bg-white/[0.03] [[data-theme=pearl]_&]:hover:bg-slate-50"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 font-mono text-xs">
                                <span className="font-medium text-[#38BDF8]">{ev.currency}</span>
                                <span
                                  className={`font-medium capitalize ${ev.impact === "high" || ev.impact === "extreme"
                                    ? "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                                    : "text-amber-300 [[data-theme=pearl]_&]:text-amber-700"
                                    }`}
                                >
                                  {ev.impact.toLowerCase()}
                                </span>
                                <span className="text-[#9CA3AF] tabular-nums">{formattedTime}</span>
                              </div>
                              <div className="mt-0.5 truncate font-medium text-[#F8FAFC] group-hover:text-[#D4AF37]">
                                {title}
                              </div>
                            </div>
                            <span className="font-mono text-xs font-medium text-[#D4AF37] shrink-0">
                              Impact &rarr;
                            </span>
                          </Link>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* =====================================================================
            HOW IT WORKS IN 3 CLEAR STEPS (BEGINNER & PROP TRADER FRIENDLY)
           ===================================================================== */}
        <section className="border-b border-white/[0.08] bg-transparent px-4 py-6 sm:px-8 sm:py-10 lg:px-10">
          <div className="mx-auto max-w-[1440px]">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2 sm:mb-5 sm:gap-3">
              <div>
                <div className="font-mono text-xs font-medium text-[#D4AF37]">
                  Desk workflow
                </div>
                <h2 className="mt-1 text-lg font-semibold text-[#F8FAFC] sm:text-xl">
                  How IFXTrades works in three steps
                </h2>
              </div>
              <Link to="/calculators" className="font-mono text-xs font-medium text-[#38BDF8] hover:underline">
                Try free calculators &rarr;
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-3">
              {[
                {
                  step: "01",
                  title: "Size your risk before entry",
                  desc: "Check your lot size and upcoming CPI or FOMC releases before placing an order.",
                  linkLabel: "Open calculators",
                  to: "/calculators",
                },
                {
                  step: "02",
                  title: "Sync MT4/MT5 or log manually",
                  desc: "Upload your broker report, attach the read-only Gateway EA, or record trades into your equity diary.",
                  linkLabel: "Open Tradebook",
                  to: "/journal",
                },
                {
                  step: "03",
                  title: "See where edge holds or leaks",
                  desc: "Plain-English scorecards and heatmaps expose revenge sizing, missing stop-losses, and weak sessions.",
                  linkLabel: "Pro Pass ($10/mo)",
                  to: "/pricing",
                },
              ].map((card) => (
                <Link
                  key={card.step}
                  to={card.to}
                  className="group flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0B101B] p-4 sm:p-5 transition-colors duration-150 hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:shadow-[var(--shadow-card)] [[data-theme=pearl]_&]:border-slate-200"
                >
                  <div>
                    <span className="font-mono text-xs font-semibold text-[#D4AF37] tabular-nums">{card.step}</span>
                    <h3 className="mt-1.5 text-base font-semibold text-[#F8FAFC] group-hover:text-[#D4AF37]">
                      {card.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#D1D5DB]">{card.desc}</p>
                  </div>
                  <div className="mt-4 inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#38BDF8]">
                    <span>{card.linkLabel}</span>
                    <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" strokeWidth={1.5} />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* =====================================================================
            SECTION 2: SPONSORED PRODUCT SPOTLIGHT - FREE VS TRADEBOOK PRO ($10/30D)
           ===================================================================== */}
        {cms.show_pro_tradebook_block && (
          <section className="border-b border-white/[0.10] bg-[#05070B] px-4 py-6 sm:px-8 sm:py-10 lg:px-10">
            <div className="mx-auto max-w-[1440px] space-y-6">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                  <div className="font-mono text-xs font-medium text-[#E0BE53] [[data-theme=pearl]_&]:text-[#7A5404]">
                    Tradebook Pro · $10 per 30 days
                  </div>
                  <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-[#F8FAFC] sm:text-3xl">
                    Catch missing stop-losses and tilt trades before they cost you an account
                  </h2>
                </div>
                <Link
                  to="/journal"
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#E0BE53] hover:underline [[data-theme=pearl]_&]:text-[#7A5404]"
                >
                  Open Tradebook <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </Link>
              </div>

              <div className="grid gap-6 pt-2 md:grid-cols-2">
                {TRADEBOOK_COMPARISON.map((plan) => (
                  <div
                    key={plan.tier}
                    className={`flex flex-col justify-between rounded-2xl border bg-[#0B101B] p-6 sm:p-8 [[data-theme=pearl]_&]:shadow-[var(--shadow-card)] ${
                      plan.highlight
                        ? "border-[#D4AF37]/45 [[data-theme=pearl]_&]:border-[#9A6F0C]/45"
                        : "border-white/[0.10] [[data-theme=pearl]_&]:border-slate-200"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4 [[data-theme=pearl]_&]:border-slate-200">
                        <div>
                          <div className="font-mono text-xs font-medium text-[#D4AF37]">
                            {plan.tier}
                          </div>
                          <div className="mt-1 text-xl font-semibold text-[#F8FAFC]">
                            {plan.highlight ? "MT5 sync and risk guardrails" : "Browser and mobile sandbox"}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-mono text-3xl font-semibold text-[#F8FAFC] tabular-nums">{plan.price}</span>
                          <span className="block font-mono text-xs text-[#D1D5DB]">{plan.cadence}</span>
                        </div>
                      </div>

                      <div className="mt-5 space-y-3">
                        {plan.features.map((feat) => (
                          <div key={feat} className="flex items-start gap-2.5 text-sm text-[#D1D5DB]">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" strokeWidth={1.5} />
                            <span>{feat}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-7">
                      <Link
                        to={plan.highlight && isProMember ? "/journal" : plan.ctaTo}
                        className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl px-6 text-xs font-medium transition-colors duration-150 ${
                          plan.highlight
                            ? isProMember
                              ? "border border-emerald-600/35 bg-emerald-500/15 text-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:border-emerald-300"
                              : "fi-btn-gold bg-[#D4AF37] text-[#05070B] hover:bg-[#E6C25A]"
                            : "border border-white/20 bg-[#05070B] text-[#F8FAFC] hover:border-[#D4AF37]/60 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:hover:bg-slate-200"
                        }`}
                      >
                        <span className={plan.highlight && !isProMember ? "text-[#05070B]" : ""}>
                          {plan.highlight && isProMember ? "Pro Desk active · Open journal" : plan.ctaLabel}
                        </span>
                        <ArrowRight className={`h-4 w-4 ${plan.highlight && !isProMember ? "text-[#05070B]" : ""}`} strokeWidth={1.5} />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* =====================================================================
            SECTION 3: EDITORIAL MARKET INTELLIGENCE & DESK SCENARIO ENGINE
           ===================================================================== */}
        {cms.show_ai_briefings_block && (
          <section className="border-b border-white/[0.08] bg-transparent px-4 py-6 sm:px-8 sm:py-12 lg:px-10">
            <div className="mx-auto max-w-[1440px] space-y-6">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                  <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#F8FAFC] sm:text-3xl">
                    {language === "en" ? "Gold, FX, and macro briefings" : t("sec_news_heading")}
                  </h2>
                  <p className="mt-1.5 text-sm text-[#D1D5DB]">
                    {language === "en"
                      ? "Live wire coverage with asset bias levels and scheduled catalyst scenarios."
                      : t("sec_news_sub")}
                  </p>
                </div>
                <Link
                  to="/intelligence"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D4AF37] hover:text-[#F3DC8E] transition-colors duration-150"
                >
                  {language === "en" ? "Open Market Intelligence" : t("sec_news_cta")} <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </Link>
              </div>

              {newsLoading && !leadNews ? (
                <div className="grid gap-8 border-t border-white/[0.08] pt-7 lg:grid-cols-12 lg:items-stretch">
                  <div className="space-y-4 lg:col-span-6">
                    <div className="aspect-[16/10] max-h-[300px] w-full rounded-2xl border border-white/[0.08] bg-white/[0.04] [[data-theme=pearl]_&]:bg-slate-200/70" />
                    <div className="h-4 w-40 rounded bg-white/[0.06] [[data-theme=pearl]_&]:bg-slate-200/80" />
                    <div className="h-7 w-11/12 rounded bg-white/[0.06] [[data-theme=pearl]_&]:bg-slate-200/80" />
                    <div className="h-4 w-full rounded bg-white/[0.05] [[data-theme=pearl]_&]:bg-slate-200/60" />
                  </div>
                  <div className="flex flex-col justify-between divide-y divide-white/[0.08] lg:border-l lg:border-white/[0.08] lg:pl-8 lg:col-span-6">
                    {[0, 1, 2, 3].map((row) => (
                      <div key={row} className="flex items-start gap-4 py-3.5 first:pt-0 last:pb-0">
                        <div className="h-20 w-28 shrink-0 rounded-xl bg-white/[0.04] [[data-theme=pearl]_&]:bg-slate-200/70" />
                        <div className="flex-1 space-y-2 pt-1">
                          <div className="h-3 w-28 rounded bg-white/[0.06] [[data-theme=pearl]_&]:bg-slate-200/80" />
                          <div className="h-4 w-full rounded bg-white/[0.06] [[data-theme=pearl]_&]:bg-slate-200/80" />
                          <div className="h-3 w-20 rounded bg-white/[0.05] [[data-theme=pearl]_&]:bg-slate-200/60" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : leadNews ? (
                <div className="grid gap-8 border-t border-white/[0.08] pt-7 lg:grid-cols-12 lg:items-stretch">
                  <article className="group flex flex-col justify-between lg:col-span-6">
                    <div>
                      <Link
                        to={`/intelligence/${encodeURIComponent(leadNews.seoSlug || leadNews.id)}`}
                        state={{ article: leadNews }}
                        className="relative block aspect-[16/10] max-h-[300px] w-full overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B101B] [[data-theme=pearl]_&]:border-slate-200"
                      >
                        <img
                          src={leadNews.imageUrl || getCategoryCoverImage(leadNews.category, leadNews.headline)}
                          srcSet={buildNewsImageSrcSet(
                            leadNews.imageUrl || getCategoryCoverImage(leadNews.category, leadNews.headline)
                          )}
                          sizes="(max-width: 1024px) 100vw, 660px"
                          alt={leadNews.headline}
                          loading="eager"
                          decoding="async"
                          fetchPriority="high"
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = getCategoryCoverImage(
                              leadNews.category,
                              leadNews.headline
                            );
                          }}
                          className="h-full w-full object-cover transition-opacity duration-200 group-hover:opacity-90"
                        />
                      </Link>
                      <div className="mt-4 flex flex-wrap items-center gap-2 font-mono text-xs font-medium text-[#38BDF8]">
                        <span className="capitalize">{leadNews.category.replace("_", " ")}</span>
                        <span className="text-[#9CA3AF]">·</span>
                        <span className="capitalize">{leadNews.impact.toLowerCase()} impact</span>
                        <span className="text-[#9CA3AF]">·</span>
                        <span className="text-[#D4AF37]">Scenario levels</span>
                      </div>
                      <Link to={`/intelligence/${encodeURIComponent(leadNews.seoSlug || leadNews.id)}`} state={{ article: leadNews }}>
                        <h3 className="mt-1.5 line-clamp-2 text-xl sm:text-2xl font-semibold leading-snug text-[#F8FAFC] group-hover:text-[#F3DC8E] transition-colors duration-150">
                          {leadNews.headline}
                        </h3>
                      </Link>
                      <p className="mt-2 line-clamp-2 text-[14px] leading-relaxed text-[#D1D5DB]">
                        {leadNews.summary}
                      </p>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-1">
                      <Link
                        to={`/intelligence/${encodeURIComponent(leadNews.seoSlug || leadNews.id)}`}
                        state={{ article: leadNews }}
                        className="fi-btn-gold inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 text-xs font-medium text-[#05070B] hover:bg-[#E6C25A] transition-colors duration-150"
                      >
                        <span className="text-[#05070B]">Read briefing</span>
                        <ArrowRight className="h-4 w-4 text-[#05070B]" strokeWidth={1.5} />
                      </Link>
                      <span className="text-xs font-medium text-[#CBD5E1]">IFXTrades Market Desk</span>
                    </div>
                  </article>

                  <div className="flex flex-col justify-between divide-y divide-white/[0.08] lg:border-l lg:border-white/[0.08] lg:pl-8 lg:col-span-6">
                    {secondaryNews.map((item) => (
                      <Link
                        key={item.id}
                        to={`/intelligence/${encodeURIComponent(item.seoSlug || item.id)}`}
                        state={{ article: item }}
                        className="group flex items-start gap-4 py-3.5 first:pt-0 last:pb-0 transition-colors duration-150 hover:bg-white/[0.02] [[data-theme=pearl]_&]:hover:bg-slate-50"
                      >
                        <img
                          src={item.imageUrl || getCategoryCoverImage(item.category, item.headline)}
                          srcSet={buildNewsImageSrcSet(
                            item.imageUrl || getCategoryCoverImage(item.category, item.headline)
                          )}
                          sizes="112px"
                          alt={item.headline}
                          loading="eager"
                          decoding="async"
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = getCategoryCoverImage(
                              item.category,
                              item.headline
                            );
                          }}
                          className="h-20 w-28 shrink-0 rounded-xl border border-white/[0.08] object-cover bg-[#0B101B] [[data-theme=pearl]_&]:border-slate-200"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-mono text-xs font-medium text-[#38BDF8]">
                            <span className="capitalize">{item.category.replace("_", " ")}</span> · <span className="capitalize">{item.impact.toLowerCase()}</span>
                          </div>
                          <h3 className="mt-1 line-clamp-2 text-sm font-semibold leading-snug text-[#F8FAFC] group-hover:text-[#F3DC8E] transition-colors duration-150">
                            {item.headline}
                          </h3>
                          <div className="mt-1 text-xs font-medium text-[#CBD5E1]">
                            Read scenario &rarr;
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 sm:flex-row sm:items-center">
                  <div className="flex items-center gap-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/30 bg-[#05070B] text-[#D4AF37]">
                      <Radio className="h-4 w-4" strokeWidth={1.5} />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-[#F8FAFC]">
                        {newsLoading
                          ? "Syncing gold, FX, and central bank headlines"
                          : "Gold, FX, and central bank briefings"}
                      </h3>
                      <p className="mt-0.5 text-sm text-[#D1D5DB]">
                        {newsLoading
                          ? "Loading recent articles and cover images from the desk wire."
                          : "Open the Market Wire for real-time coverage, bias maps, and full briefings."}
                      </p>
                    </div>
                  </div>
                  <Link
                    to="/intelligence"
                    className="fi-btn-gold inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-[#D4AF37] px-5 text-xs font-medium text-[#05070B] hover:bg-[#E6C25A] transition-colors duration-150"
                  >
                    <span className="text-[#05070B]">Open Market Wire</span>
                    <ArrowRight className="h-4 w-4 text-[#05070B]" strokeWidth={1.5} />
                  </Link>
                </div>
              )}

              <BrokerSponsorSlot placement="news_feed_inline" />
            </div>
          </section>
        )}

        {/* =====================================================================
            SECTION 3B: STUDIO 3D PRODUCT SHOWCASE + SITELINK DESK DIRECTORY
           ===================================================================== */}
        <section
          aria-label="IFXTrades Pocket Terminal & Platform Directory"
          className="border-b border-white/[0.08] bg-transparent px-4 py-6 sm:px-8 sm:py-12 lg:px-10"
        >
          <div className="mx-auto grid max-w-[1440px] items-center gap-6 lg:gap-10 lg:grid-cols-[1.18fr_0.82fr]">
            <div className="space-y-6">
              <div className="space-y-3">
                <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#F8FAFC] sm:text-3xl">
                  Tradebook Pro, live macro scenarios &amp; pre-news risk control in your pocket
                </h2>
                <p className="max-w-xl text-sm leading-relaxed text-[#D1D5DB]">
                  Sync MT5 executions without sharing passwords, guard funded challenges below 4.5% drawdown, and track breaking FX and XAUUSD desk headlines across desktop and mobile.
                </p>
              </div>

              <nav aria-label="Core IFXTrades Platform Directory" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  { title: "Tradebook Pro", desc: "MT5 investor-sync journal & drawdown alerts", to: "/journal" },
                  { title: "Market Intelligence", desc: "Live Gold, G10 FX & central bank wire", to: "/intelligence" },
                  { title: "Economic Calendar", desc: "CPI, FOMC, NFP & BoJ countdowns", to: "/calendar" },
                  { title: "Forex Calculators", desc: "Lot size, pip value, Kelly & ATR risk tools", to: "/calculators" },
                  { title: "Trading Academy", desc: "Free Track 01 FX & quant structure manual", to: "/academy" },
                  { title: "Strategy Risk Auditor", desc: "Free MQL4, MQL5, Python & PineScript audit", to: "/auditor" },
                ].map((hub) => (
                  <Link
                    key={hub.to}
                    to={hub.to}
                    className="group flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#0B101B] p-4 transition-colors duration-150 hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:border-slate-200"
                  >
                    <div className="min-w-0 pr-3">
                      <div className="text-sm font-semibold text-[#F8FAFC] group-hover:text-[#E6C25A]">
                        {hub.title}
                      </div>
                      <div className="mt-0.5 text-xs text-[#9CA3AF] truncate">
                        {hub.desc}
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-[#D4AF37]" strokeWidth={1.5} aria-hidden="true" />
                  </Link>
                ))}
              </nav>
            </div>

            <div className="flex flex-col items-center lg:items-end justify-center">
              <IphoneShowcase3D
                initialTab="tradebook"
                newsItems={newsPreview}
                calendarEvents={calendarPreview}
              />
            </div>
          </div>
        </section>

        {/* =====================================================================
            SECTION 4: UNIFIED WORKSPACE BENTO SUITE + CALCULATOR SHORTCUTS
           ===================================================================== */}
        <InstitutionalSuiteBento />

        <div className="border-b border-white/[0.10] bg-transparent px-4 py-4 sm:px-8 lg:px-10">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 font-mono text-xs font-medium text-[#CBD5E1]">
                Risk calculators:
              </span>
              {PAIR_CALCULATOR_LINKS.map((lnk) => (
                <Link
                  key={lnk.to}
                  to={lnk.to}
                  className="rounded-lg border border-white/15 bg-[#0D121D] px-3 py-1.5 font-mono text-xs font-medium text-[#E2E8F0] transition-colors duration-150 hover:border-[#D4AF37] hover:text-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300"
                >
                  {lnk.label}
                </Link>
              ))}
            </div>
            <div className="flex items-center gap-4 font-mono text-xs font-medium">
              <Link to="/community" className="inline-flex items-center gap-1.5 text-[#D1D5DB] hover:text-[#D4AF37]">
                <MessageSquare className="h-4 w-4" strokeWidth={1.5} /> Community
              </Link>
              <Link to="/webinars" className="inline-flex items-center gap-1.5 text-[#D1D5DB] hover:text-[#D4AF37]">
                <Video className="h-4 w-4" strokeWidth={1.5} /> Webinars
              </Link>
            </div>
          </div>
        </div>

        <Suspense fallback={<div className="min-h-[280px]" />}>
          {/* Interactive Visual Benchmark Arena */}
          <CompetitiveMatrix />

          {/* Structured 5-Track Academy Curriculum Showcase */}
          <HomeCoursesShowcase />

          {/* Live Trustpilot & Verified Trader Reviews */}
          <VerifiedTrustpilotReviews />
        </Suspense>

        {/* =====================================================================
            SECTION 6: COURSES & PLAYBOOKS
           ===================================================================== */}
        <section className="border-b border-white/[0.08] bg-[#0B101B]/55 px-4 py-6 sm:px-8 sm:py-12 lg:px-10">
          <div className="mx-auto max-w-[1440px] space-y-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#F8FAFC] sm:text-3xl">
                Trading courses and playbooks
              </h2>
              <Link
                to="/academy"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D4AF37] hover:text-[#F3DC8E] transition-colors duration-150"
              >
                Browse all courses <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </Link>
            </div>

            <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-2 no-scrollbar md:grid md:grid-cols-3 md:gap-8 md:overflow-visible md:pb-0">
              {blogs.map((post) => (
                <Link
                  key={post.slug}
                  to={`/blog/${post.slug}`}
                  className="group min-w-[78vw] snap-start sm:min-w-0 flex flex-col"
                >
                  <div className="aspect-[1200/630] w-full overflow-hidden rounded-xl border border-white/[0.08] bg-[#06080D] [[data-theme=pearl]_&]:border-slate-200">
                    <img
                      src={
                        proxyNewsImage(post.image_url, post.category, post.title) ||
                        getCategoryCoverImage(post.category, post.title)
                      }
                      srcSet={buildNewsImageSrcSet(
                        proxyNewsImage(post.image_url, post.category, post.title) ||
                          getCategoryCoverImage(post.category, post.title)
                      )}
                      sizes="(max-width: 768px) 100vw, 420px"
                      alt={post.title}
                      loading="eager"
                      decoding="async"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = getCategoryCoverImage(post.category, post.title);
                      }}
                      className="h-full w-full object-cover transition-opacity duration-200 group-hover:opacity-90"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between pt-4">
                    <div>
                      <div className="flex items-center justify-between font-mono text-xs">
                        <span className="font-medium text-[#38BDF8]">{post.category}</span>
                        <span className="text-[#CBD5E1]">{post.reading_time}</span>
                      </div>
                      <h3 className="mt-2 text-lg font-semibold leading-snug text-white group-hover:text-[#D4AF37]">
                        {post.title}
                      </h3>
                    </div>
                    <div className="mt-3 flex items-center justify-between font-mono text-xs text-[#CBD5E1]">
                      <span>{post.author}</span>
                      <span className="inline-flex items-center gap-1.5 text-[#D4AF37]">
                        Read <BookOpen className="h-4 w-4" strokeWidth={1.5} />
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* =====================================================================
            SECTION 7: COMPACT STRATEGY INTAKE FORM
           ===================================================================== */}
        <section id="project-review" className="bg-transparent px-4 py-6 sm:px-8 sm:py-12 lg:px-10">
          <div className="mx-auto grid max-w-[1440px] gap-10 lg:grid-cols-[0.9fr_1.1fr]">
            <div className="space-y-4">
              <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#F8FAFC] sm:text-3xl">
                Custom MQL4, MQL5, Python, and Pine software
              </h2>
              <p className="text-sm leading-6 text-[#D1D5DB]">
                We code your entry, sizing, and risk rules for your broker environment and hand over documented source files.
              </p>

              <div className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
                {CUSTOM_ALGO_STEPS.map((step) => (
                  <div key={step.n} className="flex items-baseline gap-3 py-3">
                    <span className="font-mono text-xs font-semibold text-[#D4AF37] tabular-nums shrink-0">
                      {step.n}
                    </span>
                    <div className="text-sm">
                      <span className="font-semibold text-[#F8FAFC]">{step.title}: </span>
                      <span className="text-[#D1D5DB]">{step.detail}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <ProjectReviewIntake compact />
          </div>
        </section>
      </div>
    </>
  );
};

export default Home;
