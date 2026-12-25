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
  onRun: (draft: VisualStrategySpec) => void;
  onRunSpecV2?: (spec: StrategySpecV2, state: ConversationalStrategyState) => void;
  onSyncState?: (state: ConversationalStrategyState) => void;
  initialHandoff?: StudioHandoffPayload | null;
  ready: boolean;
  datasetMismatch?: boolean;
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
  if (handoff.exitOnOppositeCross) next.exitOnOppositeCross = true;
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
  datasetMismatch = false,
  summary,
}: StrategyCoachProps) {
  const [text, setText] = useState(() => initialHandoff?.userMessages.join(". ").slice(0, 1500) ?? "");
  const [provider,setProvider] = useState("");
  const [models,setModels] = useState<Array<{id:string;label:string}>>([]);
  const [availability,setAvailability] = useState("Checking IFX connections…");
  useEffect(()=>{
    const c=new AbortController();
    let cleanup=()=>{};
    let seq=0;
    async function refresh(token?:string){
      const current=++seq;
      if(c.signal.aborted)return;
      setModels([]);setProvider("");
      if(!token){setAvailability("Sign in to check IFX model connections.");return;}
      try{
        const res=await fetch("/api/ai/strategy-draft",{method:"POST",cache:"no-store",redirect:"error",credentials:"omit",signal:c.signal,
          headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({action:"providers"})});
        const body=res.ok?await res.json():null;
        if(!Array.isArray(body?.providers))throw Error();
        if(c.signal.aborted||current!==seq)return;
        setModels(body.providers);
        setProvider(body.providers[0]?.id??"");
        setAvailability(body.providers.length?"":"No IFX model is configured for this workspace.");
      }catch{if(!c.signal.aborted&&current===seq)setAvailability("Unable to check model connections.");}
    }
    import("../../lib/supabase").then(({supabase})=>{
      if(c.signal.aborted)return;
      const sub=supabase.auth.onAuthStateChange((_event,session)=>{void refresh(session?.access_token)});
      cleanup=()=>sub.data.subscription.unsubscribe();
    }).catch(()=>{if(!c.signal.aborted)setAvailability("Sign in to check IFX model connections.")});
    return ()=>{c.abort();cleanup()};
  },[]);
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
    const next = applyConversationTurn(conv, rev);
    setConvHistory((h) => [...h, conv]);
    setConv(next);
    setRevisionInput("");
    setDraft(null);
    setMode(`Updated (${next.lastChangeSummary}) — review confirmed fields before re-running.`);
    onSyncState?.(next);
  }

  function undoTurn() {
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
          body: JSON.stringify({ prompt, ...(provider ? {provider} : {}) }),
        });
        if (isStale()) return;
        if (res.status === 429) throw Error("Request limit reached. Check rules locally or try again later.");
        if (res.status === 401) throw Error("Sign in again to use IFX AI.");
        if (!res.ok) throw Error(provider ? "Selected provider unavailable. Check rules locally." : "AI unavailable. Try Check rules locally.");
        const raw = await res.text();
        const result = decodeModel(raw, prompt);
        if (isStale()) return;
        if ("rules" in result) {
          const synced = applyConversationTurn(updatedConv, result.rules);
          setConv(synced);
          onSyncState?.(synced);
          setDraft(parseRules(result.rules));
        } else {
          setDraft(result);
        }
        setMode("AI-assisted draft (MODEL_ASSISTED) · " + (JSON.parse(raw).provider || "IFX AI") + " · verify every rule before simulating");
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
            : e instanceof Error && e.message.startsWith("Sign in")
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

      {models.length ? <label className="flex flex-wrap items-center gap-3 text-sm">IFX connection
        <select value={provider} disabled={busy} onChange={e=>setProvider(e.target.value)} className={button + " bg-transparent"}>
          {models.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
      </label> : <p className="text-sm">{availability} You can check rules locally without sending them to a model.</p>}
      <details className="text-sm">
        <summary className="cursor-pointer py-2">Use your own ChatGPT or Claude chat</summary>
        <p>Copy the prompt into your chat. Paste the resulting rules above, then select Check rules locally. Your account stays separate.</p>
        <button type="button" className={button} disabled={!text.trim()} onClick={async()=>{
          try {
            await navigator.clipboard.writeText("Rewrite these historical simulation rules in plain English. Use Buy when … . Exit when … . Supported conditions are close, SMA, EMA and RSI with explicit periods and thresholds or crosses. If unsupported, explain instead of dropping constraints. Preserve all conditions.\n"+text);
            setMode("Prompt copied. Paste it into your preferred chat.");
          } catch { setMode("Clipboard unavailable. Select and copy your rules manually."); }
        }}>Copy strategy prompt</button>
      </details>
      <p className="text-xs leading-5">
        Choose the market and interval above or specify them in text. IFX AI sends your rules to the selected provider using the IFX account. Google sign-in does not connect a personal AI plan.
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
          disabled={busy || !text.trim() || !provider}
          hidden={!provider}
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
            {specV2.stopLossPct ? ` · SL ${specV2.stopLossPct}%` : ""}
            {specV2.takeProfitPct ? ` · TP ${specV2.takeProfitPct}%` : ""}
            {specV2.trailingStopPct ? ` · Trail ${specV2.trailingStopPct}%` : ""}
            {specV2.sessionFilterUtc
              ? ` · Session ${specV2.sessionFilterUtc.startHour}:00–${specV2.sessionFilterUtc.endHour}:00 UTC`
              : ""}
          </p>
          <p className="text-xs opacity-85">Long only · next open · conservative SL-before-TP · {summary}</p>
          {datasetMismatch && (
            <p role="alert" className="text-xs font-semibold text-rose-300 [[data-theme=pearl]_&]:text-rose-700">
              Loaded history does not match strategy instrument/timeframe. Load matching history before running.
            </p>
          )}
          <button
            type="button"
            disabled={!ready || datasetMismatch}
            className={button + " bg-emerald-500 text-black border-emerald-400"}
            onClick={() => onRunSpecV2(specV2, conv)}
          >
            {datasetMismatch
              ? "Load matching history first"
              : ready
                ? "Confirm & run Spec V2 backtest"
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
          <button
            type="button"
            disabled={!ready || datasetMismatch}
            className={button}
            onClick={() => onRun(draft.spec)}
          >
            {datasetMismatch
              ? "Load matching history first"
              : ready
                ? "Confirm & backtest"
                : "Load historical bars first"}
          </button>
        </div>
      )}
    </section>
  );
}
