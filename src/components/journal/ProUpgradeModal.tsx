import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  FileSpreadsheet,
  Link2,
  ShieldAlert,
  X,
} from "lucide-react";

interface ProUpgradeModalProps {
  onClose: () => void;
  onProceedToPayment: () => void;
  localTradeCount?: number;
}

const PRO_OUTCOMES = [
  {
    icon: Link2,
    title: "MT4 / MT5 Investor Bridge & EA Webhook",
    desc: "Stream live fills automatically through a read-only investor bridge or zero-VPS EA webhook.",
  },
  {
    icon: FileSpreadsheet,
    title: "Unlimited Broker Statement, PDF & Screenshot Import",
    desc: "Parse MT4/MT5 HTML, XML, or CSV reports, broker PDFs, and trade screenshots with automatic deduplication.",
  },
  {
    icon: ShieldAlert,
    title: "Prop Drawdown Guardrails",
    desc: "Monitor <4.5% daily drawdown limits, flag missing stop-loss tickets, and catch tilt streaks early.",
  },
  {
    icon: BarChart3,
    title: "Multi-Account Desk Analytics",
    desc: "Compare Forex, Gold, Crypto Perps, and NSE/MCX accounts in one view with combined ROI and PDF tear sheets.",
  },
  {
    icon: BrainCircuit,
    title: "30 AI Execution Debriefs / month",
    desc: "Review session edge, MAE/MFE exit timing, and rule adherence across 30 monthly AI debriefs.",
  },
];

export const ProUpgradeModal: React.FC<ProUpgradeModalProps> = ({
  onClose,
  onProceedToPayment,
  localTradeCount = 0,
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previousFocus?.focus?.();
    };
  }, [onClose]);

  const modal = (
    <div
      className="fixed inset-0 z-[9999] flex items-start justify-center overflow-y-auto bg-black/75 px-3 py-6 backdrop-blur-sm sm:items-center sm:px-6 [[data-theme=pearl]_&]:bg-slate-950/50"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Upgrade to IFX Tradebook Pro"
        className="relative flex w-full max-w-[540px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0B101B] text-[#F8FAFC] shadow-2xl focus:outline-none [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-6 [[data-theme=pearl]_&]:border-slate-200">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                IFX Tradebook Pro
              </span>
              <span className="rounded-md border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-[#E6C25A] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]">
                $10 / 30 days
              </span>
            </div>
            <h2 className="text-lg font-semibold tracking-tight text-[#F8FAFC] sm:text-xl [[data-theme=pearl]_&]:text-slate-950">
              Upgrade your execution desk
            </h2>
            <p className="text-xs leading-relaxed text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
              Instant Card/UPI &amp; Crypto unlock with no auto-renewal lock-in.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Pro upgrade modal"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#CBD5E1] transition-colors duration-150 hover:bg-white/10 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-100 [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:bg-slate-200 [[data-theme=pearl]_&]:hover:text-slate-950 [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 p-5 sm:p-6">
          {localTradeCount > 0 && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-3.5 py-2.5 text-xs [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50">
              <span className="text-[#E6C25A] [[data-theme=pearl]_&]:text-[#7C5806]">
                Free starter sandbox usage
              </span>
              <span className="font-mono font-semibold tabular-nums text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                {Math.min(localTradeCount, 5)} / 5 trades logged
              </span>
            </div>
          )}

          <div className="space-y-2.5">
            {PRO_OUTCOMES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50"
                >
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/25 bg-[#D4AF37]/10 text-[#D4AF37] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]">
                    <Icon className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs font-semibold text-[#F8FAFC] sm:text-sm [[data-theme=pearl]_&]:text-slate-900">
                      {item.title}
                    </h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer CTA */}
        <div className="flex flex-col gap-3 border-t border-white/10 bg-[#05070B] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
          <div className="text-xs text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
            Promo codes accepted at checkout
          </div>
          <button
            type="button"
            onClick={onProceedToPayment}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 text-xs font-semibold tabular-nums text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
          >
            <span>Continue to checkout ($10 / 30d)</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document === "undefined") return modal;
  return createPortal(modal, document.body);
};
