import { parseResearchCsv } from "./csv";
export const pairs = ["EURUSD","GBPUSD","USDJPY","AUDUSD","USDCAD","USDCHF","NDX","XAUUSD"] as const;
export const periods = { "1d":86400, "4h":14400, "1h":3600, "15m":900 };
const VERIFIED_SOURCES = new Set(["Yahoo Finance", "Binance Spot", "Dukascopy BID · previous month"]);
export function validateHistory(data:any,symbol:string,tf:keyof typeof periods,now=Date.now()){
  if(data?.symbol!==symbol||data.timeframe!==tf||!(VERIFIED_SOURCES.has(data.source)||(symbol==="XAUUSD"&&data.source==="Yllvar XAUUSD archive"))||!Array.isArray(data.candles)||data.candles.length>500)throw Error("Unverified history");
  const rows=data.candles.filter((b:any)=>Number.isInteger(b?.time)&&(b.time+periods[tf])*1000<=now);
  if(rows.length<12)throw Error("Insufficient closed bars");
  const csv="time,open,high,low,close,volume\n"+rows.map((b:any)=>{
    const fields=[b.time,b.open,b.high,b.low,b.close,b.volume??0];
    if(!fields.every(Number.isFinite))throw Error("Invalid candle");
    return fields.join(",");
  }).join("\n");
  const bars=parseResearchCsv(csv);
  return {csv,bars,source:String(data.source),label:symbol+" · "+tf+" · "+data.source+" · "+bars.length+" closed bars · through "+new Date(bars[bars.length-1].time*1000).toISOString().slice(0,16).replace("T"," ")+" UTC"};
}
