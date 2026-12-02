import React, { useState } from "react";
import { motion } from "motion/react";
import { ArrowRight, Check, Cpu, Globe2, Lock, ShieldCheck, Zap } from "lucide-react";
import { Link } from "react-router-dom";

interface BenchmarkCategory {
  id: string;
  label: string;
  headline: string;
  summary: string;
  ifxScore: number;
  legacyScore: number;
  icon: React.ComponentType<{ className?: string }>;
  metrics: Array<{
    title: string;
    ifx: string;
    legacy: string;
    ifxPct: number;
    legacyPct: number;
  }>;
}

const BENCHMARK_TABS: ReadonlyArray<BenchmarkCategory> = [
  {
    id: "ecosystem",
    label: "Value & Pricing",
    headline: "$1,000+ Quant Infrastructure at $10 / 30d",
    summary:
      "Replace split monthly bills across external trade journals ($49/mo), backtesters ($35/mo), and ad-filled news terminals.",
    ifxScore: 98,
    legacyScore: 42,
    icon: Zap,
    metrics: [
      {
        title: "Tradebook Pro Cost vs Retail Journals",
        ifx: "$10 / 30d Full Suite",
        legacy: "$49 to $99 / mo split tools",
        ifxPct: 96,
        legacyPct: 38,
      },
      {
        title: "Included Calculators, Auditor & Calendar",
        ifx: "100% Free Forever",
        legacy: "Paywalled add-on tiers",
        ifxPct: 100,
        legacyPct: 35,
      },
      {
        title: "UI Clarity & Mobile Field Execution",
        ifx: "1-Tap Responsive Terminal",
        legacy: "Desktop-only dense spreadsheets",
        ifxPct: 95,
        legacyPct: 48,
      },
    ],
  },
  {
    id: "mt5",
    label: "MT5 Sync & Risk",
    headline: "AES-256-GCM Read-Only Bridge + Gateway v2.50 EA",
    summary:
      "Sync executions via encrypted Read-Only Investor Password OR zero-password Gateway EA webhook with strict <4.5% daily drawdown breakers.",
    ifxScore: 97,
    legacyScore: 51,
    icon: Lock,
    metrics: [
      {
        title: "Credential Hygiene",
        ifx: "Read-Only Investor Key Only (Zero Trade Access)",
        legacy: "Legacy portals ask for Master passwords",
        ifxPct: 99,
        legacyPct: 44,
      },
      {
        title: "Prop-Firm Guardrails",
        ifx: "Active No-SL Circuit Breaker + Killzone Map",
        legacy: "Passive post-trade pie charts",
        ifxPct: 96,
        legacyPct: 52,
      },
      {
        title: "MAE / MFE Trade Reconstruction",
        ifx: "Automated Entry-to-Exit Excursion Audit",
        legacy: "Manual screenshot uploads",
        ifxPct: 95,
        legacyPct: 46,
      },
    ],
  },
  {
    id: "news",
    label: "16-Agent News & SEO",
    headline: "Persistent Multi-Week Archive & Deep Verified Briefings",
    summary:
      "16 automated specialists synthesize 1,100–2,200w briefings with primary source citations, GEO liquidity tables & unique dynamic covers.",
    ifxScore: 96,
    legacyScore: 39,
    icon: Globe2,
    metrics: [
      {
        title: "Article Depth & Source Verification",
        ifx: "Multi-Source Tables, Formulas & FAQs",
        legacy: "2-sentence scraped RSS blurbs",
        ifxPct: 97,
        legacyPct: 34,
      },
      {
        title: "Historical Search & Persistence",
        ifx: "Chronological Turso Archive (Weeks Saved)",
        legacy: "Scrolls off homepage in 4 hours",
        ifxPct: 96,
        legacyPct: 40,
      },
      {
        title: "Cover Media Precision",
        ifx: "Verified Publisher Photo or Unique Asset Card",
        legacy: "Broken or duplicated stock thumbnails",
        ifxPct: 95,
        legacyPct: 42,
      },
    ],
  },
  {
    id: "algo",
    label: "White-Box Algos",
    headline: "100% Source Ownership Across MQL4, MQL5, Python & Pine",
    summary:
      "Custom systems built to transparent rules you own outright—audited before deployment with zero black-box lock-in.",
    ifxScore: 99,
    legacyScore: 36,
    icon: Cpu,
    metrics: [
      {
        title: "Source Code Delivery",
        ifx: "Clean Documented Source Handover",
        legacy: "Compiled locked binaries / monthly rent",
        ifxPct: 100,
        legacyPct: 30,
      },
      {
        title: "Pre-Live Prop Audit",
        ifx: "Free Automated Spread & Drawdown Stress Audit",
        legacy: "Unverified backtest screenshots",
        ifxPct: 98,
        legacyPct: 41,
      },
    ],
  },
];

