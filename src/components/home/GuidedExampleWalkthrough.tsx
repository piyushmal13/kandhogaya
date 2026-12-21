import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Play,
  Pause,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  SkipForward,
  MousePointer2,
  ArrowUpRight,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

interface DemoStep {
  id: string;
  label: string;
  actor: string;
  prompt: string;
  response: string;
  artifactTitle: string;
  artifactLines: string[];
  targetZone: "prompt" | "clarify" | "rules" | "results";
}

const GUIDED_STEPS: DemoStep[] = [
  {
    id: "prompt",
    label: "1. Natural-Language Idea",
    actor: "Trader",
    prompt: "Trade EURUSD 1h when EMA 9 crosses above EMA 21 with a 1.5% stop loss.",
    response: "IFX AI parses instrument (EURUSD), timeframe (1h), entry trigger (EMA 9 > EMA 21), and stop-loss (1.5%).",
    artifactTitle: "Parsed Intent",
    artifactLines: [
      "Instrument: EURUSD",
      "Timeframe: 1h (closed bars)",
      "Entry: EMA(9) crosses above EMA(21)",
      "Stop-Loss: 1.5% (intrabar conservative)",
    ],
    targetZone: "prompt",
  },
  {
    id: "clarify",
    label: "2. Targeted Clarification",
    actor: "IFX AI",
    prompt: "Missing detail detected: Which trading session and exit rule should govern this draft?",
    response: "Only unanswered questions are asked — confirmed fields are preserved across turns.",
    artifactTitle: "Clarification Turn",
    artifactLines: [
      "Session Filter: London Open (07:00–12:00 UTC)",
      "Take-Profit: 3.0% (2R target)",
      "Daily Loss Guard: 2.0%",
    ],
    targetZone: "clarify",
  },
  {
    id: "rules",
    label: "3. Deterministic Rules",
    actor: "Engine",
    prompt: "Strategy Spec V2 locked — ready for historical simulation without live orders.",
    response: "Zero lookahead: signals evaluate on closed bar i-1 and fill on next open i with fees & slippage.",
    artifactTitle: "Structured Spec V2",
    artifactLines: [
      "fastMa: EMA(9) | slowMa: EMA(21)",
      "sessionFilterUtc: 07:00–12:00 UTC",
      "feeBps: 1 | slippageBps: 1",
      "Execution: Next-bar open fill",
    ],
    targetZone: "rules",
  },
  {
    id: "results",
    label: "4. Transparent Review",
    actor: "Risk Desk",
    prompt: "Inspect simulation assumptions, equity curve, replay cursor, and static EA risks.",
    response: "Static example layout only. Run your own historical CSV or market history inside Algo Studio.",
    artifactTitle: "Example Checklist (Guided)",
    artifactLines: [
      "Classification: GUIDED_EXAMPLE (non-live)",
      "Verify in-sample vs held-out split",
      "Inspect drawdown & zero-trade warnings",
      "Cross-check Tradebook vs simulation",
    ],
    targetZone: "results",
  },
];

const POINTER_POSITIONS: Record<DemoStep["targetZone"], string> = {
  prompt: "top-[16%] left-[22%]",
  clarify: "top-[42%] left-[52%]",
  rules: "top-[66%] left-[34%]",
  results: "top-[74%] left-[72%]",
};

