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
import { proxyNewsImage, getCategoryCoverImage } from "../utils/newsImageProxy";
import { fetchPublicSiteConfigShared, fetchPublicWebinarsShared } from "../lib/siteConfigCache";
import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";
import { ProjectReviewIntake } from "../components/algo/ProjectReviewIntake";
import { TradebookHeroWidget } from "../components/home/TradebookHeroWidget";
import { InstitutionalSuiteBento } from "../components/home/InstitutionalSuiteBento";
import { getAllMdxBlogs } from "../lib/content/mdxEngine";
import { useProStatus } from "../hooks/useProStatus";
import { useLanguage } from "../contexts/LanguageContext";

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

interface LiveNewsCardItem {
  id: string;
  headline: string;
  summary: string;
  category: string;
  impact: "HIGH" | "MEDIUM" | "LOW";
  source: string;
  imageUrl?: string;
  timestamp: string;
}

interface HomeWebinarItem {
  id: string;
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
  cover_image_url?: string;
  webinar_image_url?: string;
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
  hero_eyebrow: "Institutional Desk Infrastructure",
  hero_title: "Precision Tradebook Pro, Live Macro Intelligence & Custom Desk Systems.",
  hero_subtitle:
    "Sync MT5 accounts via encrypted Read-Only Investor Bridge or Gateway EA, catch high-impact CPI/FOMC catalysts early, and stop drawdown leaks before they breach your account.",
  primary_cta_label: "Unlock Tradebook Pro ($10)",
  primary_cta_url: "/journal",
  secondary_cta_label: "Macro Intelligence",
  secondary_cta_url: "/intelligence",
  show_webinar_spotlight: true,
  show_ai_briefings_block: true,
  show_calendar_block: true,
  show_pro_tradebook_block: true,
};

