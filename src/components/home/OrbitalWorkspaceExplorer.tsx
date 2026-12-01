import React, { useRef, useState } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import {
  Activity,
  ArrowRight,
  Bitcoin,
  Calculator,
  CalendarDays,
  Cpu,
  GraduationCap,
  Newspaper,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { Link } from "react-router-dom";

interface OrbitalFeatureNode {
  id: string;
  shortLabel: string;
  tag: string;
  title: string;
  subtitle: string;
  to: string;
  ctaLabel: string;
  accentHex: string;
  icon: React.ComponentType<{ className?: string }>;
  metricA: { label: string; value: string };
  metricB: { label: string; value: string };
  bars: number[];
  steps: string[];
}

const ORBITAL_NODES: ReadonlyArray<OrbitalFeatureNode> = [
  {
    id: "tradebook",
    shortLabel: "Tradebook Pro",
    tag: "FLAGSHIP · $10 / 30D",
    title: "Tradebook Pro & Execution Diary",
    subtitle: "MT5 Investor Bridge + Gateway EA + Crypto Spot & Perps logging with No-SL & tilt guardrails.",
    to: "/journal",
    ctaLabel: "Open Tradebook Pro",
    accentHex: "#D4AF37",
    icon: Terminal,
    metricA: { label: "Demo Preview", value: "2 Tickets" },
    metricB: { label: "Full Pass", value: "$10 / 30d" },
    bars: [42, 58, 52, 74, 86, 94],
    steps: ["Sync MT5 or log Crypto/FX fill", "Auto-flag No-SL or tilt escalation", "Generate MAE/MFE & monthly report"],
  },
  {
    id: "crypto-calc",
    shortLabel: "Crypto Perps",
    tag: "NEW · CRYPTO SUITE",
    title: "Crypto Perps, Leverage & Liquidation Engine",
    subtitle: "Size BTCUSDT, ETHUSDT, SOLUSDT & custom tokens with isolated liquidation cushion, 8h funding & fee-adjusted ROE%.",
    to: "/calculators/crypto",
    ctaLabel: "Launch Crypto Calculator",
    accentHex: "#F59E0B",
    icon: Bitcoin,
    metricA: { label: "Max Leverage", value: "1x – 100x" },
    metricB: { label: "Liq Safety Check", value: "Instant" },
    bars: [50, 68, 82, 71, 90, 96],
    steps: ["Select BTC/ETH/SOL or custom coin", "Dial leverage slider (1x–100x)", "Verify stop triggers before liquidation"],
  },
  {
    id: "fx-calc",
    shortLabel: "FX & Gold Calc",
    tag: "11 FREE TOOLS",
    title: "Forex, Gold & Prop Risk Calculators",
    subtitle: "Exact lot sizes, pip values, margin requirements, ATR volatility stops, compounding & Kelly sizing.",
    to: "/calculators",
    ctaLabel: "Open Risk Calculators",
    accentHex: "#0284C7",
    icon: Calculator,
    metricA: { label: "Accuracy", value: "Contract-Exact" },
    metricB: { label: "Cost", value: "100% Free" },
    bars: [65, 72, 78, 84, 88, 95],
    steps: ["Pick XAUUSD, EURUSD or JPY cross", "Enter equity % risk & SL pips", "Copy exact lot unit directly to MT5"],
  },
  {
    id: "intelligence",
    shortLabel: "Macro Intel",
    tag: "16-AGENT ARCHIVE",
    title: "Market Intelligence & Multi-Week Archive",
    subtitle: "Full verified briefings synthesized across G10 FX, Gold, Crypto & Oil with historical search & dynamic covers.",
    to: "/intelligence",
    ctaLabel: "Read Market Wire",
    accentHex: "#059669",
    icon: Newspaper,
    metricA: { label: "Newsroom Team", value: "16 Agents" },
    metricB: { label: "Retention", value: "Multi-Week DB" },
    bars: [55, 64, 79, 85, 91, 97],
    steps: ["Filter live or archived briefings", "Inspect verified source & asset matrix", "Cross-check matching calendar prints"],
  },
  {
    id: "calendar",
    shortLabel: "Eco Calendar",
    tag: "CPI · FOMC · NFP",
    title: "Economic Calendar & Volatility Guards",
    subtitle: "Live countdowns for USD, EUR, GBP, JPY & Crypto macro releases with 1-click Google Calendar export.",
    to: "/calendar",
    ctaLabel: "Open Calendar",
    accentHex: "#E11D48",
    icon: CalendarDays,
    metricA: { label: "Coverage", value: "Tier-1 Macro" },
    metricB: { label: "Prop Filter", value: "15m Buffer" },
    bars: [48, 76, 92, 68, 84, 89],
    steps: ["Check daily high-impact releases", "Inspect consensus vs prior forecast", "Export buffer alerts before spikes"],
  },
  {
    id: "auditor",
    shortLabel: "Risk Auditor",
    tag: "FREE EA CHECK",
    title: "Automated Strategy & Prop Risk Auditor",
    subtitle: "Scan MQL4, MQL5 or PineScript rules for martingale traps, missing spread caps & >4.5% daily drawdown leaks.",
    to: "/auditor",
    ctaLabel: "Audit Strategy Free",
    accentHex: "#0EA5E9",
    icon: ShieldCheck,
    metricA: { label: "DD Target", value: "< 4.5% Daily" },
    metricB: { label: "Gate", value: "Pass / Fail" },
    bars: [60, 70, 82, 91, 95, 99],
    steps: ["Paste MQL5 / PineScript rules", "Run spread & drawdown simulation", "Download compliance remediation list"],
  },
  {
    id: "algos",
    shortLabel: "Custom Algos",
    tag: "WHITE-BOX CODE",
    title: "Bespoke MQL5, Python & cTrader Systems",
    subtitle: "Commission rule-specific execution systems with documented full source handover—zero black-box lock-in.",
    to: "/algorithms",
    ctaLabel: "Scope Custom Build",
    accentHex: "#8B5CF6",
    icon: Cpu,
    metricA: { label: "Ownership", value: "100% Source" },
    metricB: { label: "Platforms", value: "MT4 / MT5 / Py" },
    bars: [58, 66, 75, 86, 92, 96],
    steps: ["Submit exact entry/exit rules", "Lock spread gates & risk specs", "Receive compiled + documented code"],
  },
  {
    id: "academy",
    shortLabel: "5-Track Courses",
    tag: "TRACK 01 FREE",
    title: "Interactive Trading Systems Academy",
    subtitle: "Zero-to-mastery FX, real-yield macro regimes, order flow, Monte Carlo sizing & white-box MQL5 training.",
    to: "/academy",
    ctaLabel: "Start Free Track 01",
    accentHex: "#10B981",
    icon: GraduationCap,
    metricA: { label: "Curriculum", value: "5 Tracks / 18 Lessons" },
    metricB: { label: "Track 01", value: "Free Access" },
    bars: [62, 74, 80, 87, 93, 98],
    steps: ["Open free 6-lesson Track 01", "Complete interactive Q&A checks", "Earn verifiable track completion"],
  },
];

export const OrbitalWorkspaceExplorer: React.FC = () => {
  const sectionRef = useRef<HTMLDivElement | null>(null);
  const [activeId, setActiveId] = useState<string>(ORBITAL_NODES[0].id);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "end start"],
  });

  // Automatically rotates orbital wheel smoothly as the user scrolls through the section
  const wheelRotate = useTransform(scrollYProgress, [0, 1], [-28, 28]);
  const counterRotate = useTransform(scrollYProgress, [0, 1], [28, -28]);
  const stripX = useTransform(scrollYProgress, [0, 1], [16, -24]);

  const activeNode = ORBITAL_NODES.find((n) => n.id === activeId) || ORBITAL_NODES[0];
  const ActiveIcon = activeNode.icon;

  return (
    <section
      id="orbital-workspace"
      ref={sectionRef}
      className="border-b border-white/[0.10] bg-[#0B1427]/55 px-4 py-14 sm:px-8 lg:px-10 overflow-hidden"
    >
      <div className="mx-auto max-w-[1440px] space-y-8">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
              <Activity className="h-3.5 w-3.5" /> Interactive Visual Ecosystem
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Explore Every Tool Visually — Tap Any Orbital Node
            </h2>
            <p className="text-sm leading-relaxed text-[#CBD5E1]">
              Scroll to rotate the workspace ring or click any circular module below to inspect how our Tradebook, Crypto Perps Engine, Calculators, and 16-Agent Newsroom fit together.
            </p>
          </div>
          <Link
            to={activeNode.to}
            className="fi-btn-gold inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-gradient-to-r from-[#F3DC8E] via-[#D4AF37] to-[#B68D2C] px-5 font-mono text-xs font-bold uppercase tracking-wider text-[#090F1E] shadow-lg self-start sm:self-auto"
          >
            {activeNode.ctaLabel} <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* MOBILE & TABLET SCROLL-REACTIVE CIRCULAR CAROUSEL */}
        <div className="lg:hidden space-y-4">
          <motion.div
            style={{ x: stripX }}
            className="flex items-center gap-3 overflow-x-auto pb-2 pt-1 snap-x snap-mandatory scrollbar-none"
          >
            {ORBITAL_NODES.map((node) => {
              const Icon = node.icon;
              const isSelected = node.id === activeNode.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setActiveId(node.id)}
                  className={`snap-center shrink-0 flex flex-col items-center justify-center h-28 w-28 rounded-full border p-2 text-center transition-all cursor-pointer ${
                    isSelected
                      ? "fi-terminal-card scale-105 border-[#D4AF37] bg-[#14223D] text-white shadow-[0_10px_28px_rgba(212,175,55,0.28)]"
                      : "border-white/15 bg-[#0D121D] text-slate-300 hover:border-[#D4AF37]/50"
                  }`}
                >
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-full mb-1.5"
                    style={{ backgroundColor: `${node.accentHex}22`, color: node.accentHex }}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="font-mono text-[10px] font-bold leading-tight px-1">
                    {node.shortLabel}
                  </span>
                </button>
              );
            })}
          </motion.div>
        </div>

        {/* DESKTOP ORBITAL CIRCLE EXPLORER + VISUAL LIVE PREVIEW CARD */}
        <div className="grid gap-8 lg:grid-cols-[1.02fr_0.98fr] lg:items-center">
          {/* Desktop Scroll-Rotating Circle Orbit Ring */}
          <div className="relative mx-auto hidden h-[430px] w-[430px] lg:flex items-center justify-center">
            {/* Outer Orbital Rings */}
            <div className="pointer-events-none absolute inset-6 rounded-full border border-dashed border-[#D4AF37]/35" />
            <div className="pointer-events-none absolute inset-20 rounded-full border border-white/[0.12]" />

            {/* Rotating Orbit Nodes on Scroll */}
            <motion.div style={{ rotate: wheelRotate }} className="relative h-full w-full">
              {ORBITAL_NODES.map((node, idx) => {
                const angleRad = ((idx / ORBITAL_NODES.length) * 360 - 90) * (Math.PI / 180);
                const radius = 172;
                const x = Math.cos(angleRad) * radius;
                const y = Math.sin(angleRad) * radius;
                const Icon = node.icon;
                const isSelected = node.id === activeNode.id;

                return (
                  <div
                    key={node.id}
                    style={{
                      left: `calc(50% + ${x.toFixed(1)}px)`,
                      top: `calc(50% + ${y.toFixed(1)}px)`,
                      transform: "translate(-50%, -50%)",
                    }}
                    className="absolute"
                  >
                    <motion.div style={{ rotate: counterRotate }}>
                      <button
                        type="button"
                        onClick={() => setActiveId(node.id)}
                        className={`group flex h-24 w-24 flex-col items-center justify-center rounded-full border p-2 text-center transition-all cursor-pointer ${
                          isSelected
                            ? "fi-terminal-card scale-110 border-[#D4AF37] bg-[#14223D] text-white shadow-[0_0_28px_rgba(212,175,55,0.35)] z-20"
                            : "border-white/20 bg-[#0D121D] text-slate-300 hover:scale-105 hover:border-[#D4AF37]/60 shadow-lg"
                        }`}
                      >
                        <span
                          className="mb-1 flex h-8 w-8 items-center justify-center rounded-full transition-transform group-hover:scale-110"
                          style={{ backgroundColor: `${node.accentHex}24`, color: node.accentHex }}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="font-mono text-[10px] font-bold leading-tight">
                          {node.shortLabel}
                        </span>
                      </button>
                    </motion.div>
                  </div>
                );
              })}
            </motion.div>

            {/* Center Orbital Hub Circle */}
            <div className="fi-terminal-card pointer-events-none absolute flex h-36 w-36 flex-col items-center justify-center rounded-full border border-[#D4AF37]/45 bg-[#0D121D] p-4 text-center shadow-[0_0_40px_rgba(212,175,55,0.16)]">
              <span
                className="mb-1 flex h-9 w-9 items-center justify-center rounded-full"
                style={{ backgroundColor: `${activeNode.accentHex}24`, color: activeNode.accentHex }}
              >
                <ActiveIcon className="h-4 w-4" />
              </span>
              <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#D4AF37]">
                {activeNode.shortLabel}
              </span>
              <span className="mt-0.5 font-mono text-[9px] text-slate-400">
                Click any circle
              </span>
            </div>
          </div>

          {/* Interactive Live Preview Inspector Panel (Mobile + Desktop) */}
          <motion.div
            key={activeNode.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="fi-terminal-card rounded-3xl border border-[#D4AF37]/35 bg-[#0E1628] p-6 sm:p-8 shadow-2xl space-y-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.10] pb-4">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#F3DC8E]">
                  {activeNode.tag}
                </span>
                <h3 className="text-xl sm:text-2xl font-bold text-white">{activeNode.title}</h3>
              </div>
              <span
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/15"
                style={{ backgroundColor: `${activeNode.accentHex}22`, color: activeNode.accentHex }}
              >
                <ActiveIcon className="h-5 w-5" />
              </span>
            </div>

            <p className="text-sm leading-relaxed text-[#E2E8F0]">{activeNode.subtitle}</p>

            {/* Interactive Visual Telemetry Bar Chart Preview */}
            <div className="rounded-2xl border border-white/10 bg-[#080F1E] p-4 space-y-3">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase text-slate-400">
                <span>Live Module Visual Telemetry</span>
                <span className="text-emerald-400">Interactive Preview</span>
              </div>
              <div className="flex h-20 items-end gap-2">
                {activeNode.bars.map((val, bIdx) => (
                  <motion.div
                    key={`${activeNode.id}-bar-${bIdx}`}
                    initial={{ height: "15%" }}
                    animate={{ height: `${val}%` }}
                    transition={{ duration: 0.4, delay: bIdx * 0.04 }}
                    className="flex-1 rounded-t-md"
                    style={{
                      background: `linear-gradient(180deg, ${activeNode.accentHex}, rgba(255,255,255,0.12))`,
                    }}
                  />
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/10 font-mono text-xs">
                <div>
                  <div className="text-[10px] uppercase text-slate-400">{activeNode.metricA.label}</div>
                  <div className="font-bold text-white">{activeNode.metricA.value}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-slate-400">{activeNode.metricB.label}</div>
                  <div className="font-bold text-[#F3DC8E]">{activeNode.metricB.value}</div>
                </div>
              </div>
            </div>

            {/* 3 Visual Workflow Steps */}
            <div className="grid gap-2.5 sm:grid-cols-3">
              {activeNode.steps.map((step, sIdx) => (
                <div
                  key={step}
                  className="rounded-xl border border-white/10 bg-white/[0.04] p-3 text-xs space-y-1"
                >
                  <div className="font-mono text-[10px] font-bold text-[#D4AF37]">
                    STEP 0{sIdx + 1}
                  </div>
                  <div className="text-[#E2E8F0] leading-snug">{step}</div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap gap-1.5">
                {ORBITAL_NODES.map((n) => (
                  <button
                    key={`dot-${n.id}`}
                    type="button"
                    onClick={() => setActiveId(n.id)}
                    aria-label={`Inspect ${n.shortLabel}`}
                    className={`h-2.5 rounded-full transition-all cursor-pointer ${
                      n.id === activeNode.id ? "w-7 bg-[#D4AF37]" : "w-2.5 bg-white/25 hover:bg-white/50"
                    }`}
                  />
                ))}
              </div>
              <Link
                to={activeNode.to}
                className="fi-btn-gold inline-flex h-11 items-center gap-2 rounded-full bg-gradient-to-r from-[#F3DC8E] via-[#D4AF37] to-[#B68D2C] px-6 font-mono text-xs font-bold uppercase tracking-wider text-[#090F1E] shadow-lg"
              >
                {activeNode.ctaLabel} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
