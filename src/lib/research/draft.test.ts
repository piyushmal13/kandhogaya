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
it("names unsupported constraints explicitly and blocks silent LLM constraint drops",()=>{
 const atrPrompt="Buy when EMA 9 crosses above EMA 21 and RSI is below 65 with a stop loss of 1.5 ATR and risk 1% per trade.";
 const parsed=parseRules(atrPrompt);
 expect("question" in parsed).toBe(true);
 if("question" in parsed){
  expect(parsed.question).toMatch(/ATR/i);
  expect(parsed.question).toMatch(/stop-loss/i);
  expect(parsed.question).toMatch(/risk/i);
  expect(parsed.question).toMatch(/RSI period/i);
 }
 const decoded=decodeModel(JSON.stringify({rules:example}),atrPrompt);
 expect("question" in decoded).toBe(true);
});
it("validates 4h timeframe and Binance Spot source in validateHistory",()=>{
 const now=Date.parse("2026-12-21T12:00:00Z");
 const base=Math.floor(now/1000)-14400*20;
 const rows=Array.from({length:14},(_,i)=>({time:base+i*14400,open:90000,high:91000,low:89000,close:90500,volume:10}));
 const res=validateHistory({symbol:"BTCUSD",timeframe:"4h",source:"Binance Spot",candles:rows},"BTCUSD","4h",now);
 expect(res.bars).toHaveLength(14);
 expect(res.source).toBe("Binance Spot");
});

it("validates typed candles without creating an intermediate CSV", () => {
  const bars = candles.map(({ volume, ...bar }) => bar);
  const payload = { symbol: "EURUSD", timeframe: "1h", source: "Yahoo Finance", candles: bars };
  const now = (bars.at(-1)!.time + 3600) * 1000;
  const verified = validateHistory(payload, "EURUSD", "1h", now);
  expect(verified).not.toHaveProperty("csv");
  expect(verified.bars).toEqual(bars);
  expect(verified.label).toMatch(/100 closed candles · .* to .* UTC/);

  for (const [bad, message] of [
    [{ time: bars[0].time * 10 ** 10 }, /invalid timestamps/],
    [{ high: 2 }, /candle price range/],
    [{ volume: -1 }, /candle volume/],
    [{ time: bars[1].time }, /duplicate or out-of-order/],
  ] as const) {
    const invalid = [{ ...bars[0], ...bad }, ...bars.slice(1)];
    expect(() => validateHistory({ ...payload, candles: invalid }, "EURUSD", "1h", now)).toThrow(message);
  }
});
