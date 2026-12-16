import React from "react";
import {
  ArrowDown,
  ArrowRight,
  BarChart3,
  Camera,
  Check,
  FileSpreadsheet,
  FileText,
  Layers,
  Lock,
  Minus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export interface LockedProFeatureItem {
  title: string;
  detail: string;
  tag: string;
}

export interface LockedProTabCardProps {
  badge: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  features: ReadonlyArray<LockedProFeatureItem>;
  onUpgradeClick: () => void;
  onSandboxClick?: () => void;
}

export const LockedProTabCard: React.FC<LockedProTabCardProps> = ({
  badge,
  title,
  subtitle,
  ctaLabel,
  features,
  onUpgradeClick,
  onSandboxClick,
}) => {
  return (
    <section
      aria-label={title}
      className="relative overflow-hidden rounded-3xl border border-[#D4AF37]/35 bg-[#0B101B] p-4 shadow-[0_20px_50px_rgba(2,6,23,0.55)] sm:p-7 [[data-theme=pearl]_&]:border-amber-300/80 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-[var(--shadow-card)]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D4AF37]/60 to-transparent"
      />
      <div className="flex flex-col justify-between gap-5 border-b border-white/[0.08] pb-5 lg:flex-row lg:items-center [[data-theme=pearl]_&]:border-slate-200">
        <div className="max-w-2xl space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/12 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#E6C86E] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]">
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{badge}</span>
          </div>
          <h2 className="text-xl font-extrabold tracking-tight text-[#F8FAFC] sm:text-2xl [[data-theme=pearl]_&]:text-slate-900">
            {title}
          </h2>
          <p className="text-xs leading-relaxed text-[#D1D5DB] sm:text-sm [[data-theme=pearl]_&]:text-slate-600">
            {subtitle}
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center lg:shrink-0">
          <button
            type="button"
            onClick={onUpgradeClick}
            className="fi-btn-gold inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full bg-[#D4AF37] px-5 py-2.5 font-mono text-xs font-black uppercase tracking-wider text-[#05070B] shadow-[0_8px_24px_rgba(212,175,55,0.28)] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
          >
            <span className="text-[#05070B]">{ctaLabel}</span>
            <ArrowRight className="h-4 w-4 text-[#05070B]" aria-hidden="true" />
          </button>
          {onSandboxClick && (
            <button
              type="button"
              onClick={onSandboxClick}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/[0.14] bg-[#05070B] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#F8FAFC] transition-colors hover:border-[#D4AF37]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:hover:bg-slate-100"
            >
              <span>Use 5-Trade Free Sandbox</span>
            </button>
          )}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {features.map((item) => (
          <div
            key={item.title}
            className="flex flex-col justify-between space-y-2.5 rounded-2xl border border-white/[0.08] bg-[#05070B] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50"
          >
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-md border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#38BDF8] [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-[#0369A1]">
                {item.tag}
              </div>
              <h3 className="text-sm font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                {item.title}
              </h3>
              <p className="text-xs leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
                {item.detail}
              </p>
            </div>
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-500">
              <Lock className="h-3 w-3 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
              <span>Included in $10 / 30d Pass</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

interface WorkflowStage {
  step: string;
  label: string;
  title: string;
  description: string;
  icon: LucideIcon;
  tone: "sky" | "rose" | "gold" | "emerald";
  chips: string[];
  visualCaption: string;
}

const WORKFLOW_STAGES: WorkflowStage[] = [
  {
    step: "01",
    label: "Ingest",
    title: "Universal Broker Screenshot / PDF / MT5 Sync",
    description:
      "Import MT4/MT5 HTML, XML, or CSV reports, broker PDFs, and trade screenshots—or stream fills over an encrypted read-only EA webhook.",
    icon: Camera,
    tone: "sky",
    chips: ["Screenshot", "PDF", "MT4 / MT5", "CSV"],
    visualCaption: "SHA-256 deduplicated ledger",
  },
  {
    step: "02",
    label: "Protect",
    title: "Auto Prop DD <4.5% & Tilt Guard",
    description:
      "Flags unprotected No-SL executions, revenge-sizing after consecutive losses, and daily drawdown breaches across FTMO, The5ers & FundingPips rules.",
    icon: ShieldAlert,
    tone: "rose",
    chips: ["<4.5% DD Guard", "No-SL Flag", "Tilt Lock"],
    visualCaption: "Pre-session circuit breaker",
  },
  {
    step: "03",
    label: "Optimize",
    title: "MAE/MFE Exit Optimizer + 30 AI Debriefs/mo",
    description:
      "Calibrates optimal stop-loss and take-profit distances from real excursions, runs 300-path Monte Carlo tests, and generates 30 monthly AI audits.",
    icon: Target,
    tone: "gold",
    chips: ["MAE / MFE", "300-Path MC", "30 AI/mo"],
    visualCaption: "Expectancy & excursion engine",
  },
  {
    step: "04",
    label: "Consolidate",
    title: "Multi-Market Consolidated Portfolio Report",
    description:
      "Tracks Forex, Gold, Crypto Perps, and Indian Market (NSE/BSE/MCX) accounts side-by-side with combined ROI %, drawdown, CSV & PDF tear sheets.",
    icon: Wallet,
    tone: "emerald",
    chips: ["Forex · USD", "Crypto · USDT", "NSE/MCX · INR"],
    visualCaption: "Unified multi-desk matrix",
  },
];

interface ComparisonRow {
  capability: string;
  ifxStatus: "included" | "price";
  ifxText: string;
  tradeZellaText: string;
  edgewonkText: string;
  spreadsheetsText: string;
}

const COMPARISON_ROWS: ComparisonRow[] = [
  {
    capability: "Access Cost & Billing Model",
    ifxStatus: "price",
    ifxText: "$10 / 30 days (Card, UPI or USDT/USDC · zero auto-renewal lock-in)",
    tradeZellaText: "$49/mo Pro plan ($29/mo Basic · recurring subscription)",
    edgewonkText: "$169–$197/yr billed upfront annually",
    spreadsheetsText: "$0 software cost (high manual formula time)",
  },
  {
    capability: "Screenshot, PDF & MT4/MT5 Import",
    ifxStatus: "included",
    ifxText: "AI Screenshot Vision, PDF, MT4/MT5 HTML/XML/CSV + Zero-VPS EA webhook",
    tradeZellaText: "Broker sync & CSV imports (no Indian broker screenshot OCR)",
    edgewonkText: "MT4/MT5 & CSV import (no PDF or screenshot vision parser)",
    spreadsheetsText: "Manual entry or brittle CSV copy-paste",
  },
  {
    capability: "Prop DD <4.5% & No-SL Tilt Guard",
    ifxStatus: "included",
    ifxText: "Automated No-SL alerts, daily loss lockout & FTMO/The5ers presets",
    tradeZellaText: "Rule checklists & tags (no automated No-SL circuit breaker)",
    edgewonkText: "Manual tiltmeter rating (no prop DD <4.5% viability guard)",
    spreadsheetsText: "None (no automated tilt or stop-loss alerts)",
  },
  {
    capability: "MAE/MFE Optimizer + 30 AI Debriefs/mo",
    ifxStatus: "included",
    ifxText: "MAE/MFE SL/TP Optimizer, 300-path Monte Carlo & 30 AI debriefs/mo",
    tradeZellaText: "Trade replay & mentor notes (no 30/mo AI prop debriefs at $10)",
    edgewonkText: "Built-in simulator (no candlestick replay or AI desk debriefs)",
    spreadsheetsText: "Static formulas only",
  },
  {
    capability: "Multi-Market Consolidated Portfolio",
    ifxStatus: "included",
    ifxText: "Forex, Gold, Crypto Perps & Indian Market (NSE/BSE/MCX) in USD/INR/USDT",
    tradeZellaText: "FX, Futures & US Equities (no native INR / NSE-BSE-MCX desk)",
    edgewonkText: "FX & Futures focus (limited Crypto Perps & Indian desk workflows)",
    spreadsheetsText: "Fragmented tabs & manual currency formatting",
  },
];

export interface TradebookProShowcaseProps {
  onUpgradeClick: () => void;
  onSandboxClick?: () => void;
  localTradeCount?: number;
  freeLimit?: number;
}

export const TradebookProShowcase: React.FC<TradebookProShowcaseProps> = ({
  onUpgradeClick,
  onSandboxClick,
  localTradeCount,
  freeLimit = 5,
}) => {
  const toneStyles: Record<
    WorkflowStage["tone"],
    { badge: string; iconBox: string; bar: string }
  > = {
    sky: {
      badge:
        "border-[#38BDF8]/35 bg-[#38BDF8]/12 text-[#38BDF8] [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-[#0369A1]",
      iconBox:
        "border-[#38BDF8]/35 bg-[#38BDF8]/12 text-[#38BDF8] [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-[#0369A1]",
      bar: "from-[#38BDF8] to-[#0EA5E9]",
    },
    rose: {
      badge:
        "border-rose-500/35 bg-rose-500/12 text-rose-300 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-700",
      iconBox:
        "border-rose-500/35 bg-rose-500/12 text-rose-400 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-700",
      bar: "from-rose-400 to-amber-400",
    },
    gold: {
      badge:
        "border-[#D4AF37]/40 bg-[#D4AF37]/12 text-[#E6C86E] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]",
      iconBox:
        "border-[#D4AF37]/40 bg-[#D4AF37]/12 text-[#D4AF37] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]",
      bar: "from-[#D4AF37] to-[#E6C25A]",
    },
    emerald: {
      badge:
        "border-[#10B981]/35 bg-[#10B981]/12 text-[#10B981] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-[#047857]",
      iconBox:
        "border-[#10B981]/35 bg-[#10B981]/12 text-[#10B981] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-[#047857]",
      bar: "from-[#10B981] to-[#34D399]",
    },
  };

  return (
    <section
      aria-label="IFX Tradebook Pro Overview and Plan Comparison"
      className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0B101B] p-4 shadow-[0_24px_60px_rgba(2,6,23,0.5)] sm:p-7 lg:p-8 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-[var(--shadow-card)] space-y-8"
    >
      {/* Top Champagne Hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D4AF37]/50 to-transparent"
      />

      {/* Hero Positioning Header + $10/30d Conversion Card */}
      <div className="grid grid-cols-1 gap-6 border-b border-white/[0.08] pb-7 lg:grid-cols-[1.35fr_0.9fr] lg:items-center [[data-theme=pearl]_&]:border-slate-200">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/12 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-[#E6C86E] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>IFX Tradebook Pro · $10 / 30 Days</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/35 bg-[#10B981]/10 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#10B981] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-[#047857]">
              <span>Non-Custodial · Zero Lock-In</span>
            </span>
          </div>

          <h2 className="text-balance text-2xl font-extrabold tracking-tight text-[#F8FAFC] sm:text-3xl [[data-theme=pearl]_&]:text-slate-900">
            Institutional Risk &amp; Execution Forensics — Built for $10, Not $49/mo
          </h2>

          <p className="max-w-2xl text-xs leading-relaxed text-[#D1D5DB] sm:text-sm [[data-theme=pearl]_&]:text-slate-600">
            Replace expensive $49/mo trade logs and error-prone spreadsheets with automated broker ingestion, Prop Drawdown (&lt;4.5% DD) protection, MAE/MFE stop optimization, and unified multi-market portfolio reporting.
          </p>
        </div>

        {/* Clean Checkout Callout Panel */}
        <div className="rounded-2xl border border-[#D4AF37]/35 bg-[#05070B] p-4 sm:p-5 space-y-3.5 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-slate-50">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-black tracking-tight text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:text-slate-900">
                $10
              </span>
              <span className="font-mono text-xs font-semibold text-[#D4AF37] tabular-nums [[data-theme=pearl]_&]:text-[#7C5806]">
                / 30 days
              </span>
            </div>
            <span className="rounded-md border border-white/[0.1] bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#D1D5DB] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700">
              Card · UPI · USDT / USDC
            </span>
          </div>

          <p className="text-[11px] leading-relaxed text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
            Unlocks unlimited trades, multi-account portfolios, MT4/MT5 + PDF/Screenshot import, Edge &amp; Quant heatmaps, Prop Risk Guard, and 30 AI debriefs/mo.
          </p>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onUpgradeClick}
              className="fi-btn-gold inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-2.5 font-mono text-xs font-black uppercase tracking-wider text-[#05070B] shadow-[0_8px_24px_rgba(212,175,55,0.28)] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
            >
              <span className="text-[#05070B]">Unlock Tradebook Pro — $10 / 30 Days</span>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#05070B]" aria-hidden="true" />
            </button>

            {onSandboxClick && (
              <button
                type="button"
                onClick={onSandboxClick}
                className="inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/[0.14] bg-[#0B101B] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#F8FAFC] transition-colors hover:border-[#D4AF37]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:hover:bg-slate-100"
              >
                <Layers className="h-3.5 w-3.5 text-[#38BDF8] [[data-theme=pearl]_&]:text-[#0369A1]" aria-hidden="true" />
                <span>Jump to 5-Trade Free Sandbox</span>
              </button>
            )}
          </div>

          {typeof localTradeCount === "number" && (
            <div className="flex items-center justify-between border-t border-white/[0.08] pt-2.5 font-mono text-[10px] text-[#9CA3AF] tabular-nums [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:text-slate-600">
              <span>Starter Sandbox Capacity</span>
              <span className="font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                {Math.min(localTradeCount, freeLimit)} / {freeLimit} Free Trades
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Section 1: 4-Stage Visual Workflow Graphic */}
      <div className="space-y-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
              4-Stage Institutional Workflow
            </div>
            <h3 className="mt-1 text-lg font-bold tracking-tight text-[#F8FAFC] sm:text-xl [[data-theme=pearl]_&]:text-slate-900">
              From Raw Broker Fill to Consolidated Portfolio Audit
            </h3>
          </div>
          <span className="font-mono text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
            Zero simulated metrics · 100% fill-derived calculations
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
          {WORKFLOW_STAGES.map((stage, index) => {
            const Icon = stage.icon;
            const style = toneStyles[stage.tone];
            const isLast = index === WORKFLOW_STAGES.length - 1;
            return (
              <div key={stage.step} className="relative flex flex-col">
                <article className="flex h-full flex-col justify-between space-y-4 rounded-2xl border border-white/[0.08] bg-[#05070B] p-4 transition-colors hover:border-[#D4AF37]/35 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                  <div className="space-y-3">
                    {/* Stage Header Row */}
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider tabular-nums ${style.badge}`}
                      >
                        <span>Stage {stage.step}</span>
                        <span aria-hidden="true">·</span>
                        <span>{stage.label}</span>
                      </span>
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${style.iconBox}`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                    </div>

                    {/* Visual Pipeline Schematic Card */}
                    <div className="rounded-xl border border-white/[0.07] bg-[#0B101B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {stage.chips.map((chip) => (
                          <span
                            key={chip}
                            className="rounded-md border border-white/[0.1] bg-[#05070B] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-800"
                          >
                            {chip}
                          </span>
                        ))}
                      </div>
                      <div className="mt-2.5 space-y-1">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08] [[data-theme=pearl]_&]:bg-slate-200">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${style.bar}`}
                            style={{ width: `${(index + 1) * 25}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-wider text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                          <span>{stage.visualCaption}</span>
                          <span className="tabular-nums">Step {stage.step}/04</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <h4 className="text-sm font-bold leading-snug text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                        {stage.title}
                      </h4>
                      <p className="text-xs leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
                        {stage.description}
                      </p>
                    </div>
                  </div>
                </article>

                {/* Mobile Vertical Connector Arrow */}
                {!isLast && (
                  <div
                    aria-hidden="true"
                    className="flex justify-center py-1 text-[#D4AF37]/70 md:hidden [[data-theme=pearl]_&]:text-[#7C5806]/70"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Section 2: Side-by-Side Comparison Grid */}
      <div className="space-y-4">
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#38BDF8] [[data-theme=pearl]_&]:text-[#0369A1]">
              Side-by-Side Capability Matrix
            </div>
            <h3 className="mt-1 text-lg font-bold tracking-tight text-[#F8FAFC] sm:text-xl [[data-theme=pearl]_&]:text-slate-900">
              IFX Tradebook Pro ($10 / 30d) vs. $49/mo Competitors &amp; Spreadsheets
            </h3>
          </div>
          <span className="font-mono text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
            Factual feature &amp; pricing architecture comparison
          </span>
        </div>

        {/* Desktop 5-Column Comparison Table (>= md) */}
        <div className="hidden overflow-hidden rounded-2xl border border-white/[0.08] bg-[#05070B] md:block [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#0B101B] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                  <th className="w-[22%] px-4 py-3.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                    Capability
                  </th>
                  <th className="w-[26%] border-x border-[#D4AF37]/35 bg-[#D4AF37]/10 px-4 py-3.5 font-mono text-[11px] font-black uppercase tracking-wider text-[#E6C86E] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]">
                    <div className="flex items-center justify-between gap-2">
                      <span>IFX Tradebook Pro</span>
                      <span className="rounded bg-[#D4AF37] px-1.5 py-0.5 text-[10px] font-black text-[#05070B] tabular-nums">
                        $10/30d
                      </span>
                    </div>
                  </th>
                  <th className="w-[18%] px-4 py-3.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                    TradeZella ($49/mo)
                  </th>
                  <th className="w-[17%] px-4 py-3.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                    Edgewonk (Annual)
                  </th>
                  <th className="w-[17%] px-4 py-3.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                    Spreadsheets
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.08] [[data-theme=pearl]_&]:divide-slate-200">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.capability} className="align-top">
                    <td className="px-4 py-3.5 font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                      {row.capability}
                    </td>
                    <td className="border-x border-[#D4AF37]/25 bg-[#D4AF37]/[0.05] px-4 py-3.5 text-[#F8FAFC] [[data-theme=pearl]_&]:border-amber-200 [[data-theme=pearl]_&]:bg-amber-50/60 [[data-theme=pearl]_&]:text-slate-900">
                      <div className="flex items-start gap-2">
                        {row.ifxStatus === "price" ? (
                          <Sparkles
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]"
                            aria-hidden="true"
                          />
                        ) : (
                          <Check
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981] [[data-theme=pearl]_&]:text-[#047857]"
                            aria-hidden="true"
                          />
                        )}
                        <span className="font-medium leading-relaxed tabular-nums">{row.ifxText}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
                      <div className="flex items-start gap-1.5">
                        <Minus className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" aria-hidden="true" />
                        <span className="leading-relaxed tabular-nums">{row.tradeZellaText}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
                      <div className="flex items-start gap-1.5">
                        <Minus className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" aria-hidden="true" />
                        <span className="leading-relaxed tabular-nums">{row.edgewonkText}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                      <div className="flex items-start gap-1.5">
                        <FileSpreadsheet className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" aria-hidden="true" />
                        <span className="leading-relaxed tabular-nums">{row.spreadsheetsText}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Mobile Stacked Comparison Cards (< md, crisp 390x844 fit) */}
        <div className="space-y-3 md:hidden">
          {COMPARISON_ROWS.map((row) => (
            <div
              key={row.capability}
              className="space-y-2.5 rounded-2xl border border-white/[0.08] bg-[#05070B] p-3.5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50"
            >
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                {row.capability}
              </div>

              <div className="rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/10 p-3 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50">
                <div className="flex items-center justify-between gap-2 font-mono text-[10px] font-black uppercase tracking-wider text-[#E6C86E] [[data-theme=pearl]_&]:text-[#7C5806]">
                  <span>IFX Tradebook Pro</span>
                  <span className="tabular-nums">$10 / 30d</span>
                </div>
                <div className="mt-1 flex items-start gap-1.5 text-xs font-semibold leading-relaxed text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:text-slate-900">
                  <Check
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981] [[data-theme=pearl]_&]:text-[#047857]"
                    aria-hidden="true"
                  />
                  <span>{row.ifxText}</span>
                </div>
              </div>

              <dl className="space-y-1.5 text-[11px] leading-relaxed">
                <div className="flex flex-col rounded-lg border border-white/[0.06] bg-[#0B101B] px-2.5 py-2 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                  <dt className="font-mono text-[10px] font-bold uppercase text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-500">
                    TradeZella ($49/mo)
                  </dt>
                  <dd className="mt-0.5 text-[#D1D5DB] tabular-nums [[data-theme=pearl]_&]:text-slate-700">
                    {row.tradeZellaText}
                  </dd>
                </div>
                <div className="flex flex-col rounded-lg border border-white/[0.06] bg-[#0B101B] px-2.5 py-2 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                  <dt className="font-mono text-[10px] font-bold uppercase text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-500">
                    Edgewonk (Annual)
                  </dt>
                  <dd className="mt-0.5 text-[#D1D5DB] tabular-nums [[data-theme=pearl]_&]:text-slate-700">
                    {row.edgewonkText}
                  </dd>
                </div>
                <div className="flex flex-col rounded-lg border border-white/[0.06] bg-[#0B101B] px-2.5 py-2 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                  <dt className="font-mono text-[10px] font-bold uppercase text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-500">
                    Spreadsheets
                  </dt>
                  <dd className="mt-0.5 text-[#9CA3AF] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
                    {row.spreadsheetsText}
                  </dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Action Footer */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#05070B] p-4 sm:flex-row sm:items-center sm:p-5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
        <div className="flex items-start gap-2.5 text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
          <BarChart3
            className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981] [[data-theme=pearl]_&]:text-[#047857]"
            aria-hidden="true"
          />
          <span>
            Analytics &amp; risk journal only—read-only statement imports &amp; webhooks with zero broker custody or order execution.
          </span>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:shrink-0">
          {onSandboxClick && (
            <button
              type="button"
              onClick={onSandboxClick}
              className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/[0.14] bg-[#0B101B] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#F8FAFC] transition-colors hover:border-[#D4AF37]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
            >
              <FileText className="h-3.5 w-3.5 text-[#38BDF8] [[data-theme=pearl]_&]:text-[#0369A1]" aria-hidden="true" />
              <span>5-Trade Free Sandbox</span>
            </button>
          )}
          <button
            type="button"
            onClick={onUpgradeClick}
            className="fi-btn-gold inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2 font-mono text-xs font-black uppercase tracking-wider text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
          >
            <span className="text-[#05070B]">Unlock Tradebook Pro — $10 / 30 Days</span>
            <ArrowRight className="h-4 w-4 text-[#05070B]" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
};
