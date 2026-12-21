import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowUpRight, RotateCcw, Undo2, AlertCircle, CheckCircle2, Sparkles } from "lucide-react";
import {
  applyConversationTurn,
  createInitialConversationState,
  STUDIO_HANDOFF_KEY,
  toStudioHandoffPayload,
  type ConversationalStrategyState,
} from "../../../shared/contracts/research/conversationState";
import { decodeModel } from "../../../shared/contracts/research/strategyDraft";

export { STUDIO_HANDOFF_KEY };

/**
 * Genuine free-text strategy composer for the IFXTrades homepage.
 * - Supports local deterministic multi-turn parsing & single-field revisions immediately (no login).
 * - Supports opt-in authenticated IFX AI calls via POST /api/ai/strategy-draft with explicit labeling.
 * - Hands off full canonical StrategySpecV2 context via sessionStorage (never URLs or analytics).
 */
export const LiveStrategyComposer: React.FC = () => {
  const navigate = useNavigate();
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<ConversationalStrategyState[]>([]);
  const [conv, setConv] = useState<ConversationalStrategyState>(() => createInitialConversationState());
  const [turns, setTurns] = useState<Array<{ role: "user" | "assistant"; text: string }>>([]);
  const [aiStatus, setAiStatus] = useState<string>("");
  const [aiBusy, setAiBusy] = useState(false);
  const reqRef = useRef<AbortController | null>(null);
  const seqRef = useRef(0);

  useEffect(() => () => {
    reqRef.current?.abort();
    reqRef.current = null;
  }, []);

  const commitLocalTurn = (text: string) => {
    const next = applyConversationTurn(conv, text);
    setHistory((h) => [...h, conv]);
    setConv(next);
    const reply =
      next.missingQuestions.length > 0
        ? `Captured (${next.lastChangeSummary}). Still needed: ${next.missingQuestions[0]}`
        : `Rules ready (${next.lastChangeSummary}). Open in Algo Studio to run historical simulation.`;
    setTurns((t) => [...t, { role: "user", text }, { role: "assistant", text: reply }]);
    setInput("");
    setAiStatus("Local deterministic validation (no LLM call)");
    return next;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    commitLocalTurn(text);
  };

  const handleAskAi = async () => {
    const text = input.trim() || turns.filter((t) => t.role === "user").map((t) => t.text).join(". ");
    if (!text) return;
    if (input.trim()) commitLocalTurn(input.trim());

    reqRef.current?.abort();
    const mySeq = ++seqRef.current;
    const ac = new AbortController();
    reqRef.current = ac;
    setAiBusy(true);
    setAiStatus("Connecting to IFX AI...");
    const timer = window.setTimeout(() => ac.abort(), 25_000);
    const stale = () => seqRef.current !== mySeq || reqRef.current !== ac || ac.signal.aborted;

    try {
      const { supabase } = await import("../../lib/supabase");
      if (stale()) return;
      const token = (await supabase.auth.getSession()).data.session?.access_token;
      if (stale()) return;
      if (!token) {
        setAiStatus("Sign in inside Algo Studio for live LLM assistance. Local rule parsing remains active below.");
        return;
      }
      const res = await fetch("/api/ai/strategy-draft", {
        method: "POST",
        credentials: "omit",
        redirect: "error",
        cache: "no-store",
        signal: ac.signal,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ prompt: text.slice(0, 1800) }),
      });
      if (stale()) return;
      if (!res.ok) {
        setAiStatus(`AI gateway returned HTTP ${res.status}. Local rule draft retained.`);
        return;
      }
      const decoded = decodeModel(await res.text(), text);
      if (stale()) return;
      if ("question" in decoded) {
        setTurns((t) => [...t, { role: "assistant", text: `[IFX AI] ${decoded.question}` }]);
      } else {
        setConv((prev) => applyConversationTurn(prev, decoded.rules));
        setTurns((t) => [...t, { role: "assistant", text: `[IFX AI] ${decoded.rules}` }]);
      }
      setAiStatus("AI-assisted draft (MODEL_ASSISTED) · verify every rule before simulating");
    } catch {
      if (seqRef.current === mySeq && reqRef.current === ac) {
        setAiStatus(
          ac.signal.aborted
            ? "AI request timed out. Local draft retained."
            : "AI unavailable right now. Local rule draft remains ready."
        );
      }
    } finally {
      window.clearTimeout(timer);
      if (seqRef.current === mySeq && reqRef.current === ac) setAiBusy(false);
    }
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
    seqRef.current += 1;
    reqRef.current?.abort();
    reqRef.current = null;
    setAiBusy(false);
    setHistory([]);
    setConv(createInitialConversationState());
    setTurns([]);
    setInput("");
    setAiStatus("");
  };

  const handleOpenStudio = () => {
    const pendingText = input.trim();
    const effectiveState = pendingText ? applyConversationTurn(conv, pendingText) : conv;
    const msgs = turns.filter((t) => t.role === "user").map((t) => t.text);
    if (pendingText) msgs.push(pendingText);
    try {
      const payload = toStudioHandoffPayload(effectiveState, msgs);
      window.sessionStorage.setItem(STUDIO_HANDOFF_KEY, JSON.stringify(payload));
    } catch {
      // non-fatal if storage blocked
    }
    navigate("/algorithms/studio");
  };

  const summaryFields: Array<{ label: string; value: string | null }> = [
    { label: "Instrument", value: conv.instrument },
    { label: "Timeframe", value: conv.timeframe },
    {
      label: "MA Cross",
      value:
        conv.fastMa && conv.slowMa
          ? `${conv.fastMa.kind.toUpperCase()} ${conv.fastMa.period} / ${conv.slowMa.kind.toUpperCase()} ${conv.slowMa.period}`
          : null,
    },
    { label: "Exit", value: conv.exitOnOppositeCross ? "Opposite cross" : null },
    { label: "Stop-Loss", value: conv.stopLossPct !== null ? `${conv.stopLossPct}% price stop` : null },
    { label: "Take-Profit", value: conv.takeProfitPct !== null ? `${conv.takeProfitPct}%` : null },
    { label: "Session", value: conv.sessionFilter },
    { label: "Risk / Trade", value: conv.riskPct !== null ? `${conv.riskPct}%` : null },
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
              IFX Strategy Composer · Canonical Spec V2 Handoff
            </div>
            <h2
              id="ifx-live-composer-heading"
              className="text-xl font-bold tracking-tight text-[#F8FAFC] sm:text-2xl [[data-theme=pearl]_&]:text-slate-950"
            >
              Test your idea. Review your execution.
            </h2>
            <p className="max-w-2xl text-sm text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
              Type a rule in plain English. Instrument, timeframe, moving averages, stop-loss, session, and exit transfer directly into Algo Studio — no prompts in URLs or analytics.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenStudio}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-[#D4AF37] px-5 text-sm font-semibold text-[#05070B] transition-colors hover:bg-[#E6C25A] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
          >
            Open in Algo Studio
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <form onSubmit={handleSubmit} className="space-y-2.5">
              <label
                htmlFor="home-strategy-composer-input"
                className="block text-xs font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700"
              >
                Describe your rule or revise one field
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="home-strategy-composer-input"
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder='e.g. "On GBPUSD hourly, go long when EMA 9 crosses above EMA 21. Use a 1.5% stop. Exit on the opposite cross."'
                  className="min-h-11 flex-1 rounded-xl border border-white/15 bg-[#05070B] px-3.5 text-sm text-[#F8FAFC] placeholder-[#94A3B8] focus:border-[#D4AF37] focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900"
                />
                <button
                  type="submit"
                  disabled={!input.trim()}
                  className="min-h-11 shrink-0 rounded-xl bg-[#D4AF37] px-4 text-sm font-semibold text-[#05070B] hover:bg-[#E6C25A] disabled:opacity-45 cursor-pointer"
                >
                  Parse Rule
                </button>
                <button
                  type="button"
                  disabled={aiBusy || (!input.trim() && turns.length === 0)}
                  onClick={() => void handleAskAi()}
                  className="min-h-11 shrink-0 rounded-xl border border-[#D4AF37]/50 bg-[#D4AF37]/10 px-4 text-sm font-semibold text-[#E6C25A] hover:bg-[#D4AF37]/20 disabled:opacity-45 cursor-pointer [[data-theme=pearl]_&]:border-[#9A6F0C]/50 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]"
                >
                  {aiBusy ? "Asking…" : "Ask IFX AI"}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={history.length === 0}
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-white/10 px-2.5 text-[#CBD5E1] disabled:opacity-40 cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:text-slate-700"
                >
                  <Undo2 className="h-3.5 w-3.5" aria-hidden="true" /> Undo
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={turns.length === 0 && !aiStatus}
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-white/10 px-2.5 text-[#CBD5E1] disabled:opacity-40 cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:text-slate-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Reset
                </button>
                <span className="text-[11px] text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                  Phase: <strong className="font-mono">{conv.phase}</strong> · Revisions: {conv.revisionCount}
                </span>
              </div>
              {aiStatus && (
                <p role="status" className="text-[11px] text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
                  {aiStatus}
                </p>
              )}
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
                      {turn.role === "user" ? "You:" : "Composer:"}
                    </span>
                    {turn.text}
                  </div>
                ))}
              </div>
            )}
          </div>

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
                <div
                  key={f.label}
                  className="rounded-lg border border-white/[0.06] px-2.5 py-1.5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white"
                >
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
                <span>Ready for Spec V2 simulation. Open Algo Studio to load verified history and execute.</span>
              </div>
            ) : (
              <p className="text-[11px] text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                Try: “Change only the fast EMA to 12.” Previously confirmed fields stay intact.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default LiveStrategyComposer;
