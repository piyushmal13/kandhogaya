import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Building2,
  Calculator,
  CalendarDays,
  Cpu,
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
import { InteractiveSymbolChart } from "../components/charts/InteractiveSymbolChart";
import { ExplainWithAiButton } from "../components/intelligence/AiEventExplainerModal";
import { getAllMdxBlogs, getAllMdxBrokers } from "../lib/content/mdxEngine";
import { marketService, type MarketTickerItem } from "../services/marketService";
import { formatSpotQuotePrice } from "../utils/formatQuote";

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
  actual?: string | number | null;
}

interface LiveNewsCardItem {
  id: string;
  headline: string;
  summary: string;
  fullBody?: string;
  paragraphs?: string[];
  category: string;
  impact: "HIGH" | "MEDIUM" | "LOW";
  source: string;
  sourceUrl?: string;
  imageUrl?: string;
  imageAttribution?: string;
  primarySymbol?: string;
  timestamp: string;
  relatedSymbols?: string[];
}

interface HomeWebinarItem {
  id: string;
  title: string;
  slug?: string;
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

const PRODUCT_TOOLS = [
  {
    icon: Terminal,
    tag: "WEB APP · $10 PASS",
    title: "Tradebook & Risk Diary",
    desc: "Pre-session fixture alerts, overtrading lockouts, post-trade review prompts, and MT4/MT5 statement preview import.",
    to: "/journal",
    cta: "Open Tradebook",
  },
  {
    icon: CalendarDays,
    tag: "LIVE SCHEDULES",
    title: "Economic Calendar & Macro Desk",
    desc: "Live weekly releases with actual vs. forecast deltas and 1-click Desk Scenario Briefs.",
    to: "/calendar",
    cta: "Open Calendar",
  },
  {
    icon: Radio,
    tag: "OPEN BRIEFINGS",
    title: "Markets & Macro News",
    desc: "Multi-source FX, metals, oil, equity indices, and digital asset coverage with interactive symbol charts.",
    to: "/intelligence",
    cta: "Read Market News",
  },
  {
    icon: Video,
    tag: "WEEKEND LIVE",
    title: "Sponsored Webinars & Playbooks",
    desc: "Scheduled weekend macro breakdowns, archived workshops, and live Q&A with institutional partners.",
    to: "/webinars",
    cta: "Browse Webinars",
  },
  {
    icon: Calculator,
    tag: "10 QUANT TOOLS",
    title: "Position Sizing & Margin Calculators",
    desc: "Pip values, prop drawdown math, Kelly expectancy, ATR stops, and margin leverage estimators.",
    to: "/calculators",
    cta: "Launch Calculators",
  },
  {
    icon: Cpu,
    tag: "WHITE-BOX CODE",
    title: "Custom Algos & Risk Auditor",
    desc: "Audit existing MQL5/Pine/Python scripts for drawdown resilience or scope custom strategy software.",
    to: "/algorithms",
    cta: "Scope a Build",
  },
];

const CUSTOM_ALGO_STEPS = [
  { n: "01", title: "Request a project review", detail: "Outline your entry, exit, session filter, and risk constraints." },
  { n: "02", title: "Clarify exact rules", detail: "Resolve edge cases, spread gates, and invalidation triggers." },
  { n: "03", title: "Approve written scope", detail: "Fixed deliverables, testing criteria, and quote agreed upfront." },
  { n: "04", title: "Build & benchmark", detail: "Compile commented white-box source tested against historical regimes." },
  { n: "05", title: "Full source handover", detail: "Deliver compiled binary plus clean source with walkthrough documentation." },
];

const DEFAULT_FALLBACK_COVER = "/generated/blogs/fomc-liquidity-gold-execution-mechanics.webp";

const BROKER_LOGO_MAP: Record<string, string> = {
  "exness-instant-settlement": "/exness.svg",
  "ic-markets-raw-pricing": "/icmarkets.svg",
  "pepperstone-ecn-desk": "/pepperstone.svg",
  "vantage-markets-institutional": "/vantage.svg",
};

export const Home: React.FC = () => {
  const [quotes, setQuotes] = useState<MarketTickerItem[]>([]);
  const [calendarPreview, setCalendarPreview] = useState<UpcomingRelease[]>([]);
  const [newsPreview, setNewsPreview] = useState<LiveNewsCardItem[]>([]);
  const [webinarPreview, setWebinarPreview] = useState<HomeWebinarItem[]>([]);
  const [mobilePulseTab, setMobilePulseTab] = useState<"quotes" | "calendar" | "chart">("quotes");

  const blogs = getAllMdxBlogs().slice(0, 3);
  const brokers = getAllMdxBrokers().slice(0, 4);

  useEffect(() => {
    let active = true;

    marketService
      .getMarketPairs()
      .then((data) => {
        if (active && Array.isArray(data)) setQuotes(data.slice(0, 6));
      })
      .catch(() => { });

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
        if (active) setCalendarPreview(list.slice(0, 5));
      })
      .catch(() => { });

    fetch("/api/news?limit=5")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        const items = Array.isArray(json?.news) ? (json.news as LiveNewsCardItem[]) : [];
        if (active) setNewsPreview(items);
      })
      .catch(() => { });

    fetch("/api/webinars")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        const list = Array.isArray(json?.data) ? (json.data as HomeWebinarItem[]) : [];
        if (active) setWebinarPreview(list.slice(0, 2));
      })
      .catch(() => { });

    return () => {
      active = false;
    };
  }, []);

  const leadNews = newsPreview[0];
  const secondaryNews = newsPreview.slice(1, 5);

  return (
    <>
      <PageMeta
        title="IFXTrades — Live Market Intelligence, Quant Tradebook & Broker Audits"
        description="Real-time market news, interactive multi-asset charts with AI event explanations, live economic calendar, $10 quantitative tradebook, sponsored webinars, broker spread audits, and custom algorithm engineering."
        path="/"
        keywords={[
          "IFXTrades",
          "live forex news",
          "economic calendar scenario synthesis",
          "trading journal diagnostics",
          "verified forex brokers audit",
          "custom trading algorithm development",
          "forex position size calculator",
        ]}
      />

      <div className="min-h-screen bg-[#06080D] text-[#F8FAFC]">
        {/* Native Disclosed Sponsor Liquidity Strip */}
        <BrokerSponsorSlot placement="top_liquidity_bar" />

        {/* =====================================================================
            HERO: INSTITUTIONAL MARKET WORKSPACE SPLIT
           ===================================================================== */}
        <section className="border-b border-white/[0.08] bg-[#06080D]">
          <div className="mx-auto grid max-w-[1440px] lg:grid-cols-[1.08fr_0.92fr] lg:divide-x lg:divide-white/[0.08]">
            {/* Left Column: Direct Positioning + Interactive Chart Deck */}
            <div className="flex flex-col justify-between gap-6 px-5 py-8 sm:px-8 lg:gap-8 lg:px-10 lg:py-12">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
                className="space-y-5"
              >
                <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#D4AF37]">
                  <span>Est. 2018</span>
                  <span className="text-white/30">·</span>
                  <span className="text-[#CBD5E1]">Market Intelligence &amp; Quant Software</span>
                </div>

                <h1 className="max-w-2xl text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-[#F8FAFC] sm:text-5xl">
                  Real-time market desk, trade diagnostics &amp; execution audits.
                </h1>

                <p className="max-w-xl text-sm leading-7 text-[#CBD5E1] sm:text-base">
                  Built for independent forex, gold, and index traders. Track live macro catalysts with institutional Desk Scenario Briefs, audit raw broker execution costs, log trades cleanly in the $10 Tradebook, or scope white-box MT4/MT5 software.
                </p>

                <div className="flex flex-wrap gap-3 pt-1">
                  <Link
                    to="/journal"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#D4AF37] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-[#06080D] transition hover:bg-[#E8CC91]"
                  >
                    Open $10 Tradebook <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/intelligence"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-white/15 bg-[#0D121D] px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-white transition hover:border-[#D4AF37]/50"
                  >
                    Live News Wire <ArrowUpRight className="h-4 w-4 text-[#D4AF37]" />
                  </Link>
                  <Link
                    to="/brokers"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-white/10 px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-[#CBD5E1] transition hover:border-white/25 hover:text-white"
                  >
                    Broker Spreads
                  </Link>
                </div>

                {/* Mobile Hero Market Pulse Switcher (<lg) */}
                <div
                  role="tablist"
                  aria-label="Mobile market pulse view"
                  className="grid grid-cols-3 gap-1.5 rounded-xl border border-white/10 bg-[#0D121D] p-1 lg:hidden"
                >
                  {(
                    [
                      { id: "quotes", label: "Quotes" },
                      { id: "calendar", label: "Catalyst Calendar" },
                      { id: "chart", label: "Chart" },
                    ] as const
                  ).map((tab) => {
                    const active = mobilePulseTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setMobilePulseTab(tab.id)}
                        className={`min-h-[44px] rounded-lg px-2 py-2 font-mono text-[11px] font-bold tracking-wide transition ${
                          active
                            ? "bg-[#D4AF37] text-[#06080D] shadow-sm"
                            : "text-[#CBD5E1] hover:bg-white/[0.04] hover:text-[#F8FAFC]"
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </motion.div>

              {/* Embedded Interactive Candlestick Chart */}
              <div className={mobilePulseTab === "chart" ? "block pt-1" : "hidden pt-2 lg:block"}>
                <InteractiveSymbolChart defaultSymbol="XAUUSD" defaultTimeframe="1h" compact height={270} />
              </div>
            </div>

            {/* Right Column: Live Market Quotes + Economic Releases with Desk Scenario Brief */}
            <div
              className={`flex-col justify-between space-y-6 bg-[#090D14] px-5 py-6 sm:px-8 lg:flex lg:py-10 ${
                mobilePulseTab === "chart" ? "hidden lg:flex" : "flex"
              }`}
            >
              <div className={mobilePulseTab === "quotes" ? "block" : "hidden lg:block"}>
                <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#D4AF37]">
                    Live Benchmark Quotes
                  </span>
                  <Link
                    to="/intelligence"
                    className="font-mono text-[10px] uppercase tracking-wider text-[#38BDF8] hover:underline"
                  >
                    Markets Hub -&gt;
                  </Link>
                </div>

                <div className="mt-2 divide-y divide-white/[0.06] font-mono text-xs">
                  {quotes.length === 0 ? (
                    <div className="py-5 text-slate-400">Connecting benchmark rate feeds…</div>
                  ) : (
                    quotes.map((q) => (
                      <div key={q.symbol} className="flex items-center justify-between py-2.5">
                        <div>
                          <span className="font-semibold text-white">{q.symbol}</span>
                          <span className="ml-2 text-[10px] uppercase text-slate-400">
                            {q.status === "reference_rate" ? "ECB Ref" : q.status}
                          </span>
                        </div>
                        <div className="flex items-center gap-4 tabular-nums">
                          <span className="font-semibold text-white">
                            {formatSpotQuotePrice(q.symbol, q.rawPrice)}
                          </span>
                          <span
                            className={`w-16 text-right text-[11px] ${q.up === true
                              ? "text-emerald-400"
                              : q.up === false
                                ? "text-rose-400"
                                : "text-slate-400"
                              }`}
                          >
                            {q.change}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className={mobilePulseTab === "calendar" ? "block" : "hidden lg:block"}>
                <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-white">
                    This Week&apos;s Economic Calendar
                  </span>
                  <Link
                    to="/calendar"
                    className="font-mono text-[10px] uppercase tracking-wider text-[#D4AF37] hover:underline"
                  >
                    Full Calendar -&gt;
                  </Link>
                </div>

                <div className="mt-2 divide-y divide-white/[0.06] text-xs">
                  {calendarPreview.length === 0 ? (
                    <div className="py-4 font-mono text-slate-400">
                      Open Economic Calendar for scheduled releases.
                    </div>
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
                        <div key={ev.id} className="flex items-center justify-between gap-3 py-2.5">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#38BDF8]">
                                {ev.currency}
                              </span>
                              <span
                                className={`font-mono text-[9px] font-bold uppercase ${ev.impact === "high" || ev.impact === "extreme"
                                  ? "text-rose-400"
                                  : "text-amber-300"
                                  }`}
                              >
                                {ev.impact}
                              </span>
                              <span className="font-mono text-[10px] text-slate-400">{formattedTime}</span>
                            </div>
                            <div className="mt-1 truncate font-medium text-slate-200">{title}</div>
                            {(ev.forecast != null || ev.previous != null) && (
                              <div className="mt-0.5 flex gap-3 font-mono text-[10px] text-slate-400 tabular-nums">
                                {ev.actual != null && <span className="text-emerald-400">Act: {ev.actual}</span>}
                                {ev.forecast != null && <span>Fcst: {ev.forecast}</span>}
                                {ev.previous != null && <span>Prev: {ev.previous}</span>}
                              </div>
                            )}
                          </div>
                          <div className="shrink-0">
                            <ExplainWithAiButton
                              event={{
                                kind: "calendar",
                                title,
                                currency: ev.currency,
                                impact: ev.impact,
                                forecast: ev.forecast != null ? String(ev.forecast) : null,
                                previous: ev.previous != null ? String(ev.previous) : null,
                                actual: ev.actual != null ? String(ev.actual) : null,
                              }}
                              size="xs"
                              label="Scenario Brief"
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="hidden grid-cols-3 gap-3 border-t border-white/[0.08] pt-4 text-[11px] lg:grid">
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase text-[#D4AF37]">Zero Custody</div>
                  <div className="mt-0.5 text-slate-300">Never holds client funds or executes orders.</div>
                </div>
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase text-[#38BDF8]">Live Feeds</div>
                  <div className="mt-0.5 text-slate-300">Multi-source macro, FX &amp; bullion feeds.</div>
                </div>
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase text-emerald-400">On-Chain Pass</div>
                  <div className="mt-0.5 text-slate-300">USDT / USDC non-custodial verification.</div>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 border-t border-white/[0.08] bg-[#090D14] px-5 py-4 text-[11px] sm:grid-cols-3 sm:px-8 lg:hidden">
            <div>
              <div className="font-mono text-[10px] font-bold uppercase text-[#D4AF37]">Zero Custody</div>
              <div className="mt-0.5 text-slate-300">Never holds client funds or executes orders.</div>
            </div>
            <div>
              <div className="font-mono text-[10px] font-bold uppercase text-[#38BDF8]">Live Feeds</div>
              <div className="mt-0.5 text-slate-300">Multi-source macro, FX &amp; bullion feeds.</div>
            </div>
            <div>
              <div className="font-mono text-[10px] font-bold uppercase text-emerald-400">On-Chain Pass</div>
              <div className="mt-0.5 text-slate-300">USDT / USDC non-custodial verification.</div>
            </div>
          </div>
        </section>

        {/* =====================================================================
            SECTION 2: LIVE MARKET NEWSROOM WITH EDITORIAL PHOTOGRAPHY
           ===================================================================== */}
        <section className="border-b border-white/[0.08] bg-[#080B11] px-5 py-12 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-[1440px] space-y-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <div className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
                  <Newspaper className="h-3.5 w-3.5" /> Live Macro &amp; Markets Newsroom
                </div>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  Breaking currency, bullion &amp; central bank coverage
                </h2>
              </div>
              <Link
                to="/intelligence"
                className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#D4AF37] hover:underline"
              >
                Open All Market News <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {leadNews ? (
              <div className="grid gap-6 lg:grid-cols-12">
                {/* Featured Lead Story Card */}
                <article className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0D121D] lg:col-span-6">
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
                    <span className="absolute left-4 top-4 rounded bg-[#D4AF37] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#06080D]">
                      Lead Briefing · {leadNews.category.replace("_", " ")}
                    </span>
                  </Link>
                  <div className="flex flex-1 flex-col justify-between p-6">
                    <div>
                      <div className="flex items-center gap-3 font-mono text-[10px] text-slate-400">
                        <span className="font-semibold text-[#38BDF8]">IFXTrades Market Desk</span>
                        <span>·</span>
                        <span>{new Date(leadNews.timestamp || Date.now()).toLocaleDateString()}</span>
                      </div>
                      <Link to={`/intelligence/${leadNews.id}`} state={{ article: leadNews }}>
                        <h3 className="mt-2 text-xl font-semibold leading-snug text-white transition-colors group-hover:text-[#D4AF37]">
                          {leadNews.headline}
                        </h3>
                      </Link>
                      <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-slate-300">
                        {leadNews.summary}
                      </p>
                    </div>
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
                      <Link
                        to={`/intelligence/${leadNews.id}`}
                        state={{ article: leadNews }}
                        className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#D4AF37] hover:text-white"
                      >
                        Read Full Story <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      <ExplainWithAiButton
                        event={{
                          kind: "news",
                          title: leadNews.headline,
                          summary: leadNews.summary,
                          currency: leadNews.primarySymbol,
                          impact: leadNews.impact,
                        }}
                        size="xs"
                        label="Desk Scenario Brief"
                      />
                    </div>
                  </div>
                </article>

                {/* 4 Dense Clickable News Cards */}
                <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
                  {secondaryNews.map((item) => (
                    <article
                      key={item.id}
                      className="group flex flex-col justify-between overflow-hidden rounded-xl border border-white/10 bg-[#0D121D] transition hover:border-[#D4AF37]/40"
                    >
                      <Link
                        to={`/intelligence/${item.id}`}
                        state={{ article: item }}
                        className="block"
                      >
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
                          <div className="flex items-center justify-between font-mono text-[10px]">
                            <span className="uppercase text-[#38BDF8]">{item.category.replace("_", " ")}</span>
                            <span className="text-slate-500">{item.impact}</span>
                          </div>
                          <h3 className="mt-1.5 line-clamp-2 text-sm font-semibold leading-snug text-white group-hover:text-[#D4AF37]">
                            {item.headline}
                          </h3>
                        </div>
                      </Link>
                      <div className="flex items-center justify-between border-t border-white/[0.06] px-4 py-2.5">
                        <Link
                          to={`/intelligence/${item.id}`}
                          state={{ article: item }}
                          className="font-mono text-[11px] font-semibold text-[#D4AF37] hover:underline"
                        >
                          Open Story -&gt;
                        </Link>
                        <ExplainWithAiButton
                          event={{
                            kind: "news",
                            title: item.headline,
                            summary: item.summary,
                            currency: item.primarySymbol,
                            impact: item.impact,
                          }}
                          size="xs"
                          label="Scenario Brief"
                        />
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-4">
                {[0, 1, 2, 3].map((idx) => (
                  <div key={idx} className="h-64 animate-pulse rounded-xl border border-white/10 bg-[#0D121D]" />
                ))}
              </div>
            )}

            {/* Native Sponsor Ad Placement Below News */}
            <BrokerSponsorSlot placement="news_feed_inline" />
          </div>
        </section>

        {/* =====================================================================
            SECTION 3: PLATFORM TOOLS + LIVE WEEKEND WEBINARS SPOTLIGHT
           ===================================================================== */}
        <section className="border-b border-white/[0.08] px-5 py-14 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-[1440px] space-y-12">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
                  Integrated Platform Modules
                </div>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  Six working desks for disciplined trading &amp; research
                </h2>
              </div>
              <div className="flex items-center gap-4 font-mono text-xs">
                <Link to="/community" className="inline-flex items-center gap-1.5 text-slate-300 hover:text-[#D4AF37]">
                  <MessageSquare className="h-3.5 w-3.5" /> Trader Community
                </Link>
                <Link to="/webinars" className="inline-flex items-center gap-1.5 text-slate-300 hover:text-[#D4AF37]">
                  <Video className="h-3.5 w-3.5" /> Weekend Webinars
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {PRODUCT_TOOLS.map((item) => {
                const Icon = item.icon;
                return (
                  <article
                    key={item.to}
                    className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#0D121D] p-6 transition hover:border-[#D4AF37]/40"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#38BDF8]">
                          {item.tag}
                        </span>
                        <Icon className="h-4 w-4 text-[#D4AF37]" />
                      </div>
                      <h3 className="mt-4 text-lg font-semibold text-white">{item.title}</h3>
                      <p className="mt-2 text-xs leading-6 text-slate-400">{item.desc}</p>
                    </div>
                    <div className="mt-6">
                      <Link
                        to={item.to}
                        className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#D4AF37] hover:text-white"
                      >
                        {item.cta} <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Upcoming Sponsored Webinars Strip */}
            {webinarPreview.length > 0 && (
              <div className="rounded-2xl border border-white/10 bg-[#090D14] p-6 sm:p-8">
                <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#38BDF8]">
                      Live Weekend &amp; Strategy Briefings
                    </div>
                    <h3 className="mt-1 text-xl font-semibold text-white">Upcoming Sponsored Webinars</h3>
                  </div>
                  <Link
                    to="/webinars"
                    className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#D4AF37] hover:underline"
                  >
                    View Schedule &amp; Register <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <div className="mt-6 grid gap-5 md:grid-cols-2">
                  {webinarPreview.map((web) => {
                    const sponsor = web.sponsor_brand_name || web.sponsor_broker_name;
                    const dateVal = web.scheduled_at || web.date_time;
                    return (
                      <Link
                        key={web.id}
                        to={`/webinars/${web.id}`}
                        className="group flex flex-col gap-4 rounded-xl border border-white/10 bg-[#0D121D] p-5 transition hover:border-[#D4AF37]/40 sm:flex-row sm:items-center"
                      >
                        <div className="h-24 w-full shrink-0 overflow-hidden rounded-lg bg-[#06080D] sm:w-36">
                          <img
                            src={web.cover_image_url || web.webinar_image_url || "/webinar_masterclass.png"}
                            alt={web.title}
                            onError={(e) => {
                              e.currentTarget.src = "/webinar_masterclass.png";
                            }}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                            <span className="rounded bg-[#38BDF8]/15 px-2 py-0.5 uppercase text-[#38BDF8]">
                              {web.cadence === "weekend" ? "Weekend Session" : "Live Briefing"}
                            </span>
                            {dateVal && (
                              <span className="text-slate-400">
                                {new Date(dateVal).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                              </span>
                            )}
                          </div>
                          <h4 className="line-clamp-2 text-sm font-semibold text-white group-hover:text-[#D4AF37]">
                            {web.title}
                          </h4>
                          <div className="font-mono text-[11px] text-slate-400">
                            Speaker: {web.speaker_name || "IFXTrades Desk"}
                            {sponsor ? ` · Partner: ${sponsor}` : ""}
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* =====================================================================
            SECTION 4: REGULATED BROKER AUDIT & COST COMPARISON
           ===================================================================== */}
        <section className="border-b border-white/[0.08] bg-[#080B11] px-5 py-14 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-[1440px] space-y-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
                  <Building2 className="h-3.5 w-3.5" /> Broker Audit &amp; Cost Matrix
                </div>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  Regulatory standing, raw spreads &amp; execution costs
                </h2>
              </div>
              <Link
                to="/brokers"
                className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#D4AF37] hover:underline"
              >
                Open Full Directory <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {/* Mobile Broker Audit Cards (<md) */}
            <div className="grid grid-cols-1 gap-4 md:hidden">
              {brokers.map((b) => {
                const logoSrc = BROKER_LOGO_MAP[b.slug];
                return (
                  <article
                    key={b.slug}
                    className="rounded-xl border border-white/10 bg-[#0D121D] p-4 shadow-lg"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#06080D] p-1.5">
                          {logoSrc ? (
                            <img
                              src={logoSrc}
                              alt={`${b.name} logo`}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <Building2 className="h-5 w-5 text-[#D4AF37]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-[#F8FAFC]">{b.name}</h3>
                          <p className="truncate font-mono text-[11px] text-[#CBD5E1]">{b.tier}</p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-2.5 py-1 font-mono text-[11px] font-bold text-[#D4AF37]">
                        {b.trust_score.toFixed(1)} / 10
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-[11px]">
                      <span className="rounded-md border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 py-1 font-semibold text-[#10B981]">
                        EUR/USD Raw: {b.raw_spread_eurusd.toFixed(2)} pip
                      </span>
                      <span className="rounded-md border border-white/10 bg-[#06080D] px-2.5 py-1 text-[#CBD5E1]">
                        XAU: {b.raw_spread_xauusd.toFixed(2)}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-white/[0.06] bg-[#06080D] p-2.5 font-mono text-[11px] tabular-nums">
                      <div>
                        <span className="block text-[10px] uppercase text-[#94A3B8]">Comm / Lot</span>
                        <span className="font-semibold text-[#F8FAFC]">
                          ${b.commission_per_lot_usd.toFixed(2)} RT
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] uppercase text-[#94A3B8]">Avg Fill</span>
                        <span className="font-semibold text-[#38BDF8]">{b.avg_execution_ms} ms</span>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {b.regulators.slice(0, 3).map((reg) => (
                        <span
                          key={reg}
                          className="rounded border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300"
                        >
                          {reg.split(" ")[0]}
                        </span>
                      ))}
                    </div>

                    <Link
                      to={`/brokers#${b.slug}`}
                      className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-[#06080D]"
                    >
                      Inspect Audit Profile <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </article>
                );
              })}
            </div>

            {/* Desktop Broker Audit Table (md+) */}
            <div className="hidden overflow-x-auto rounded-xl border border-white/[0.1] bg-[#0D121D] md:block">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="border-b border-white/10 bg-[#06080D] font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5">Execution Venue</th>
                    <th className="px-4 py-3.5">Regulators</th>
                    <th className="px-4 py-3.5">Score</th>
                    <th className="px-4 py-3.5">EUR/USD Raw</th>
                    <th className="px-4 py-3.5">XAU/USD Raw</th>
                    <th className="px-4 py-3.5">Comm / Lot</th>
                    <th className="px-4 py-3.5">Avg Fill</th>
                    <th className="px-5 py-3.5 text-right">Audit Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] font-mono tabular-nums">
                  {brokers.map((b) => {
                    const logoSrc = BROKER_LOGO_MAP[b.slug];
                    return (
                      <tr key={b.slug} className="hover:bg-white/[0.02]">
                        <td className="px-5 py-4 font-sans">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#06080D] p-1.5">
                              {logoSrc ? (
                                <img
                                  src={logoSrc}
                                  alt={`${b.name} logo`}
                                  className="h-full w-full object-contain"
                                />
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
                        <td className="px-4 py-4">
                          <div className="flex flex-wrap gap-1">
                            {b.regulators.slice(0, 3).map((reg) => (
                              <span
                                key={reg}
                                className="rounded border border-emerald-500/25 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] text-emerald-300"
                              >
                                {reg.split(" ")[0]}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-4 font-bold text-[#D4AF37]">{b.trust_score.toFixed(1)} / 10</td>
                        <td className="px-4 py-4 text-white">{b.raw_spread_eurusd.toFixed(2)} pip</td>
                        <td className="px-4 py-4 text-white">{b.raw_spread_xauusd.toFixed(2)}</td>
                        <td className="px-4 py-4 text-slate-300">${b.commission_per_lot_usd.toFixed(2)} RT</td>
                        <td className="px-4 py-4 text-[#38BDF8]">{b.avg_execution_ms} ms</td>
                        <td className="px-5 py-4 text-right">
                          <Link
                            to={`/brokers#${b.slug}`}
                            className="inline-flex items-center gap-1 rounded border border-white/15 px-3 py-1.5 text-[11px] text-slate-200 hover:border-[#D4AF37] hover:text-[#D4AF37]"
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

            <div className="flex items-start gap-2.5 text-[11px] text-slate-500">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />
              <span>
                IFXTrades does not execute client trades or hold customer margin. Some listed counterparties sponsor placements or pay introducing rebates transparently disclosed per our Terms.
              </span>
            </div>
          </div>
        </section>

        {/* =====================================================================
            SECTION 5: RESEARCH PUBLICATIONS & PLAYBOOKS
           ===================================================================== */}
        <section className="border-b border-white/[0.08] px-5 py-14 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-[1440px] space-y-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
                  Research &amp; Quantitative Playbooks
                </div>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  In-depth strategy studies &amp; execution mechanics
                </h2>
              </div>
              <Link
                to="/blog"
                className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#D4AF37] hover:underline"
              >
                All Research Publications <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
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
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider">
                        <span className="font-semibold text-[#38BDF8]">{post.category}</span>
                        <span className="text-slate-500">{post.reading_time}</span>
                      </div>
                      <h3 className="mt-2.5 text-base font-semibold leading-snug text-white transition-colors group-hover:text-[#D4AF37]">
                        {post.title}
                      </h3>
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-400">
                        {post.subtitle || post.excerpt}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3 font-mono text-[10px] text-slate-400">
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

        {/* Non-Custodial Crypto Settlement Strip */}
        <PaymentGateways />

        {/* =====================================================================
            SECTION 6: CUSTOM ALGO 5-STEP PROCESS & SCOPE INTAKE
           ===================================================================== */}
        <section id="project-review" className="px-5 py-16 sm:px-8 lg:px-10">
          <div className="mx-auto grid max-w-[1440px] gap-12 lg:grid-cols-[0.95fr_1.05fr]">
            <div className="space-y-6">
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
                Bespoke Algo Engineering (MQL4 / MQL5 / Python / Pine)
              </div>
              <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-4xl">
                Have a strategy with explicit rules? We build custom software around your spec.
              </h2>
              <p className="text-sm leading-7 text-slate-400">
                No black-box bots and no return promises. Every engagement follows a transparent five-stage contract with full source handover upon completion.
              </p>

              <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
                {CUSTOM_ALGO_STEPS.map((step) => (
                  <div key={step.n} className="flex items-start gap-4 py-3.5">
                    <span className="font-mono text-xs font-bold text-[#D4AF37]">{step.n}</span>
                    <div>
                      <div className="text-xs font-semibold text-white">{step.title}</div>
                      <div className="text-xs text-slate-400">{step.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0D121D] p-6 sm:p-8">
              <ProjectReviewIntake compact />
            </div>
          </div>
        </section>
      </div>
    </>
  );
};

export default Home;
