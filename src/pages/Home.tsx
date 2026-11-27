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
  Cpu,
  GraduationCap,
  MessageSquare,
  Newspaper,
  Radio,
  ShieldCheck,
  Terminal,
  Video,
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";
import { PaymentGateways } from "../components/home/PaymentGateways";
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
  forecast?: string | number | null;
  previous?: string | number | null;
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
  cadence?: string;
  scheduled_at?: string;
  date_time?: string;
  cover_image_url?: string;
  webinar_image_url?: string;
}

const PRO_TRADEBOOK_PERKS = [
  "MT5-style one-click SELL / Lot Size / BUY ticket with pair search",
  "Automated monthly performance report delivered to your inbox",
  "No-SL & tilt risk guardrails protecting funded evaluations",
  "MT4 / MT5 statement & EA webhook auto-sync",
];

const PRODUCT_TOOLS = [
  {
    icon: Terminal,
    tag: "FREE + $10/MO PRO",
    title: "Tradebook & Risk Diary",
    desc: "Log 10 trades free with the MT5 quick ticket or upgrade to Pro for Risk Guard & monthly email reports.",
    to: "/journal",
    cta: "Open Tradebook",
  },
  {
    icon: CalendarDays,
    tag: "WEEKLY + MONTHLY",
    title: "Economic Calendar",
    desc: "Dual-view macro releases with Google Calendar export so you never miss CPI, FOMC, or NFP.",
    to: "/calendar",
    cta: "Open Calendar",
  },
  {
    icon: Radio,
    tag: "LIVE COVERAGE",
    title: "Markets & Macro News",
    desc: "FX, bullion, oil, indices, and crypto coverage with structured Market Desk Briefings.",
    to: "/intelligence",
    cta: "Read News",
  },
  {
    icon: GraduationCap,
    tag: "TRACK 01 FREE",
    title: "Quantitative Academy",
    desc: "Track 01 is free forever. Complete all 5 tracks, pass Q&A checks, and claim your certificate.",
    to: "/academy",
    cta: "Start Free",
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

export const Home: React.FC = () => {
  const [calendarPreview, setCalendarPreview] = useState<UpcomingRelease[]>([]);
  const [newsPreview, setNewsPreview] = useState<LiveNewsCardItem[]>([]);
  const [webinarPreview, setWebinarPreview] = useState<HomeWebinarItem[]>([]);

  const blogs = getAllMdxBlogs().slice(0, 3);
  const brokers = getAllMdxBrokers().slice(0, 4);

  useEffect(() => {
    let active = true;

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
        if (active) setCalendarPreview(list.slice(0, 3));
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
        if (active) setWebinarPreview(list.slice(0, 2));
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const leadNews = newsPreview[0];
  const secondaryNews = newsPreview.slice(1, 5);
  const featuredWebinar = webinarPreview[0];

  return (
    <>
      <PageMeta
        title="IFXTrades — Tradebook, Market News & Institutional Research"
        description="Log trades with MT5-style speed, follow macro market news and high-impact economic releases, join sponsored webinars, or commission white-box algorithms."
        path="/"
        keywords={[
          "IFXTrades",
          "forex trading journal",
          "economic calendar",
          "forex market news",
          "quantitative trading academy",
          "custom trading algorithms",
        ]}
      />

      <div className="min-h-screen bg-[#06080D] text-[#F8FAFC]">
        {/* Sleek Top Sponsored Bar */}
        <BrokerSponsorSlot placement="top_liquidity_bar" />

        {/* =====================================================================
            HERO: CONCISE FINTECH DESK + $10/MO PRO PERKS + VOLATILITY HOOKS
           ===================================================================== */}
        <section className="border-b border-white/[0.08] bg-[#06080D]">
          <div className="mx-auto grid max-w-[1440px] lg:grid-cols-[1.05fr_0.95fr] lg:divide-x lg:divide-white/[0.08]">
            {/* Left Column: Crisp Copy, Translucent CTAs & Sponsored Webinar Spotlight */}
            <div className="flex flex-col justify-between gap-7 px-4 py-8 sm:px-8 lg:px-10 lg:py-12">
              <div className="space-y-4">
                <h1 className="max-w-xl text-2xl font-bold leading-[1.12] tracking-[-0.025em] text-[#F8FAFC] sm:text-4xl lg:text-[42px]">
                  Disciplined trading tools, macro news &amp; sponsored desks.
                </h1>

                <p className="max-w-lg text-sm leading-relaxed text-[#CBD5E1]">
                  Built for independent forex and gold traders. Log trades fast, track macro catalysts, and protect funded accounts.
                </p>

                <div className="flex flex-wrap items-center gap-2.5 pt-2">
                  <Link
                    to="/journal"
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/[0.12] px-4 font-mono text-xs font-bold uppercase tracking-wider text-[#F8FAFC] backdrop-blur-md transition hover:bg-[#D4AF37] hover:text-[#06080D]"
                  >
                    Open Tradebook <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    to="/intelligence"
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/[0.03] px-4 font-mono text-xs font-semibold uppercase tracking-wider text-slate-200 backdrop-blur-md transition hover:border-[#D4AF37]/50 hover:text-white"
                  >
                    Market News <ArrowUpRight className="h-3.5 w-3.5 text-[#D4AF37]" />
                  </Link>
                  <Link
                    to="/calendar"
                    className="inline-flex h-10 items-center gap-1.5 px-2.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#D4AF37] hover:underline"
                  >
                    <CalendarDays className="h-3.5 w-3.5" />
                    Explore Calendar
                  </Link>
                </div>
              </div>

              {/* Sponsored Webinar Spotlight Card */}
              <div className="overflow-hidden rounded-xl border border-white/[0.1] bg-[#0D121D]/90">
                <div className="grid sm:grid-cols-[180px_1fr]">
                  <div className="relative aspect-video sm:aspect-auto sm:h-full bg-[#06080D]">
                    <img
                      src={featuredWebinar?.cover_image_url || featuredWebinar?.webinar_image_url || "/webinar_masterclass.png"}
                      alt={featuredWebinar?.title || "Sponsored Desk Briefing"}
                      onError={(e) => {
                        e.currentTarget.src = "/webinar_masterclass.png";
                      }}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute left-2.5 top-2.5 rounded border border-white/15 bg-[#06080D]/80 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-[#D4AF37] backdrop-blur-sm">
                      Sponsored Session
                    </span>
                  </div>

                  <div className="flex flex-col justify-between gap-3 p-4">
                    <div className="space-y-1">
                      <div className="font-mono text-[10px] text-[#38BDF8]">
                        {featuredWebinar?.sponsor_brand_name || featuredWebinar?.sponsor_broker_name
                          ? `Partner: ${featuredWebinar.sponsor_brand_name || featuredWebinar.sponsor_broker_name}`
                          : "Live Sunday Desk · 20:00 GMT"}
                      </div>
                      <h2 className="text-sm sm:text-base font-semibold leading-snug text-white">
                        {featuredWebinar?.title || "Macro Liquidity & XAUUSD Execution Workshop"}
                      </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <Link
                        to={featuredWebinar ? `/webinars/${featuredWebinar.id}` : "/webinars"}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#D4AF37]/45 bg-[#D4AF37]/[0.08] px-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#F8FAFC] backdrop-blur-md transition hover:bg-[#D4AF37] hover:text-[#06080D]"
                      >
                        Reserve Seat <ArrowRight className="h-3 w-3" />
                      </Link>
                      <Link
                        to="/academy"
                        className="inline-flex h-8 items-center rounded-md border border-white/10 px-3 font-mono text-[11px] text-slate-300 transition hover:border-white/25 hover:text-white"
                      >
                        Free Track 01
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: $10/Month Pro Tradebook Value + High-Impact Calendar Hooks */}
            <div className="flex flex-col justify-between gap-6 bg-[#080C14] px-4 py-7 sm:px-8 lg:py-10">
              {/* $10/month Pro Tradebook Conversion Card */}
              <div className="rounded-xl border border-[#D4AF37]/30 bg-[#0D121D] p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#D4AF37]">
                      Tradebook Pro · Monthly Pass
                    </span>
                    <h2 className="mt-1 text-lg font-bold text-white">
                      Why serious traders upgrade for $10/mo
                    </h2>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-xl font-black text-[#D4AF37]">$10</div>
                    <div className="font-mono text-[10px] text-slate-400">per 30 days</div>
                  </div>
                </div>

                <div className="space-y-2">
                  {PRO_TRADEBOOK_PERKS.map((perk) => (
                    <div key={perk} className="flex items-start gap-2 text-xs text-slate-300">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span>{perk}</span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-3">
                  <span className="font-mono text-[11px] text-slate-400">
                    Try 10 local trades free · Coupons supported
                  </span>
                  <Link
                    to="/journal"
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#D4AF37]/45 bg-[#D4AF37]/[0.1] px-3.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#F8FAFC] backdrop-blur-md transition hover:bg-[#D4AF37] hover:text-[#06080D]"
                  >
                    Launch Tradebook <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>

              {/* High-Impact Economic Releases Preview */}
              <div>
                <div className="flex items-center justify-between border-b border-white/[0.08] pb-2.5">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-white">
                    High-Volatility Releases Ahead
                  </span>
                  <Link
                    to="/calendar"
                    className="font-mono text-[11px] font-semibold text-[#D4AF37] hover:underline"
                  >
                    Explore Calendar →
                  </Link>
                </div>

                <div className="mt-2 divide-y divide-white/[0.06] text-xs">
                  {calendarPreview.length === 0 ? (
                    <Link to="/calendar" className="block py-4 text-slate-400 hover:text-[#D4AF37]">
                      View weekly &amp; monthly macro catalyst schedule →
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
                            Impact →
                          </span>
                        </Link>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* =====================================================================
            SECTION 2: MACRO & MARKETS NEWSROOM
           ===================================================================== */}
        <section className="border-b border-white/[0.08] bg-[#080B11] px-4 py-10 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-[1440px] space-y-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <div className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
                  <Newspaper className="h-3.5 w-3.5" /> Markets &amp; Macro News
                </div>
                <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-white sm:text-2xl">
                  Currency, bullion &amp; central bank coverage
                </h2>
              </div>
              <Link
                to="/intelligence"
                className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#D4AF37] hover:underline"
              >
                All Market News <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {leadNews ? (
              <div className="grid gap-5 lg:grid-cols-12">
                <article className="group flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0D121D] lg:col-span-6">
                  <Link
                    to={`/intelligence/${leadNews.id}`}
                    state={{ article: leadNews }}
                    className="relative aspect-[16/9] w-full overflow-hidden bg-[#06080D]"
                  >
                    <img
                      src={leadNews.imageUrl || DEFAULT_FALLBACK_COVER}
                      alt={leadNews.headline}
                      onError={(e) => {
                        e.currentTarget.src = DEFAULT_FALLBACK_COVER;
                      }}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0D121D] via-transparent to-transparent" />
                  </Link>
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="font-mono text-[10px] text-[#38BDF8] uppercase">
                        {leadNews.category.replace("_", " ")} · {new Date(leadNews.timestamp || Date.now()).toLocaleDateString()}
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
                    <div className="mt-4 border-t border-white/[0.08] pt-3">
                      <Link
                        to={`/intelligence/${leadNews.id}`}
                        state={{ article: leadNews }}
                        className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#D4AF37] hover:underline"
                      >
                        Read Full Briefing <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </article>

                <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
                  {secondaryNews.map((item) => (
                    <article
                      key={item.id}
                      className="group flex flex-col justify-between overflow-hidden rounded-xl border border-white/10 bg-[#0D121D] transition hover:border-[#D4AF37]/40"
                    >
                      <Link to={`/intelligence/${item.id}`} state={{ article: item }} className="block">
                        <div className="aspect-[16/9] w-full overflow-hidden bg-[#06080D]">
                          <img
                            src={item.imageUrl || DEFAULT_FALLBACK_COVER}
                            alt={item.headline}
                            onError={(e) => {
                              e.currentTarget.src = DEFAULT_FALLBACK_COVER;
                            }}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        </div>
                        <div className="p-4">
                          <div className="font-mono text-[10px] uppercase text-[#38BDF8]">
                            {item.category.replace("_", " ")}
                          </div>
                          <h3 className="mt-1 line-clamp-2 text-sm font-semibold leading-snug text-white group-hover:text-[#D4AF37]">
                            {item.headline}
                          </h3>
                        </div>
                      </Link>
                      <div className="border-t border-white/[0.06] px-4 py-2.5">
                        <Link
                          to={`/intelligence/${item.id}`}
                          state={{ article: item }}
                          className="font-mono text-[11px] font-semibold text-[#D4AF37] hover:underline"
                        >
                          Open Story →
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-4">
                {[0, 1, 2, 3].map((idx) => (
                  <div key={idx} className="h-56 animate-pulse rounded-xl border border-white/10 bg-[#0D121D]" />
                ))}
              </div>
            )}

            <BrokerSponsorSlot placement="news_feed_inline" />
          </div>
        </section>

        {/* =====================================================================
            SECTION 3: PLATFORM TOOLS & SPONSORED WEBINARS
           ===================================================================== */}
        <section className="border-b border-white/[0.08] px-4 py-10 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-[1440px] space-y-8">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <h2 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
                Platform Modules
              </h2>
              <div className="flex items-center gap-4 font-mono text-xs">
                <Link to="/community" className="inline-flex items-center gap-1.5 text-slate-300 hover:text-[#D4AF37]">
                  <MessageSquare className="h-3.5 w-3.5" /> Community
                </Link>
                <Link to="/webinars" className="inline-flex items-center gap-1.5 text-slate-300 hover:text-[#D4AF37]">
                  <Video className="h-3.5 w-3.5" /> Webinars
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {PRODUCT_TOOLS.map((item) => {
                const Icon = item.icon;
                return (
                  <article
                    key={item.to}
                    className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#0D121D] p-5 transition hover:border-[#D4AF37]/40"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#38BDF8]">
                          {item.tag}
                        </span>
                        <Icon className="h-4 w-4 text-[#D4AF37]" />
                      </div>
                      <h3 className="mt-3 text-base font-semibold text-white">{item.title}</h3>
                      <p className="mt-1.5 text-xs leading-5 text-slate-400">{item.desc}</p>
                    </div>
                    <div className="mt-4">
                      <Link
                        to={item.to}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#D4AF37]/35 bg-[#D4AF37]/[0.06] px-3 font-mono text-[11px] font-semibold text-[#F8FAFC] transition hover:bg-[#D4AF37] hover:text-[#06080D]"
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
            SECTION 4: PARTNER VENUE BENCHMARKS & DISCLOSURES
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

            <div className="grid grid-cols-1 gap-3 md:hidden">
              {brokers.map((b) => {
                const logoSrc = BROKER_LOGO_MAP[b.slug];
                return (
                  <article key={b.slug} className="rounded-xl border border-white/10 bg-[#0D121D] p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#06080D] p-1.5">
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
                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-[#D4AF37]/40 bg-[#D4AF37]/[0.08] px-3 font-mono text-[10px] font-semibold uppercase text-[#F8FAFC]"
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
            SECTION 5: RESEARCH PUBLICATIONS
           ===================================================================== */}
        <section className="border-b border-white/[0.08] px-4 py-10 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-[1440px] space-y-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <h2 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
                Research &amp; Quantitative Playbooks
              </h2>
              <Link
                to="/blog"
                className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#D4AF37] hover:underline"
              >
                All Research <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              {blogs.map((post) => (
                <Link
                  key={post.slug}
                  to={`/blog/${post.slug}`}
                  className="group flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0D121D] transition hover:border-[#D4AF37]/40"
                >
                  <div className="aspect-[1200/630] w-full overflow-hidden border-b border-white/[0.08] bg-[#06080D]">
                    <img
                      src={post.image_url || DEFAULT_FALLBACK_COVER}
                      alt={post.title}
                      onError={(e) => {
                        e.currentTarget.src = DEFAULT_FALLBACK_COVER;
                      }}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                    <div>
                      <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider">
                        <span className="font-semibold text-[#38BDF8]">{post.category}</span>
                        <span className="text-slate-500">{post.reading_time}</span>
                      </div>
                      <h3 className="mt-2 text-base font-semibold leading-snug text-white group-hover:text-[#D4AF37]">
                        {post.title}
                      </h3>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-2.5 font-mono text-[10px] text-slate-400">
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

        <PaymentGateways />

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

              <div className="grid grid-cols-2 gap-3 pt-1">
                {CUSTOM_ALGO_STEPS.map((step) => (
                  <div key={step.n} className="rounded-lg border border-white/[0.08] bg-[#0D121D] p-3">
                    <div className="font-mono text-[10px] font-bold text-[#D4AF37]">{step.n} · {step.title}</div>
                    <div className="mt-1 text-[11px] text-slate-400">{step.detail}</div>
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
