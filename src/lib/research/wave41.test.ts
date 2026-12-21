import {describe,it,expect} from "vitest";
import {prepare,review} from "./studioDraft";
import {evaluateVisualStrategy} from "./strategyBuilder";
import {isolateGuestDrafts} from "../journal/guestQuarantine";

const idea="On GBPUSD hourly, go long when EMA 9 crosses above EMA 21. Use a 1.5% stop. Exit on the opposite cross.";
describe("Wave 4.1",()=>{
  it("preserves the reviewed price stop, market and inverse crossover",()=>{
    const p=prepare(idea);
    expect(p).toMatchObject({market:"GBPUSD",timeframe:"1h",stopLossPct:1.5});
    const d=review(idea,{rules:p.rules});
    expect(d).toEqual(review(idea));
    if(!("spec" in d))throw Error(d.question);
    expect(d.spec.exitRules[0].comparator).toBe("crosses_below");
    const bars=Array.from({length:28},(_,i)=>({time:1700000000+i*3600,open:i===24?98:100,high:103,low:i===24?97:99,close:i<22?100:102,volume:0}));
    const exec={initialCapital:10000,feeBps:0,slippageBps:0};
    expect(evaluateVisualStrategy(bars,d.spec,exec).trades[0]).toMatchObject({entryTime:bars[23].time,exitPrice:98,pnl:-200});
    bars[23].low=98;
    expect(evaluateVisualStrategy(bars,d.spec,exec).trades[0].exitPrice).toBe(98.5);
    expect(review(idea,{rules:p.rules.replace("9","12")})).toHaveProperty("question");
    for(const text of [idea+" London only",idea.replace("hourly","5m"),idea.replace("1.5","0"),idea+" Risk 2%"])expect(review(text)).toHaveProperty("question");
  });
  it("retains prior drafts across interrupted archives",()=>{
    const src="ifx_tradebook_local_trades_v1", dest="ifx_tradebook_quarantined_drafts_v1";
    const m=new Map([[dest,'{"rows":[1]}'],[src,"[2]"]]);
    let fail=true;
    const storage={getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v)},removeItem:(k:string)=>{if(fail)throw Error("blocked");m.delete(k)}} as unknown as Storage;
    expect(isolateGuestDrafts(storage)).toBe("retained");
    expect(m.get(src)).toBe("[2]");
    fail=false;
    expect(isolateGuestDrafts(storage)).toBe("archived");
    expect(JSON.parse(m.get(dest)!)).toMatchObject({count:2,rows:[1],batches:["[2]"]});
    m.set(src,"[3]");m.set(dest,"broken");
    expect(isolateGuestDrafts(storage)).toBe("retained");
    expect(m.get(src)).toBe("[3]");
  });
});
