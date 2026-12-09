import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BarChart3, CheckCircle2, ShieldAlert, TrendingUp } from "lucide-react";
import { useProStatus } from "../../hooks/useProStatus";

const HERO_CURVES = [
  {
    key: "ALL",
    label: "All Markets",
    equity: [10000, 10220, 10150, 10580, 10940, 11260, 11180, 11790, 12360, 12890, 13410, 13840],
    netUsd: "+$3,840",
    winRate: "64.8%",
    pf: "2.34x",
    maxDd: "2.18%",
    tiltSaved: "$1,420",
    sampleRisk: "0.06 Lots · $50 Risk (1:2.5 R:R)",
  },
  {
    key: "XAUUSD",
    label: "Gold (XAU)",
    equity: [10000, 10310, 10540, 10460, 10990, 11340, 11720, 11650, 12190, 12740, 13210, 13690],
    netUsd: "+$3,690",
    winRate: "68.2%",
    pf: "2.61x",
    maxDd: "1.85%",
    tiltSaved: "$980",
    sampleRisk: "0.10 Lots · 80 Pips SL",
  },
  {
    key: "BTCUSDT",
    label: "Crypto Perps",
    equity: [10000, 10420, 10290, 10860, 11340, 11180, 11920, 12650, 12490, 13310, 14120, 14960],
    netUsd: "+$4,960",
    winRate: "66.4%",
    pf: "2.48x",
    maxDd: "2.62%",
    tiltSaved: "$1,680",
    sampleRisk: "Isolated 5x · Safe Liq Buffer",
  },
  {
    key: "EURUSD",
    label: "FX Majors",
    equity: [10000, 10140, 10310, 10250, 10590, 10840, 11020, 11350, 11590, 11880, 12150, 12480],
    netUsd: "+$2,480",
    winRate: "61.5%",
    pf: "2.18x",
    maxDd: "1.95%",
    tiltSaved: "$840",
    sampleRisk: "0.25 Lots · 20 Pips SL",
  },
] as const;

export const TradebookHeroWidget: React.FC = () => {
  const isProMember = useProStatus();
  const [selectedIdx, setSelectedIdx] = useState(0);
  const current = HERO_CURVES[selectedIdx];

  const svgCoords = useMemo(() => {
    const vals = current.equity;
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = Math.max(1, max - min);
    const w = 400;
    const h = 92;
    const pts = vals.map((v, i) => {
      const x = (i / (vals.length - 1)) * w;
      const y = h - 10 - ((v - min) / span) * (h - 20);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return {
      line: pts.join(" "),
      area: `0,${h} ${pts.join(" ")} ${w},${h}`,
    };
  }, [current.equity]);

  return (
    <div className="rounded-2xl border border-[#D4AF37]/35 bg-[#0B101B] p-5 sm:p-6 shadow-[var(--shadow-card)] space-y-4 [[data-theme=pearl]_&]:border-[#9A6F0C]/35">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3 [[data-theme=pearl]_&]:border-slate-200">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-[#D4AF37]" aria-hidden="true" />
          <span className="text-xs font-bold tracking-tight text-[#F8FAFC]">
            IFX Tradebook Pro · Live Analytics Preview
          </span>
        </div>
        <span className="rounded-full border border-[#10B981]/35 bg-[#10B981]/10 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#10B981] tabular-nums [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50">
          {isProMember ? "PRO DESK ACTIVE" : "5-Trade Free Sandbox · $10/mo Pro"}
        </span>
      </div>

      {/* Market Selector Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {HERO_CURVES.map((item, idx) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setSelectedIdx(idx)}
            className={`cursor-pointer rounded-lg px-2.5 py-1 font-mono text-[10px] font-bold transition ${
              selectedIdx === idx
                ? "fi-btn-gold bg-[#D4AF37] text-[#05070B]"
                : "border border-white/[0.12] bg-[#05070B] text-[#D1D5DB] hover:border-[#D4AF37]/50 [[data-theme=pearl]_&]:border-slate-300"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Equity Trajectory Visual */}
      <div className="rounded-xl border border-white/[0.08] bg-[#05070B] p-3.5 space-y-2.5 [[data-theme=pearl]_&]:border-slate-200">
        <div className="flex items-center justify-between">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#9CA3AF]">
              Simulated Verified Trajectory
            </div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="font-mono text-xl font-black text-[#10B981] tabular-nums">
                {current.netUsd}
              </span>
              <span className="font-mono text-[11px] font-semibold text-[#D4AF37] tabular-nums">
                PF {current.pf} · {current.winRate} Win
              </span>
            </div>
          </div>
          <TrendingUp className="h-5 w-5 text-[#10B981]" aria-hidden="true" />
        </div>

        <svg viewBox="0 0 400 92" className="h-24 w-full" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="homeHeroEqGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10B981" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#10B981" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          <polygon points={svgCoords.area} fill="url(#homeHeroEqGrad)" />
          <polyline
            fill="none"
            stroke="#10B981"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={svgCoords.line}
          />
        </svg>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2 font-mono text-[10px] [[data-theme=pearl]_&]:border-slate-200">
          <span className="inline-flex items-center gap-1 text-[#38BDF8]">
            <ShieldAlert className="h-3 w-3" aria-hidden="true" />
            Max DD {current.maxDd} (Prop Safe)
          </span>
          <span className="text-[#10B981] font-bold">Saved {current.tiltSaved} Tilt Loss</span>
        </div>
      </div>

      {/* Built-in Pre-Trade Risk Badge */}
      <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#05070B] px-3.5 py-2.5 text-xs [[data-theme=pearl]_&]:border-slate-200">
        <span className="inline-flex items-center gap-1.5 font-medium text-[#D1D5DB]">
          <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
          Auto-Sized Example:
        </span>
        <span className="font-mono text-[11px] font-bold text-[#D4AF37] tabular-nums">
          {current.sampleRisk}
        </span>
      </div>

      {/* Clear Conversion CTAs */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Link
          to="/journal"
          className="fi-btn-gold inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 font-mono text-[11px] font-black uppercase tracking-wider text-[#05070B] transition hover:bg-[#E6C25A]"
        >
          <span>Open Live Sample</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        <Link
          to={isProMember ? "/journal" : "/journal?upgrade=pro"}
          className="inline-flex h-10 items-center justify-center rounded-xl border border-white/[0.14] bg-[#05070B] px-4 font-mono text-[11px] font-bold uppercase tracking-wider text-[#F8FAFC] transition hover:border-[#D4AF37]/50 [[data-theme=pearl]_&]:border-slate-300"
        >
          {isProMember ? "Go to My Desk" : "Unlock Pro ($10/mo)"}
        </Link>
      </div>
    </div>
  );
};
