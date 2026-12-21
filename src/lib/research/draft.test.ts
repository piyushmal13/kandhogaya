import {it,expect} from "vitest";
import { example,parseRules,decodeModel } from "../../../shared/contracts/research/strategyDraft";
import { validateHistory } from "./history";
import { evaluateVisualStrategy } from "./strategyBuilder";
const candles=Array.from({length:100},(_,i)=>({time:1000+i*3600,open:10,high:12,low:8,close:10+Math.sin(i/4),volume:100}));
it("translates custom rules into a deterministic executable spec",()=>{
 const d=parseRules(example);if(!("spec" in d))throw Error(d.question);
 expect(d.spec.entryRules).toHaveLength(2);
 const run=()=>evaluateVisualStrategy(candles,d.spec,{initialCapital:10000,feeBps:1,slippageBps:2});
 expect(run()).toEqual(run());
});
it("requests missing rules and rejects out-of-range and unmodelled conditions",()=>{
 for(const s of ["Buy when RSI 14 below 30","Buy when EMA 500 above close. Exit when close below 5","Buy when close above 3. Exit when close below 2 with 5% stop"])expect(parseRules(s)).toHaveProperty("question");
});
it("validates model output without accepting additional code",()=>{
 expect(decodeModel(JSON.stringify({rules:example}))).toEqual({rules:example});
 expect(()=>decodeModel('{"rules":"alert(1)"}')).toThrow();
 expect(()=>decodeModel(JSON.stringify({rules:example,code:"x"}))).toThrow();
});
it("excludes open candles and rejects a mismatched market or source",()=>{
 const d={candles,symbol:"EURUSD",timeframe:"1h",source:"Yahoo Finance"};
 expect(validateHistory(d,"EURUSD","1h",candles[99].time*1000).bars).toHaveLength(99);
 expect(()=>validateHistory(d,"GBPUSD","1h")).toThrow();
 expect(()=>validateHistory({...d,source:"sample"},"EURUSD","1h")).toThrow();
});