import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Building2,
  Calculator,
  CalendarDays,
  Cpu,
  MessageSquare,
  Radio,
  ShieldCheck,
  Terminal,
  Video,
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";
import { PaymentGateways } from "../components/home/PaymentGateways";
import { ProjectReviewIntake } from "../components/algo/ProjectReviewIntake";
import { CinematicTerminalExplainer } from "../components/explainers/CinematicTerminalExplainer";
import { getAllMdxBlogs, getAllMdxBrokers } from "../lib/content/mdxEngine";
import { marketService, type MarketTickerItem } from "../services/marketService";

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

const PRODUCT_MATRIX = [
  {
    icon: Terminal,
    tag: "CORE WEB APP · $10 PASS",
    title: "Institutional Tradebook & Mistake Engine",
    desc: "Pre-session bad-day warnings from economic fixtures, overtrading lockouts, mandatory post-trade interrogation, MAE/MFE attribution, and MT4/MT5 statement preview import.",
    to: "/journal",
    cta: "Launch Tradebook",
  },
  {
    icon: CalendarDays,
    tag: "LIVE SCHEDULES",
    title: "Economic Calendar & Volatility Impact",
    desc: "Scheduled CPI, NFP, and central bank announcements with consensus vs. actual delta alerts linked directly into trader risk budgets.",
    to: "/calendar",
    cta: "View Calendar",
  },
  {
    icon: Radio,
    tag: "MULTI-SOURCE WIRE",
    title: "Institutional Macro Intelligence",
    desc: "Continuous multi-source RSS and central bank briefings categorized across FX, metals, oil, digital assets, and policy rate shifts.",
    to: "/intelligence",
    cta: "Open Macro Wire",
  },
  {
    icon: Calculator,
    tag: "10 QUANT TOOLS",
    title: "Precision Risk & Sizing Calculators",
    desc: "Contract-accurate lot sizing, pip conversion, margin leverage, prop drawdown survival, Kelly edge, and compounding trajectories across FX, Gold, Indices, and BTC.",
    to: "/calculators",
    cta: "Open Calculators",
  },
  {
    icon: Building2,
    tag: "REGULATORY AUDIT",
    title: "Verified Broker & Spread Matrix",
    desc: "Compare ASIC, FCA, DFSA, and CySEC licenses, raw ECN EURUSD/XAUUSD spreads, commission per lot, and execution latency benchmarks.",
    to: "/brokers",
    cta: "Inspect Brokers",
  },
  {
    icon: Cpu,
    tag: "WHITE-BOX SOFTWARE",
    title: "Custom Algos & Strategy Risk Auditor",
    desc: "Scan MQL5/Pine/Python scripts for prop drawdown fragility before capital deployment, or scope a fixed-milestone custom EA around your trading rules.",
    to: "/algorithms",
    cta: "Explore Engineering",
  },
];

const CUSTOM_ALGO_STEPS = [
  { n: "01", title: "Request a project review", detail: "Outline your entry, exit, session filter, and risk constraints." },
  { n: "02", title: "Clarify exact rules", detail: "Resolve edge cases, spread gates, and invalidation triggers." },
  { n: "03", title: "Approve written scope", detail: "Fixed deliverables, testing criteria, and quote agreed upfront." },
  { n: "04", title: "Build & benchmark", detail: "Compile commented white-box source tested against historical regimes." },
  { n: "05", title: "Full source handover", detail: "Deliver compiled binary plus clean source with walkthrough documentation." },
];

