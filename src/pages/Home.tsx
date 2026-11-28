import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Building2,
  Calculator,
  CalendarDays,
  CheckCircle2,
  Clock,
  Cpu,
  GraduationCap,
  MessageSquare,
  Newspaper,
  Radio,
  ShieldCheck,
  Sparkles,
  Terminal,
  Video,
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { proxyNewsImage } from "../utils/newsImageProxy";
import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";
import { ProjectReviewIntake } from "../components/algo/ProjectReviewIntake";
import { getAllMdxBlogs, getAllMdxBrokers } from "../lib/content/mdxEngine";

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
  hero_title: "Precision Tradebook, Micro News & Custom Desk Systems.",
  hero_subtitle:
    "Log MT5 executions in one click, catch high-impact CPI/FOMC catalysts early, and eliminate costly stop-loss mistakes.",
  primary_cta_label: "Open Tradebook",
  primary_cta_url: "/journal",
  secondary_cta_label: "Micro News",
  secondary_cta_url: "/intelligence",
  show_webinar_spotlight: true,
  show_ai_briefings_block: true,
  show_calendar_block: true,
  show_pro_tradebook_block: true,
};

const PRO_TRADEBOOK_PERKS = [
  "Mobile & Desktop MT5-style SELL / Lots / BUY ticket with pair search",
  "Private WhatsApp & Telegram alerts 15m before CPI, FOMC & NFP",
  "Real-time No-SL & tilt guardrails saving $1,000+ in repeat errors",
  "Automated monthly tear-sheet email report + MT4/MT5 EA sync",
];

const PRODUCT_TOOLS = [
  {
    icon: Terminal,
    tag: "FREE + $10/MO PRO",
    title: "Tradebook & Risk Diary",
    desc: "Try 10 local trades free with the MT5 quick ticket, or unlock Pro alerts, EA sync, and monthly reports.",
    to: "/journal",
    cta: "Open Tradebook",
  },
  {
    icon: CalendarDays,
    tag: "WEEKLY + MONTHLY",
    title: "Economic Calendar",
    desc: "Dual-view macro releases with Google Calendar export so you never get blindsided by Tier-1 spikes.",
    to: "/calendar",
    cta: "Open Calendar",
  },
  {
    icon: Radio,
    tag: "AI SCENARIO WIRE",
    title: "Markets & AI Briefings",
    desc: "FX, bullion, oil, and crypto coverage paired with structured AI scenario & yield-impact analysis.",
    to: "/intelligence",
    cta: "Read Briefs",
  },
  {
    icon: GraduationCap,
    tag: "FREE TRACK 01",
    title: "Research & Academy",
    desc: "6-lesson zero-to-mastery trading manual free forever, paired with quantitative research briefs.",
    to: "/academy",
    cta: "Start Manual",
  },
  {
    icon: Calculator,
    tag: "10 RISK TOOLS",
    title: "Trading Calculators",
    desc: "Position sizing, pip values, margin leverage, Kelly math, and prop drawdown thresholds.",
    to: "/calculators",
    cta: "Open Tools",
  },
  {
    icon: Cpu,
    tag: "CUSTOM SOURCE",
    title: "Custom Algo Desk",
    desc: "Commission white-box MT4/MT5, Pine, or Python systems with full source code handover.",
    to: "/algorithms",
    cta: "Scope Build",
  },
];

const CUSTOM_ALGO_STEPS = [
  { n: "01", title: "Submit rule spec", detail: "Outline entries, exits, and risk constraints." },
  { n: "02", title: "Edge-case review", detail: "Lock spread gates and invalidation triggers." },
  { n: "03", title: "Fixed quote", detail: "Clear deliverables before coding starts." },
  { n: "04", title: "Source handover", detail: "Compiled binary plus clean documented code." },
];

const DEFAULT_FALLBACK_COVER = "/generated/blogs/fomc-liquidity-gold-execution-mechanics.webp";