const TRADEBOOK_COMPARISON = [
  {
    tier: "Outer Showcase & 2-Ticket Demo",
    price: "$0",
    cadence: "Max 2 Demo Tickets",
    highlight: false,
    features: [
      "Full animated Tradebook Pro telemetry preview",
      "Thumb-first MT5 SELL / Lots / BUY quick ticket (2 demo fills)",
      "Fast custom pair & symbol search across FX, Gold & Crypto",
      "Installable Mobile Home Screen Shortcut (PWA)",
    ],
    ctaLabel: "Try 2-Ticket Demo",
    ctaTo: "/journal",
  },
  {
    tier: "Tradebook Pro Pass",
    price: "$10",
    cadence: "per 30 days",
    highlight: true,
    features: [
      "AES-256-GCM Read-Only MT5 Investor Bridge + Gateway v2.50 EA sync",
      "MAE/MFE edge profiler, Killzone session heatmaps & custom analytics",
      "Real-time No-SL & tilt guardrails saving $1,000+ in leaks",
      "Automated monthly performance tear-sheet & economic calendar alerts",
    ],
    ctaLabel: "Unlock Pro Pass ($10/mo)",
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
  { n: "01", title: "Submit rule spec", detail: "Outline entries, exits, and risk constraints." },
  { n: "02", title: "Edge-case review", detail: "Lock spread gates and invalidation triggers." },
  { n: "03", title: "Fixed quote", detail: "Clear deliverables before coding starts." },
  { n: "04", title: "Source handover", detail: "Compiled binary plus clean documented code." },
];

function buildHomeNewsCoverUrl(title: string, category = "macro", source = "IFXTrades Desk"): string {
  const params = new URLSearchParams({
    title: (title || "IFXTrades Institutional Briefing").slice(0, 110),
    category: (category || "macro").replace(/[\s_-]+/g, " ").toUpperCase(),
    source: source.slice(0, 48),
    format: "webp",
  });
  return resolveApiUrl(`/api/og/blog?${params.toString()}`);
}

const DEFAULT_FALLBACK_COVER = "/generated/blogs/fomc-liquidity-gold-execution-mechanics.webp";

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

export const Home: React.FC = () => {
  const isProMember = useProStatus();
  const { language, t } = useLanguage();
  const [cms, setCms] = useState<HomeCmsConfig>(DEFAULT_HOME_CMS);
  const [calendarPreview, setCalendarPreview] = useState<UpcomingRelease[]>([]);
  const blogs = getAllMdxBlogs().slice(0, 5);
  const mdxFallbackNews: LiveNewsCardItem[] = blogs.map((b) => ({
    id: b.slug,
    headline: b.title,
    summary: b.excerpt || b.subtitle || b.title,
    category: b.category || "macro",
    impact: "HIGH",
    source: b.author || "IFXTrades Desk",
    imageUrl: b.image_url,
    timestamp: b.published_at || new Date().toISOString(),
  }));
  const [newsPreview, setNewsPreview] = useState<LiveNewsCardItem[]>(mdxFallbackNews);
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

    fetch("/api/news?limit=5")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        const items = Array.isArray(json?.data)
          ? (json.data as LiveNewsCardItem[])
          : Array.isArray(json?.news)
            ? (json.news as LiveNewsCardItem[])
            : [];
        if (active && items.length > 0) setNewsPreview(items);
      })
      .catch(() => { });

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

  return (
    <>
      <PageMeta
        title="IFXTrades - Tradebook Pro, Macro Intelligence & Quant Infrastructure"
        description="Log MT5 trades fast with Tradebook Pro ($10/mo), read institutional Market Intelligence with Desk Scenario Briefings, track CPI/FOMC catalysts, use pro calculators, or commission custom algos."
        path="/"
        keywords={[
          "IFXTrades",
          "MT5 trading journal",
          "Tradebook Pro",
          "forex economic calendar",
          "macro market intelligence",
          "XAUUSD position size calculator",
          "custom MQL5 algorithm development",
        ]}
      />

      <div className="min-h-screen bg-transparent text-[#F8FAFC]">
        {/* Sleek 36px Sponsored Partner Bar */}
        <BrokerSponsorSlot placement="top_liquidity_bar" />

        {/* =====================================================================
            HERO: DUAL CLIENT FUNNEL + INTERACTIVE MT5 TRADEBOOK PRO SHOWCASE
           ===================================================================== */}
        <section className="border-b border-white/[0.08] bg-transparent">
          <div className="mx-auto grid max-w-[1440px] gap-8 px-4 py-8 sm:px-8 lg:grid-cols-[1.06fr_0.94fr] lg:items-start lg:gap-12 lg:px-10 lg:py-14">
            {/* Left Column: Clear Positioning, Capabilities Strip & Webinar Spotlight */}
            <div className="flex flex-col justify-between gap-8">
              <div className="space-y-5">
                <p className="text-xs font-medium tracking-wide text-[#D4AF37]">
                  {language === "en" ? `${cms.hero_eyebrow} · Est. 2018` : `${t("badge_research")} · Est. 2018`}
                </p>

                <h1 className="max-w-xl text-3xl font-bold leading-[1.12] tracking-[-0.025em] text-[#F8FAFC] sm:text-4xl lg:text-[46px]">
                  {language === "en" ? cms.hero_title : `${t("hero_world_class")} ${t("hero_inst_fx")} ${t("hero_macro")}`}
                </h1>
                <p className="max-w-lg text-[15px] leading-relaxed text-[#D1D5DB]">
                  {language === "en" ? cms.hero_subtitle : t("hero_sub")}
                </p>
                <div className="grid grid-cols-1 gap-3 pt-1 sm:flex sm:flex-wrap sm:items-center">
                  <Link
                    to={isProMember ? "/journal" : cms.primary_cta_url}
                    className="fi-btn-gold inline-flex h-11 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#F3DC8E] via-[#D4AF37] to-[#C2972B] px-6 text-sm font-semibold text-[#05070B] shadow-[0_10px_28px_rgba(212,175,55,0.24)] transition hover:brightness-105"
                  >
                    {isProMember ? "Open Tradebook Pro" : language === "en" ? cms.primary_cta_label : t("cta_request")} <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to={cms.secondary_cta_url}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/15 bg-[#0B101B] px-5 text-sm font-medium text-[#F8FAFC] transition hover:border-[#D4AF37]/50"
                  >
                    {language === "en" ? cms.secondary_cta_label : t("cta_results")} <ArrowUpRight className="h-4 w-4 text-[#D4AF37]" />
                  </Link>
                  <Link
                    to="/calendar"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/15 bg-[#0B101B] px-5 text-sm font-medium text-[#F8FAFC] transition hover:border-[#D4AF37]/50"
                  >
                    <CalendarDays className="h-4 w-4 text-[#D4AF37]" />
                    Economic Calendar
                  </Link>
                </div>

                {/* Hairline Architectural Workflow Strip */}
                <div className="grid grid-cols-1 gap-4 border-t border-white/[0.08] pt-5 sm:grid-cols-3 sm:gap-0">
                  <Link
                    to="/journal"
                    className="group sm:pr-5 transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-[#D4AF37]">
                      <span>MT5 &amp; Tradebook</span>
                      <ArrowUpRight className="h-3.5 w-3.5 opacity-60 group-hover:opacity-100" />
                    </div>
                    <p className="mt-1 text-[13px] leading-snug text-[#D1D5DB]">
                      Read-only sync &amp; instant FX, Gold &amp; Crypto logging.
                    </p>
                  </Link>
                  <Link
                    to="/calculators/crypto"
                    className="group sm:border-l sm:border-white/[0.08] sm:px-5 transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-[#38BDF8]">
                      <span>Pre-Trade Risk Audit</span>
                      <ArrowUpRight className="h-3.5 w-3.5 opacity-60 group-hover:opacity-100" />
                    </div>
                    <p className="mt-1 text-[13px] leading-snug text-[#D1D5DB]">
                      Exact lot sizing, liquidation buffers &amp; drawdown gates.
                    </p>
                  </Link>
                  <Link
                    to="/intelligence"
                    className="group sm:border-l sm:border-white/[0.08] sm:pl-5 transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-emerald-400">
                      <span>24/7 Macro Wire</span>
                      <ArrowUpRight className="h-3.5 w-3.5 opacity-60 group-hover:opacity-100" />
                    </div>
                    <p className="mt-1 text-[13px] leading-snug text-[#D1D5DB]">
                      Live CPI, FOMC &amp; Gold flows with scenario tables.
                    </p>
                  </Link>
                </div>
              </div>

              {/* CRM-Controlled Upcoming/Live Webinar Spotlight + Countdown */}
              {cms.show_webinar_spotlight && (
                <div className="border-t border-white/[0.08] pt-5">
                  {featuredWebinar ? (
                    <div className="grid items-center gap-4 sm:grid-cols-[165px_1fr]">
                      <div className="relative aspect-video overflow-hidden rounded-lg border border-white/10 bg-[#0D121D]">
                        <img
                          src={featuredWebinar.cover_image_url || featuredWebinar.webinar_image_url || DEFAULT_FALLBACK_COVER}
                          alt={featuredWebinar.title}
                          onError={(e) => {
                            e.currentTarget.src = DEFAULT_FALLBACK_COVER;
                          }}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute left-2 top-2 rounded bg-[#06080D]/90 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-[#D4AF37]">
                          {featuredWebinar.status === "live" || countdown?.isLiveNow ? "LIVE NOW" : "NEXT SESSION"}
                        </span>
                      </div>

                      <div className="flex flex-col justify-between gap-2">
                        <div className="space-y-1">
                          {(featuredWebinar.sponsor_brand_name || featuredWebinar.sponsor_broker_name) && (
                            <div className="font-mono text-[10px] text-[#38BDF8]">
                              Sponsor: {featuredWebinar.sponsor_brand_name || featuredWebinar.sponsor_broker_name}
                            </div>
                          )}
                          <h2 className="text-sm sm:text-base font-semibold leading-snug text-white">
                            {featuredWebinar.title}
                          </h2>
                          {featuredWebinar.show_countdown !== false && countdown && !countdown.isLiveNow && (
                            <div className="inline-flex items-center gap-2 font-mono text-[11px] tabular-nums text-[#D4AF37]">
                              <Clock className="h-3 w-3 shrink-0" />
                              <span>
                                Starts in {countdown.days}d : {countdown.hours}h : {countdown.mins}m : {countdown.secs}s
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/webinars/${featuredWebinar.id}`}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#D4AF37]/45 bg-[#D4AF37]/10 px-3.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#F8FAFC] transition hover:bg-[#D4AF37] hover:text-[#06080D]"
                          >
                            {featuredWebinar.status === "live" ? "Join Live" : "Reserve Seat"} <ArrowRight className="h-3 w-3" />
                          </Link>
                          <Link
                            to="/academy"
                            className="inline-flex h-8 items-center rounded-lg border border-white/15 px-3 font-mono text-[11px] text-slate-300 transition hover:border-white/30 hover:text-white"
                          >
                            Free Track 01 Manual
                          </Link>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="font-mono text-[10px] uppercase tracking-wider text-[#D4AF37]">
                          Live Desk Briefings
                        </div>
                        <p className="mt-0.5 text-xs text-[#E2E8F0]">
                          Weekly macro &amp; prop risk breakdowns run live with partner brokers. Explore Free Track 01 anytime.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link
                          to="/webinars"
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/15 px-3 font-mono text-[11px] text-slate-200 hover:border-[#D4AF37]"
                        >
                          Webinars
                        </Link>
                        <Link
                          to="/academy"
                          className="inline-flex h-8 items-center rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 font-mono text-[11px] text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#06080D]"
                        >
                          Free Track 01
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right Column: Live Interactive Tradebook Pro Widget + High-Impact Calendar */}
            <div className="space-y-5">
              <TradebookHeroWidget />

              {cms.show_calendar_block && (
                <div className="rounded-2xl border border-white/10 bg-[#080C14] p-4 sm:p-5">
                  <div className="flex items-center justify-between border-b border-white/[0.08] pb-2.5">
                    <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-white">
                      High-Volatility Catalysts Ahead
                    </span>
                    <Link
                      to="/calendar"
                      className="font-mono text-[11px] font-semibold text-[#D4AF37] hover:underline"
                    >
                      Full Calendar &rarr;
                    </Link>
                  </div>

                  <div className="mt-2 divide-y divide-white/[0.06] text-xs">
                    {calendarPreview.length === 0 ? (
                      <Link to="/calendar" className="block py-3 text-slate-400 hover:text-[#D4AF37]">
                        View weekly &amp; monthly macro catalyst schedule &rarr;
                      </Link>
                    ) : (
                      calendarPreview.map((ev) => {
                        const title = ev.title || ev.event_name || "Macro Release";
                        const dateStr = ev.scheduled_at || ev.scheduled_time;
                        const formattedTime = dateStr
                          ? new Date(dateStr).toLocaleString(undefined, {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                          : "Scheduled";
                        return (
                          <Link
                            key={ev.id}
                            to={`/calendar/${(ev.currency || "usd").toLowerCase()}`}
                            className="group flex items-center justify-between gap-3 py-2.5 transition hover:bg-white/[0.02]"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 font-mono text-[10px]">
                                <span className="font-bold text-[#38BDF8]">{ev.currency}</span>
                                <span
                                  className={`font-bold uppercase ${ev.impact === "high" || ev.impact === "extreme"
                                    ? "text-rose-400"
                                    : "text-amber-300"
                                    }`}
                                >
                                  {ev.impact}
                                </span>
                                <span className="text-slate-400">{formattedTime}</span>
                              </div>
                              <div className="mt-0.5 truncate font-medium text-slate-200 group-hover:text-[#D4AF37]">
                                {title}
                              </div>
                            </div>
                            <span className="font-mono text-[10px] text-[#D4AF37] shrink-0">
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
            SECTION 2: SPONSORED PRODUCT SPOTLIGHT - FREE VS TRADEBOOK PRO ($10/30D)
           ===================================================================== */}
        {cms.show_pro_tradebook_block && (
          <section className="border-b border-white/[0.10] bg-[#0B1427]/55 px-4 py-10 sm:px-8 lg:px-10">
            <div className="mx-auto max-w-[1440px] space-y-6">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
                    Flagship Execution Diary · Strict Pro $10 / 30d
                  </div>
                  <h2 className="mt-1.5 text-xl font-bold tracking-tight text-white sm:text-3xl">
                    Built to save $1,000+ in repeated SL &amp; tilt mistakes
                  </h2>
                </div>
                <Link
                  to="/journal"
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#D4AF37] hover:underline"
                >
                  Open Live Tradebook <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="grid gap-10 border-t border-white/[0.08] pt-8 md:grid-cols-2 md:gap-12">
                {TRADEBOOK_COMPARISON.map((plan) => (
                  <div
                    key={plan.tier}
                    className={`flex flex-col justify-between ${
                      plan.highlight ? "md:border-l md:border-white/[0.08] md:pl-10" : ""
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
                        <div>
                          <div className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#D4AF37]">
                            {plan.tier}
                          </div>
                          <div className="mt-1 text-xl font-semibold text-white">
                            {plan.highlight ? "Full Guardrail & EA Automation" : "Instant Browser & Mobile Sandbox"}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-mono text-3xl font-black text-white tabular-nums">{plan.price}</span>
                          <span className="block font-mono text-[11px] text-slate-400">{plan.cadence}</span>
                        </div>
                      </div>

                      <div className="mt-5 space-y-3">
                        {plan.features.map((feat) => (
                          <div key={feat} className="flex items-start gap-2.5 text-sm text-slate-300">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                            <span>{feat}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-7">
                      <Link
                        to={plan.highlight && isProMember ? "/journal" : plan.ctaTo}
                        className={`inline-flex h-11 items-center justify-center gap-2 rounded-lg px-6 font-mono text-xs font-bold uppercase tracking-wider transition ${
                          plan.highlight
                            ? isProMember
                              ? "border border-emerald-600/35 bg-emerald-50 text-emerald-700"
                              : "bg-[#D4AF37] text-[#06080D] hover:bg-[#e6c86e]"
                            : "border border-white/15 bg-white/[0.04] text-white hover:border-[#D4AF37]/50"
                        }`}
                      >
                        {plan.highlight && isProMember ? "PRO DESK ACTIVE · Open Journal" : plan.ctaLabel} <ArrowRight className="h-3.5 w-3.5" />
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
          <section className="border-b border-white/[0.08] bg-transparent px-4 py-14 sm:px-8 lg:px-10">
            <div className="mx-auto max-w-[1440px] space-y-6">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                  <h2 className="text-2xl font-bold tracking-[-0.025em] text-[#F8FAFC] sm:text-3xl">
                    Real-time Gold, FX &amp; Macro Research Briefings
                  </h2>
                  <p className="mt-1.5 text-sm text-[#D1D5DB]">
                    Live institutional news wire with asset bias levels and high-impact macro scenarios.
                  </p>
                </div>
                <Link
                  to="/intelligence"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#D4AF37] hover:text-[#F3DC8E] transition-colors"
                >
                  Open Market Intelligence <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              {leadNews ? (
                <div className="grid gap-10 border-t border-white/[0.08] pt-8 lg:grid-cols-12">
                  <article className="group flex flex-col justify-between lg:col-span-7">
                    <div>
                      <Link
                        to={`/intelligence/${encodeURIComponent(leadNews.id)}`}
                        state={{ article: leadNews }}
                        className="relative block aspect-video w-full overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B101B]"
                      >
                        <img
                          src={
                            proxyNewsImage(leadNews.imageUrl, leadNews.category, leadNews.headline) ||
                            getCategoryCoverImage(leadNews.category, leadNews.headline)
                          }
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
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                      </Link>
                      <div className="mt-4 flex flex-wrap items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wide text-[#38BDF8]">
                        <span>{leadNews.category.replace("_", " ")}</span>
                        <span className="text-white/25">·</span>
                        <span>{leadNews.impact} IMPACT</span>
                        <span className="text-white/25">·</span>
                        <span className="text-[#D4AF37]">DESK SCENARIO READY</span>
                      </div>
                      <Link to={`/intelligence/${encodeURIComponent(leadNews.id)}`} state={{ article: leadNews }}>
                        <h3 className="mt-2 text-2xl sm:text-3xl font-bold leading-snug text-[#F8FAFC] group-hover:text-[#F3DC8E] transition-colors">
                          {leadNews.headline}
                        </h3>
                      </Link>
                      <p className="mt-3 line-clamp-3 text-[15px] leading-relaxed text-[#D1D5DB]">
                        {leadNews.summary}
                      </p>
                    </div>
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-2">
                      <Link
                        to={`/intelligence/${encodeURIComponent(leadNews.id)}`}
                        state={{ article: leadNews }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#D4AF37] px-5 py-2.5 text-xs font-semibold text-[#05070B] hover:bg-[#E6C25A] transition-colors"
                      >
                        Read Full Briefing <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      <span className="text-xs font-medium text-[#9CA3AF]">IFXTrades Market Desk</span>
                    </div>
                  </article>

                  <div className="divide-y divide-white/[0.08] lg:border-l lg:border-white/[0.08] lg:pl-8 lg:col-span-5">
                    {secondaryNews.map((item) => (
                      <Link
                        key={item.id}
                        to={`/intelligence/${encodeURIComponent(item.id)}`}
                        state={{ article: item }}
                        className="group flex items-start gap-4 py-4 transition hover:bg-white/[0.02]"
                      >
                        <img
                          src={
                            proxyNewsImage(item.imageUrl, item.category, item.headline) ||
                            getCategoryCoverImage(item.category, item.headline)
                          }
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
                          className="h-20 w-28 shrink-0 rounded-xl border border-white/[0.08] object-cover bg-[#0B101B]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-mono text-[10px] font-semibold uppercase tracking-wide text-[#38BDF8]">
                            {item.category.replace("_", " ")} · {item.impact}
                          </div>
                          <h3 className="mt-1 line-clamp-2 text-sm font-semibold leading-snug text-[#F8FAFC] group-hover:text-[#F3DC8E] transition-colors">
                            {item.headline}
                          </h3>
                          <div className="mt-1 text-xs font-medium text-[#9CA3AF]">
                            Read scenario brief &rarr;
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 sm:flex-row sm:items-center">
                  <div className="flex items-center gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/30 bg-[#05070B] text-[#D4AF37]">
                      <Radio className="h-5 w-5 animate-pulse" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-[#F8FAFC]">
                        Syncing Live Gold, FX &amp; Central Bank Wire
                      </h3>
                      <p className="mt-0.5 text-sm text-[#D1D5DB]">
                        Pulling latest verified headlines and real-time cover media from the IFXTrades desk feed.
                      </p>
                    </div>
                  </div>
                  <Link
                    to="/intelligence"
                    className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-[#D4AF37] px-5 text-xs font-semibold text-[#05070B] hover:bg-[#E6C25A] transition-colors"
                  >
                    Open Market Wire <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}

              <BrokerSponsorSlot placement="news_feed_inline" />
            </div>
          </section>
        )}

        {/* =====================================================================
            SECTION 4: UNIFIED WORKSPACE BENTO SUITE + CALCULATOR SHORTCUTS
           ===================================================================== */}
        <InstitutionalSuiteBento />

        <div className="border-b border-white/[0.10] bg-transparent px-4 py-4 sm:px-8 lg:px-10">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 font-mono text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Quick Risk Calculators:
              </span>
              {PAIR_CALCULATOR_LINKS.map((lnk) => (
                <Link
                  key={lnk.to}
                  to={lnk.to}
                  className="rounded-lg border border-white/15 bg-[#0D121D] px-3 py-1.5 font-mono text-xs font-semibold text-slate-200 transition hover:border-[#D4AF37] hover:text-[#D4AF37]"
                >
                  {lnk.label}
                </Link>
              ))}
            </div>
            <div className="flex items-center gap-4 font-mono text-xs font-semibold">
              <Link to="/community" className="inline-flex items-center gap-1.5 text-slate-300 hover:text-[#D4AF37]">
                <MessageSquare className="h-3.5 w-3.5" /> Community Desk
              </Link>
              <Link to="/webinars" className="inline-flex items-center gap-1.5 text-slate-300 hover:text-[#D4AF37]">
                <Video className="h-3.5 w-3.5" /> Webinars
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
            SECTION 6: RESEARCH & ACADEMY PLAYBOOKS
           ===================================================================== */}
        <section className="border-b border-white/[0.08] bg-[#0B101B]/55 px-4 py-14 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-[1440px] space-y-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <h2 className="text-2xl font-bold tracking-[-0.025em] text-[#F8FAFC] sm:text-3xl">
                Quantitative Courses &amp; Playbooks
              </h2>
              <Link
                to="/academy#research-briefs"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#D4AF37] hover:text-[#F3DC8E] transition-colors"
              >
                Open Courses Hub <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid gap-8 md:grid-cols-3">
              {blogs.map((post) => (
                <Link
                  key={post.slug}
                  to={`/blog/${post.slug}`}
                  className="group flex flex-col"
                >
                  <div className="aspect-[1200/630] w-full overflow-hidden rounded-xl bg-[#06080D]">
                    <img
                      src={post.image_url || DEFAULT_FALLBACK_COVER}
                      alt={post.title}
                      onError={(e) => {
                        e.currentTarget.src = DEFAULT_FALLBACK_COVER;
                      }}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between pt-4">
                    <div>
                      <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-wider">
                        <span className="font-semibold text-[#38BDF8]">{post.category}</span>
                        <span className="text-slate-400">{post.reading_time}</span>
                      </div>
                      <h3 className="mt-2 text-lg font-semibold leading-snug text-white group-hover:text-[#D4AF37]">
                        {post.title}
                      </h3>
                    </div>
                    <div className="mt-3 flex items-center justify-between font-mono text-xs text-slate-400">
                      <span>{post.author}</span>
                      <span className="inline-flex items-center gap-1 text-[#D4AF37]">
                        Read <BookOpen className="h-3.5 w-3.5" />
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
        <section id="project-review" className="bg-transparent px-4 py-14 sm:px-8 lg:px-10">
          <div className="mx-auto grid max-w-[1440px] gap-10 lg:grid-cols-[0.9fr_1.1fr]">
            <div className="space-y-4">
              <h2 className="text-2xl font-bold tracking-[-0.025em] text-[#F8FAFC] sm:text-3xl">
                Custom MQL4, MQL5, Python &amp; Pine systems.
              </h2>
              <p className="text-sm leading-6 text-[#D1D5DB]">
                Explicit rule engineering built to your exact execution constraints, delivered with documented source code.
              </p>

              <div className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
                {CUSTOM_ALGO_STEPS.map((step) => (
                  <div key={step.n} className="flex items-baseline gap-3 py-3">
                    <span className="font-mono text-xs font-semibold text-[#D4AF37] tabular-nums shrink-0">
                      {step.n}
                    </span>
                    <div className="text-sm">
                      <span className="font-semibold text-[#F8FAFC]">{step.title}</span>
                      <span className="text-[#D1D5DB]"> — {step.detail}</span>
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
