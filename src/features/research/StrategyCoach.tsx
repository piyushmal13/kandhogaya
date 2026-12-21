import React, { useEffect, useRef, useState } from "react";
import { decodeModel, describe, example, parseRules, type Draft } from "../../../shared/contracts/research/strategyDraft";
import type { VisualStrategySpec } from "../../lib/research/strategyBuilder";

export function StrategyCoach({onRun,ready,summary}:{onRun:(draft:VisualStrategySpec)=>void;ready:boolean;summary:string}){
  const [text,setText]=useState("");
  const [answer,setAnswer]=useState("");
  const [draft,setDraft]=useState<Draft|null>(null);
  const [mode,setMode]=useState("");
  const [busy,setBusy]=useState(false);
  const [thread,setThread]=useState("");
  const request=useRef<AbortController|null>(null);
  const seqRef=useRef(0);
  useEffect(()=>()=>{request.current?.abort();request.current=null;},[]);
  function edit(value:string){
    seqRef.current+=1;
    request.current?.abort();request.current=null;setBusy(false);setText(value);setThread("");setAnswer("");setDraft(null);setMode("");
  }
  async function build(remote:boolean){
    const reply=draft&&"question" in draft&&answer.trim();
    const prompt=reply&&draft&&"question" in draft? (thread||text)+"\nQuestion: "+draft.question+"\nAnswer: "+answer.trim():text;
    if(prompt.length>1800){setMode("Please shorten the strategy or start a new draft.");return}
    const local=reply?text.trim().replace(/[.;]$/,"")+". "+answer.trim():text;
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
  return <section aria-label="IFX AI" className="space-y-3 rounded-2xl border border-[#D4AF37]/40 bg-[#0B101B] p-4 [[data-theme=pearl]_&]:bg-white">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold">IFX AI · Strategy builder</h2>
    <button type="button" className="text-sm underline" onClick={()=>edit(example)}>Use example</button></div>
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
