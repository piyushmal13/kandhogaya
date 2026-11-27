import React, { useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Layers,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { Link } from "react-router-dom";

export type ExplainerVariant = "home" | "tradebook" | "algos" | "brokers";

interface SceneSpec {
  id: string;
  label: string;
  title: string;
  caption: string;
  metricLabel: string;
  metricValue: string;
  accent: "gold" | "emerald" | "sky" | "rose";
}

const SCENES_BY_VARIANT: Record<ExplainerVariant, SceneSpec[]> = {
  home: [
    {
      id: "wire",
      label: "01 Â· Macro Wire",
      title: "Central Bank & Release Window Alerting",
      caption: "Monitor FOMC, CPI, and NFP release windows before spread distortion expands 4x during illiquid ticks.",
      metricLabel: "Spread Shock Window",
      metricValue: "-90s to +120s",
      accent: "sky",
    },
    {
      id: "guard",
      label: "02 Â· Circuit Breaker",
      title: "Revenge-Lot & Bad-Day Pre-Warnings",
      caption: "Stop increasing lot size after consecutive stops. Quantified fixtures detect which weekday and session leak your capital.",
      metricLabel: "Saved Drawdown",
      metricValue: "+3.9% Buffer",
      accent: "rose",
    },
    {
      id: "audit",
      label: "03 Â· Venue Benchmarks",
      title: "Transparent ECN All-In Cost Comparison",
      caption: "Audit raw spread + round-turn commission across regulated desks instead of falling for zero-commission markups.",
      metricLabel: "All-In XAUUSD Drag",
      metricValue: "$7.10 / lot",
      accent: "gold",
    },
    {
      id: "algo",
      label: "04 Â· White-Box Code",
      title: "Deterministic MQL5 & Python Engineering",
      caption: "Turn documented rules into commented source code tested on real tick spreads with written handover specs.",
      metricLabel: "Max Spec Drawdown",
      metricValue: "< 4.5% Prop Safe",
      accent: "emerald",
    },
  ],
  tradebook: [
    {
      id: "prewarn",
      label: "01 Â· Bad-Day Alert",
      title: "Pre-Session Calendar & Weekday Risk Guard",
      caption: "Blocks impulse trading ahead of CPI/NFP spikes or on historically negative sessions before your daily limit breaks.",
      metricLabel: "Prop Daily Limit",
      metricValue: "2.5% Hard Stop",
      accent: "rose",
    },
    {
      id: "revenge",
      label: "02 Â· Anti-Overtrade",
      title: "Lot Escalation & Cooldown Lockout",
      caption: "Detects when a trader jumps from 0.5 lots to 1.6 lots within 15 minutes of a loss and triggers mandatory cooldown.",
      metricLabel: "Revenge Detection",
      metricValue: "Active in Real Time",
      accent: "gold",
    },
    {
      id: "ask",
      label: "03 Â· Ask Every Trade",
      title: "Mandatory 4-Point Behavioral Interrogation",
      caption: "Separates disciplined A+ winners from impulsive lucky entries so edge compounds without self-deception.",
      metricLabel: "Process Clarity",
      metricValue: "100% Tagged",
      accent: "sky",
    },
    {
      id: "edge",
      label: "04 Â· Clean Edge",
      title: "Counterfactual Equity: Unprotected vs Guarded",
      caption: "Most prop failures aren't strategy failures â€” they are 3 tilted hours per month. Cut those leaks and survive evaluation.",
      metricLabel: "Pass Probability",
      metricValue: "3.1x Higher",
      accent: "emerald",
    },
  ],
  algos: [
    {
      id: "scope",
      label: "01 Â· Written Rules",
      title: "Entry, Filter & Risk Math Formalization",
      caption: "Every indicator condition, session gate, and news filter is frozen in an unambiguous engineering specification.",
      metricLabel: "Ambiguity Tolerance",
      metricValue: "0% Black-Box",
      accent: "sky",
    },
    {
      id: "execution",
      label: "02 Â· Tick Spread Guard",
      title: "Max Spread, Slippage & Magic-Number Isolation",
      caption: "Built-in MT5 async safety prevents duplicate position sends during broker requotes and widened rollover spreads.",
      metricLabel: "Spread Ceiling",
      metricValue: "Enforced Pre-Fill",
      accent: "gold",
    },
    {
      id: "stress",
      label: "03 Â· Monte Carlo Audit",
      title: "Prop-Firm Drawdown Stress Verification",
      caption: "Validated against slippage drag and worst losing clusters before you approve milestone handover.",
      metricLabel: "Target DD Cap",
      metricValue: "< 4.5% Validated",
      accent: "emerald",
    },
    {
      id: "handover",
      label: "04 Â· Full Ownership",
      title: "Commented .mq5 / Python Source Delivery",
      caption: "Receive complete source code, compiled binaries, parameter guide, and 1-on-1 deployment walkthrough.",
      metricLabel: "IP Custody",
      metricValue: "100% Client Owned",
      accent: "emerald",
    },
  ],
  brokers: [
    {
      id: "spread",
      label: "01 Â· Spread Drag",
      title: "Standard Retail Account vs Raw ECN Cost",
      caption: "A 1.6-pip retail spread costs $16/lot round-turn vs ~$7/lot on verified ECN accounts â€” compounding to thousands monthly.",
      metricLabel: "Savings Per 100 Lots",
      metricValue: "$900+ Retained",
      accent: "gold",
    },
    {
      id: "slippage",
      label: "02 Â· Execution Slippage",
      title: "ECN Spread & Negative Slippage Audits",
      caption: "Compare public fill latency across multi-regulated entities (ASIC, FCA, DFSA, CySEC) before depositing margin.",
      metricLabel: "Benchmark Fill Speed",
      metricValue: "11ms - 18ms",
      accent: "sky",
    },
    {
      id: "custody",
      label: "03 Â· License Audit",
      title: "Verify Regulatory Entity & Segregated Rails",
      caption: "Inspect exact entity license IDs, withdrawal settlement rails, and swap rates per jurisdiction.",
      metricLabel: "Verification Standard",
      metricValue: "Public Registry ID",
      accent: "emerald",
    },
    {
      id: "disclosure",
      label: "04 Â· Clean Alignment",
      title: "Explicit Commercial Disclosure & Rebate Access",
      caption: "Sponsored liquidity slots are clearly badged and tracked for viewable CTR without compromising audit accuracy.",
      metricLabel: "Compliance Mode",
      metricValue: "Non-Custodial",
      accent: "emerald",
    },
  ],
};

// Deterministic multi-frame paths comparing Unprotected Tilt vs Guarded IFX Edge
const UNPROTECTED_SERIES = [10000, 10240, 10410, 10180, 9910, 9320, 8640, 8910, 8210, 7790, 7420, 7180];
const GUARDED_SERIES = [10000, 10240, 10410, 10290, 10290, 10520, 10780, 10710, 10940, 11180, 11420, 11690];

function buildPolyline(series: number[], width: number, height: number, minVal: number, maxVal: number): string {
  const padX = 24;
  const padY = 20;
  const range = maxVal - minVal || 1;
  return series
    .map((val, i) => {
      const x = padX + (i / (series.length - 1)) * (width - padX * 2);
      const y = height - padY - ((val - minVal) / range) * (height - padY * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

export const CinematicTerminalExplainer: React.FC<{
  variant?: ExplainerVariant;
  className?: string;
}> = ({ variant = "home", className = "" }) => {
  const scenes = SCENES_BY_VARIANT[variant];
  const [activeIdx, setActiveIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [fastMode, setFastMode] = useState(false);

  useEffect(() => {
    setActiveIdx(0);
  }, [variant]);

  useEffect(() => {
    if (!playing) return;
    const ms = fastMode ? 2400 : 4200;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % scenes.length);
    }, ms);
    return () => window.clearInterval(timer);
  }, [playing, fastMode, scenes.length]);

  const scene = scenes[activeIdx] || scenes[0];
  const progressRatio = (activeIdx + 1) / scenes.length;
  const visibleSliceCount = Math.max(3, Math.round(progressRatio * GUARDED_SERIES.length));
  const guardedSlice = GUARDED_SERIES.slice(0, visibleSliceCount);
  const unprotectedSlice = UNPROTECTED_SERIES.slice(0, visibleSliceCount);

  const svgWidth = 560;
  const svgHeight = 205;
  const minVal = 7000;
  const maxVal = 12000;

  const accentText =
    scene.accent === "emerald"
      ? "text-emerald-400"
      : scene.accent === "rose"
      ? "text-rose-400"
      : scene.accent === "sky"
      ? "text-[#38BDF8]"
      : "text-[#D4AF37]";

  return (
    <section
      aria-label="Interactive System Walkthrough"
      className={`rounded-3xl border border-[#D4AF37]/25 bg-[#090D15] overflow-hidden shadow-2xl ${className}`}
    >
      {/* Top Playback Chrome Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#06080D] px-5 py-3.5">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
          </div>
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#D4AF37]">
            Interactive System Walkthrough Â· Scene 0{activeIdx + 1}/0{scenes.length}
          </span>
        </div>

        <div className="flex items-center gap-2 font-mono text-[10px]">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-[#0D121D] px-2.5 py-1 text-white hover:border-[#D4AF37]"
          >
            {playing ? <Pause className="h-3 w-3 text-[#D4AF37]" /> : <Play className="h-3 w-3 text-emerald-400" />}
            {playing ? "Pause" : "Play"}
          </button>
          <button
            type="button"
            onClick={() => setFastMode((f) => !f)}
            className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#0D121D] px-2.5 py-1 text-slate-300 hover:text-white"
          >
            <SlidersHorizontal className="h-3 w-3" /> {fastMode ? "1.5x" : "1.0x"}
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveIdx(0);
              setPlaying(true);
            }}
            aria-label="Restart explainer"
            className="rounded-md border border-white/15 bg-[#0D121D] p-1 text-slate-400 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Main Split Stage: Narrative Steps Left + Animated Quantitative Vector Stage Right */}
      <div className="grid gap-6 p-6 lg:grid-cols-12 lg:p-8 items-center">
        <div className="lg:col-span-5 space-y-3">
          {scenes.map((item, idx) => {
            const isActive = idx === activeIdx;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveIdx(idx);
                  setPlaying(false);
                }}
                className={`w-full rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                  isActive
                    ? "border-[#D4AF37]/60 bg-[#0D121D] shadow-lg"
                    : "border-white/[0.06] bg-white/[0.015] opacity-70 hover:opacity-100"
                }`}
              >
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider">
                  <span className={isActive ? "text-[#D4AF37] font-bold" : "text-slate-400"}>{item.label}</span>
                  <span className="text-slate-300 font-semibold">{item.metricValue}</span>
                </div>
                <div className="mt-1 text-sm font-bold text-white">{item.title}</div>
                {isActive && <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{item.caption}</p>}
              </button>
            );
          })}
        </div>

        {/* Right Stage: Live Vector Motion Visual */}
        <div className="lg:col-span-7 rounded-2xl border border-white/[0.08] bg-[#06080D] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-3">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">{scene.metricLabel}</div>
              <div className={`text-lg font-black font-mono ${accentText}`}>{scene.metricValue}</div>
            </div>
            <div className="flex flex-wrap items-center gap-3 font-mono text-[10px]">
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" /> Guarded Desk (+16.9%)
              </span>
              <span className="inline-flex items-center gap-1.5 text-rose-400">
                <AlertTriangle className="h-3.5 w-3.5" /> Unprotected Revenge Tilt (-28.2%)
              </span>
            </div>
          </div>

          <div className="relative rounded-xl border border-white/[0.06] bg-[#0B101A] p-3">
            <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-48 sm:h-56 overflow-visible">
              {/* Baseline grid */}
              {[0.25, 0.5, 0.75].map((pct) => (
                <line
                  key={pct}
                  x1={24}
                  x2={svgWidth - 24}
                  y1={20 + pct * (svgHeight - 40)}
                  y2={20 + pct * (svgHeight - 40)}
                  stroke="rgba(255,255,255,0.06)"
                  strokeDasharray="4 4"
                />
              ))}
              {/* Baseline $10,000 */}
              <line
                x1={24}
                x2={svgWidth - 24}
                y1={svgHeight - 20 - ((10000 - minVal) / (maxVal - minVal)) * (svgHeight - 40)}
                y2={svgHeight - 20 - ((10000 - minVal) / (maxVal - minVal)) * (svgHeight - 40)}
                stroke="rgba(212,175,55,0.35)"
                strokeWidth="1"
              />

              {/* Unprotected Curve */}
              <motion.polyline
                key={`unp-${activeIdx}`}
                initial={{ pathLength: 0.4, opacity: 0.6 }}
                animate={{ pathLength: 1, opacity: 0.85 }}
                transition={{ duration: 0.7 }}
                fill="none"
                stroke="#F43F5E"
                strokeWidth="2.5"
                strokeDasharray="6 4"
                points={buildPolyline(unprotectedSlice, svgWidth, svgHeight, minVal, maxVal)}
              />

              {/* Guarded Curve */}
              <motion.polyline
                key={`grd-${activeIdx}`}
                initial={{ pathLength: 0.4, opacity: 0.7 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.7 }}
                fill="none"
                stroke="#10B981"
                strokeWidth="3.2"
                points={buildPolyline(guardedSlice, svgWidth, svgHeight, minVal, maxVal)}
              />
            </svg>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-[11px] font-mono text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5 text-[#38BDF8]" />
                {variant === "brokers"
                  ? "Simulated 100-lot EURUSD/XAUUSD drag comparison"
                  : variant === "algos"
                  ? "Deterministic MQL5 state validation trajectory"
                  : "12-trade sample comparison: Same entries, Tilt Lockout ON vs OFF"}
              </span>
              <span className="text-[#D4AF37]">Zero Black-Box Promises</span>
            </div>
          </div>

          {/* Action Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              {variant === "algos" ? (
                <Cpu className="h-4 w-4 text-[#D4AF37]" />
              ) : variant === "brokers" ? (
                <Layers className="h-4 w-4 text-[#D4AF37]" />
              ) : (
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
              )}
              <span>
                {variant === "tradebook"
                  ? "Test the live interactive Sample Desk right below or unlock the $10 Pass."
                  : variant === "algos"
                  ? "Every deliverable includes written test specs + source handover."
                  : variant === "brokers"
                  ? "All spreads benchmarked against verified Tier-1 ECN feeds."
                  : "Inspect live Tradebook sample diagnostics in 1 click without signup."}
              </span>
            </div>

            <Link
              to={variant === "algos" ? "/solutions/custom" : variant === "brokers" ? "/calculators" : "/journal"}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#06080D] hover:bg-[#E8CC91]"
            >
              {variant === "algos" ? "Start Scope Review" : variant === "brokers" ? "Model Spread Drag" : "Launch Tradebook"}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};

