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
    id: "log-trade",
    selector: '[data-tour="tb-log-trade"]',
    badge: "Step 1 of 5 · Execution Entry",
    title: "Log Your Trade in Seconds",
    description:
      "Start here: use the 1-tap Quick Ticket (or Add Trade) to record symbol, direction, lot size, Stop-Loss, Take-Profit, and setup tag directly into your ledger.",
  },
  {
    id: "risk-sizer",
    selector: '[data-tour="tb-risk-sizer"]',
    badge: "Step 2 of 5 · Position Sizing",
    title: "Size Your Position Before Entering",
    description:
      "Set your account risk %, stop-loss distance, and instrument to compute exact lot size while staying safely inside your daily drawdown buffer.",
  },
  {
    id: "analytics",
    selector: '[data-tour="tb-analytics"]',
    badge: "Step 3 of 5 · Visual Edge Audit",
    title: "Deep Visual Performance Analytics",
    description:
      "Switch to Analytics to inspect your equity curve, drawdown depth, MAE/MFE efficiency, Monte Carlo risk cone, and session leakage in clear, plain-English metrics.",
  },
  {
    id: "mt5-sync",
    selector: '[data-tour="tb-mt5-sync"]',
    badge: "Step 4 of 5 · Live MT4 / MT5 Sync",
    title: "Connect Live MT4/MT5 & Guardrails",
    description:
      "Import broker HTML/CSV statements or connect your live MT4/MT5 terminal via the EA Bridge (WebRequest + sync token) to auto-log executions and catch missing stop-losses.",
  },
  {
    id: "export-share",
    selector: '[data-tour="tb-export-share"]',
    badge: "Step 5 of 5 · Authentic Proof",
    title: "Export & Share Verified History",
    description:
      "Download your authentic execution history as CSV or generate a verified trade card link backed strictly by real logged trades.",
  },
];

export function getTradebookTourStorageKey(userId?: string | null): string {
  return `ifx_tradebook_tour_v1_done:${userId || "guest"}`;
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
        localStorage.setItem(getTradebookTourStorageKey(userId), "1");
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, userId, onClose]);

  if (!open || !current) return null;

  const finishOrSkip = () => {
    localStorage.setItem(getTradebookTourStorageKey(userId), "1");
    onClose();
  };

  const isLast = stepIdx === TOUR_STEPS.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tradebook Pro Guided Tour"
      className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[420px] z-[9990] rounded-2xl border border-[#D4AF37]/40 bg-[#0D121D] p-5 text-[#F8FAFC] shadow-2xl shadow-black/90"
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
