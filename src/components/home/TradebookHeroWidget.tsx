import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useProStatus } from "../../hooks/useProStatus";
import { TradebookVideoPlayer } from "../journal/TradebookVideoPlayer";

/**
 * Clean single-player Tradebook Pro Hero Showcase with strictly two primary action buttons underneath.
 */
export const TradebookHeroWidget: React.FC = () => {
  const isProMember = useProStatus();

  return (
    <div className="space-y-3 rounded-2xl border border-white/[0.10] bg-[#0B101B] p-3.5 sm:p-4 shadow-[var(--shadow-card)] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
      <TradebookVideoPlayer />

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Link
          to="/journal"
          className="fi-btn-gold inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#D4AF37] px-4 text-xs sm:text-sm font-semibold text-[#05070B] transition-colors hover:bg-[#E6C25A]"
        >
          <span className="text-[#05070B]">Open Tradebook Pro</span>
          <ArrowRight className="h-4 w-4 text-[#05070B]" strokeWidth={1.75} aria-hidden="true" />
        </Link>
        <Link
          to={isProMember ? "/journal" : "/journal?upgrade=pro"}
          className="inline-flex h-11 items-center justify-center rounded-lg border border-white/[0.14] bg-[#05070B] px-4 text-xs sm:text-sm font-medium text-[#F8FAFC] transition-colors hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:border-slate-900/[0.14] [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900"
        >
          {isProMember ? "Pro Desk Active" : "Start Pro Pass ($10/30d)"}
        </Link>
      </div>
    </div>
  );
};