export const CompetitiveMatrix: React.FC = () => {
  const [activeTabId, setActiveTabId] = useState<string>(BENCHMARK_TABS[0].id);
  const current = BENCHMARK_TABS.find((t) => t.id === activeTabId) || BENCHMARK_TABS[0];

  const gaugeRadius = 48;
  const circumference = 2 * Math.PI * gaugeRadius;
  const ifxStroke = circumference - (current.ifxScore / 100) * circumference;

  return (
    <section className="border-b border-white/[0.10] bg-transparent px-4 py-10 sm:px-8 lg:px-10">
      <div className="mx-auto max-w-[1440px] space-y-5 sm:space-y-7">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-end">
          <div className="max-w-2xl space-y-1.5">
            <div className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
              <ShieldCheck className="h-3.5 w-3.5" /> Visual Performance Benchmark
            </div>
            <h2 className="text-xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl">
              Why Quantitative Traders Switch to IFXTrades
            </h2>
            <p className="hidden sm:block text-sm leading-relaxed text-[#CBD5E1]">
              Interactive infrastructure comparison against legacy fragmented retail tools across cost, MT5 custody safety, newsroom depth, and code ownership.
            </p>
          </div>

          <Link
            to="/journal"
            className="hidden sm:inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-gradient-to-r from-[#F4DF9B] via-[#D4AF37] to-[#B68D2C] px-5 font-mono text-xs font-bold uppercase tracking-wider text-[#090F1E] shadow-[0_6px_22px_rgba(212,175,55,0.28)] transition hover:brightness-110 self-start lg:self-auto"
          >
            Explore Tradebook Pro $10 <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Category Switcher Tabs — Single compact scrollable strip on phones */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 sm:grid sm:grid-cols-2 sm:overflow-visible sm:pb-0 lg:grid-cols-4">
          {BENCHMARK_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = tab.id === current.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTabId(tab.id)}
                className={`flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 sm:px-4 sm:py-3 text-left transition cursor-pointer ${
                  active
                    ? "fi-terminal-card border-[#D4AF37] bg-[#14223D] text-white shadow-md"
                    : "border-white/[0.12] bg-[#0D121D] text-[#CBD5E1] hover:border-[#D4AF37]/50"
                }`}
              >
                <span
                  className={`flex h-6 w-6 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg ${
                    active ? "bg-[#D4AF37]/20 text-[#D4AF37]" : "bg-white/[0.06] text-[#94A3B8]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </span>
                <span className="font-mono text-[11px] sm:text-xs font-bold whitespace-nowrap">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Compact Mobile Scorecard (< 1 Screen) + Desktop Rich Visual Arena */}
        <div className="sm:hidden rounded-2xl border border-white/[0.12] bg-[#0D121D] p-4 space-y-3.5 shadow-md">
          <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
            <div className="min-w-0">
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                +{current.ifxScore - current.legacyScore} pt Edge vs Legacy
              </div>
              <h3 className="text-sm font-bold leading-snug text-white truncate">{current.headline}</h3>
            </div>
            <div className="shrink-0 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2.5 py-1.5 text-center font-mono">
              <div className="text-sm font-black text-white tabular-nums leading-none">{current.ifxScore}/100</div>
              <div className="text-[9px] text-[#D4AF37] uppercase mt-0.5">vs {current.legacyScore}</div>
            </div>
          </div>

          <div className="space-y-2.5">
            {current.metrics.map((metric) => (
              <div key={`${current.id}-mob-${metric.title}`} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-white truncate">{metric.title}</span>
                  <span className="font-mono font-bold text-emerald-400 shrink-0">{metric.ifx}</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#D4AF37] to-[#10B981]"
                    style={{ width: `${metric.ifxPct}%` }}
                  />
                </div>
                <div className="flex justify-between font-mono text-[10px] text-slate-400">
                  <span>IFX: {metric.ifxPct}%</span>
                  <span className="truncate pl-2">Legacy: {metric.legacy} ({metric.legacyPct}%)</span>
                </div>
              </div>
            ))}
          </div>

          <Link
            to="/journal"
            className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] font-mono text-xs font-bold uppercase tracking-wider text-[#06080D]"
          >
            Open Tradebook Pro <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Desktop Rich Visual Arena Grid */}
        <div className="hidden sm:grid gap-6 lg:grid-cols-[0.88fr_1.12fr] rounded-3xl border border-white/[0.12] bg-[#111C33]/92 p-6 sm:p-8 shadow-2xl">
          {/* Left Visual Score Gauge + Thesis */}
          <div className="flex flex-col justify-between gap-6 rounded-2xl border border-white/[0.10] bg-[#0B1325]/90 p-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-6">
              <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
                <svg className="h-28 w-28 -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
                  <circle
                    cx="60"
                    cy="60"
                    r={gaugeRadius}
                    fill="none"
                    stroke="rgba(148, 163, 184, 0.2)"
                    strokeWidth="9"
                  />
                  <motion.circle
                    key={current.id}
                    cx="60"
                    cy="60"
                    r={gaugeRadius}
                    fill="none"
                    stroke="#D4AF37"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    initial={{ strokeDashoffset: circumference }}
                    animate={{ strokeDashoffset: ifxStroke }}
                    transition={{ duration: 0.7, ease: "easeOut" }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-mono text-2xl font-black text-[#F8FAFC] tabular-nums">
                    {current.ifxScore}
                  </span>
                  <span className="font-mono text-[9px] uppercase tracking-wider text-[#D4AF37]">
                    IFX Index
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="inline-block rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-300">
                  +{current.ifxScore - current.legacyScore} pt Edge vs Legacy ({current.legacyScore}/100)
                </span>
                <h3 className="text-lg font-bold leading-snug text-[#F8FAFC]">{current.headline}</h3>
                <p className="text-xs leading-relaxed text-[#CBD5E1]">{current.summary}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-white/[0.08] pt-4 font-mono text-xs">
              <div className="rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 p-3">
                <div className="text-[10px] uppercase text-[#F4DF9B]">IFXTrades Suite</div>
                <div className="mt-0.5 text-lg font-black text-white">{current.ifxScore} / 100</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                <div className="text-[10px] uppercase text-[#94A3B8]">Legacy Tools Avg</div>
                <div className="mt-0.5 text-lg font-black text-[#CBD5E1]">{current.legacyScore} / 100</div>
              </div>
            </div>
          </div>

          {/* Right Animated Comparison Bars */}
          <div className="space-y-4">
            {current.metrics.map((metric, idx) => (
              <motion.div
                key={`${current.id}-${metric.title}`}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.06 }}
                className="rounded-2xl border border-white/[0.10] bg-[#0C1528]/85 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-bold text-[#F8FAFC]">{metric.title}</span>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#10B981]">
                    <Check className="h-3.5 w-3.5" /> {metric.ifx}
                  </span>
                </div>

                {/* Bar 1: IFXTrades */}
                <div className="space-y-1">
                  <div className="flex justify-between font-mono text-[10px]">
                    <span className="text-[#F4DF9B] font-semibold">IFXTrades Standard</span>
                    <span className="text-[#F8FAFC] tabular-nums">{metric.ifxPct}%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                    <motion.div
                      className="h-full rounded-full bg-gradient-to-r from-[#F4DF9B] via-[#D4AF37] to-[#10B981]"
                      initial={{ width: 0 }}
                      animate={{ width: `${metric.ifxPct}%` }}
                      transition={{ duration: 0.65, delay: idx * 0.08 }}
                    />
                  </div>
                </div>

                {/* Bar 2: Legacy Tools */}
                <div className="space-y-1">
                  <div className="flex justify-between font-mono text-[10px]">
                    <span className="text-[#94A3B8]">Legacy: {metric.legacy}</span>
                    <span className="text-[#94A3B8] tabular-nums">{metric.legacyPct}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <motion.div
                      className="h-full rounded-full bg-slate-500/75"
                      initial={{ width: 0 }}
                      animate={{ width: `${metric.legacyPct}%` }}
                      transition={{ duration: 0.55, delay: idx * 0.08 }}
                    />
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
