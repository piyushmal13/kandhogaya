// Both the provider response and offline shorthand pass through the same finite grammar.
import type { BuilderOperand, BuilderRule, VisualStrategySpec } from "../../../src/lib/research/strategyBuilder";

export type Draft = { question: string } | { spec: VisualStrategySpec };
export const example = "Buy when EMA 9 crosses above EMA 21 and RSI 14 is below 65. Exit when EMA 9 crosses below EMA 21.";
function operand(raw:string): BuilderOperand {
  if(raw==="close") return {kind:"close", period:2};
  const m=/^(sma|ema|rsi)\s*(\d{1,3})$/.exec(raw);
  if(!m || +m[2]<2 || +m[2]>200) throw Error("Use close, SMA, EMA or RSI with a period of 2–200.");
  return {kind:m[1] as BuilderOperand["kind"],period:+m[2]};
}
function side(text:string,prefix:string) {
  if(/\band\b/.test(text)&&/\bor\b/.test(text)) throw Error("Use only AND or only OR within each group.");
  const parts=text.split(/\s+(?:and|or)\s+/);
  if(parts.length>6) throw Error("Use at most six conditions per side.");
  const rules=parts.map((part,i):BuilderRule=>{
    const m=/^(.+?)\s+(?:is\s+)?(crosses above|crosses below|above|below|>|<)\s+(.+)$/.exec(part.trim());
    if(!m)throw Error("Which indicator, comparison and level should be used? Example: RSI 14 below 30.");
    const left=operand(m[1]), comparator=({"crosses above":"crosses_above","crosses below":"crosses_below","above":"gt","below":"lt",">":"gt","<":"lt"} as const)[m[2] as "above"];
    const base={id:prefix+i,left,comparator};
    if(/^\d{1,9}(?:\.\d{1,8})?$/.test(m[3])){
      if(left.kind==="rsi" && +m[3]>100)throw Error("Which RSI level from 0 to 100 should be used?");
      return {...base,rightMode:"threshold",threshold:+m[3]};
    }
    const rightOperand=operand(m[3]);
    if((left.kind==="rsi")!==(rightOperand.kind==="rsi"))throw Error("Compare RSI to another RSI or a level from 0 to 100.");
    return {...base,rightMode:"operand",rightOperand};
  });
  return {rules,logic:/\bor\b/.test(text)?"OR" as const:"AND" as const};
}
export function detectUnsupportedConstraints(raw: string): string[] {
  const s = raw.toLowerCase();
  const found: string[] = [];
  if (/\batr\b/.test(s)) found.push("ATR indicator / ATR stop-loss");
  if (/\bstop[\s-]?loss\b|\bsl\b|\btake[\s-]?profit\b|\btp\b|\btrailing\b/.test(s)) found.push("stop-loss / take-profit / trailing orders");
  if (/\brisk\s+\d+(?:\.\d+)?\s*%|\bposition\s+siz|\blot\s+siz/.test(s)) found.push("percentage risk / position sizing");
  if (/\b(?:short|go short|sell short)\b/.test(s)) found.push("short entries");
  if (/\brsi\b(?!\s*(?:\(\s*\d{1,3}\s*\)|\d{1,3})\b)/.test(s)) found.push("RSI period (specify e.g. RSI 14)");
  return found;
}
export function parseRules(raw:string):Draft {
  if(!raw.trim()||raw.length>1800)return {question:"Describe the entry and exit in 1–1800 characters."};
  const unsupported=detectUnsupportedConstraints(raw);
  if(unsupported.length>0){
    return {question:"The current rule engine does not yet support or needs clarification for: "+unsupported.join(", ")+". Remove or specify supported close, SMA, EMA, or RSI (2–200) long entry and exit rules before running."};
  }
  const s=raw.toLowerCase().replace(/\b(ema|sma|rsi)\s*\((\d+)\)/g,"$1 $2").replace(/\s+/g," ").trim().replace(/[.;]$/,"");
  const pieces=s.split(/[.,;]?\s+(?:and )?(?:exit|sell)(?: when| if)?\s+/);
  if(pieces.length<2)return {question:"When should the position close? Add an exit rule, for example: Exit when RSI 14 crosses above 70."};
  if(pieces.length>2)return {question:"Multiple exit clauses detected. Combine them into a single Exit when ... group using only AND or only OR."};
  try{
    const entry=side(pieces[0].replace(/^(?:buy|enter|go long)(?: when| if)?\s+/,""),"e");
    const exit=side(pieces[1],"x");
    return {spec:{id:"ifx_custom",name:"IFX custom rules",version:"1.0.0",entryRules:entry.rules,entryLogic:entry.logic,exitRules:exit.rules,exitLogic:exit.logic}};
  }catch(error){return {question:(error as Error).message};}
}
export function describe(rules:readonly BuilderRule[],logic:string){
  const fmt=(a:BuilderOperand)=>a.kind==="close"?"Close":a.kind.toUpperCase()+" "+a.period;
  return rules.map(r=>fmt(r.left)+" "+({gt:">",lt:"<",crosses_above:"crosses above",crosses_below:"crosses below"})[r.comparator]+" "+(r.rightMode==="threshold"?r.threshold:fmt(r.rightOperand!))).join(" "+logic+" ");
}
export function decodeModel(text:string, originalPrompt?:string):{question:string}|{rules:string}{
  const x=JSON.parse(text.trim().replace(/^```(?:json)?\s*/i,"").replace(/```$/,""));
  if(!x||typeof x!=="object")throw Error("Invalid draft");
  const keys=Object.keys(x).filter(k=>k!=="provider"&&k!=="mode");
  if(keys.length!==1)throw Error("Invalid draft");
  if(typeof x.question==="string" && x.question.trim() && x.question.length<=320)return {question:x.question};
  if(typeof x.rules==="string" && "spec" in parseRules(x.rules)){
    // Never allow an LLM to silently discard unsupported constraints from the user prompt
    if(originalPrompt){
      const missing=detectUnsupportedConstraints(originalPrompt);
      if(missing.length>0){
        return {question:"Cannot run incomplete strategy — your prompt included unsupported or incomplete constraints: "+missing.join(", ")+"."};
      }
    }
    return {rules:x.rules};
  }
  throw Error("Invalid draft");
}
