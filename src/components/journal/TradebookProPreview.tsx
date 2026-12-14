import React from "react";
import {
  ArrowRight,
  BarChart3,
  FileUp,
  Lock,
  Plus,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";

interface TradebookProPreviewProps {
  onUnlockClick: () => void;
  title?: string;
  subtitle?: string;
  compact?: boolean;
}

export const TradebookProPreview: React.FC<TradebookProPreviewProps> = ({
  onUnlockClick,
  title = "Institutional Tradebook Pro — Execution Intelligence",
  subtitle = "Connect your MT4/MT5 Read-Only Investor account, import a broker statement, or log a trade to compute real-time analytics.",
}) => {
  return (
    <div className="rounded-3xl border border-[#D4AF37]/40 bg-[#0B101B] p-6 sm:p-8 shadow-[0_24px_60px_rgba(2,6,23,0.65)] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-[var(--shadow-card)] space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/[0.12] pb-5 [[data-theme=pearl]_&]:border-slate-200">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/45 bg-[#D4AF37]/15 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#F3DC8E] [[data-theme=pearl]_&]:border-[#9A6F0C]/35 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7A5404]">
            <Lock className="h-3.5 w-3.5" /> Pro Analytics · $10 / 30d
          </div>
          <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
            {title}
          </h3>
          <p className="text-xs sm:text-sm leading-relaxed text-[#E2E8F0] [[data-theme=pearl]_&]:text-slate-600">
            {subtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={onUnlockClick}
          className="fi-btn-gold inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[#D4AF37] px-6 font-mono text-xs font-extrabold uppercase tracking-wider text-[#05070B] shadow-[0_8px_24px_rgba(212,175,55,0.32)] hover:bg-[#E6C25A] active:scale-[0.97] transition cursor-pointer"
        >
          <span className="text-[#05070B]">Unlock Full Tradebook ($10 / 30d)</span>
          <ArrowRight className="h-4 w-4 text-[#05070B]" />
        </button>
      </div>

      {/* Honest Empty State — Zero Simulated Data */}
      <div className="rounded-2xl border border-dashed border-white/15 bg-[#0D121D] p-6 sm:p-8 text-center space-y-4 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#D4AF37]">
          <BarChart3 className="h-6 w-6" />
        </div>
        <div className="space-y-1.5 max-w-lg mx-auto">
          <h4 className="text-base font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
            No Verified Trades Connected Yet
          </h4>
          <p className="text-xs text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600 leading-relaxed">
            IFXTrades never displays simulated or placeholder equity curves. Your edge heatmaps, drawdown diagnostics, and Monte Carlo stress tests populate strictly from your own executed trades.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-2 font-mono text-[11px] text-[#E2E8F0] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700">
            <RefreshCw className="h-3.5 w-3.5 text-[#38BDF8]" /> MT4/MT5 Read-Only Sync
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-2 font-mono text-[11px] text-[#E2E8F0] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700">
            <FileUp className="h-3.5 w-3.5 text-emerald-400" /> Statement Import (.html / .csv)
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-2 font-mono text-[11px] text-[#E2E8F0] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700">
            <Plus className="h-3.5 w-3.5 text-[#D4AF37]" /> + Log Trade
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
        <span className="inline-flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-[#D4AF37]" />
          Read-only investor credentials &amp; local statement imports — zero custody, zero order execution.
        </span>
      </div>
    </div>
  );
};
