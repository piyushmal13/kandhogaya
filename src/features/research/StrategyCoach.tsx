import React, { useEffect, useRef, useState } from "react";
import { decodeModel, describe, example, parseRules, type Draft } from "../../../shared/contracts/research/strategyDraft";
import {
  applyConversationTurn,
  createInitialConversationState,
  sessionFilterToUtcWindow,
  type ConversationalStrategyState,
  type StudioHandoffPayload,
} from "../../../shared/contracts/research/conversationState";
import type { VisualStrategySpec } from "../../lib/research/strategyBuilder";
import type { StrategySpecV2 } from "../../lib/research/strategySpecV2";

export interface StrategyCoachProps {
  onRun: (draft: VisualStrategySpec, state: ConversationalStrategyState) => void;
  onRunSpecV2?: (spec: StrategySpecV2, state: ConversationalStrategyState) => void;
  onSyncState?: (state: ConversationalStrategyState) => void;
  initialHandoff?: StudioHandoffPayload | null;
  ready: boolean;
  checkHistory?: (state: ConversationalStrategyState) => string | null;
  summary: string;
}

function stateFromHandoff(handoff: StudioHandoffPayload): ConversationalStrategyState {
  let next = createInitialConversationState();
  for (const m of handoff.userMessages) {
    next = applyConversationTurn(next, m);
  }
  if (handoff.instrument) next.instrument = handoff.instrument;
  if (handoff.timeframe) next.timeframe = handoff.timeframe;
  if (handoff.sessionFilter) next.sessionFilter = handoff.sessionFilter;
  if (typeof handoff.riskPct === "number") next.riskPct = handoff.riskPct;
  if (typeof handoff.stopLossPct === "number") next.stopLossPct = handoff.stopLossPct;
  if (typeof handoff.takeProfitPct === "number") next.takeProfitPct = handoff.takeProfitPct;
  if (typeof handoff.trailingStopPct === "number") next.trailingStopPct = handoff.trailingStopPct;
  if (handoff.excludeHighImpactNews) next.excludeHighImpactNews = true;
  if (handoff.fastMa) next.fastMa = handoff.fastMa;
  if (handoff.slowMa) next.slowMa = handoff.slowMa;
  next.exitOnOppositeCross = handoff.exitOnOppositeCross;
  next.missingQuestions = [];
  if (!next.instrument) next.missingQuestions.push("Which market instrument do you want to test?");
  if (!next.timeframe) next.missingQuestions.push("Which timeframe should we use (15m, 1h, 4h, or 1d)?");
  if (!next.fastMa || !next.slowMa) {
    if (!next.entryIdea) next.missingQuestions.push("What exact entry condition triggers a long trade?");
  }
  if (next.missingQuestions.length === 0 && next.fastMa && next.slowMa && (next.exitOnOppositeCross || next.stopLossPct !== null || next.takeProfitPct !== null)) {
    next.phase = "READY_FOR_SIMULATION";
  }
  return next;
}

function toSpecV2(state: ConversationalStrategyState): StrategySpecV2 | null {
  if (!state.fastMa || !state.slowMa) return null;
  if (state.fastMa.period >= state.slowMa.period) return null;
  if (!state.exitOnOppositeCross && state.stopLossPct === null && state.takeProfitPct === null) return null;
  return {
    version: "2.0.0",
    name: `${state.fastMa.kind.toUpperCase()} ${state.fastMa.period} / ${state.slowMa.kind.toUpperCase()} ${state.slowMa.period} Cross`,
    fastMa: state.fastMa,
    slowMa: state.slowMa,
    exitOnOppositeCross: state.exitOnOppositeCross,
    stopLossPct: state.stopLossPct ?? undefined,
    takeProfitPct: state.takeProfitPct ?? undefined,
    trailingStopPct: state.trailingStopPct ?? undefined,
    sessionFilterUtc: sessionFilterToUtcWindow(state.sessionFilter),
  };
}

