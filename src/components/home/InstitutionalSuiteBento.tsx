import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  Calculator,
  CalendarDays,
  Coins,
  GraduationCap,
  Newspaper,
  ShieldAlert,
  Video,
} from "lucide-react";

interface SuiteCardItem {
  id: string;
  title: string;
  description: string;
  spec: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
}

const FLAGSHIP_MODULES: SuiteCardItem[] = [
  {
    id: "tradebook",
    title: "Tradebook Pro & MT5 Bridge",
    description:
      "Read-only MT5 investor bridge and Gateway v2.50 EA sync with MAE/MFE edge profiling, killzone heatmaps, and automated no-SL drawdown guardrails.",
    spec: "$10 / 30 days · AES-256-GCM Zero-Custody",
    to: "/journal",
    icon: BookOpenCheck,
    accentClass: "text-[#D4AF37]",
  },
  {
    id: "intelligence",
    title: "Institutional Market Intelligence",
    description:
      "Real-time publisher wire enriched with IFX Desk scenario tables, central bank yield drivers, and XAUUSD / FX bias matrices.",
    spec: "24/7 Live Macro Wire · Scenario Levels",
    to: "/intelligence",
    icon: Newspaper,
    accentClass: "text-[#38BDF8]",
  },
];

const SUPPORTING_MODULES: SuiteCardItem[] = [
  {
    id: "crypto-perps",
    title: "Crypto Leverage & Liq Desk",
    description:
      "Exact BTC, ETH, and SOL liquidation buffer, cross/isolated margin sizing, and maker/taker breakeven.",
    spec: "1x – 125x Perps Engine",
    to: "/calculators/crypto",
    icon: Coins,
    accentClass: "text-amber-400",
  },
  {
    id: "fx-calculators",
    title: "FX & XAUUSD Calculators",
    description:
      "Lot sizing, pip values, margin requirement, compounding, and <4.5% prop-firm daily drawdown limits.",
    spec: "10 Risk Tools",
    to: "/calculators/lot/xauusd",
    icon: Calculator,
    accentClass: "text-[#38BDF8]",
  },
  {
    id: "calendar",
    title: "Economic Release Calendar",
    description:
      "Live CPI, FOMC, NFP, and central bank countdowns with actual vs consensus vs previous impact deltas.",
    spec: "High-Impact Gating",
    to: "/calendar",
    icon: CalendarDays,
    accentClass: "text-emerald-400",
  },
  {
    id: "academy",
    title: "Structured Quant Courses",
    description:
      "Sequential lesson-by-lesson manuals covering liquidity sweeps, macro yields, risk caps, and MQL5 logic.",
    spec: "5 Tracks · Free Track 01",
    to: "/academy",
    icon: GraduationCap,
    accentClass: "text-[#D4AF37]",
  },
  {
    id: "webinars",
    title: "Live Strategy Webinars",
    description:
      "Weekly macro breakdowns and algorithmic risk reviews synced to your calendar with instant replay links.",
    spec: "Weekly Desk Sessions",
    to: "/webinars",
    icon: Video,
    accentClass: "text-rose-400",
  },
  {
    id: "auditor",
    title: "Strategy Risk Auditor",
    description:
      "Audit MQL4, MQL5, Python, or Pine scripts for martingale exposure, missing stop-losses, and slippage traps.",
    spec: "Automated Code Scan",
    to: "/auditor",
    icon: ShieldAlert,
    accentClass: "text-emerald-400",
  },
];

export const InstitutionalSuiteBento: React.FC = () => {
  return (
    <section
      aria-label="Institutional Trading Infrastructure Suite"
      className="border-b border-white/[0.08] bg-transparent px-4 py-14 sm:px-8 lg:px-10"
    >
      <div className="mx-auto max-w-[1440px] space-y-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-[-0.025em] text-[#F8FAFC] sm:text-3xl">
              One desk built for disciplined execution.
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#D1D5DB]">
              Zero-custody position logging, macro scenario intelligence, and institutional risk controls under a single account.
            </p>
          </div>
          <Link
            to="/pricing"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#D4AF37] hover:text-[#F3DC8E] transition-colors"
          >
            Compare workspace tiers <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Tier 1: Primary Flagship Spotlight Modules */}
        <div className="grid gap-5 lg:grid-cols-2">
          {FLAGSHIP_MODULES.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.id}
                to={item.to}
                className="group relative flex flex-col justify-between rounded-2xl border border-white/[0.09] bg-[#0B101B] p-6 sm:p-7 transition-colors hover:border-[#D4AF37]/45"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#05070B]">
                      <Icon className={`h-5 w-5 ${item.accentClass}`} />
                    </span>
                    <span className="font-mono text-xs font-medium text-[#D1D5DB] tabular-nums">
                      {item.spec}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold tracking-tight text-[#F8FAFC] group-hover:text-[#F3DC8E] transition-colors">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#D1D5DB]">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-white/[0.07] pt-4 text-sm font-semibold text-[#D4AF37]">
                  <span>Open workspace</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </Link>
            );
          })}
        </div>

        {/* Tier 2: Crisp 6-Module Architectural Index */}
        <div className="grid overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B101B] md:grid-cols-2 lg:grid-cols-3">
          {SUPPORTING_MODULES.map((item, idx) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.id}
                to={item.to}
                className={`group flex flex-col justify-between p-6 transition-colors hover:bg-white/[0.02] ${
                  idx < SUPPORTING_MODULES.length - 1 ? "border-b border-white/[0.07] lg:border-b-0" : ""
                } border-white/[0.07] md:border-r lg:border-b`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Icon className={`h-4 w-4 shrink-0 ${item.accentClass}`} />
                      <h3 className="text-base font-semibold tracking-tight text-[#F8FAFC] group-hover:text-[#F3DC8E] transition-colors">
                        {item.title}
                      </h3>
                    </div>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-[#9CA3AF] transition-all group-hover:text-[#D4AF37] group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                  <p className="text-[13.5px] leading-relaxed text-[#D1D5DB]">
                    {item.description}
                  </p>
                </div>
                <div className="mt-4 font-mono text-[11px] font-medium text-[#9CA3AF] tabular-nums">
                  {item.spec}
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
};
