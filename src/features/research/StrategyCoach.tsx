import React, { useEffect, useRef, useState } from "react";
import { decodeModel, describe, example, parseRules, type Draft } from "../../../shared/contracts/research/strategyDraft";
import {
  applyConversationTurn,
  createInitialConversationState,
  type ConversationalStrategyState,
} from "../../../shared/contracts/research/conversationState";
import type { VisualStrategySpec } from "../../lib/research/strategyBuilder";
import { STUDIO_HANDOFF_KEY } from "../../components/home/LiveStrategyComposer";

export function StrategyCoach({onRun,ready,summary}:{onRun:(draft:VisualStrategySpec)=>void;ready:boolean;summary:string}){
  const [text,setText]=useState("");
  const [answer,setAnswer]=useState("");
  const [draft,setDraft]=useState<Draft|null>(null);
  const [mode,setMode]=useState("");
  const [busy,setBusy]=useState(false);
  const [thread,setThread]=useState("");
  const [conv,setConv]=useState<ConversationalStrategyState>(()=>createInitialConversationState());
  const [convHistory,setConvHistory]=useState<ConversationalStrategyState[]>([]);
  const request=useRef<AbortController|null>(null);
  const seqRef=useRef(0);
  useEffect(()=>()=>{request.current?.abort();request.current=null;},[]);

  // Consume opaque short-lived sessionStorage handoff from Home LiveStrategyComposer (never from URL)
  useEffect(()=>{
    try{
      const raw=window.sessionStorage.getItem(STUDIO_HANDOFF_KEY);
      if(!raw)return;
      window.sessionStorage.removeItem(STUDIO_HANDOFF_KEY);
      const parsed=JSON.parse(raw) as { createdAt?: number; userMessages?: unknown };
      if(!parsed||typeof parsed.createdAt!=="number"||Date.now()-parsed.createdAt>15*60*1000)return;
      const msgs=Array.isArray(parsed.userMessages)?parsed.userMessages.filter((m):m is string=>typeof m==="string"&&m.trim().length>0):[];
      if(msgs.length===0)return;
      let nextState=createInitialConversationState();
      for(const m of msgs) nextState=applyConversationTurn(nextState,m);
      setConv(nextState);
      setText(msgs.join(". ").slice(0,1500));
      setMode("Draft carried over from homepage composer — review rules before simulating.");
    }catch{
      // ignore corrupted handoff
    }
  },[]);

  function edit(value:string){
    seqRef.current+=1;
    request.current?.abort();request.current=null;setBusy(false);setText(value);setThread("");setAnswer("");setDraft(null);setMode("");
  }
  function undoTurn(){
    setConvHistory((h)=>{
      if(h.length===0)return h;
      const prev=h[h.length-1];
      setConv(prev);
      setMode(`Reverted last revision (${prev.revisionCount} turn(s) remaining).`);
      return h.slice(0,-1);
    });
  }
  async function build(remote:boolean){
    const reply=draft&&"question" in draft&&answer.trim();
    const prompt=reply&&draft&&"question" in draft? (thread||text)+"\nQuestion: "+draft.question+"\nAnswer: "+answer.trim():text;
    if(prompt.length>1800){setMode("Please shorten the strategy or start a new draft.");return}
    const local=reply?text.trim().replace(/[.;]$/,"")+". "+answer.trim():text;
    const turnInput=reply?answer.trim():text.trim();
    if(turnInput){
      setConvHistory((h)=>[...h,conv]);
      setConv((prev)=>applyConversationTurn(prev,turnInput));
    }
    // Always abort any prior in-flight request before starting a new one (prevents stale overwrites)
    request.current?.abort();
    const mySeq=++seqRef.current;
    const c=new AbortController();
    request.current=c;
    setBusy(true);setMode("");setDraft(null);
    const timer=setTimeout(()=>c.abort(),25000);
    const isStale=()=>seqRef.current!==mySeq||request.current!==c||c.signal.aborted;
    try{
      if(remote){
        const {supabase}=await import("../../lib/supabase");
        if(isStale())return;
        const token=(await supabase.auth.getSession()).data.session?.access_token;
        if(isStale())return;
        if(!token)throw Error("Sign in for AI. Local rule checking is available below.");
        const res=await fetch("/api/ai/strategy-draft",{method:"POST",credentials:"omit",redirect:"error",cache:"no-store",signal:c.signal,headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({prompt})});
        if(isStale())return;
        if(!res.ok)throw Error("AI unavailable. Try Check rules locally.");
        const result=decodeModel(await res.text(), prompt);
        if(isStale())return;
        setDraft("question" in result?result:parseRules(result.rules));
        setMode("AI-assisted draft (MODEL_ASSISTED) · verify every rule before simulating");
      }else{
        if(isStale())return;
        setDraft(parseRules(local));
        setMode("Deterministic local validation (no LLM call)");
        setText(local);
      }
      if(!isStale()){setThread(prompt);setAnswer("");}
    }catch(e){
      if(seqRef.current===mySeq&&request.current===c)setMode(c.signal.aborted?"AI timed out. Check rules locally.":(e instanceof Error&&e.message.startsWith("Sign in")?e.message:"AI unavailable or invalid reply. Check rules locally."));
    }finally{clearTimeout(timer);if(seqRef.current===mySeq&&request.current===c)setBusy(false)}
  }
  const field="w-full rounded-xl border border-slate-500/40 bg-transparent p-3 text-sm";
  const button="min-h-11 rounded-xl border border-slate-500/50 px-4 text-sm font-semibold disabled:opacity-50";
  const confirmedChips=[
    conv.instrument?`Instrument: ${conv.instrument}`:null,
    conv.timeframe?`TF: ${conv.timeframe}`:null,
    conv.sessionFilter?`Session: ${conv.sessionFilter}`:null,
    conv.stopLossPct!==null?`SL: ${conv.stopLossPct}%`:null,
    conv.takeProfitPct!==null?`TP: ${conv.takeProfitPct}%`:null,
    conv.riskPct!==null?`Risk: ${conv.riskPct}%`:null,
    conv.excludeHighImpactNews?"News filter: ON":null,
  ].filter(Boolean) as string[];
  return <section aria-label="IFX AI" className="space-y-3 rounded-2xl border border-[#D4AF37]/40 bg-[#0B101B] p-4 [[data-theme=pearl]_&]:bg-white">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold">IFX AI · Strategy builder</h2>
    <div className="flex items-center gap-3">
      {convHistory.length>0&&<button type="button" className="text-xs underline" onClick={undoTurn}>Undo revision</button>}
      <button type="button" className="text-sm underline" onClick={()=>edit(example)}>Use example</button>
    </div></div>
    {confirmedChips.length>0&&<div className="flex flex-wrap gap-1.5" aria-label="Confirmed strategy fields">
      {confirmedChips.map((chip)=><span key={chip} className="rounded-md border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2 py-0.5 font-mono text-[11px]">{chip}</span>)}
      {conv.lastChangeSummary&&<span className="text-[11px] opacity-75">· {conv.lastChangeSummary}</span>}
    </div>}
    <textarea aria-label="Your strategy in English" maxLength={1500} placeholder={example} rows={3} className={field} value={text} onChange={e=>edit(e.target.value)}/>
    <p className="text-xs leading-5">Choose the market and interval above. Use close, EMA, SMA or RSI. Ask AI sends only your rule conversation to configured model providers after sign-in. Omit private details.</p>
    {draft&&"question" in draft&&<div className="space-y-2"><p role="status">{draft.question}</p><input className={field} value={answer} onChange={e=>setAnswer(e.target.value)} maxLength={400} aria-label="Clarification" placeholder="Exit when RSI 14 crosses above 70"/></div>}
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy||!text.trim()} className={button+" bg-[#D4AF37] text-black"} onClick={()=>void build(true)}>{busy?"Preparing…":answer?"Send answer to AI":"Ask IFX AI"}</button>
      <button type="button" disabled={busy||!text.trim()} className={button} onClick={()=>void build(false)}>Check rules locally</button>
    </div>
    <p role="status" className="text-xs">{mode}</p>
    {draft&&"spec" in draft&&<div className="space-y-2 rounded-xl border border-slate-500/30 p-3 text-sm">
      <p><strong>Buy</strong> · {describe(draft.spec.entryRules,draft.spec.entryLogic)}</p>
      <p><strong>Exit</strong> · {describe(draft.spec.exitRules,draft.spec.exitLogic)}</p>
      <p>Long only · next open · {summary}. Running resets paper orders.</p>
      <button type="button" disabled={!ready} className={button} onClick={()=>onRun(draft.spec)}>{ready?"Confirm & backtest":"Load historical bars first"}</button>
    </div>}
  </section>
}
