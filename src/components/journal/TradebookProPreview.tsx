import React, { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Activity,
  ArrowRight,
  BarChart3,
  BellRing,
  CheckCircle2,
  Database,
  Lock,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";

interface TradebookProPreviewProps {
  onUnlockClick: () => void;
  title?: string;
  subtitle?: string;
  compact?: boolean;
}

const PREVIEW_SERIES = {
  ALL: {
    equity: [10000, 10240, 10180, 10590, 10940, 10860, 11420, 11880, 11790, 12460, 13180, 13840],
    winRate: "64.8%",
    pf: "2.34",
    maxDd: "2.18%",
    savedTilt: "$1,420",
    sessions: [
      { label: "London Open", pct: 84, net: "+$1,940", color: "bg-emerald-400" },
      { label: "NY Overlap", pct: 76, net: "+$1,520", color: "bg-[#E6C86E]" },
      { label: "Asian Range", pct: 32, net: "-$190", color: "bg-rose-400" },
    ],
  },
  XAUUSD: {
    equity: [10000, 10310, 10540, 10480, 10990, 11340, 11720, 11650, 12190, 12740, 13210, 13690],
    winRate: "68.2%",
    pf: "2.61",
    maxDd: "1.85%",
    savedTilt: "$980",
    sessions: [
      { label: "London Open", pct: 88, net: "+$1,620", color: "bg-emerald-400" },
      { label: "NY Overlap", pct: 79, net: "+$1,240", color: "bg-[#E6C86E]" },
      { label: "Asian Range", pct: 41, net: "+$90", color: "bg-sky-400" },
    ],
  },
  CRYPTO: {
    equity: [10000, 10420, 10290, 10860, 11340, 11180, 11920, 12650, 12490, 13310, 14120, 14960],
    winRate: "66.4%",
    pf: "2.48",
    maxDd: "2.62%",
    savedTilt: "$1,680",
    sessions: [
      { label: "BTCUSDT Perps (10x)", pct: 86, net: "+$2,420", color: "bg-emerald-400" },
      { label: "ETHUSDT Spot/Perp", pct: 74, net: "+$1,640", color: "bg-[#38BDF8]" },
      { label: "SOLUSDT Momentum", pct: 68, net: "+$900", color: "bg-[#E6C86E]" },
    ],
  },
  CUSTOM: {
    equity: [10000, 10150, 10390, 10680, 10520, 11080, 11540, 11920, 12350, 12610, 13040, 13490],
    winRate: "61.5%",
    pf: "2.18",
    maxDd: "2.40%",
    savedTilt: "$1,150",
    sessions: [
      { label: "US30 / NAS100", pct: 81, net: "+$1,480", color: "bg-emerald-400" },
      { label: "BTCUSD Perp", pct: 69, net: "+$910", color: "bg-[#38BDF8]" },
      { label: "NIFTY / Equities", pct: 58, net: "+$620", color: "bg-[#E6C86E]" },
    ],
  },
} as const;

export const TradebookProPreview: React.FC<TradebookProPreviewProps> = ({
  onUnlockClick,
  title = "Institutional Tradebook Pro — Full Execution Intelligence Showcase",
  subtitle = "Free sandbox includes 5 preview tickets. Unlock Pro ($10 / 30 days) for live MT5 Investor/Webhook auto-sync, custom-pair analytics, tilt lockouts, MAE/MFE optimization, and automated monthly tear sheets.",
  compact = false,
}) => {
  const [focusMode, setFocusMode] = useState<"ALL" | "XAUUSD" | "CRYPTO" | "CUSTOM">("ALL");
  const dataset = PREVIEW_SERIES[focusMode];

  const svgPoints = useMemo(() => {
    const vals = dataset.equity;
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = Math.max(1, max - min);
    const w = 440;
    const h = 130;
    const coords = vals.map((v, idx) => {
      const x = (idx / (vals.length - 1)) * w;
      const y = h - 14 - ((v - min) / span) * (h - 28);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return {
      line: coords.join(" "),
      area: `0,${h} ${coords.join(" ")} ${w},${h}`,
    };
  }, [dataset.equity]);

  return (
    <div className="rounded-3xl border border-[#D4AF37]/40 bg-[#0B101B] p-5 sm:p-8 shadow-[0_24px_60px_rgba(2,6,23,0.65)] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:shadow-[var(--shadow-card)] space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/[0.12] pb-5">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/45 bg-[#D4AF37]/15 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#F3DC8E] [[data-theme=pearl]_&]:border-[#9A6F0C]/35 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7A5404]">
            <Lock className="h-3.5 w-3.5" /> Interactive Outer Outlook · $1,000+ Value at $10/mo
          </div>
          <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F8FAFC]">{title}</h3>
          <p className="text-xs sm:text-sm leading-relaxed text-[#E2E8F0]">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onUnlockClick}
          className="fi-btn-gold inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[#D4AF37] px-6 font-mono text-xs font-extrabold uppercase tracking-wider text-[#05070B] shadow-[0_8px_24px_rgba(212,175,55,0.32)] hover:bg-[#E6C25A] active:scale-[0.97] transition cursor-pointer"
        >
          <span className="text-[#05070B]">Unlock Full Tradebook ($10 / 30d)</span> <ArrowRight className="h-4 w-4 text-[#05070B]" />
        </button>
      </div>

      {/* Live Visual Preview Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "ALL", label: "Multi-Asset Portfolio" },
              { id: "CRYPTO", label: "Crypto Spot & Perps (BTC/ETH/SOL)" },
              { id: "XAUUSD", label: "Gold (XAUUSD) Desk" },
              { id: "CUSTOM", label: "Indices & Custom Symbols" },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setFocusMode(m.id)}
              className={`rounded-full px-3.5 py-1.5 font-mono text-[11px] font-semibold transition cursor-pointer ${
                focusMode === m.id
                  ? "bg-[#D4AF37] text-[#070B14] font-bold"
                  : "border border-white/20 bg-white/[0.06] text-[#E2E8F0] hover:border-[#D4AF37]/50"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-emerald-300">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          Live MT5 Webhook + Investor Bridge Visual
        </span>
      </div>

      {/* Visual Telemetry Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Equity Growth SVG Visual */}
        <div className="lg:col-span-7 rounded-2xl border border-white/[0.14] bg-[#0D121D] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-wider text-[#E6C86E] [[data-theme=pearl]_&]:text-[#7A5404]">
                Simulated Real-Time Equity Curve Preview
              </div>
              <div className="mt-0.5 text-lg font-bold text-[#F8FAFC] flex flex-wrap items-center gap-2">
                +$3,840 Net Verified Trajectory
                <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 font-mono text-[10px] text-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:text-emerald-800">
                  Prop Compliant (&lt;4.5% DD)
                </span>
              </div>
            </div>
            <TrendingUp className="h-5 w-5 text-emerald-400 [[data-theme=pearl]_&]:text-emerald-700" />
          </div>

          <div className="relative h-36 w-full overflow-hidden rounded-xl bg-[#06080D] border border-white/10 p-2">
            <svg viewBox="0 0 440 130" className="h-full w-full" preserveAspectRatio="none">
              <defs>
                <linearGradient id="tbPreviewGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10B981" stopOpacity="0.38" />
                  <stop offset="100%" stopColor="#10B981" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <polygon points={svgPoints.area} fill="url(#tbPreviewGrad)" />
              <motion.polyline
                key={focusMode}
                initial={{ pathLength: 0.2, opacity: 0.6 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.55, ease: "easeOut" }}
                fill="none"
                stroke="#10B981"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={svgPoints.line}
              />
            </svg>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { label: "Win Expectancy", value: dataset.winRate, cls: "text-emerald-300 [[data-theme=pearl]_&]:text-emerald-700" },
              { label: "Profit Factor", value: dataset.pf, cls: "text-[#F3DC8E] [[data-theme=pearl]_&]:text-[#7A5404]" },
              { label: "Peak Drawdown", value: dataset.maxDd, cls: "text-sky-300 [[data-theme=pearl]_&]:text-sky-700" },
              { label: "Tilt Saved / Mo", value: dataset.savedTilt, cls: "text-emerald-400 [[data-theme=pearl]_&]:text-emerald-700" },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-xl border border-white/10 bg-[#0D121D] p-3">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#CBD5E1]">{kpi.label}</div>
                <div className={`mt-1 font-mono text-base font-extrabold ${kpi.cls}`}>{kpi.value}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Visual Session Heatmap + Feature Matrix */}
        <div className="lg:col-span-5 rounded-2xl border border-white/[0.14] bg-[#0D121D] p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-mono text-[11px] uppercase tracking-wider text-[#38BDF8]">
                Session &amp; Killzone Edge Telemetry
              </div>
              <BarChart3 className="h-4 w-4 text-[#38BDF8]" />
            </div>
            <div className="space-y-3 pt-1">
              {dataset.sessions.map((s) => (
                <div key={s.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-[#F8FAFC] font-semibold">{s.label}</span>
                    <span className={s.net.startsWith("-") ? "text-rose-400" : "text-emerald-400"}>{s.net}</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                    <motion.div
                      key={`${focusMode}-${s.label}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${s.pct}%` }}
                      transition={{ duration: 0.45, ease: "easeOut" }}
                      className={`h-full rounded-full ${s.color}`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {!compact && (
            <div className="grid grid-cols-1 gap-2 border-t border-white/10 pt-3 text-xs text-[#E2E8F0]">
              {[
                { icon: Database, text: "MT5 Auto-Sync (Gateway v2.50 + Read-Only Investor Bridge)" },
                { icon: ShieldAlert, text: "Automatic No-SL Detection, Tilt Circuit Breaker & Custom Symbols" },
                { icon: BellRing, text: "15m Pre-CPI/FOMC WhatsApp Alerts & Monthly Tear Sheets" },
                { icon: Activity, text: "MAE/MFE Stop Optimizer & SHA-256 Verified Track Records" },
                { icon: BarChart3, text: "Continuous Visual Equity, Drawdown & Session Heatmaps" },
              ].map((feat) => {
                const FIcon = feat.icon;
                return (
                  <div key={feat.text} className="flex items-center gap-2">
                    <FIcon className="h-3.5 w-3.5 shrink-0 text-[#E6C86E] [[data-theme=pearl]_&]:text-[#7A5404]" />
                    <span className="text-xs text-[#E2E8F0]">{feat.text}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.08] [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:border-emerald-300 px-4 py-3 text-xs">
        <div className="flex items-center gap-2 text-emerald-200 [[data-theme=pearl]_&]:text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 [[data-theme=pearl]_&]:text-emerald-700" />
          <span>100% transparent pricing: $10/30 days or enter a CRM Promo Coupon. Owners &amp; CRM-granted accounts auto-unlock.</span>
        </div>
        <button
          type="button"
          onClick={onUnlockClick}
          className="shrink-0 font-mono text-xs font-bold uppercase tracking-wider text-[#F3DC8E] [[data-theme=pearl]_&]:text-[#7A5404] hover:underline cursor-pointer text-left"
        >
          Activate $10 Pro Pass &rarr;
        </button>
      </div>
    </div>
  );
};
