import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  FileSpreadsheet,
  Mail,
  ShieldAlert,
  Smartphone,
  X,
} from "lucide-react";

interface ProUpgradeModalProps {
  onClose: () => void;
  onProceedToPayment: () => void;
  localTradeCount?: number;
}

const PRO_UNLOCKS = [
  {
    icon: ShieldAlert,
    title: "Real-Time No-SL & Tilt Risk Guard",
    desc: "Flags missing Stop-Loss tickets and consecutive tilt losses immediately before they snowball.",
  },
  {
    icon: BellRing,
    title: "Private WhatsApp & Telegram High-Impact Alerts",
    desc: "Direct private pings 15 minutes before CPI, FOMC, and NFP volatility spikes so you never get caught off-guard.",
  },
  {
    icon: FileSpreadsheet,
    title: "MT4 / MT5 Statement & EA Webhook Auto-Sync",
    desc: "Zero-password webhook bridge plus instant HTML/XML/CSV execution parsing and unlimited cloud trade logs.",
  },
  {
    icon: Mail,
    title: "Automated Monthly Performance Tear Sheet",
    desc: "Monthly Expectancy, Profit Factor, Drawdown & Discipline breakdown delivered directly to your inbox + PDF export.",
  },
  {
    icon: Smartphone,
    title: "Prop Challenge Guard & 30/mo AI Quant Debriefs",
    desc: "Automated Prop Firm survival audits (<4.5% DD), daily loss circuit breakers, and verified SHA-256 track record URLs.",
  },
];

export const ProUpgradeModal: React.FC<ProUpgradeModalProps> = ({
  onClose,
  onProceedToPayment,
  localTradeCount = 0,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const modal = (
    <div
      className="fixed inset-0 z-[9999] flex items-start justify-center overflow-y-auto bg-black/85 px-3 pt-28 pb-8 backdrop-blur-md sm:px-6"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[calc(100vh-8.5rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#D4AF37]/35 bg-[#0D121D] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-6">
          <div>
            <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
              Step 1 of 2 | Why Serious Traders Upgrade
            </div>
            <h2 className="mt-1 text-lg sm:text-2xl font-bold tracking-tight text-white">
              IFX Tradebook Pro - <span className="text-[#D4AF37]">$10 / 30 Days</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Pro features overview"
            className="shrink-0 rounded-lg border border-white/15 bg-white/[0.04] p-2 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Loss-Aversion Behavioral Reality Callout */}
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/[0.08] p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-rose-300">
              <AlertTriangle className="h-4 w-4 shrink-0" /> One Repeated SL Mistake Costs $1,000+
            </div>
            <p className="text-xs leading-relaxed text-slate-200">
              Moving a single Stop Loss, trading without an SL on NFP/CPI, or revenge-sizing after 2 losses silently drains thousands of dollars and fails funded accounts. For <strong>$10/month</strong> - less than a single 0.10-lot stop-out - Tradebook Pro guards your discipline automatically.
            </p>
            {localTradeCount > 0 && (
              <p className="font-mono text-[11px] text-[#D4AF37]">
                You currently have {localTradeCount}/5 free starter tickets logged. Upgrade to unlock unlimited cloud sync, Playbook attribution, Monte Carlo stress tests &amp; alerts.
              </p>
            )}
          </div>

          {/* Pro Perks Breakdown */}
          <div className="space-y-3">
            {PRO_UNLOCKS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-[#06080D]/80 p-3.5"
                >
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#D4AF37]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-semibold text-white">{item.title}</h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer CTA */}
        <div className="flex flex-col gap-2.5 border-t border-white/10 bg-[#06080D] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> Promo coupons accepted at next step
          </div>
          <button
            type="button"
            onClick={onProceedToPayment}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#D4AF37] px-6 font-mono text-xs font-black uppercase tracking-wider text-[#06080D] hover:bg-[#E5C665] transition cursor-pointer"
          >
            Proceed to Payment ($10 / 30d) <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document === "undefined") return modal;
  return createPortal(modal, document.body);
};