export const GuidedExampleWalkthrough: React.FC = () => {
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setPlaying(false);
    }
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setStepIdx((prev) => {
        if (prev >= GUIDED_STEPS.length - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 3600);
    return () => window.clearInterval(timer);
  }, [playing]);

  const step = GUIDED_STEPS[stepIdx];

  return (
    <section
      aria-labelledby="guided-ifx-ai-heading"
      className="mx-auto w-full max-w-[1440px] px-4 py-12 sm:px-6 lg:px-10"
    >
      <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#0B101B] p-6 sm:p-8 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5 [[data-theme=pearl]_&]:border-slate-200">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#E6C25A] [[data-theme=pearl]_&]:border-[#9A6F0C]/40 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Guided Example · Interactive Walkthrough (Not Live AI)
            </div>
            <h2
              id="guided-ifx-ai-heading"
              className="text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl [[data-theme=pearl]_&]:text-slate-950"
            >
              From trading idea to deterministic test
            </h2>
            <p className="max-w-2xl text-sm text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
              Step through how IFX AI clarifies strategy rules before running reproducible simulations inside Algo Studio. No real orders or fabricated profit figures.
            </p>
          </div>

          <Link
            to="/algorithms/studio"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#D4AF37] px-5 text-sm font-semibold text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
          >
            Open in Algo Studio
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {/* Step selector tabs */}
        <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Guided example steps">
          {GUIDED_STEPS.map((s, idx) => {
            const active = idx === stepIdx;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setPlaying(false);
                  setStepIdx(idx);
                }}
                className={`min-h-10 rounded-xl border px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "border-[#D4AF37] bg-[#D4AF37] text-[#05070B]"
                    : "border-white/10 bg-[#05070B] text-[#CBD5E1] hover:border-[#D4AF37]/40 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-800"
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>

        {/* Interactive preview surface with component-local pointer */}
        <div className="relative mt-5 grid gap-4 rounded-2xl border border-white/10 bg-[#05070B] p-5 lg:grid-cols-2 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
          <div
            aria-hidden="true"
            className={`pointer-events-none hidden lg:block absolute z-20 transition-all duration-700 ease-out motion-reduce:hidden ${POINTER_POSITIONS[step.targetZone]}`}
          >
            <span className="inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/60 bg-[#0B101B]/95 px-2 py-1 text-[10px] font-mono font-semibold text-[#E6C25A] shadow-lg">
              <MousePointer2 className="h-3.5 w-3.5" />
              Guided
            </span>
          </div>

          <div className="space-y-3">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#38BDF8] [[data-theme=pearl]_&]:text-sky-700">
              {step.actor} Input
            </div>
            <p className="rounded-xl border border-white/10 bg-[#0B101B] p-4 text-sm leading-relaxed text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900">
              “{step.prompt}”
            </p>
            <p className="text-xs leading-relaxed text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
              {step.response}
            </p>
          </div>

          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.05] p-4 [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50">
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-300 [[data-theme=pearl]_&]:text-emerald-800">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {step.artifactTitle}
            </div>
            <ul className="mt-3 space-y-2 font-mono text-xs text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
              {step.artifactLines.map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4AF37]" aria-hidden="true" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Playback controls */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-white/15 bg-[#05070B] px-3.5 text-xs font-semibold text-[#F8FAFC] hover:border-[#D4AF37]/50 cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {playing ? "Pause" : "Play"}
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setStepIdx((i) => Math.max(0, i - 1));
              }}
              disabled={stepIdx === 0}
              className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-white/15 bg-[#05070B] px-3 text-xs font-semibold text-[#CBD5E1] disabled:opacity-40 cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-800"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setStepIdx((i) => Math.min(GUIDED_STEPS.length - 1, i + 1));
              }}
              disabled={stepIdx === GUIDED_STEPS.length - 1}
              className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-white/15 bg-[#05070B] px-3 text-xs font-semibold text-[#CBD5E1] disabled:opacity-40 cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-800"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setStepIdx(0);
              }}
              className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-white/15 bg-[#05070B] px-3 text-xs font-semibold text-[#CBD5E1] cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Restart
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setStepIdx(GUIDED_STEPS.length - 1);
              }}
              className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-white/15 bg-[#05070B] px-3 text-xs font-semibold text-[#CBD5E1] cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-800"
            >
              <SkipForward className="h-3.5 w-3.5" /> Skip
            </button>
          </div>
          <span className="font-mono text-xs tabular-nums text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
            Step {stepIdx + 1} / {GUIDED_STEPS.length}
          </span>
        </div>
      </div>
    </section>
  );
};

export default GuidedExampleWalkthrough;
