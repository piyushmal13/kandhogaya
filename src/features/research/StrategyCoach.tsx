import React, {useEffect,useRef,useState} from "react";
import { describe, example, type Draft } from "../../../shared/contracts/research/strategyDraft";
import type {VisualStrategySpec} from "../../lib/research/strategyBuilder";
import {askModel,prepare,review,type readHandoff} from "../../lib/research/studioDraft";

export function StrategyCoach({onRun,ready,summary,handoff,market,timeframe,selectHistory,verified}:{
  onRun:(draft:VisualStrategySpec)=>void; ready:boolean; summary:string;
  handoff?:ReturnType<typeof readHandoff>; market:string; timeframe:string;
  selectHistory:(s:string,t:"1h"|"4h"|"15m"|"1d")=>void; verified:boolean;
}){
  const [text,setText]=useState(handoff?.text??"");
  const [answer,setAnswer]=useState("");
  const [draft,setDraft]=useState<Draft|null>(()=>handoff?.model ? review(handoff.text,handoff.model):null);
  const [mode,setMode]=useState(handoff?.model?"AI-assisted draft · review every rule":handoff?"Draft carried over from homepage composer — review rules before simulating.":"");
  const [busy,setBusy]=useState(false);
  const [convHistory,setConvHistory]=useState<string[]>([]);
  const request=useRef<AbortController|null>(null);
  useEffect(()=>()=>{request.current?.abort();request.current=null},[]);
  const plan=prepare(text);
  const conv=plan.state;
  const mismatch=!!plan.error || !!((plan.market||plan.timeframe) &&
    (!verified || (plan.market && plan.market!==market) || (plan.timeframe && plan.timeframe!==timeframe)));
  function edit(value:string){
    request.current?.abort();request.current=null;setBusy(false);setText(value);setAnswer("");setDraft(null);setMode("");
  }
  function undoTurn(){
    edit(convHistory[convHistory.length-1]);
    setConvHistory(h=>h.slice(0,-1));
  }
  async function build(remote:boolean){
    const value=answer.trim()?text.trim()+"\n"+answer.trim():text.trim();
    if(value.length>1800){setMode("Shorten your rules to 1800 characters.");return}
    if(answer.trim())setConvHistory(h=>[...h,text]);
    edit(value);
    const p=prepare(value);
    if(p.error){setMode(p.error);return}
    const s=p.market??market;
    const t=p.timeframe??timeframe;
    if(s!==market||t!==timeframe||((p.market||p.timeframe)&&!verified))selectHistory(s,t as "1h"|"4h"|"15m"|"1d");
    if(!remote){setDraft(review(value));setMode("Deterministic local validation (no LLM call)");return}
    const c=new AbortController();
    request.current=c;setBusy(true);
    const timer=setTimeout(()=>c.abort(),25000);
    try{
      const model=await askModel(value,c.signal);
      if(request.current!==c||c.signal.aborted)return;
      setDraft(review(value,model));
      setMode("AI-assisted draft (MODEL_ASSISTED) · verify every rule before simulating");
    }catch(e){
      if(request.current===c)setMode(c.signal.aborted?"AI timed out. Check rules locally.":e instanceof Error&&/^(Sign in|AI usage)/.test(e.message)?e.message:"AI unavailable or invalid reply. Check rules locally.");
    }finally{clearTimeout(timer);if(request.current===c){request.current=null;setBusy(false)}}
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
    <textarea aria-label="Your strategy in English" maxLength={1800} placeholder={example} rows={3} className={field} value={text} onChange={e=>edit(e.target.value)}/>
    <p className="text-xs leading-5">Choose the market and interval above. Use close, EMA, SMA or RSI and an optional price stop. Ask AI sends only your rule conversation to configured model providers after sign-in. Omit private details.</p>
    {draft&&"question" in draft&&<div className="space-y-2"><p role="status">{draft.question}</p><input className={field} value={answer} onChange={e=>setAnswer(e.target.value)} maxLength={400} aria-label="Clarification" placeholder="Exit when RSI 14 crosses above 70"/></div>}
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy||!text.trim()} className={button+" bg-[#D4AF37] text-black"} onClick={()=>void build(true)}>{busy?"Preparing…":answer?"Send answer to AI":"Ask IFX AI"}</button>
      <button type="button" disabled={busy||!text.trim()} className={button} onClick={()=>void build(false)}>Check rules locally</button>
    </div>
    <p role="status" className="text-xs">{mode}</p>
    {draft&&"spec" in draft&&<div className="space-y-2 rounded-xl border border-slate-500/30 p-3 text-sm">
      <p><strong>Buy</strong> · {describe(draft.spec.entryRules,draft.spec.entryLogic)}</p>
      <p><strong>Exit</strong> · {describe(draft.spec.exitRules,draft.spec.exitLogic)}</p>
      {draft.spec.stopLossPct!==undefined&&<p>Price stop · {draft.spec.stopLossPct}% from entry, active on entry bar. Gaps fill at open.</p>}
      {mismatch&&<p role="alert">Match market and interval to this draft before running.</p>}
      <p>Long only · full equity · next open · {summary}. Running resets paper orders.</p>
      <button type="button" disabled={!ready||mismatch} className={button} onClick={()=>onRun({...draft.spec,...(verified?{market,timeframe}:{})})}>{ready&&!mismatch?"Confirm & backtest":"Load historical bars first"}</button>
    </div>}
  </section>
}
