import React, { useEffect, useState } from "react";
import { Compass, ChevronLeft, ChevronRight, X, CheckCircle2 } from "lucide-react";

export interface TradebookTourStep {
  id: string;
  selector: string;
  badge: string;
  title: string;
  description: string;
}

const TOUR_STEPS: TradebookTourStep[] = [
  {
    id: "cockpit",
    selector: '[data-tour="tb-cockpit"]',
    badge: "Step 1 of 4 · Sample vs Live",
    title: "Switch Sample Desk or Live Ledger",
    description:
      "Explore 20 realistic multi-asset trades immediately or switch to your own live ledger anytime.",
  },
  {
    id: "charts",
    selector: '[data-tour="tb-charts"]',
    badge: "Step 2 of 4 · Visual Cockpit",
    title: "Inspect Live Equity & Drawdown",
    description:
      "Track realized equity growth, strict-rules counterfactuals, and underwater drawdown depth.",
  },
  {
    id: "log-trade",
    selector: '[data-tour="tb-log-trade"]',
    badge: "Step 3 of 4 · Size & Log",
    title: "Size & Log Trades in 3 Seconds",
    description:
      "Calculate exact position risk before entry, then log your completed trade with Stop Loss and setup tag.",
  },
  {
    id: "mt5-sync",
    selector: '[data-tour="tb-mt5-sync"]',
    badge: "Step 4 of 4 · MT4 / MT5 Sync",
    title: "Sync MT4 / MT5 Automatically",
    description:
      "Import HTML/XML/CSV broker reports or connect the free Gateway EA webhook.",
  },
];

export function getTradebookTourStorageKey(userId?: string | null): string {
  return `ifx_tradebook_tour_v1_done:${userId || "guest"}`;
}

function markTourCompleted(userId?: string | null) {
  try {
    localStorage.setItem(getTradebookTourStorageKey(userId), "1");
  } catch {
    // ignore storage errors
  }
}

interface TradebookTourProps {
  userId?: string | null;
  open: boolean;
  onClose: () => void;
}

export const TradebookTour: React.FC<TradebookTourProps> = ({ userId, open, onClose }) => {
  const [stepIdx, setStepIdx] = useState(0);
  const current = TOUR_STEPS[stepIdx];

  useEffect(() => {
    if (!open) return;
    setStepIdx(0);
  }, [open]);

  useEffect(() => {
    if (!open || !current) return;
    const el = document.querySelector(current.selector) as HTMLElement | null;
    if (el) {
      if (typeof el.scrollIntoView === "function") {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      el.classList.add("ring-2", "ring-[#D4AF37]", "ring-offset-2", "ring-offset-[#06080D]", "rounded-xl");
    }
    return () => {
      if (el) {
        el.classList.remove("ring-2", "ring-[#D4AF37]", "ring-offset-2", "ring-offset-[#06080D]", "rounded-xl");
      }
    };
  }, [open, current]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        markTourCompleted(userId);
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, userId, onClose]);

  if (!open || !current) return null;

  const finishOrSkip = () => {
    markTourCompleted(userId);
    onClose();
  };

  const isLast = stepIdx === TOUR_STEPS.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tradebook Pro Guided Tour"
      className="fixed bottom-36 left-4 right-4 sm:bottom-20 sm:right-auto sm:w-[400px] lg:bottom-6 z-[9990] rounded-2xl border border-[#D4AF37]/40 bg-[#0D121D] p-5 text-[#F8FAFC] shadow-2xl shadow-black/90 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#D4AF37]">
          <Compass className="h-3.5 w-3.5" />
          {current.badge}
        </div>
        <button
          type="button"
          onClick={finishOrSkip}
          aria-label="Skip Tradebook tour"
          className="rounded-lg border border-white/10 bg-white/[0.04] p-1 text-[#CBD5E1] hover:bg-white/10 hover:text-[#F8FAFC] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <h3 className="mt-2.5 text-base font-bold text-[#F8FAFC]">{current.title}</h3>
      <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">{current.description}</p>

      <div className="mt-4 flex items-center justify-between gap-2 pt-3 border-t border-white/10">
        <div className="flex items-center gap-1.5" aria-label="Tour progress">
          {TOUR_STEPS.map((s, idx) => (
            <span
              key={s.id}
              className={`h-1.5 rounded-full transition-all ${
                idx === stepIdx ? "w-5 bg-[#D4AF37]" : "w-1.5 bg-white/20"
              }`}
            />
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={finishOrSkip}
            className="px-2.5 py-1.5 text-[11px] font-semibold text-[#CBD5E1] hover:text-[#F8FAFC] cursor-pointer"
          >
            Skip
          </button>
          {stepIdx > 0 && (
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#06080D] px-2.5 py-1.5 text-[11px] font-bold text-[#F8FAFC] hover:border-[#D4AF37]/50 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Back
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (isLast) {
                finishOrSkip();
              } else {
                setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
              }
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-[#D4AF37] px-3 py-1.5 text-[11px] font-bold text-[#06080D] hover:brightness-110 cursor-pointer"
          >
            {isLast ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                Finish
              </>
            ) : (
              <>
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
