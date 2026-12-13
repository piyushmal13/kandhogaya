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
    title: "Tradebook Pro & MT5 Auto-Sync",
    description:
      "Connect MT4/MT5 securely in read-only mode to see your live equity curve, winning setups, leaking sessions, and instant alerts when a trade lacks a Stop-Loss.",
    spec: "$10 / 30 days · 5-trade free sandbox",
    to: "/journal",
    icon: BookOpenCheck,
  },
  {
    id: "intelligence",
    title: "Live Macro & Gold Market Wire",
    description:
      "Fast, filtered market headlines covering Gold, EUR/USD, Crypto & Central Banks with plain-English takeaways and price scenario levels.",
    spec: "Updated 24/7 · zero clickbait noise",
    to: "/intelligence",
    icon: Newspaper,
  },
];

const SUPPORTING_MODULES: SuiteCardItem[] = [
  {
    id: "crypto-perps",
    title: "Crypto Perps Liquidation Sizer",
    description:
      "Know your exact liquidation buffer, margin cost, and breakeven fee for BTC, ETH, and SOL before opening leveraged positions.",
    spec: "1x – 125x instant calculator",
    to: "/calculators/crypto",
    icon: Coins,
  },
  {
    id: "fx-calculators",
    title: "FX & Gold Lot Size Calculators",
    description:
      "Enter your account size and Stop-Loss pips to get exact safe lot sizing so one bad trade never breaks your daily drawdown.",
    spec: "10 free risk tools",
    to: "/calculators/lot/xauusd",
    icon: Calculator,
  },
  {
    id: "calendar",
    title: "High-Impact Economic Calendar",
    description:
      "Track CPI, FOMC, NFP, and central bank announcements with live countdowns so you are never blindsided by a volatility spike.",
    spec: "Real-time event schedule",
    to: "/calendar",
    icon: CalendarDays,
  },
  {
    id: "academy",
    title: "Step-by-Step Trading Academy",
    description:
      "Practical written manuals teaching market structure, liquidity sweeps, risk management, and trading system logic in plain English.",
    spec: "5 structured tracks · Track 01 free",
    to: "/academy",
    icon: GraduationCap,
  },
  {
    id: "webinars",
    title: "Live Weekly Desk Webinars",
    description:
      "Join Sunday live macro breakdowns and Q&A walkthroughs or watch archived replays synced cleanly to your calendar.",
    spec: "Weekly interactive sessions",
    to: "/webinars",
    icon: Video,
  },
  {
    id: "auditor",
    title: "Free Strategy Risk Auditor",
    description:
      "Paste MQL4, MQL5, Python, or Pine Script code to spot missing stop-losses, hidden martingale doubling, and prop-firm rule violations.",
    spec: "Instant automated scan",
    to: "/auditor",
    icon: ShieldAlert,
  },
];

export const InstitutionalSuiteBento: React.FC = () => {
  return (
    <section
      aria-label="Institutional Trading Infrastructure Suite"
      className="border-b border-white/[0.08] bg-transparent px-4 py-6 sm:px-8 sm:py-12 lg:px-10"
    >
      <div className="mx-auto max-w-[1440px] space-y-5 sm:space-y-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end sm:gap-5">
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
        <div className="grid gap-3 sm:gap-5 lg:grid-cols-2">
          {FLAGSHIP_MODULES.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.id}
                to={item.to}
                className="group flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0B101B] p-4 transition-colors duration-150 hover:border-[#D4AF37]/45 sm:p-6"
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

                <div className="mt-4 flex items-center justify-between border-t border-white/[0.08] pt-3 text-sm font-medium text-[#D4AF37] transition-colors duration-150 group-hover:text-[#E6C25A] sm:mt-6 sm:pt-4">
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
                className="group flex flex-col justify-between bg-[#0B101B] p-4 transition-colors duration-150 hover:bg-[#0F1624] sm:p-6"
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
