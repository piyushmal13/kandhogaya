import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { AcademyVideoPlayer } from "../academy/AcademyVideoPlayer";

const ACADEMY_OUTCOMES: ReadonlyArray<{ title: string; detail: string }> = [
  {
    title: "Track 01 free in your browser",
    detail: "Master London/New York session sweeps, spread widening around FOMC, and clean invalidation zones.",
  },
  {
    title: "Volatility & prop drawdown math",
    detail: "Scale risk with 2.2x ATR buffers so CPI or NFP spikes do not breach your 4.5% daily equity cap.",
  },
  {
    title: "Interactive quizzes & Tradebook bridge",
    detail: "Verify each rule inside real MT4/MT5 fills and build consistent study streaks on mobile or desktop.",
  },
];

export const HomeAcademyVideoSection: React.FC = () => {
  return (
    <section
      aria-label="Quantitative Trading Academy Walkthrough"
      className="border-b border-white/[0.08] bg-transparent px-4 py-6 sm:px-8 sm:py-10 lg:px-10 [[data-theme=pearl]_&]:border-slate-900/[0.09]"
    >
      <div className="mx-auto grid max-w-[1440px] items-center gap-6 lg:grid-cols-[0.88fr_1.12fr] lg:gap-12">
        <div className="min-w-0 space-y-5">
          <div className="space-y-2.5">
            <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#F8FAFC] sm:text-3xl">
              Structured academy that turns discretionary noise into repeatable discipline
            </h2>
            <p className="max-w-xl text-xs sm:text-sm leading-relaxed text-[#D1D5DB]">
              Instead of bloated 40-hour video theory, follow five concise technical tracks covering structure, central bank yield drivers, drawdown math, and MQL5 execution rules.
            </p>
          </div>

          <div className="divide-y divide-white/[0.08] border-y border-white/[0.08] [[data-theme=pearl]_&]:divide-slate-900/[0.09] [[data-theme=pearl]_&]:border-slate-900/[0.09]">
            {ACADEMY_OUTCOMES.map((item) => (
              <div key={item.title} className="flex items-start gap-2.5 py-3">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400 [[data-theme=pearl]_&]:text-[#047857]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div className="min-w-0 text-xs sm:text-sm">
                  <div className="font-medium text-[#F8FAFC]">{item.title}</div>
                  <p className="mt-0.5 leading-relaxed text-[#D1D5DB]">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/academy"
              className="fi-btn-gold inline-flex h-11 items-center gap-2 rounded-lg bg-[#D4AF37] px-5 text-xs sm:text-sm font-semibold text-[#05070B] transition-colors hover:bg-[#E6C25A]"
            >
              <span className="text-[#05070B]">Start Free Track 01</span>
              <ArrowRight className="h-4 w-4 text-[#05070B]" strokeWidth={1.5} aria-hidden="true" />
            </Link>
            <Link
              to="/academy#curriculum-tracks"
              className="inline-flex h-11 items-center rounded-lg border border-white/[0.14] bg-[#0B101B] px-4 text-xs sm:text-sm font-medium text-[#F8FAFC] hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:border-slate-900/[0.14] [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
            >
              Browse 5 Tracks
            </Link>
          </div>
        </div>

        <div className="min-w-0">
          <AcademyVideoPlayer />
        </div>
      </div>
    </section>
  );
};