export const Home: React.FC = () => {
  const [quotes, setQuotes] = useState<MarketTickerItem[]>([]);
  const [calendarPreview, setCalendarPreview] = useState<UpcomingRelease[]>([]);
  const blogs = getAllMdxBlogs().slice(0, 3);
  const brokers = getAllMdxBrokers().slice(0, 4);

  useEffect(() => {
    let active = true;
    marketService.getMarketPairs().then((data) => {
      if (active && Array.isArray(data)) setQuotes(data.slice(0, 6));
    }).catch(() => {});

    fetch("/api/intelligence/calendar")
      .then((res) => (res.ok ? res.json() : []))
      .then((rows) => {
        if (active && Array.isArray(rows)) setCalendarPreview(rows.slice(0, 4));
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <PageMeta
        title="IFXTrades — Institutional Market Intelligence, Quant Tradebook & Broker Audit Platform"
        description="Live multi-source market intelligence, scheduled economic calendar, $10 quant tradebook with anti-overtrading diagnostics, verified broker regulation matrix, precision calculators, and bespoke white-box algorithm engineering."
        path="/"
        keywords={[
          "IFXTrades",
          "forex market intelligence",
          "trading journal mistake analytics",
          "economic calendar",
          "verified forex brokers audit",
          "custom trading algorithm development",
          "forex position size calculator",
        ]}
      />

      <div className="min-h-screen bg-[#06080D] text-[#F8FAFC]">
        {/* Native Disclosed Partner Liquidity Strip */}
        <BrokerSponsorSlot placement="top_liquidity_bar" />

        {/* =====================================================================
            HERO: TERMINAL SPLIT (EDITORIAL AUTHORITY + LIVE MARKET & RELEASES)
           ===================================================================== */}
        <section className="border-b border-white/[0.08] bg-[#06080D]">
          <div className="mx-auto grid max-w-[1440px] lg:grid-cols-[1.15fr_0.85fr] lg:divide-x lg:divide-white/[0.08]">
            {/* Left Column: Clear Institutional Positioning */}
            <div className="px-5 py-12 sm:px-8 lg:px-10 lg:py-16 flex flex-col justify-between">
              <div className="space-y-6">
                <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] uppercase tracking-[0.18em] text-[#D4AF37]">
                  <span>DUBAI · LONDON · BANGKOK · SINGAPORE</span>
                  <span className="text-white/25">|</span>
                  <span className="text-slate-400">EST. 2018 · NON-BROKER RESEARCH DESK</span>
                </div>

                <h1 className="max-w-3xl text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-[#F8FAFC] sm:text-5xl lg:text-[54px]">
                  Market intelligence, trade diagnostics &amp; execution infrastructure.
                </h1>

                <p className="max-w-2xl text-sm leading-7 text-[#CBD5E1] sm:text-base">
                  Built for independent forex, gold, and macro traders who treat execution as measurable engineering. Monitor scheduled macro releases, audit regulated broker costs, stop overtrading with pre-session fixture warnings, or commission bespoke white-box MT5/Python algorithms.
                </p>

                <div className="flex flex-wrap gap-3 pt-2">
                  <Link
                    to="/journal"
                    className="inline-flex items-center gap-2 rounded-md bg-[#D4AF37] px-5 py-3 font-mono text-xs font-bold uppercase tracking-wider text-[#06080D] transition hover:bg-[#E8CC91]"
                  >
                    Open $10 Quant Tradebook <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/brokers"
                    className="inline-flex items-center gap-2 rounded-md border border-white/15 bg-[#0D121D] px-5 py-3 font-mono text-xs font-semibold uppercase tracking-wider text-white transition hover:border-[#D4AF37]/50"
                  >
                    Broker Audit Matrix <ArrowUpRight className="h-4 w-4 text-[#D4AF37]" />
                  </Link>
                  <Link
                    to="/algorithms"
                    className="inline-flex items-center gap-2 rounded-md border border-white/10 px-4 py-3 font-mono text-xs font-semibold uppercase tracking-wider text-slate-300 transition hover:border-white/25 hover:text-white"
                  >
                    Custom Algo Desk
                  </Link>
                </div>
              </div>

              {/* Compact Non-Custody Guardrails */}
              <div className="mt-10 grid grid-cols-1 gap-4 border-t border-white/[0.08] pt-6 sm:grid-cols-3 text-xs">
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
                    Zero Custody
                  </div>
                  <p className="mt-1 text-slate-400">
                    IFXTrades never holds client deposits or executes retail orders.
                  </p>
                </div>
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#38BDF8]">
                    Source Transparent
                  </div>
                  <p className="mt-1 text-slate-400">
                    Research links to official central bank &amp; statistical releases.
                  </p>
                </div>
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    Crypto Self-Settlement
                  </div>
                  <p className="mt-1 text-slate-400">
                    On-chain USDT/USDC checkout verified via public blockchain RPC.
                  </p>
                </div>
              </div>
            </div>

            {/* Right Column: Live Multi-Asset Reference Quotes & Scheduled Macro Window */}
            <div className="bg-[#090D14] px-5 py-8 sm:px-8 lg:py-10 flex flex-col justify-between space-y-6">
              <div>
                <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#D4AF37]">
                    Live Benchmark Quotes
                  </span>
                  <Link
                    to="/intelligence"
                    className="font-mono text-[10px] uppercase tracking-wider text-[#38BDF8] hover:underline"
                  >
                    Full Desk Feed -&gt;
                  </Link>
                </div>

                <div className="mt-3 divide-y divide-white/[0.06] font-mono text-xs">
                  {quotes.length === 0 ? (
                    <div className="py-6 text-slate-500">Synchronizing market reference feed…</div>
                  ) : (
                    quotes.map((q) => (
                      <div key={q.symbol} className="flex items-center justify-between py-2.5">
                        <div>
                          <span className="font-semibold text-white">{q.symbol}</span>
                          <span className="ml-2 text-[10px] text-slate-500 uppercase">
                            {q.status === "reference_rate" ? "ECB Ref" : q.status}
                          </span>
                        </div>
                        <div className="flex items-center gap-4 tabular-nums">
                          <span className="text-white font-semibold">{q.price}</span>
                          <span
                            className={`text-[11px] w-16 text-right ${
                              q.up === true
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

              <div>
                <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-white">
                    Upcoming Economic Releases
                  </span>
                  <Link
                    to="/calendar"
                    className="font-mono text-[10px] uppercase tracking-wider text-[#D4AF37] hover:underline"
                  >
                    Calendar -&gt;
                  </Link>
                </div>

                <div className="mt-2 divide-y divide-white/[0.06] text-xs">
                  {calendarPreview.length === 0 ? (
                    <div className="py-4 font-mono text-slate-500">
                      Open Economic Calendar for scheduled macro events.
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
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#38BDF8]">
                                {ev.currency}
                              </span>
                              <span
                                className={`font-mono text-[9px] uppercase font-bold ${
                                  ev.impact === "high" || ev.impact === "extreme"
                                    ? "text-rose-400"
                                    : "text-amber-300"
                                }`}
                              >
                                {ev.impact}
                              </span>
                            </div>
                            <div className="mt-1 truncate text-slate-200 font-medium">{title}</div>
                          </div>
                          <div className="shrink-0 text-right font-mono text-[10px] text-slate-400 tabular-nums">
                            <div>{formattedTime}</div>
                            {ev.forecast != null && (
                              <div className="text-slate-500">Fcst: {ev.forecast}</div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* =====================================================================
            SECTION 1B: INTERACTIVE CINEMATIC WALKTHROUGH (SERIOUS TRADER CONVERSION)
           ===================================================================== */}
        <section className="border-b border-white/[0.08] bg-[#06080D] px-5 py-12 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-[1440px]">
            <CinematicTerminalExplainer variant="home" />
          </div>
        </section>

        {/* =====================================================================
            SECTION 2: PRODUCT INFRASTRUCTURE GRID (BLOOMBERG / VIBETRADER)
           ===================================================================== */}
        <section className="border-b border-white/[0.08]">
          <div className="mx-auto max-w-[1440px]">
            <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] px-5 py-8 sm:flex-row sm:items-end sm:px-8 lg:px-10">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
                  Platform Architecture
                </div>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  Six integrated tools for disciplined FX &amp; macro execution
                </h2>
              </div>
              <div className="flex items-center gap-4 text-xs font-mono">
                <Link to="/community" className="inline-flex items-center gap-1.5 text-slate-300 hover:text-[#D4AF37]">
                  <MessageSquare className="h-3.5 w-3.5" /> Trader Forum
                </Link>
                <Link to="/webinars" className="inline-flex items-center gap-1.5 text-slate-300 hover:text-[#D4AF37]">
                  <Video className="h-3.5 w-3.5" /> Webinars
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 divide-y md:divide-y-0 md:grid-rows-2 border-collapse">
              {PRODUCT_MATRIX.map((item) => {
                const Icon = item.icon;
                return (
                  <article
                    key={item.to}
                    className="flex flex-col justify-between border-b border-white/[0.08] p-6 sm:p-8 lg:border-r lg:last:border-r-0 hover:bg-[#0D121D]/70 transition-colors"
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
          </div>
        </section>

        {/* =====================================================================
            SECTION 3: WIKIFX / VANTAGE STYLE VERIFIED BROKERS AUDIT MATRIX
           ===================================================================== */}
        <section className="border-b border-white/[0.08] bg-[#080B11] px-5 py-14 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-[1440px] space-y-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
                  Verified Broker &amp; Counterparty Matrix
                </div>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  Regulatory standing, raw spreads &amp; execution specs
                </h2>
              </div>
              <Link
                to="/brokers"
                className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#D4AF37] hover:underline"
              >
                Open Full Directory &amp; Audits <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="overflow-x-auto rounded-xl border border-white/[0.1] bg-[#0D121D]">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead className="border-b border-white/10 bg-[#06080D] font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5">Execution Venue</th>
                    <th className="px-4 py-3.5">Regulators</th>
                    <th className="px-4 py-3.5">Trust Index</th>
                    <th className="px-4 py-3.5">EUR/USD Raw</th>
                    <th className="px-4 py-3.5">XAU/USD Raw</th>
                    <th className="px-4 py-3.5">Comm / Lot</th>
                    <th className="px-4 py-3.5">Bridge Latency</th>
                    <th className="px-5 py-3.5 text-right">Audit Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] font-mono tabular-nums">
                  {brokers.map((b) => (
                    <tr key={b.slug} className="hover:bg-white/[0.02]">
                      <td className="px-5 py-4 font-sans">
                        <div className="font-semibold text-white">{b.name}</div>
                        <div className="text-[11px] text-slate-400">{b.tier}</div>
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
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-start gap-2.5 text-[11px] text-slate-500">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />
              <span>
                IFXTrades does not execute client trades or hold customer margin. Spread and latency figures represent observed ECN benchmark schedules curated in our public Git broker repository.
              </span>
            </div>
          </div>
        </section>

        {/* =====================================================================
            SECTION 4: GIT-BACKED RESEARCH & SATORI AUTO-ILLUSTRATED BRIEFS
           ===================================================================== */}
        <section className="border-b border-white/[0.08] px-5 py-14 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-[1440px] space-y-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
                  IFXTrades Research &amp; Engineering Desk
                </div>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  Published quantitative briefs &amp; microstructure studies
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
                      src={post.image_url}
                      alt={post.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider">
                        <span className="text-[#38BDF8] font-semibold">{post.category}</span>
                        <span className="text-slate-500">{post.reading_time}</span>
                      </div>
                      <h3 className="mt-2.5 text-base font-semibold leading-snug text-white group-hover:text-[#D4AF37] transition-colors">
                        {post.title}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-slate-400 line-clamp-2">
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
            SECTION 5: CUSTOM ALGO 5-STEP PROCESS & SCOPE INTAKE
           ===================================================================== */}
        <section id="project-review" className="px-5 py-16 sm:px-8 lg:px-10">
          <div className="mx-auto grid max-w-[1440px] gap-12 lg:grid-cols-[0.95fr_1.05fr]">
            <div className="space-y-6">
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
                Bespoke Algo Engineering (MQL4 / MQL5 / Python / Pine)
              </div>
              <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-4xl">
                Have a strategy with explicit rules? We engineer the software around your spec.
              </h2>
              <p className="text-sm leading-7 text-slate-400">
                No black-box retail bots and no return promises. Every engagement follows a transparent five-stage engineering contract with source code ownership upon completion.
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
