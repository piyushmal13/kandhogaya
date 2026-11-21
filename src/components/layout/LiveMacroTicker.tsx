import React, { useState, useEffect } from "react";
import { ShieldAlert, Zap, TrendingUp, TrendingDown, Radio } from "lucide-react";
import { Link } from "react-router-dom";

interface TickerPair {
  symbol: string;
  bid: string;
  ask: string;
  spread: string;
  change: string;
  isUp: boolean;
}

const INITIAL_PAIRS: TickerPair[] = [
  { symbol: "XAUUSD", bid: "2738.40", ask: "2738.52", spread: "0.12", change: "+1.24%", isUp: true },
  { symbol: "EURUSD", bid: "1.08420", ask: "1.08428", spread: "0.08", change: "+0.18%", isUp: true },
  { symbol: "GBPUSD", bid: "1.29815", ask: "1.29828", spread: "0.13", change: "-0.22%", isUp: false },
  { symbol: "USDJPY", bid: "154.620", ask: "154.632", spread: "0.12", change: "+0.45%", isUp: true },
  { symbol: "BTCUSD", bid: "91480.0", ask: "91492.0", spread: "12.0", change: "+3.85%", isUp: true }
];

export const LiveMacroTicker: React.FC = () => {
  const [pairs, setPairs] = useState<TickerPair[]>(INITIAL_PAIRS);
  const [countdown, setCountdown] = useState({ hours: 14, minutes: 22, seconds: 48 });

  // Real-time ticking simulation
  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev.seconds > 0) return { ...prev, seconds: prev.seconds - 1 };
        if (prev.minutes > 0) return { ...prev, minutes: 59, seconds: 59 };
        if (prev.hours > 0) return { hours: prev.hours - 1, minutes: 59, seconds: 59 };
        return { hours: 24, minutes: 0, seconds: 0 };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Micro jitter for live execution feeling
  useEffect(() => {
    const jitter = setInterval(() => {
      setPairs((current) =>
        current.map((p) => {
          if (Math.random() > 0.4) {
            const delta = (Math.random() - 0.48) * (p.symbol === "BTCUSD" ? 5 : 0.0004);
            const newBid = (parseFloat(p.bid) + delta).toFixed(p.symbol === "BTCUSD" ? 1 : p.symbol.includes("JPY") ? 3 : 5);
            const spreadVal = parseFloat(p.spread);
            const newAsk = (parseFloat(newBid) + (spreadVal * (p.symbol === "BTCUSD" ? 1 : 0.0001))).toFixed(p.symbol === "BTCUSD" ? 1 : p.symbol.includes("JPY") ? 3 : 5);
            return {
              ...p,
              bid: newBid,
              ask: newAsk,
              isUp: delta >= 0
            };
          }
          return p;
        })
      );
    }, 2500);
    return () => clearInterval(jitter);
  }, []);

  const format2 = (n: number) => n.toString().padStart(2, "0");

  return (
    <div className="fixed top-0 inset-x-0 z-50 h-9 bg-[#06080D]/95 border-b border-white/[0.08] backdrop-blur-md flex items-center justify-between px-3 sm:px-6 font-mono text-[10px] select-none">
      
      {/* Left: Telemetry Status */}
      <div className="flex items-center gap-2.5 shrink-0">
        <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#10B981]/10 text-[#10B981] font-black uppercase tracking-widest text-[8px] border border-[#10B981]/30">
          <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
          Network Status
        </span>
        <span className="hidden lg:inline text-white/40 text-[9px] uppercase tracking-wider">
          Edge Telemetry: <strong className="text-[#38BDF8]">Operational</strong>
        </span>
      </div>

      {/* Center: Live Spreads Strip */}
      <div className="hidden sm:flex items-center gap-5 overflow-hidden whitespace-nowrap">
        {pairs.map((p) => (
          <div key={p.symbol} className="flex items-center gap-1.5">
            <span className="text-[#F8FAFC] font-bold">{p.symbol}</span>
            <span className="text-white/40">{p.bid}</span>
            <span className="text-[8px] px-1 rounded bg-white/[0.04] text-[#D4AF37] border border-[#D4AF37]/20">
              {p.spread}p
            </span>
            <span className={`text-[9px] font-bold ${p.isUp ? "text-[#10B981]" : "text-rose-400"}`}>
              {p.change}
            </span>
          </div>
        ))}
      </div>

      {/* Right: Macro Event Shield Countdown */}
      <div className="flex items-center gap-3 shrink-0">
        <span className="hidden xl:inline text-white/30 text-[8.5px] uppercase tracking-wider">
          Indicative Reference Rates
        </span>
        <Link
          to="/calendar"
          className="flex items-center gap-2 hover:opacity-90 transition-opacity"
          title="View Economic Calendar & Event Shield Rules"
        >
          <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] font-bold text-[8.5px] uppercase tracking-wider">
            <ShieldAlert className="w-3 h-3 text-[#D4AF37]" />
            <span>US CPI / NFP Shield:</span>
            <span className="text-[#F8FAFC] font-black tabular-nums">
              {format2(countdown.hours)}h {format2(countdown.minutes)}m {format2(countdown.seconds)}s
            </span>
          </span>
        </Link>
      </div>
    </div>
  );
};
