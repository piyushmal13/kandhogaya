import lzma from "lzma";
import type { OhlcvCandle, OhlcvTimeframe } from "./liveOhlcvService";

// Dukascopy hourly BID archives use zero-based months and integer thousandths for gold.
export function decodeGoldMonth(file: Buffer, month: Date, tf: OhlcvTimeframe) {
  const hours = (Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+1,1)-month.getTime())/3600000;
  const size = hours*24;
  if (tf === "15m" || file.length < 13 || file.length > 64000 ||
      file.readUInt32LE(1)>8388608 || file.readBigUInt64LE(5)!==BigInt(size)) throw Error("Invalid archive");
  const raw = Buffer.from(lzma.decompress(file));
  if (raw.length !== size) throw Error("Truncated archive");
  const width = tf === "1d" ? 86400 : tf === "4h" ? 14400 : 3600;
  const bars: OhlcvCandle[] = [];
  for (let i=0; i<size; i+=24) {
    const seconds=raw.readUInt32BE(i);
    if(seconds!==i/24*3600) throw Error("Invalid hour");
    const volume=raw.readFloatBE(i+20);
    if(volume===0) continue;
    const [open,close,low,high]=[4,8,12,16].map(n=>raw.readUInt32BE(i+n)/1000);
    if(!Number.isFinite(volume)||volume<0||low<=0||low>Math.min(open,close)||high<Math.max(open,close)) throw Error("Invalid bar");
    const time=month.getTime()/1000+Math.floor(seconds/width)*width;
    const last=bars.at(-1);
    if(last?.time===time) {
      last.high=Math.max(last.high,high);
      last.low=Math.min(last.low,low);
      last.close=close;
      last.volume+=volume;
    } else bars.push({time,open,close,low,high,volume});
  }
  return bars;
}

export async function goldHistory(tf: OhlcvTimeframe, limit: number) {
  // Enable only where public market-data display rights have been confirmed.
  if(process.env.IFX_DUKASCOPY_HISTORY !== "true" || tf==="15m") return null;
  const now=new Date();
  const month=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-1,1));
  const path=month.getUTCFullYear()+"/"+String(month.getUTCMonth()).padStart(2,"0");
  const res=await fetch("https://www.dukascopy.com/datafeed/XAUUSD/"+path+"/BID_candles_hour_1.bi5",
    {signal:AbortSignal.timeout(7000),redirect:"error"});
  if(!res.ok) return null;
  const candles=decodeGoldMonth(Buffer.from(await res.arrayBuffer()),month,tf).slice(-limit);
  return candles.length ? {candles,source:"Dukascopy BID · previous month",spot:null} : null;
}
