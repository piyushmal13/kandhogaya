import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, CheckCircle2, ShieldAlert } from "lucide-react";
import { useProStatus } from "../../hooks/useProStatus";

type QuickPair = "XAUUSD" | "EURUSD" | "GBPUSD" | "USDJPY" | "BTCUSD";

const PAIR_CONFIG: Readonly<
  Record<
    QuickPair,
    {
      label: string;
      pipDollarPerLot: number;
      defaultSl: number;
      slUnit: string;
      calcPath: string;
    }
  >
> = {
  XAUUSD: { label: "Gold", pipDollarPerLot: 1, defaultSl: 45, slUnit: "pts ($4.5)", calcPath: "/calculators/lot/xauusd" },
  EURUSD: { label: "EUR/USD", pipDollarPerLot: 10, defaultSl: 15, slUnit: "pips", calcPath: "/calculators/lot/eurusd" },
  GBPUSD: { label: "GBP/USD", pipDollarPerLot: 10, defaultSl: 18, slUnit: "pips", calcPath: "/calculators/lot/gbpusd" },
  USDJPY: { label: "USD/JPY", pipDollarPerLot: 6.7, defaultSl: 20, slUnit: "pips", calcPath: "/calculators/lot/usdjpy" },
  BTCUSD: { label: "Bitcoin", pipDollarPerLot: 1, defaultSl: 350, slUnit: "$ pts", calcPath: "/calculators/crypto" },
};

const QUICK_PAIRS: readonly QuickPair[] = ["XAUUSD", "EURUSD", "GBPUSD", "USDJPY", "BTCUSD"];

