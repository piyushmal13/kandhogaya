import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowUpRight, RotateCcw, Undo2, AlertCircle, CheckCircle2, Sparkles } from "lucide-react";
import {
  applyConversationTurn,
  createInitialConversationState,
  type ConversationalStrategyState,
} from "../../../shared/contracts/research/conversationState";

import { STUDIO_HANDOFF_KEY, askModel, review, prepare } from "../../lib/research/studioDraft";
export { STUDIO_HANDOFF_KEY };

/**
 * Genuine free-text strategy composer for the IFXTrades homepage.
 * Replaces scripted playback walkthroughs with real incremental parsing,
 * targeted clarification questions, undo, and safe sessionStorage handoff
 * into /algorithms/studio (never puts prompts in URLs or analytics).
 */
export const LiveStrategyComposer: React.FC = () => {
  const navigate = useNavigate();
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<ConversationalStrategyState[]>([]);
  const [conv, setConv] = useState<ConversationalStrategyState>(() => createInitialConversationState());
  const [turns, setTurns] = useState<Array<{ role: "user" | "assistant"; text: string }>>([]);

  const [status,setStatus]=useState("");
  const [busy,setBusy]=useState(false);
  const pending=React.useRef<AbortController|null>(null);
  React.useEffect(()=>()=>{pending.current?.abort();pending.current=null},[]);
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text||busy) return;
    setStatus("");
    const next = applyConversationTurn(conv, text);
    setHistory((h) => [...h, conv]);
    setConv(next);
    const reply =
      next.missingQuestions.length > 0
        ? `Captured (${next.lastChangeSummary}). Still needed: ${next.missingQuestions[0]}`
        : `Draft captured (${next.lastChangeSummary}). Review and open in Algo Studio to run a historical simulation.`;
    setTurns((t) => [...t, { role: "user", text }, { role: "assistant", text: reply }]);
    setInput("");
  };

  const handleUndo = () => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const previous = h[h.length - 1];
      setConv(previous);
      setTurns((t) => t.slice(0, Math.max(0, t.length - 2)));
      return h.slice(0, -1);
    });
  };

  const handleReset = () => {
    setHistory([]);
    setConv(createInitialConversationState());
    setTurns([]);
    setInput("");
  };

  const openStudio = async (remote:boolean) => {
    if (busy || pending.current) return;
    const userMessages = turns.filter(t=>t.role==="user").map(t=>t.text);
    if(input.trim())userMessages.push(input.trim());
    const text=userMessages.join("\n");
    if(!text)return navigate("/algorithms/studio");
    if(text.length>1800)return setStatus("Shorten the conversation to 1800 characters. No rules were transferred.");
    const c=new AbortController();
    pending.current=c;
    setBusy(true);setStatus("");
    const timer=setTimeout(()=>c.abort(),25000);
    try {
      const error=prepare(text).error;
      if(error){setStatus(error);return}
      const model=remote?await askModel(text,c.signal):undefined;
      if(pending.current!==c||c.signal.aborted)return;
      if(model && "rules" in model){
        const checked=review(text,model);
        if("question" in checked){setStatus(checked.question);return}
      }
      const payload=JSON.stringify({createdAt:Date.now(),userMessages,model});
      window.sessionStorage.setItem(STUDIO_HANDOFF_KEY,payload);
      if(window.sessionStorage.getItem(STUDIO_HANDOFF_KEY)!==payload)throw Error("Storage failed");
      navigate("/algorithms/studio");
    } catch(e) {
      setStatus(e instanceof Error && /^(Sign in|AI usage)/.test(e.message)?e.message:
        "Could not transfer the draft. Check browser storage or try the local option. Your text is still here.");
    } finally {
      clearTimeout(timer);
      if(pending.current===c){pending.current=null;setBusy(false)}
    }
  };

  const summaryFields: Array<{ label: string; value: string | null }> = [
    { label: "Instrument", value: conv.instrument },
    { label: "Timeframe", value: conv.timeframe },
    { label: "Session", value: conv.sessionFilter },
    { label: "Stop-Loss", value: conv.stopLossPct !== null ? `${conv.stopLossPct}% price stop` : null },
    { label: "Take-Profit", value: conv.takeProfitPct !== null ? `${conv.takeProfitPct}%` : null },
    { label: "Risk / Trade", value: conv.riskPct !== null ? `${conv.riskPct}%` : null },
    { label: "News Filter", value: conv.excludeHighImpactNews ? "Exclude high-impact" : null },
  ];

  return (
    <section
      aria-labelledby="ifx-live-composer-heading"
      className="mx-auto w-full max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10"
    >
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0B101B] p-5 sm:p-7 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4 [[data-theme=pearl]_&]:border-slate-200">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#E6C25A] [[data-theme=pearl]_&]:text-[#7C5806]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              IFX Strategy Composer · Historical simulation only
            </div>
            <h2
              id="ifx-live-composer-heading"
              className="text-xl font-bold tracking-tight text-[#F8FAFC] sm:text-2xl [[data-theme=pearl]_&]:text-slate-950"
            >
              Test your idea. Review your execution.
            </h2>
            <p className="max-w-2xl text-sm text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
              Type a strategy rule in plain English, refine one field at a time, and carry the exact draft into Algo Studio. Parse locally for free. Ask IFX AI sends rule text to configured model providers after sign-in. Omit private details.
            </p>
          </div>
          <button
            type="button"
            onClick={()=>void openStudio(false)} disabled={busy}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-[#D4AF37] px-5 text-sm font-semibold text-[#05070B] transition-colors hover:bg-[#E6C25A] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
          >
            Open in Algo Studio
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          {/* Left: Free-text composer & multi-turn log */}
          <div className="space-y-3 lg:col-span-7">
            <form onSubmit={handleSubmit} className="space-y-2.5">
              <label
                htmlFor="home-strategy-composer-input"
                className="block text-xs font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700"
              >
                Describe your rule or request a single-field revision
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="home-strategy-composer-input"
                  type="text"
                  disabled={busy} maxLength={1800} value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder='e.g. "On EURUSD hourly, go long when 9 EMA crosses above 21 EMA. Use a 1.5% stop."'
                  className="min-h-11 flex-1 rounded-xl border border-white/15 bg-[#05070B] px-3.5 text-sm text-[#F8FAFC] placeholder-[#94A3B8] focus:border-[#D4AF37] focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900"
                />
                <button
                  type="submit"
                  disabled={busy||!input.trim()}
                  className="min-h-11 shrink-0 rounded-xl bg-[#D4AF37] px-5 text-sm font-semibold text-[#05070B] hover:bg-[#E6C25A] disabled:opacity-45 cursor-pointer"
                >
                  Parse Rule
                </button>
              </div>
              <button type="button" disabled={busy||(!input.trim()&&!turns.length)}
                className="min-h-11 rounded-xl border border-[#D4AF37] px-4 text-sm font-semibold disabled:opacity-50"
                onClick={()=>void openStudio(true)}>{busy?"Preparing…":"Ask IFX AI & review in Studio"}</button>
              {status&&<p role="status" className="text-sm">{status}</p>}
              <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={busy||history.length === 0}
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-white/10 px-2.5 text-[#CBD5E1] disabled:opacity-40 cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:text-slate-700"
                >
                  <Undo2 className="h-3.5 w-3.5" aria-hidden="true" /> Undo
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={busy||turns.length === 0}
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-white/10 px-2.5 text-[#CBD5E1] disabled:opacity-40 cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:text-slate-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Reset
                </button>
                <span className="text-[11px] text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                  Phase: <strong className="font-mono">{conv.phase}</strong> · Revisions: {conv.revisionCount}
                </span>
              </div>
            </form>

            {turns.length > 0 && (
              <div
                className="max-h-48 space-y-2 overflow-y-auto rounded-xl border border-white/10 bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50"
                aria-live="polite"
              >
                {turns.map((turn, idx) => (
                  <div
                    key={idx}
                    className={`rounded-lg px-3 py-2 text-xs leading-relaxed ${
                      turn.role === "user"
                        ? "bg-white/[0.06] text-[#F8FAFC] [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
                        : "border border-[#D4AF37]/25 bg-[#D4AF37]/[0.06] text-[#E6C25A] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]"
                    }`}
                  >
                    <span className="mr-1.5 font-mono text-[10px] uppercase opacity-75">
                      {turn.role === "user" ? "You:" : "Parser:"}
                    </span>
                    {turn.text}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: Structured confirmed state & remaining questions */}
          <div className="space-y-3 rounded-xl border border-white/10 bg-[#05070B] p-4 lg:col-span-5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
            <div className="flex items-center justify-between">
              <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                Confirmed Draft Fields
              </h3>
              <span className="font-mono text-[11px] tabular-nums text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                {conv.confirmedFields.length} set
              </span>
            </div>

            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
              {summaryFields.map((f) => (
                <div key={f.label} className="rounded-lg border border-white/[0.06] px-2.5 py-1.5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                  <dt className="text-[10px] text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-500">{f.label}</dt>
                  <dd className="mt-0.5 font-mono font-medium text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:text-slate-900">
                    {f.value ?? "—"}
                  </dd>
                </div>
              ))}
            </dl>

            {conv.missingQuestions.length > 0 ? (
              <div className="flex items-start gap-2 rounded-lg border border-amber-400/30 bg-amber-500/10 p-2.5 text-xs text-amber-100 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-amber-950">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{conv.missingQuestions[0]}</span>
              </div>
            ) : turns.length > 0 ? (
              <div className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs text-emerald-200 [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Core fields captured. Open Algo Studio to review rules and run on verified history.</span>
              </div>
            ) : (
              <p className="text-[11px] text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                Try revising later with: “Only London and change the stop to 1%.” Previously confirmed fields stay intact.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default LiveStrategyComposer;
