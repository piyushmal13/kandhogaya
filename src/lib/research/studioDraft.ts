import { applyConversationTurn, createInitialConversationState } from "../../../shared/contracts/research/conversationState";
import { decodeModel, parseRules, type Draft } from "../../../shared/contracts/research/strategyDraft";
import { pairs, periods } from "./history";

export const STUDIO_HANDOFF_KEY = "ifx_studio_handoff_draft_v1";
export type ModelDraft = ReturnType<typeof decodeModel>;

export function readHandoff() {
  try {
    const raw = sessionStorage.getItem(STUDIO_HANDOFF_KEY);
    if (!raw) return;
    const {createdAt,userMessages,model} = JSON.parse(raw);
    if (!Number.isFinite(createdAt) || createdAt > Date.now() || Date.now()-createdAt > 900000 ||
        !Array.isArray(userMessages) || !userMessages.length ||
        !userMessages.every(m=>typeof m==="string" && m.trim())) return;
    const text = userMessages.join("\n");
    if (text.length > 1800) return;
    const plan = prepare(text);
    return {text, plan, model: model ? decodeModel(JSON.stringify(model), plan.rules) : undefined};
  } catch { return; }
}

// Keep market selection and risk outside the model's authority.
export function prepare(text:string) {
  const state = text.split("\n").reduce(applyConversationTurn,createInitialConversationState());
  const market = pairs.find(p=>p===state.instrument);
  const timeframe = (Object.keys(periods) as (keyof typeof periods)[]).find(t=>t===state.timeframe);
  const stops:number[] = [];
  let rules = text.toLowerCase()
    .replace(/\b(?:use\s+)?(?:a\s+)?(\d+(?:\.\d+)?)\s*%\s*(?:price\s+)?stop(?:[- ]loss)?\b|\b(?:use\s+)?(?:a\s+)?(?:stop(?:[- ]loss)?|sl)\s*(?:to|at|=|:)?\s*(\d+(?:\.\d+)?)\s*%/g,(_,a,b)=>{stops.push(Number(a??b));return " ";})
    .replace(/\b(\d{1,3})\s+(ema|sma|rsi)\b/g,"$2 $1")
    .replace(/\b(?:on\s+)?(?:eur\/?usd|gbp\/?usd|usd\/?jpy|aud\/?usd|usd\/?cad|usd\/?chf)\b/gi," ")
    .replace(/\b(?:on\s+)?(?:hourly|daily|1d|(?:1|4)[ -]?(?:h|hr|hours?)|15[ -]?(?:m|min|minutes?))\b/g," ")
    .replace(/^[\s,;.]+/,"").replace(/\s+/g," ").replace(/\s*[.;,](?!\d)(?:\s*[.;,](?!\d))*\s*/g,". ").trim();
  const cross = rules.match(/^(?:buy|enter long|go long) when ((?:ema|sma) \d+) crosses above ((?:ema|sma) \d+)(?:\. | and | )exit on (?:the )?opposite cross\.?$/);
  if(cross) rules = "Buy when "+cross[1]+" crosses above "+cross[2]+". Exit when "+cross[1]+" crosses below "+cross[2]+".";
  const error = state.instrument && !market ? "Choose a supported FX pair."
    : state.timeframe && !timeframe ? "Choose 15m, 1h, 4h or 1d."
    : stops.some(v=>v<=0||v>50) || stops.length>1 ? "Specify one price stop above 0% and up to 50%."
    : state.riskPct!==null || state.sessionFilter || state.takeProfitPct!==null || state.excludeHighImpactNews ||
      /%|\b(?:stop|sl|tp|target|risk|sizing|session|news|trailing|short|leverage|lots?|utc|hours?|minutes?|[a-z]{3}\/?(?:usd|jpy|cad|chf|gbp|eur)|\d+[mhd])\b/i.test(rules)
      ? "This run supports a percentage price stop and full-equity sizing. Remove unsupported markets, sizing, session, targets or filters before continuing."
    : undefined;
  return {market,timeframe,state,rules,error,stopLossPct:stops[0] as number|undefined};
}

export function review(text:string,model?:ModelDraft):Draft {
  const p=prepare(text);
  if(p.error)return {question:p.error};
  if(model && "question" in model)return model;
  const local=parseRules(p.rules);
  const draft=model ? parseRules(model.rules) : local;
  if("question" in draft)return draft;
  if(model && "spec" in local && JSON.stringify(local.spec)!==JSON.stringify(draft.spec))
    return {question:"AI changed the rule logic. Check locally or revise before running."};
  return {spec:{...draft.spec,market:p.market,timeframe:p.timeframe,stopLossPct:p.stopLossPct}};
}

export async function askModel(text:string,signal:AbortSignal):Promise<ModelDraft>{
  const p=prepare(text);
  if(p.error || !p.rules || text.length>1800)throw Error(p.error || "Enter rules in 1–1800 characters.");
  const {supabase}=await import("../supabase");
  const token=(await supabase.auth.getSession()).data.session?.access_token;
  if(!token)throw Error("Sign in for AI. Local rule checking remains available.");
  const res=await fetch("/api/ai/strategy-draft",{method:"POST",credentials:"omit",redirect:"error",cache:"no-store",signal,
    headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({prompt:p.rules})});
  if(!res.ok)throw Error(res.status===429?"AI usage limit reached. Try later.":"AI unavailable. Check locally.");
  const data=await res.json();
  if(data.mode!=="MODEL_ASSISTED")throw Error("No verified model reply.");
  return decodeModel(JSON.stringify(data),p.rules);
}