export const HomeRiskDeskStrip: React.FC = () => {
  const isProMember = useProStatus();
  const [pair, setPair] = useState<QuickPair>("XAUUSD");
  const [balance, setBalance] = useState<number>(10000);
  const [riskPct, setRiskPct] = useState<number>(0.75);
  const [stopLoss, setStopLoss] = useState<number>(PAIR_CONFIG.XAUUSD.defaultSl);

  const cfg = PAIR_CONFIG[pair];

  const handleSelectPair = (next: QuickPair) => {
    setPair(next);
    setStopLoss(PAIR_CONFIG[next].defaultSl);
  };

  const metrics = useMemo(() => {
    const safeBalance = Math.max(100, Number.isFinite(balance) ? balance : 10000);
    const safeRisk = Math.min(5, Math.max(0.1, Number.isFinite(riskPct) ? riskPct : 0.75));
    const safeSl = Math.max(1, Number.isFinite(stopLoss) ? stopLoss : cfg.defaultSl);
    const cashRisk = (safeBalance * safeRisk) / 100;
    const rawLots = cashRisk / (safeSl * cfg.pipDollarPerLot);
    const lots = Math.max(0.01, Math.round(rawLots * 100) / 100);
    const propRunway = Math.max(1, Math.floor(4.5 / safeRisk));
    return { cashRisk, lots, propRunway, safeSl };
  }, [balance, riskPct, stopLoss, cfg.defaultSl, cfg.pipDollarPerLot]);

  return (
    <section
      aria-label="Pre-Trade Risk Sizer & Tradebook Tiers"
      className="border-b border-white/[0.08] bg-transparent px-4 py-6 sm:px-8 sm:py-10 lg:px-10 [[data-theme=pearl]_&]:border-slate-900/[0.09]"
    >
      <div className="mx-auto grid max-w-[1440px] gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-start lg:gap-12">
        {/* Left: Live Pre-Trade Risk & Lot Sizer (Open hairline layout, zero nested card bloat) */}
        <div className="min-w-0 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/[0.08] pb-4 [[data-theme=pearl]_&]:border-slate-900/[0.09]">
            <div>
              <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#F8FAFC] sm:text-2xl">
                Size risk before entry, then verify fills automatically
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[#D1D5DB]">
                Test safe lot volume against the 4.5% prop daily loss cap, or audit MQL5 &amp; Pine code free.
              </p>
            </div>
            <Link
              to="/calculators"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#D4AF37] hover:underline"
            >
              <span>All 11 calculators</span>
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>

          {/* 1-Tap Instrument Tabs */}
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Select trading instrument">
            {QUICK_PAIRS.map((sym) => {
              const active = sym === pair;
              return (
                <button
                  key={sym}
                  type="button"
                  onClick={() => handleSelectPair(sym)}
                  className={`min-h-[38px] cursor-pointer rounded-lg border px-3 text-xs font-mono font-medium transition-colors ${
                    active
                      ? "border-[#D4AF37] bg-[#D4AF37] text-[#05070B]"
                      : "border-white/[0.10] bg-[#0B101B] text-[#D1D5DB] hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:border-slate-900/[0.12] [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700"
                  }`}
                >
                  {sym}
                </button>
              );
            })}
          </div>

          {/* Compact 3-input row */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
            <label className="block space-y-1">
              <span className="block font-mono text-[11px] text-[#9CA3AF]">Balance ($)</span>
              <input
                type="number"
                min={100}
                step={500}
                value={balance}
                onChange={(e) => setBalance(Number(e.target.value) || 0)}
                className="h-11 w-full rounded-lg border border-white/[0.12] bg-[#0B101B] px-3 font-mono text-sm text-[#F8FAFC] outline-none focus:border-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
              />
            </label>
            <label className="block space-y-1">
              <span className="block font-mono text-[11px] text-[#9CA3AF]">Risk (%)</span>
              <input
                type="number"
                min={0.1}
                max={5}
                step={0.25}
                value={riskPct}
                onChange={(e) => setRiskPct(Number(e.target.value) || 0.25)}
                className="h-11 w-full rounded-lg border border-white/[0.12] bg-[#0B101B] px-3 font-mono text-sm text-[#F8FAFC] outline-none focus:border-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
              />
            </label>
            <label className="block space-y-1">
              <span className="block truncate font-mono text-[11px] text-[#9CA3AF]">
                Stop ({cfg.slUnit})
              </span>
              <input
                type="number"
                min={1}
                step={1}
                value={stopLoss}
                onChange={(e) => setStopLoss(Number(e.target.value) || 1)}
                className="h-11 w-full rounded-lg border border-white/[0.12] bg-[#0B101B] px-3 font-mono text-sm text-[#F8FAFC] outline-none focus:border-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
              />
            </label>
          </div>

          {/* Hairline Computed Output Ledger */}
          <div className="grid grid-cols-3 divide-x divide-white/[0.08] border-y border-white/[0.08] py-3.5 [[data-theme=pearl]_&]:divide-slate-900/[0.09] [[data-theme=pearl]_&]:border-slate-900/[0.09]">
            <div className="pr-3">
              <div className="font-mono text-[11px] text-[#9CA3AF]">Safe Volume</div>
              <div className="mt-1 font-mono text-lg sm:text-xl font-semibold text-[#D4AF37] tabular-nums [[data-theme=pearl]_&]:text-[#8A6105]">
                {metrics.lots.toFixed(2)} lots
              </div>
            </div>
            <div className="px-3">
              <div className="font-mono text-[11px] text-[#9CA3AF]">Cash Risk</div>
              <div className="mt-1 font-mono text-lg sm:text-xl font-semibold text-[#F8FAFC] tabular-nums">
                ${metrics.cashRisk.toFixed(0)}
              </div>
            </div>
            <div className="pl-3">
              <div className="font-mono text-[11px] text-[#9CA3AF]">4.5% Cap Runway</div>
              <div className="mt-1 font-mono text-lg sm:text-xl font-semibold text-emerald-400 tabular-nums [[data-theme=pearl]_&]:text-[#047857]">
                {metrics.propRunway} stops
              </div>
            </div>
          </div>

          {/* Direct Execution Shortcuts */}
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to={`/journal?symbol=${encodeURIComponent(pair)}&lots=${encodeURIComponent(metrics.lots.toFixed(2))}&sl=${encodeURIComponent(String(metrics.safeSl))}`}
              className="fi-btn-gold inline-flex h-11 items-center gap-2 rounded-lg bg-[#D4AF37] px-4 text-xs font-semibold text-[#05070B] transition-colors hover:bg-[#E6C25A]"
            >
              <span className="text-[#05070B]">Log {pair} ({metrics.lots.toFixed(2)}L) in Tradebook</span>
              <ArrowRight className="h-4 w-4 text-[#05070B]" strokeWidth={1.5} aria-hidden="true" />
            </Link>
            <Link
              to={cfg.calcPath}
              className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#0B101B] px-3.5 text-xs font-medium text-[#F8FAFC] hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:border-slate-900/[0.14] [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
            >
              <span>Deep {pair} sizer</span>
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            </Link>
            <Link
              to="/auditor"
              className="inline-flex h-11 items-center gap-1.5 px-2 text-xs font-medium text-[#D1D5DB] hover:text-[#D4AF37]"
            >
              <ShieldAlert className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>Free EA Auditor</span>
            </Link>
          </div>
        </div>

        {/* Right: Clean Starter ($0) vs Tradebook Pro ($10/30d) Hairline Ledger */}
        <div className="min-w-0 rounded-2xl border border-white/[0.10] bg-[#0B101B] p-5 sm:p-6 [[data-theme=pearl]_&]:border-slate-900/[0.1] [[data-theme=pearl]_&]:bg-white">
          <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4 [[data-theme=pearl]_&]:border-slate-900/[0.09]">
            <div>
              <span className="font-mono text-xs font-medium text-[#D4AF37] [[data-theme=pearl]_&]:text-[#8A6105]">
                Workspace access · No lock-in
              </span>
              <h3 className="mt-1 text-lg font-semibold text-[#F8FAFC]">
                Free Sandbox vs. Tradebook Pro
              </h3>
            </div>
            <div className="text-right font-mono shrink-0">
              <div className="text-xl font-semibold text-[#F8FAFC] tabular-nums">$10</div>
              <div className="text-[11px] text-[#9CA3AF]">per 30 days</div>
            </div>
          </div>

          <div className="divide-y divide-white/[0.08] text-xs sm:text-[13px] [[data-theme=pearl]_&]:divide-slate-900/[0.09]">
            {[
              {
                label: "Free Starter ($0)",
                detail: "5-trade sandbox, 20-trade sample analytics, all 11 risk calculators & code auditor",
              },
              {
                label: "MT4 / MT5 Auto-Sync",
                detail: "Unlimited read-only Investor Bridge, Gateway EA (.mq5), PDF/CSV & vision import",
              },
              {
                label: "Prop Drawdown Guard",
                detail: "MAE/MFE heatmaps, London/NY killzones, <4.5% daily risk alerts & 30 AI debriefs",
              },
            ].map((row) => (
              <div key={row.label} className="flex items-start gap-2.5 py-3.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400 [[data-theme=pearl]_&]:text-[#047857]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="font-medium text-[#F8FAFC]">{row.label}</div>
                  <p className="mt-0.5 leading-relaxed text-[#D1D5DB]">{row.detail}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5 pt-2">
            <Link
              to={isProMember ? "/journal" : "/journal?upgrade=pro"}
              className="fi-btn-gold inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-[#D4AF37] px-4 text-xs font-semibold text-[#05070B] transition-colors hover:bg-[#E6C25A]"
            >
              <span className="text-[#05070B]">
                {isProMember ? "Open Pro Desk" : "Start Pro Pass ($10/30d)"}
              </span>
              <ArrowRight className="h-4 w-4 text-[#05070B]" strokeWidth={1.5} aria-hidden="true" />
            </Link>
            <Link
              to="/pricing"
              className="inline-flex h-11 items-center justify-center rounded-lg border border-white/[0.14] px-4 text-xs font-medium text-[#F8FAFC] hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:border-slate-900/[0.14] [[data-theme=pearl]_&]:text-slate-900"
            >
              Compare plans
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};