const BROKER_LOGO_MAP: Record<string, string> = {
  "exness-instant-settlement": "/exness.svg",
  "ic-markets-raw-pricing": "/icmarkets.svg",
  "pepperstone-ecn-desk": "/pepperstone.svg",
  "vantage-markets-institutional": "/vantage.svg",
};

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
  const [cms, setCms] = useState<HomeCmsConfig>(DEFAULT_HOME_CMS);
  const [calendarPreview, setCalendarPreview] = useState<UpcomingRelease[]>([]);
  const [newsPreview, setNewsPreview] = useState<LiveNewsCardItem[]>([]);
  const [featuredWebinar, setFeaturedWebinar] = useState<HomeWebinarItem | null>(null);
  const [, setTick] = useState(0);

  const blogs = getAllMdxBlogs().slice(0, 3);
  const brokers = getAllMdxBrokers().slice(0, 4);

  useEffect(() => {
    let active = true;

    fetch("/api/public/site-config")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.data?.homepage) {
          setCms((prev) => ({ ...prev, ...json.data.homepage }));
        }
      })
      .catch(() => {});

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
      .catch(() => {});

    fetch("/api/news?limit=5")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        const items = Array.isArray(json?.news) ? (json.news as LiveNewsCardItem[]) : [];
        if (active) setNewsPreview(items);
      })
      .catch(() => {});

    fetch("/api/webinars")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        const list = Array.isArray(json?.data) ? (json.data as HomeWebinarItem[]) : [];
        // Strictly select ONLY active live or future upcoming CRM webinars (never stale replays)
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
      .catch(() => {});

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
        title="IFXTrades — Tradebook, Micro News & Quantitative Infrastructure"
        description="Log MT5 trades fast, get Desk Scenario Briefings & high-impact economic release alerts, join live CRM webinars, or commission white-box algorithms."
        path="/"
        keywords={[
          "IFXTrades",
          "forex trading journal",
          "economic calendar",
          "AI forex market news",
          "quantitative trading academy",
          "custom trading algorithms",
        ]}
      />

      <div className="min-h-screen bg-[#06080D] text-[#F8FAFC]">
        {/* Sleek 36px Sponsored Partner Bar */}
        <BrokerSponsorSlot placement="top_liquidity_bar" />

        {/* =====================================================================
            HERO: MOBILE-FIRST EXECUTIVE DESK + LIVE CRM WEBINAR COUNTDOWN
           ===================================================================== */}
        <section className="border-b border-white/[0.08] bg-[#06080D]">
          <div className="mx-auto grid max-w-[1440px] lg:grid-cols-[1.08fr_0.92fr] lg:divide-x lg:divide-white/[0.08]">
            {/* Left Column: Crisp Copy, Clean Mobile CTA Hierarchy & Live Webinar Timer */}
            <div className="flex flex-col justify-between gap-7 px-4 py-7 sm:px-8 lg:px-10 lg:py-12">
              <div className="space-y-4">
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
                  {cms.hero_eyebrow}
                </div>

                <h1 className="max-w-xl text-[26px] font-bold leading-[1.12] tracking-[-0.025em] text-[#F8FAFC] sm:text-4xl lg:text-[42px]">
                  {cms.hero_title}
                </h1>

                <p className="max-w-lg text-sm leading-relaxed text-[#CBD5E1]">
                  {cms.hero_subtitle}
                </p>

                <div className="grid grid-cols-2 gap-2.5 pt-2 sm:flex sm:flex-wrap sm:items-center">
                  <Link
                    to={cms.primary_cta_url}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#D4AF37]/60 bg-[#D4AF37]/15 px-5 font-mono text-xs font-bold uppercase tracking-wider text-[#F8FAFC] backdrop-blur-md transition hover:bg-[#D4AF37] hover:text-[#06080D]"
                  >
                    {cms.primary_cta_label} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    to={cms.secondary_cta_url}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-4 font-mono text-xs font-semibold uppercase tracking-wider text-slate-200 backdrop-blur-md transition hover:border-[#D4AF37]/50 hover:text-white"
                  >
                    {cms.secondary_cta_label} <ArrowUpRight className="h-3.5 w-3.5 text-[#D4AF37]" />
                  </Link>
                  <Link
                    to="/calendar"
                    className="col-span-2 inline-flex h-9 items-center justify-center sm:justify-start gap-1.5 px-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#D4AF37] hover:underline"
                  >
                    <CalendarDays className="h-3.5 w-3.5" />
                    Economic Calendar
                  </Link>
                </div>
              </div>

              {/* CRM-Controlled Upcoming/Live Webinar Spotlight + Live Countdown */}
              {cms.show_webinar_spotlight && (
                <div className="border-t border-white/[0.08] pt-6">
                  {featuredWebinar ? (
                    <div className="grid items-center gap-4 sm:grid-cols-[170px_1fr]">
                      <div className="relative aspect-video overflow-hidden rounded-lg bg-[#0D121D]">
                        <img
                          src={featuredWebinar.cover_image_url || featuredWebinar.webinar_image_url || DEFAULT_FALLBACK_COVER}
                          alt={featuredWebinar.title}
                          onError={(e) => {
                            e.currentTarget.src = DEFAULT_FALLBACK_COVER;
                          }}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute left-2 top-2 rounded bg-[#06080D]/85 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-[#D4AF37] backdrop-blur-sm">
                          {featuredWebinar.status === "live" || countdown?.isLiveNow ? "LIVE NOW" : "NEXT SESSION"}
                        </span>
                      </div>

                      <div className="flex flex-col justify-between gap-2.5">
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
                            <div className="inline-flex items-center gap-2 font-mono text-[11px] text-[#D4AF37]">
                              <Clock className="h-3 w-3 shrink-0" />
                              <span>
                                Starts in {countdown.days}d : {countdown.hours}h : {countdown.mins}m : {countdown.secs}s
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <Link
                            to={`/webinars/${featuredWebinar.id}`}
                            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#D4AF37]/45 bg-[#D4AF37]/[0.1] px-4 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#F8FAFC] backdrop-blur-md transition hover:bg-[#D4AF37] hover:text-[#06080D]"
                          >
                            {featuredWebinar.status === "live" ? "Join Live" : "Reserve Seat"} <ArrowRight className="h-3 w-3" />
                          </Link>
                          <Link
                            to="/academy"
                            className="inline-flex h-9 items-center rounded-full border border-white/15 px-3.5 font-mono text-[11px] text-slate-300 transition hover:border-white/30 hover:text-white"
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
                        <p className="mt-0.5 text-xs text-slate-300">
                          Next live macro session is being scheduled in CRM. Explore session replays or start Free Track 01.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link
                          to="/webinars"
                          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/15 px-3.5 font-mono text-[11px] text-slate-200 hover:border-[#D4AF37]"
                        >
                          Session Archive
                        </Link>
                        <Link
                          to="/academy"
                          className="inline-flex h-8 items-center rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3.5 font-mono text-[11px] text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#06080D]"
                        >
                          Free Track 01
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right Column: $10/mo Pro Tradebook Value + High-Impact Calendar Catalysts */}
            <div className="flex flex-col justify-between gap-7 border-t border-white/[0.08] bg-[#080C14]/70 px-4 py-7 sm:px-8 lg:border-t-0 lg:py-12">
              {cms.show_pro_tradebook_block && (
                <div className="border-l-2 border-[#D4AF37]/70 pl-4 space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#D4AF37]">
                        Tradebook Pro · Monthly Pass
                      </span>
                      <h2 className="mt-0.5 text-lg font-bold text-white">
                        Stop losing $1,000+ to repeat SL mistakes
                      </h2>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-xl font-black text-[#D4AF37]">$10</div>
                      <div className="font-mono text-[10px] text-slate-400">per 30 days</div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {PRO_TRADEBOOK_PERKS.map((perk) => (
                      <div key={perk} className="flex items-start gap-2 text-xs text-slate-300">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        <span>{perk}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span className="font-mono text-[11px] text-slate-400">
                      10 free MT5 tickets · Installable mobile shortcut
                    </span>
                    <Link
                      to="/journal"
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#D4AF37]/50 bg-[#D4AF37]/15 px-4 font-mono text-[11px] font-bold uppercase tracking-wider text-[#F8FAFC] backdrop-blur-md transition hover:bg-[#D4AF37] hover:text-[#06080D]"
                    >
                      Launch Tradebook <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              )}

              {/* High-Impact Economic Releases Preview */}
              {cms.show_calendar_block && (
                <div>
                  <div className="flex items-center justify-between border-b border-white/[0.08] pb-2.5">
                    <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-white">
                      High-Volatility Releases Ahead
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
                      <Link to="/calendar" className="block py-4 text-slate-400 hover:text-[#D4AF37]">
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
                            to="/calendar"
                            className="group flex items-center justify-between gap-3 py-2.5 transition hover:bg-white/[0.02]"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 font-mono text-[10px]">
                                <span className="font-bold text-[#38BDF8]">{ev.currency}</span>
                                <span
                                  className={`font-bold uppercase ${
                                    ev.impact === "high" || ev.impact === "extreme"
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
            SECTION 2: AI MACRO SCENARIO & MARKET NEWS ENGINE
           ===================================================================== */}
        {cms.show_ai_briefings_block && (
          <section className="border-b border-white/[0.08] bg-[#080B11] px-4 py-10 sm:px-8 lg:px-10">
            <div className="mx-auto max-w-[1440px] space-y-6">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                  <div className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
                    <Sparkles className="h-3.5 w-3.5" /> Micro News &amp; Scenario Engine
                  </div>
                  <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-white sm:text-2xl">
                    Real-time news broken down into Gold, FX &amp; yield scenarios
                  </h2>
                </div>
                <Link
                  to="/intelligence"
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#D4AF37] hover:underline"
                >
                  Open Live Micro News <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {leadNews ? (
                <div className="grid gap-6 lg:grid-cols-12">
                  <article className="group flex flex-col justify-between border-t border-white/10 pt-4 lg:col-span-6">
                    <div>
                      <Link
                        to={`/intelligence/${leadNews.id}`}
                        state={{ article: leadNews }}
                        className="relative block aspect-[16/9] w-full overflow-hidden rounded-lg bg-[#06080D]"
                      >
                        <img
                          src={proxyNewsImage(leadNews.imageUrl) || DEFAULT_FALLBACK_COVER}
                          alt={leadNews.headline}
                          onError={(e) => {
                            e.currentTarget.src = DEFAULT_FALLBACK_COVER;
                          }}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                      </Link>
                      <div className="mt-3 font-mono text-[10px] text-[#38BDF8] uppercase">
                        {leadNews.category.replace("_", " ")} · {leadNews.impact} IMPACT · DESK SCENARIO READY
                      </div>
                      <Link to={`/intelligence/${leadNews.id}`} state={{ article: leadNews }}>
                        <h3 className="mt-1.5 text-lg sm:text-xl font-semibold leading-snug text-white group-hover:text-[#D4AF37]">
                          {leadNews.headline}
                        </h3>
                      </Link>
                      <p className="mt-2 line-clamp-2 text-xs sm:text-sm leading-relaxed text-slate-300">
                        {leadNews.summary}
                      </p>
                    </div>
                    <div className="mt-4">
                      <Link
                        to={`/intelligence/${leadNews.id}`}
                        state={{ article: leadNews }}
                        className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#D4AF37] hover:underline"
                      >
                        Open Desk Scenario Brief <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </article>

                  <div className="divide-y divide-white/[0.08] lg:col-span-6">
                    {secondaryNews.map((item) => (
                      <Link
                        key={item.id}
                        to={`/intelligence/${item.id}`}
                        state={{ article: item }}
                        className="group flex items-start gap-4 py-3.5 transition hover:bg-white/[0.02]"
                      >
                        <img
                          src={proxyNewsImage(item.imageUrl) || DEFAULT_FALLBACK_COVER}
                          alt={item.headline}
                          onError={(e) => {
                            e.currentTarget.src = DEFAULT_FALLBACK_COVER;
                          }}
                          className="h-16 w-24 shrink-0 rounded object-cover bg-[#06080D]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-mono text-[10px] uppercase text-[#38BDF8]">
                            {item.category.replace("_", " ")} · {item.impact}
                          </div>
                          <h3 className="mt-1 line-clamp-2 text-sm font-semibold leading-snug text-white group-hover:text-[#D4AF37]">
                            {item.headline}
                          </h3>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-4">
                  {[0, 1, 2, 3].map((idx) => (
                    <div key={idx} className="h-44 animate-pulse rounded-xl border border-white/10 bg-[#0D121D]" />
                  ))}
                </div>
              )}

              <BrokerSponsorSlot placement="news_feed_inline" />
            </div>
          </section>
        )}

        {/* =====================================================================
            SECTION 3: PLATFORM MODULES (HAIRLINE ARCHITECTURAL GRID)
           ===================================================================== */}
        <section className="border-b border-white/[0.08] px-4 py-10 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-[1440px] space-y-8">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <h2 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
                Platform Modules
              </h2>
              <div className="flex items-center gap-4 font-mono text-xs">
                <Link to="/community" className="inline-flex items-center gap-1.5 text-slate-300 hover:text-[#D4AF37]">
                  <MessageSquare className="h-3.5 w-3.5" /> Community &amp; WhatsApp
                </Link>
                <Link to="/webinars" className="inline-flex items-center gap-1.5 text-slate-300 hover:text-[#D4AF37]">
                  <Video className="h-3.5 w-3.5" /> Webinars
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 divide-y divide-white/[0.08] md:grid-cols-2 md:divide-y-0 md:gap-8 lg:grid-cols-3">
              {PRODUCT_TOOLS.map((item) => {
                const Icon = item.icon;
                return (
                  <article
                    key={item.to}
                    className="flex flex-col justify-between py-5 md:border-t md:border-white/[0.08] md:py-0 md:pt-5"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#38BDF8]">
                          {item.tag}
                        </span>
                        <Icon className="h-4 w-4 text-[#D4AF37]" />
                      </div>
                      <h3 className="mt-2.5 text-base font-semibold text-white">{item.title}</h3>
                      <p className="mt-1.5 text-xs leading-5 text-slate-400">{item.desc}</p>
                    </div>
                    <div className="mt-4">
                      <Link
                        to={item.to}
                        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/[0.06] px-3.5 font-mono text-[11px] font-semibold text-[#F8FAFC] transition hover:bg-[#D4AF37] hover:text-[#06080D]"
                      >
                        {item.cta} <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* =====================================================================
            SECTION 4: PARTNER VENUE BENCHMARKS
           ===================================================================== */}
        <section className="border-b border-white/[0.08] bg-[#080B11] px-4 py-10 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-[1440px] space-y-5">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
                  <Building2 className="h-3.5 w-3.5" /> Partner Execution Venues
                </div>
                <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-white sm:text-2xl">
                  Regulatory licensing &amp; cost disclosures
                </h2>
              </div>
              <Link
                to="/brokers"
                className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#D4AF37] hover:underline"
              >
                Open Directory <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="divide-y divide-white/[0.08] md:hidden">
              {brokers.map((b) => {
                const logoSrc = BROKER_LOGO_MAP[b.slug];
                return (
                  <article key={b.slug} className="py-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-white/10 bg-[#06080D] p-1">
                          {logoSrc ? (
                            <img src={logoSrc} alt={`${b.name} logo`} className="h-full w-full object-contain" />
                          ) : (
                            <Building2 className="h-4 w-4 text-[#D4AF37]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-[#F8FAFC]">{b.name}</h3>
                          <p className="truncate font-mono text-[10px] text-[#CBD5E1]">{b.tier}</p>
                        </div>
                      </div>
                      <Link
                        to={`/brokers#${b.slug}`}
                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/[0.08] px-3.5 font-mono text-[10px] font-semibold uppercase text-[#F8FAFC]"
                      >
                        Inspect
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="hidden overflow-x-auto rounded-xl border border-white/[0.1] bg-[#0D121D] md:block">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="border-b border-white/10 bg-[#06080D] font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-5 py-3">Execution Venue</th>
                    <th className="px-4 py-3">Regulators</th>
                    <th className="px-4 py-3">Score</th>
                    <th className="px-4 py-3">EUR/USD Avg</th>
                    <th className="px-4 py-3">XAU/USD Avg</th>
                    <th className="px-4 py-3">Comm / Lot</th>
                    <th className="px-5 py-3 text-right">Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] font-mono tabular-nums">
                  {brokers.map((b) => {
                    const logoSrc = BROKER_LOGO_MAP[b.slug];
                    return (
                      <tr key={b.slug} className="hover:bg-white/[0.02]">
                        <td className="px-5 py-3.5 font-sans">
                          <div className="flex items-center gap-3">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#06080D] p-1">
                              {logoSrc ? (
                                <img src={logoSrc} alt={`${b.name} logo`} className="h-full w-full object-contain" />
                              ) : (
                                <Building2 className="h-4 w-4 text-[#D4AF37]" />
                              )}
                            </div>
                            <div>
                              <div className="font-semibold text-white">{b.name}</div>
                              <div className="text-[11px] text-slate-400">{b.tier}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-emerald-300">{b.regulators.slice(0, 2).map(r => r.split(" ")[0]).join(" · ")}</td>
                        <td className="px-4 py-3.5 font-bold text-[#D4AF37]">{b.trust_score.toFixed(1)} / 10</td>
                        <td className="px-4 py-3.5 text-white">{b.raw_spread_eurusd.toFixed(2)} pip</td>
                        <td className="px-4 py-3.5 text-white">{b.raw_spread_xauusd.toFixed(2)}</td>
                        <td className="px-4 py-3.5 text-slate-300">${b.commission_per_lot_usd.toFixed(2)} RT</td>
                        <td className="px-5 py-3.5 text-right">
                          <Link
                            to={`/brokers#${b.slug}`}
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-white/15 bg-white/[0.03] px-3 text-[11px] text-slate-200 hover:border-[#D4AF37] hover:text-[#D4AF37]"
                          >
                            Inspect <ArrowUpRight className="h-3 w-3" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex items-start gap-2 text-[11px] text-slate-500">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />
              <span>
                IFXTrades does not hold client funds or execute retail orders. Listed venues are third-party partners.
              </span>
            </div>
          </div>
        </section>

        {/* =====================================================================
            SECTION 5: RESEARCH & ACADEMY PLAYBOOKS
           ===================================================================== */}
        <section className="border-b border-white/[0.08] px-4 py-10 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-[1440px] space-y-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <h2 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
                Research &amp; Quantitative Playbooks
              </h2>
              <Link
                to="/academy#research-briefs"
                className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#D4AF37] hover:underline"
              >
                Open Research &amp; Academy <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {blogs.map((post) => (
                <Link
                  key={post.slug}
                  to={`/blog/${post.slug}`}
                  className="group flex flex-col border-t border-white/10 pt-4 transition hover:border-[#D4AF37]/60"
                >
                  <div className="aspect-[1200/630] w-full overflow-hidden rounded-lg bg-[#0D121D]">
                    <img
                      src={post.image_url || DEFAULT_FALLBACK_COVER}
                      alt={post.title}
                      onError={(e) => {
                        e.currentTarget.src = DEFAULT_FALLBACK_COVER;
                      }}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between pt-3">
                    <div>
                      <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider">
                        <span className="font-semibold text-[#38BDF8]">{post.category}</span>
                        <span className="text-slate-500">{post.reading_time}</span>
                      </div>
                      <h3 className="mt-1.5 text-base font-semibold leading-snug text-white group-hover:text-[#D4AF37]">
                        {post.title}
                      </h3>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between font-mono text-[10px] text-slate-400">
                      <span>{post.author}</span>
                      <span className="inline-flex items-center gap-1 text-[#D4AF37]">
                        Read <BookOpen className="h-3 w-3" />
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* =====================================================================
            SECTION 6: COMPACT STRATEGY INTAKE FORM
           ===================================================================== */}
        <section id="project-review" className="px-4 py-10 sm:px-8 lg:px-10">
          <div className="mx-auto grid max-w-[1440px] gap-8 lg:grid-cols-[0.9fr_1.1fr]">
            <div className="space-y-4">
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
                Bespoke Algo Engineering
              </div>
              <h2 className="text-xl font-semibold tracking-tight text-white sm:text-3xl">
                Custom MQL4, MQL5, Python &amp; Pine systems.
              </h2>
              <p className="text-xs sm:text-sm leading-6 text-slate-400">
                Explicit rule engineering with full source code handover.
              </p>

              <div className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
                {CUSTOM_ALGO_STEPS.map((step) => (
                  <div key={step.n} className="flex items-baseline gap-3 py-2.5">
                    <span className="font-mono text-[10px] font-bold text-[#D4AF37] shrink-0">
                      {step.n}
                    </span>
                    <div className="text-xs">
                      <span className="font-semibold text-white">{step.title}</span>
                      <span className="text-slate-400"> — {step.detail}</span>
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

