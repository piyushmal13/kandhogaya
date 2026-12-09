import React, { useState } from "react";
import { HelpCircle, X } from "lucide-react";

interface MetricExplainerTooltipProps {
  title: string;
  plainEnglish: string;
  benchmark?: string;
  formula?: string;
}

export const MetricExplainerTooltip: React.FC<MetricExplainerTooltipProps> = ({
  title,
  plainEnglish,
  benchmark,
  formula,
}) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative inline-flex items-center">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 180)}
        aria-label={`Explain ${title}`}
        aria-expanded={open}
        className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-[#9CA3AF] transition hover:bg-white/10 hover:text-[#D4AF37] focus-visible:outline-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-slate-500 [[data-theme=pearl]_&]:hover:bg-slate-200"
      >
        <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={title}
          className="absolute right-0 top-6 z-40 w-72 rounded-xl border border-[#D4AF37]/40 bg-[#0B101B] p-3.5 text-left shadow-2xl [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7A5404]">
              {title}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[#9CA3AF] hover:text-[#F8FAFC] cursor-pointer"
              aria-label="Close explanation"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
            {plainEnglish}
          </p>
          {benchmark && (
            <div className="mt-2 rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 py-1.5 font-mono text-[10px] font-semibold text-[#10B981] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800">
              Target: {benchmark}
            </div>
          )}
          {formula && (
            <div className="mt-1.5 rounded-lg border border-white/[0.08] bg-[#05070B] px-2.5 py-1.5 font-mono text-[10px] text-[#9CA3AF] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-600">
              {formula}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