export function StrategyCoach({
  onRun,
  onRunSpecV2,
  onSyncState,
  initialHandoff,
  ready,
  checkHistory,
  summary,
}: StrategyCoachProps) {
  const [text, setText] = useState(() => initialHandoff?.userMessages.join(". ").slice(0, 1500) ?? "");
  const [revisionInput, setRevisionInput] = useState("");
  const [answer, setAnswer] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [mode, setMode] = useState(() =>
    initialHandoff
      ? "Synced strategy configuration from homepage composer — review rules and confirm simulation."
      : ""
  );
  const [busy, setBusy] = useState(false);
  const [thread, setThread] = useState("");
  const [conv, setConv] = useState<ConversationalStrategyState>(() =>
    initialHandoff ? stateFromHandoff(initialHandoff) : createInitialConversationState()
  );
  const [convHistory, setConvHistory] = useState<ConversationalStrategyState[]>([]);
  const request = useRef<AbortController | null>(null);
  const seqRef = useRef(0);

  useEffect(() => () => {
    request.current?.abort();
    request.current = null;
  }, []);

  const specV2 = toSpecV2(conv);
  const historyProblem = checkHistory?.(conv);

  function edit(value: string) {
    seqRef.current += 1;
    request.current?.abort();
    request.current = null;
    setBusy(false);
    setText(value);
    setThread("");
    setAnswer("");
    setDraft(null);
    setMode("");
  }

  function applyRevision(rawRev: string) {
    const rev = rawRev.trim();
    if (!rev) return;
    seqRef.current += 1;
    request.current?.abort();
    request.current = null;
    setBusy(false);
    const next = applyConversationTurn(conv, rev);
    setConvHistory((h) => [...h, conv]);
    setConv(next);
    setRevisionInput("");
    setDraft(null);
    setMode(`Updated (${next.lastChangeSummary}) — review confirmed fields before re-running.`);
    onSyncState?.(next);
  }

  function undoTurn() {
    seqRef.current += 1;
    request.current?.abort();
    request.current = null;
    setBusy(false);
    setConvHistory((h) => {
      if (h.length === 0) return h;
      const prev = h[h.length - 1];
      setConv(prev);
      setMode(`Reverted last revision (${prev.revisionCount} turn(s) remaining).`);
      onSyncState?.(prev);
      return h.slice(0, -1);
    });
  }

  async function build(remote: boolean) {
    const reply = draft && "question" in draft && answer.trim();
    const prompt =
      reply && draft && "question" in draft
        ? (thread || text) + "\nQuestion: " + draft.question + "\nAnswer: " + answer.trim()
        : text;
    if (prompt.length > 1800) {
      setMode("Please shorten the strategy or start a new draft.");
      return;
    }
    const local = reply ? text.trim().replace(/[.;]$/, "") + ". " + answer.trim() : text;
    const turnInput = reply ? answer.trim() : text.trim();

    let updatedConv = conv;
    if (turnInput) {
      updatedConv = applyConversationTurn(conv, turnInput);
      setConvHistory((h) => [...h, conv]);
      setConv(updatedConv);
      onSyncState?.(updatedConv);
    }

    // If canonical Spec V2 rules are complete and user asked local check, present Spec V2 directly without throwing clarification errors!
    const nextV2 = toSpecV2(updatedConv);
    if (!remote && nextV2) {
      setDraft(null);
      setMode("Canonical Spec V2 validated locally (no LLM call). Ready to run.");
      return;
    }

    request.current?.abort();
    const mySeq = ++seqRef.current;
    const c = new AbortController();
    request.current = c;
    setBusy(true);
    setMode("");
    setDraft(null);
    const timer = setTimeout(() => c.abort(), 25000);
    const isStale = () => seqRef.current !== mySeq || request.current !== c || c.signal.aborted;
    try {
      if (remote) {
        const { supabase } = await import("../../lib/supabase");
        if (isStale()) return;
        const token = (await supabase.auth.getSession()).data.session?.access_token;
        if (isStale()) return;
        if (!token) throw Error("Sign in for AI. Local rule checking is available below.");
        const res = await fetch("/api/ai/strategy-draft", {
          method: "POST",
          credentials: "omit",
          redirect: "error",
          cache: "no-store",
          signal: c.signal,
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
          body: JSON.stringify({ prompt }),
        });
        if (isStale()) return;
        if (res.status === 429) {
          const retryAfter = res.headers.get("retry-after");
          const waitHint = retryAfter && /^\d+$/.test(retryAfter.trim()) ? ` Retry after ${retryAfter.trim()}s.` : "";
          throw Error(`AI rate limit reached.${waitHint} Try Check rules locally.`);
        }
        if (!res.ok) throw Error("AI unavailable. Try Check rules locally.");
        const result = decodeModel(await res.text(), prompt);
        if (isStale()) return;
        if ("rules" in result) {
          const synced = applyConversationTurn(updatedConv, result.rules);
          setConv(synced);
          onSyncState?.(synced);
          setDraft(parseRules(result.rules));
        } else {
          setDraft(result);
        }
        setMode("AI-assisted draft (MODEL_ASSISTED) · verify every rule before simulating");
      } else {
        if (isStale()) return;
        setDraft(parseRules(local));
        setMode("Deterministic local validation (no LLM call)");
        setText(local);
      }
      if (!isStale()) {
        setThread(prompt);
        setAnswer("");
      }
    } catch (e) {
      if (seqRef.current === mySeq && request.current === c) {
        setMode(
          c.signal.aborted
            ? "AI timed out. Check rules locally."
            : e instanceof Error && (e.message.startsWith("Sign in") || e.message.startsWith("AI rate limit"))
              ? e.message
              : "AI unavailable or invalid reply. Check rules locally."
        );
      }
    } finally {
      clearTimeout(timer);
      if (seqRef.current === mySeq && request.current === c) setBusy(false);
    }
  }

  const field = "w-full rounded-xl border border-slate-500/40 bg-transparent p-3 text-sm";
  const button = "min-h-11 rounded-xl border border-slate-500/50 px-4 text-sm font-semibold disabled:opacity-50 cursor-pointer";
  const confirmedChips = [
    conv.instrument ? `Instrument: ${conv.instrument}` : null,
    conv.timeframe ? `TF: ${conv.timeframe}` : null,
    conv.fastMa && conv.slowMa
      ? `${conv.fastMa.kind.toUpperCase()} ${conv.fastMa.period} / ${conv.slowMa.kind.toUpperCase()} ${conv.slowMa.period}`
      : null,
    conv.exitOnOppositeCross ? "Exit: opposite cross" : null,
    conv.sessionFilter ? `Session: ${conv.sessionFilter}` : null,
    conv.stopLossPct !== null ? `SL: ${conv.stopLossPct}%` : null,
    conv.takeProfitPct !== null ? `TP: ${conv.takeProfitPct}%` : null,
    conv.trailingStopPct !== null ? `Trail: ${conv.trailingStopPct}%` : null,
    conv.riskPct !== null ? `Risk: ${conv.riskPct}%` : null,
    conv.excludeHighImpactNews ? "News filter: ON" : null,
  ].filter(Boolean) as string[];

  return (
    <section aria-label="IFX AI" className="space-y-3 rounded-2xl border border-[#D4AF37]/40 bg-[#0B101B] p-4 [[data-theme=pearl]_&]:bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">IFX AI · Strategy builder</h2>
        <div className="flex items-center gap-3">
          {convHistory.length > 0 && (
            <button type="button" className="text-xs underline cursor-pointer" onClick={undoTurn}>
              Undo revision
            </button>
          )}
          <button type="button" className="text-sm underline cursor-pointer" onClick={() => edit(example)}>
            Use example
          </button>
        </div>
      </div>

      {confirmedChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" aria-label="Confirmed strategy fields">
          {confirmedChips.map((chip) => (
            <span
              key={chip}
              className="rounded-md border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-2 py-0.5 font-mono text-[11px]"
            >
              {chip}
            </span>
          ))}
          {conv.lastChangeSummary && <span className="text-[11px] opacity-75">· {conv.lastChangeSummary}</span>}
        </div>
      )}

      <textarea
        aria-label="Your strategy in English"
        maxLength={1500}
        placeholder={example}
        rows={3}
        className={field}
        value={text}
        onChange={(e) => edit(e.target.value)}
      />

      {specV2 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            applyRevision(revisionInput);
          }}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <input
            aria-label="Single-field revision"
            type="text"
            value={revisionInput}
            onChange={(e) => setRevisionInput(e.target.value)}
            placeholder='Revise one field, e.g. "Change only the fast EMA to 12"'
            className="min-h-10 flex-1 rounded-xl border border-slate-500/40 bg-transparent px-3 text-xs"
          />
          <button type="submit" disabled={!revisionInput.trim()} className={button}>
            Apply revision
          </button>
        </form>
      )}

      <p className="text-xs leading-5">
        Choose the market and interval above or specify them in text. Ask AI sends only your rule conversation to configured model providers after sign-in. Omit private details.
      </p>

      {draft && "question" in draft && !specV2 && (
        <div className="space-y-2">
          <p role="status">{draft.question}</p>
          <input
            className={field}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            maxLength={400}
            aria-label="Clarification"
            placeholder="Exit when RSI 14 crosses above 70"
          />
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy || !text.trim()}
          className={button + " bg-[#D4AF37] text-black"}
          onClick={() => void build(true)}
        >
          {busy ? "Preparing…" : answer ? "Send answer to AI" : "Ask IFX AI"}
        </button>
        <button
          type="button"
          disabled={busy || !text.trim()}
          className={button}
          onClick={() => void build(false)}
        >
          Check rules locally
        </button>
      </div>

      <p role="status" className="text-xs">
        {mode}
      </p>

      {specV2 && onRunSpecV2 && (
        <div className="space-y-2 rounded-xl border border-emerald-500/35 bg-emerald-500/[0.06] p-3 text-sm [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50">
          <p>
            <strong>Spec V2 Ready:</strong> {specV2.name}
            {specV2.exitOnOppositeCross ? " · Exit on the opposite cross" : ""}
            {specV2.stopLossPct ? ` · SL ${specV2.stopLossPct}%` : ""}
            {specV2.takeProfitPct ? ` · TP ${specV2.takeProfitPct}%` : ""}
            {specV2.trailingStopPct ? ` · Trail ${specV2.trailingStopPct}%` : ""}
            {specV2.sessionFilterUtc
              ? ` · Session ${specV2.sessionFilterUtc.startHour}:00–${specV2.sessionFilterUtc.endHour}:00 UTC`
              : ""}
          </p>
          <p className="text-xs opacity-85">Long only · next open · conservative SL-before-TP · {summary}</p>
          {historyProblem && <p role="status" className="text-xs">{historyProblem}</p>}
          <button
            type="button"
            disabled={!ready || Boolean(historyProblem)}
            className={button + " bg-emerald-500 text-black border-emerald-400"}
            onClick={() => onRunSpecV2(specV2, conv)}
          >
            {ready ? "Confirm & run Spec V2 backtest"
                : "Load historical bars first"}
          </button>
        </div>
      )}

      {draft && "spec" in draft && !specV2 && (
        <div className="space-y-2 rounded-xl border border-slate-500/30 p-3 text-sm">
          <p>
            <strong>Buy</strong> · {describe(draft.spec.entryRules, draft.spec.entryLogic)}
          </p>
          <p>
            <strong>Exit</strong> · {describe(draft.spec.exitRules, draft.spec.exitLogic)}
          </p>
          <p>Long only · next open · {summary}. Running resets paper orders.</p>
          {historyProblem && <p role="status" className="text-xs">{historyProblem}</p>}
          <button
            type="button"
            disabled={!ready || Boolean(historyProblem)}
            className={button}
            onClick={() => onRun(draft.spec, conv)}
          >
            {ready ? "Confirm & backtest"
                : "Load historical bars first"}
          </button>
        </div>
      )}
    </section>
  );
}
