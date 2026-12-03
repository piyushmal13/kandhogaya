import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  BookOpenCheck,
  Calculator,
  CalendarDays,
  Coins,
  GraduationCap,
  Layers,
  Newspaper,
  ShieldAlert,
  Video,
} from "lucide-react";

interface SuiteCardItem {
  id: string;
  tag: string;
  title: string;
  description: string;
  metricLabel: string;
  metricValue: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
}

const SUITE_ITEMS: SuiteCardItem[] = [
  {
    id: "tradebook",
    tag: "FLAGSHIP · $10/30D",
    title: "Tradebook Pro & MT5 Sync",
    description:
      "Read-only MT5 investor bridge + Gateway EA, MAE/MFE edge profiling, killzone heatmaps, and automated drawdown alerts.",
    metricLabel: "ENGINE",
    metricValue: "MT5 + Manual",
    to: "/journal",
    icon: BookOpenCheck,
    accentClass: "text-[#D4AF37]",
  },
  {
    id: "crypto-perps",
    tag: "FUTURES · PERPS",
    title: "Crypto Leverage & Liq Desk",
    description:
      "Exact BTC, ETH, and SOL liquidation buffer, cross/isolated margin sizing, and maker/taker net ROE breakeven.",
    metricLabel: "LIQ ENGINE",
    metricValue: "1x – 125x",
    to: "/calculators/crypto",
    icon: Coins,
    accentClass: "text-amber-400",
  },
  {
    id: "fx-calculators",
    tag: "RISK SIZING",
    title: "FX & XAUUSD Calculators",
    description:
      "Institutional lot-sizing, pip value, margin requirement, compounding, and prop-firm (<4.5% DD) risk limits.",
    metricLabel: "MODULES",
    metricValue: "10 Tools",
    to: "/calculators/lot/xauusd",
    icon: Calculator,
    accentClass: "text-[#38BDF8]",
  },
  {
    id: "intelligence",
    tag: "MACRO WIRE",
    title: "Institutional Market Intelligence",
    description:
      "Curated publisher stories paired with full IFX Desk scenario tables, asset bias matrices, and execution playbooks.",
    metricLabel: "COVERAGE",
    metricValue: "24/7 Wire",
    to: "/intelligence",
    icon: Newspaper,
    accentClass: "text-emerald-400",
  },
  {
    id: "calendar",
    tag: "EVENT GATING",
    title: "Economic Release Calendar",
    description:
      "Live CPI, FOMC, NFP, and central bank decision countdowns with actual vs consensus vs previous impact deltas.",
    metricLabel: "FILTER",
    metricValue: "High Impact",
    to: "/calendar",
    icon: CalendarDays,
    accentClass: "text-[#38BDF8]",
  },
  {
    id: "academy",
    tag: "5 TRACKS",
    title: "Structured Quant Academy",
    description:
      "Sequential lesson-by-lesson execution manual covering liquidity sweeps, macro yields, risk caps, and MQL5 logic.",
    metricLabel: "CURRICULUM",
    metricValue: "Free Track 01",
    to: "/academy",
    icon: GraduationCap,
    accentClass: "text-[#D4AF37]",
  },
  {
    id: "webinars",
    tag: "LIVE BRIEFINGS",
    title: "Institutional Live Webinars",
    description:
      "Live weekly macro breakdowns and algo risk workshops synced directly to your calendar with stream replay links.",
    metricLabel: "PASS",
    metricValue: "Free Access",
    to: "/webinars",
    icon: Video,
    accentClass: "text-rose-400",
  },
  {
    id: "auditor",
    tag: "CODE AUDIT",
    title: "Strategy Risk Auditor",
    description:
      "Inspect MQL4, MQL5, Python, or Pine scripts for martingale exposure, missing stop-losses, and macro slippage traps.",
    metricLabel: "SCANNER",
    metricValue: "MQL / Pine",
    to: "/auditor",
    icon: ShieldAlert,
    accentClass: "text-emerald-400",
  },
];

export const InstitutionalSuiteBento: React.FC = () => {
  return (
    <section
      aria-label="Institutional Trading Infrastructure Suite"
      className="border-b border-white/[0.10] bg-transparent px-4 py-10 sm:px-8 lg:px-10"
    >
      <div className="mx-auto max-w-[1440px] space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
              <Layers className="h-3.5 w-3.5" /> Unified Desk Architecture
            </div>
            <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
              Every tool engineered for one disciplined workflow
            </h2>
          </div>
          <Link
            to="/pricing"
            className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#D4AF37] hover:underline"
          >
            Compare All Workspace Tiers <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {SUITE_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.id}
                to={item.to}
                className="group flex flex-col justify-between rounded-xl border border-white/[0.12] bg-[#0D121D] p-4 transition-all hover:border-[#D4AF37]/50 hover:shadow-md"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {item.tag}
                    </span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#06080D]">
                      <Icon className={`h-4 w-4 ${item.accentClass}`} />
                    </div>
                  </div>
                  <h3 className="text-base font-bold tracking-tight text-white group-hover:text-[#D4AF37] transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-400 line-clamp-3">
                    {item.description}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-white/[0.08] pt-3 font-mono text-[11px]">
                  <span className="text-slate-400">
                    {item.metricLabel}: <strong className="text-white">{item.metricValue}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-[#D4AF37]">
                    Open <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
};
