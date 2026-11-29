import React, { useState } from "react";
import { X, ClipboardCheck, ShieldAlert } from "lucide-react";
import type { TradeExecution } from "../../lib/forexMath";
import {
  scoreInterrogation,
  type TradeInterrogation,
  type FollowedPlanOption,
  type StopDisciplineOption,
  type EmotionOption,
  type ExitQualityOption,
} from "../../utils/tradebookDiagnostics";

interface TradeInterrogationModalProps {
  trade: TradeExecution;
  tradeKey: string;
  existing?: TradeInterrogation;
  onClose: () => void;
  onSave: (record: TradeInterrogation) => void;
}

export const TradeInterrogationModal: React.FC<TradeInterrogationModalProps> = ({
  trade,
  tradeKey,
  existing,
  onClose,
  onSave,
}) => {
  const [setupTag, setSetupTag] = useState(existing?.setupTag || "London Open Sweep");
  const [followedPlan, setFollowedPlan] = useState<FollowedPlanOption>(existing?.followedPlan || "A_PLUS");
  const [stopDiscipline, setStopDiscipline] = useState<StopDisciplineOption>(
    existing?.stopDiscipline || (trade.stopLoss ? "HONORED" : "NO_SL")
  );
  const [emotion, setEmotion] = useState<EmotionOption>(existing?.emotion || "CALM");
  const [exitQuality, setExitQuality] = useState<ExitQualityOption>(
    existing?.exitQuality || (trade.pnl >= 0 ? "TARGET_HIT" : "STOP_HIT")
  );
  const [lessonNote, setLessonNote] = useState(existing?.lessonNote || "");

  const previewScore = scoreInterrogation({
    tradeKey,
    setupTag,
    followedPlan,
    stopDiscipline,
    emotion,
    exitQuality,
    lessonNote,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      tradeKey,
      setupTag,
      followedPlan,
      stopDiscipline,
      emotion,
      exitQuality,
      lessonNote: lessonNote.trim(),
      disciplineScore: previewScore,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-[#D4AF37]/30 bg-[#0D121D] p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between border-b border-white/10 pb-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[#D4AF37]">
              <ClipboardCheck className="h-3.5 w-3.5" /> Mandatory Post-Trade Interrogation
            </div>
            <h2 className="mt-1 text-lg font-semibold text-white">
              {trade.symbol} • {trade.direction} • {trade.lots} lots (
              <span className={trade.pnl >= 0 ? "text-emerald-400" : "text-rose-400"}>
                {trade.pnl >= 0 ? "+" : ""}${trade.pnl.toFixed(2)}
              </span>
              )
            </h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#06080D] px-4 py-3 font-mono text-xs">
            <span className="text-slate-400">Computed Process Discipline Score</span>
            <span
              className={`text-base font-bold ${
                previewScore >= 80 ? "text-emerald-400" : previewScore >= 55 ? "text-[#D4AF37]" : "text-rose-400"
              }`}
            >
              {previewScore} / 100
            </span>
          </div>

          <label className="block text-xs text-slate-300">
            Playbook / Fixture Tag
            <input
              type="text"
              required
              value={setupTag}
              onChange={(e) => setSetupTag(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-sm text-white outline-none focus:border-[#D4AF37]"
              placeholder="e.g. VWAP Reclaim, CPI Mean Reversion, Unplanned Impulse"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs text-slate-300">
              1. Was this entry in your plan?
              <select
                value={followedPlan}
                onChange={(e) => setFollowedPlan(e.target.value as FollowedPlanOption)}
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-white outline-none"
              >
                <option value="A_PLUS">Yes  -  Documented A+ Setup</option>
                <option value="MARGINAL">Marginal  -  B-Grade Entry</option>
                <option value="IMPULSE">No  -  Impulse / Chased Price</option>
              </select>
            </label>

            <label className="block text-xs text-slate-300">
              2. Stop-Loss &amp; Risk Rule Check
              <select
                value={stopDiscipline}
                onChange={(e) => setStopDiscipline(e.target.value as StopDisciplineOption)}
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-white outline-none"
              >
                <option value="HONORED">Honored Original SL</option>
                <option value="WIDENED">Widened Stop Under Heat</option>
                <option value="REMOVED">Removed SL Mid-Trade</option>
                <option value="NO_SL">No Stop Placed</option>
              </select>
            </label>

            <label className="block text-xs text-slate-300">
              3. Dominant Emotional State
              <select
                value={emotion}
                onChange={(e) => setEmotion(e.target.value as EmotionOption)}
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-white outline-none"
              >
                <option value="CALM">Calm / Rule-Driven</option>
                <option value="FOMO">FOMO (Fear of Missing Move)</option>
                <option value="REVENGE">Revenge (Recovering Loss)</option>
                <option value="HESITANT">Hesitant / Late Fill</option>
                <option value="OVERCONFIDENT">Overconfident / Over-sized</option>
              </select>
            </label>

            <label className="block text-xs text-slate-300">
              4. Execution Exit Quality
              <select
                value={exitQuality}
                onChange={(e) => setExitQuality(e.target.value as ExitQualityOption)}
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-white outline-none"
              >
                <option value="TARGET_HIT">Planned Target Reached</option>
                <option value="STOP_HIT">Planned Stop Executed</option>
                <option value="CUT_EARLY_FEAR">Cut Winner Early Out of Fear</option>
                <option value="PANIC">Manual Panic Exit</option>
              </select>
            </label>
          </div>

          <label className="block text-xs text-slate-300">
            5. Concrete Diagnostic Lesson (Why did you win or lose this trade?)
            <textarea
              rows={3}
              required
              value={lessonNote}
              onChange={(e) => setLessonNote(e.target.value)}
              placeholder="Write one honest rule adjustment so you never pay for this mistake twice..."
              className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#06080D] p-3 text-xs text-white outline-none focus:border-[#D4AF37]"
            />
          </label>

          {previewScore < 60 && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-[11px] text-rose-300">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Flagged as a Behavioral Process Leak. This trade&apos;s dollar impact is tracked in your Mistake Cost Ledger.
              </span>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-white/15 py-2.5 text-xs font-semibold text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-[2] rounded-xl bg-[#D4AF37] py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-[#06080D] hover:bg-[#E8CC91]"
            >
              Save Interrogation Audit
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
