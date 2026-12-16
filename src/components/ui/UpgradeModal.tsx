import React, { useEffect } from "react";
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  FileSpreadsheet,
  Link2,
  ShieldAlert,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";

interface UpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  requiredPlan?: "pro" | "elite";
  title?: string;
  description?: string;
}

const TRADER_OUTCOMES = [
  {
    icon: Link2,
    text: "MT4 / MT5 Investor Bridge & EA Webhook",
    sub: "Sync fills continuously without manual CSV uploads.",
  },
  {
    icon: FileSpreadsheet,
    text: "Unlimited Broker Statement, PDF & Screenshot Import",
    sub: "Parse MT4/MT5 reports, broker PDFs, and chart screenshots.",
  },
  {
    icon: ShieldAlert,
    text: "Prop Drawdown Guardrails",
    sub: "Track <4.5% daily drawdown limits, missing stop-losses, and tilt streaks.",
  },
  {
    icon: BarChart3,
    text: "Multi-Account Desk Analytics",
    sub: "Consolidate Forex, Gold, Crypto Perps, and NSE/MCX accounts in one view.",
  },
  {
    icon: BrainCircuit,
    text: "30 AI Execution Debriefs / month",
    sub: "Review MAE/MFE exit efficiency and session expectancy across 30 monthly debriefs.",
  },
];

export const UpgradeModal = ({
  isOpen,
  onClose,
  requiredPlan = "pro",
  title,
  description,
}: UpgradeModalProps) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/75 px-3 py-6 backdrop-blur-sm sm:items-center sm:px-6 [[data-theme=pearl]_&]:bg-slate-950/50"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title || "Upgrade to Tradebook Pro"}
        className="relative w-full max-w-[480px] overflow-hidden rounded-2xl border border-white/10 bg-[#0B101B] p-5 text-[#F8FAFC] shadow-2xl sm:p-6 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3.5 [[data-theme=pearl]_&]:border-slate-200">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                  Tradebook Pro
                </span>
                <span className="rounded-md border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-[#E6C25A] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]">
                  $10 / 30 days
                </span>
              </div>
              <h2 className="text-lg font-semibold tracking-tight text-[#F8FAFC] sm:text-xl [[data-theme=pearl]_&]:text-slate-950">
                {title ||
                  (requiredPlan === "elite"
                    ? "Upgrade to Desk Access"
                    : "Unlock Tradebook Pro")}
              </h2>
              <p className="text-xs leading-relaxed text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                {description ||
                  "Instant Card/UPI & Crypto unlock with no auto-renewal lock-in."}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close upgrade modal"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#CBD5E1] transition-colors duration-150 hover:bg-white/10 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-100 [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:bg-slate-200 [[data-theme=pearl]_&]:hover:text-slate-950 [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
            >
              <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>

          {/* Outcomes */}
          <div className="space-y-2.5">
            {TRADER_OUTCOMES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.text}
                  className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50"
                >
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/25 bg-[#D4AF37]/10 text-[#D4AF37] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]">
                    <Icon className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs font-semibold text-[#F8FAFC] sm:text-sm [[data-theme=pearl]_&]:text-slate-900">
                      {item.text}
                    </h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                      {item.sub}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* CTA & Terms */}
          <div className="space-y-2.5 pt-1">
            <Link
              to="/pricing"
              onClick={onClose}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 text-sm font-semibold tabular-nums text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
            >
              <span>Compare plans &amp; unlock ($10 / 30d)</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </Link>
            <p className="text-center text-[11px] text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
              Instant Card/UPI &amp; Crypto unlock · No auto-renewal lock-in
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
