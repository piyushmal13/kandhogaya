import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, Upload } from "lucide-react";
import { useProStatus } from "../../hooks/useProStatus";

export const TradebookHeroWidget: React.FC = () => {
  const isProMember = useProStatus();

  return (
    <section
      aria-labelledby="tradebook-home-title"
      className="space-y-4 rounded-2xl border border-[#D4AF37]/35 bg-[#0B101B] p-5 shadow-[var(--shadow-card)] sm:p-6 [[data-theme=pearl]_&]:border-[#9A6F0C]/35"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] pb-4 [[data-theme=pearl]_&]:border-slate-200">
        <div className="flex items-start gap-3">
          <BookOpen className="mt-0.5 h-5 w-5 text-[#D4AF37]" aria-hidden="true" />
          <div>
            <p className="text-xs font-bold tracking-tight text-[#F8FAFC]">IFX Tradebook</p>
            <h2 id="tradebook-home-title" className="mt-1 text-lg font-bold text-[#F8FAFC]">
              Review your own trading decisions
            </h2>
            <p className="mt-1 max-w-xl text-sm leading-relaxed text-[#9CA3AF]">
              Set your starting balance, record executions manually, or import a supported broker statement. Performance summaries use entries in your ledger.
            </p>
          </div>
        </div>
        <span className="rounded-full border border-white/[0.12] bg-[#05070B] px-2.5 py-1 font-mono text-[10px] font-bold text-[#D1D5DB]">
          {isProMember ? "PRO ACCESS" : "PERSONAL LEDGER"}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link
          to="/journal"
          className="fi-btn-gold inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-4 text-[11px] font-bold uppercase tracking-wider text-[#05070B] transition hover:bg-[#E6C25A]"
        >
          Open my Tradebook <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        {isProMember && (
          <Link
            to="/journal?tab=import"
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-white/[0.14] bg-[#05070B] px-4 text-[11px] font-bold uppercase tracking-wider text-[#F8FAFC] transition hover:border-[#D4AF37]/50"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" /> Import statement
          </Link>
        )}
      </div>
    </section>
  );
};
