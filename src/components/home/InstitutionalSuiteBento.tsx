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
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const FLAGSHIP_MODULES: SuiteCardItem[] = [
  {
    id: "tradebook",
    title: "Tradebook Pro & MT5 Bridge",
    description:
      "Read-only MT5 investor bridge and Gateway v2.50 EA sync with MAE/MFE edge profiling, killzone heatmaps, and automated no-SL drawdown guardrails.",
    spec: "$10 / 30 days · AES-256-GCM zero-custody",
    to: "/journal",
    icon: BookOpenCheck,
  },
  {
    id: "intelligence",
    title: "Institutional Market Intelligence",
    description:
      "Real-time publisher wire enriched with IFX Desk scenario tables, central bank yield drivers, and XAUUSD / FX bias matrices.",
    spec: "24/7 macro wire · scenario levels",
    to: "/intelligence",
    icon: Newspaper,
  },
];

const SUPPORTING_MODULES: SuiteCardItem[] = [
  {
    id: "crypto-perps",
    title: "Crypto Leverage & Liq Desk",
    description:
      "Exact BTC, ETH, and SOL liquidation buffer, cross/isolated margin sizing, and maker/taker breakeven.",
    spec: "1x – 125x perps engine",
    to: "/calculators/crypto",
    icon: Coins,
  },
  {
    id: "fx-calculators",
    title: "FX & XAUUSD Calculators",
    description:
      "Lot sizing, pip values, margin requirement, compounding, and <4.5% prop-firm daily drawdown limits.",
    spec: "10 risk tools",
    to: "/calculators/lot/xauusd",
    icon: Calculator,
  },
  {
    id: "calendar",
    title: "Economic Release Calendar",
    description:
      "Live CPI, FOMC, NFP, and central bank countdowns with actual vs consensus vs previous impact deltas.",
    spec: "High-impact gating",
    to: "/calendar",
    icon: CalendarDays,
  },
  {
    id: "academy",
    title: "Structured Quant Courses",
    description:
      "Sequential lesson-by-lesson manuals covering liquidity sweeps, macro yields, risk caps, and MQL5 logic.",
    spec: "5 tracks · free Track 01",
    to: "/academy",
    icon: GraduationCap,
  },
  {
    id: "webinars",
    title: "Live Strategy Webinars",
    description:
      "Weekly macro breakdowns and algorithmic risk reviews synced to your calendar with instant replay links.",
    spec: "Weekly desk sessions",
    to: "/webinars",
    icon: Video,
  },
  {
    id: "auditor",
    title: "Strategy Risk Auditor",
    description:
      "Audit MQL4, MQL5, Python, or Pine scripts for martingale exposure, missing stop-losses, and slippage traps.",
    spec: "Automated code scan",
    to: "/auditor",
    icon: ShieldAlert,
  },
];

export const InstitutionalSuiteBento: React.FC = () => {
  return (
    <section
      aria-label="Institutional Trading Infrastructure Suite"
      className="border-b border-white/[0.08] bg-transparent px-4 py-16 sm:px-8 lg:px-10"
    >
      <div className="mx-auto max-w-[1440px] space-y-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#F8FAFC] sm:text-3xl">
              One desk built for disciplined execution
            </h2>
            <p className="text-sm leading-relaxed text-[#D1D5DB]">
              Zero-custody position logging, macro scenario intelligence, and institutional risk controls under a single account.
            </p>
          </div>
          <Link
            to="/pricing"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D4AF37] transition-colors duration-150 hover:text-[#E6C25A]"
          >
            <span>Compare workspace tiers</span>
            <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
          </Link>
        </div>

        {/* Tier 1: Primary Flagship Workspace Modules */}
        <div className="grid gap-6 lg:grid-cols-2">
          {FLAGSHIP_MODULES.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.id}
                to={item.to}
                className="group flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 transition-colors duration-150 hover:border-[#D4AF37]/45"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-[#05070B]">
                      <Icon className="h-4 w-4 text-[#D4AF37]" strokeWidth={1.5} />
                    </span>
                    <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                      {item.spec}
                    </span>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-lg font-medium tracking-[-0.01em] text-[#F8FAFC] transition-colors duration-150 group-hover:text-[#E6C25A]">
                      {item.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#D1D5DB]">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-white/[0.08] pt-4 text-sm font-medium text-[#D4AF37] transition-colors duration-150 group-hover:text-[#E6C25A]">
                  <span>Open workspace</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </div>
              </Link>
            );
          })}
        </div>

        {/* Tier 2: Crisp 6-Module Architectural Index */}
        <div className="grid gap-px overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.08] md:grid-cols-2 lg:grid-cols-3">
          {SUPPORTING_MODULES.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.id}
                to={item.to}
                className="group flex flex-col justify-between bg-[#0B101B] p-6 transition-colors duration-150 hover:bg-[#0F1624]"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0 text-[#9CA3AF] transition-colors duration-150 group-hover:text-[#D4AF37]" strokeWidth={1.5} />
                      <h3 className="text-base font-medium tracking-[-0.01em] text-[#F8FAFC] transition-colors duration-150 group-hover:text-[#E6C25A]">
                        {item.title}
                      </h3>
                    </div>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-[#9CA3AF] transition-colors duration-150 group-hover:text-[#D4AF37]" strokeWidth={1.5} />
                  </div>
                  <p className="text-sm leading-relaxed text-[#D1D5DB]">
                    {item.description}
                  </p>
                </div>
                <div className="mt-4 font-mono text-xs text-[#9CA3AF] tabular-nums">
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
