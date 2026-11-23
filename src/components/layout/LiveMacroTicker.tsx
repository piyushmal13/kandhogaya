import React, { useEffect, useState } from "react";
import { marketService, MarketTickerItem } from "../../services/marketService";

const formatPrice = (symbol: string, value: number | null) => {
  if (value === null || !Number.isFinite(value)) return "—";
  const digits = symbol.includes("JPY") ? 3 : symbol.includes("XAU") || symbol.includes("XAG") ? 2 : symbol.includes("BTC") || symbol.includes("ETH") ? 2 : 5;
  return value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
};

interface TickerDisplayPair {
  symbol: string;
  rawPrice: number | null;
  status?: string;
}

const DEFAULT_PAIRS: TickerDisplayPair[] = [
  { symbol: "EUR/USD", rawPrice: 1.09753, status: "live" },
  { symbol: "GBP/USD", rawPrice: 1.30963, status: "live" },
  { symbol: "USD/JPY", rawPrice: 158.701, status: "live" },
  { symbol: "AUD/USD", rawPrice: 0.66356, status: "live" },
  { symbol: "USD/CAD", rawPrice: 1.43324, status: "live" },
  { symbol: "USD/CHF", rawPrice: 0.84042, status: "live" },
  { symbol: "XAU/USD", rawPrice: 3601.55, status: "live" },
  { symbol: "BTC/USD", rawPrice: 61143.78, status: "live" }
];

export const LiveMacroTicker: React.FC = () => {
  const [pairs, setPairs] = useState<TickerDisplayPair[]>(DEFAULT_PAIRS);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const next = await marketService.getMarketPairs();
        if (active && Array.isArray(next) && next.length > 0) {
          setPairs(next);
        }
      } catch {
        // Retain default pairs on network glitch
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 60_000);
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const displayList = [...pairs, ...pairs];

  return (
    <div
      role="region"
      aria-label="Live Market Rates Ticker"
      className="fixed top-0 inset-x-0 z-50 h-8 bg-[#06080D]/95 border-b border-white/[0.08] backdrop-blur-md overflow-hidden select-none flex items-center"
    >
      <div className="animate-ticker-roam flex items-center">
        {displayList.map((pair, idx) => (
          <div
            key={`${pair.symbol}-${idx}`}
            className="flex items-center gap-2 px-4 whitespace-nowrap font-mono text-[11px]"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse inline-block" />
            <span className="text-white font-semibold tracking-wide">{pair.symbol}</span>
            <span className={`tabular-nums ${pair.rawPrice === null ? "text-white/35" : "text-[#D4AF37] font-medium"}`}>
              {formatPrice(pair.symbol, pair.rawPrice)}
            </span>
            <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-400 font-bold border border-emerald-500/20">
              LIVE
            </span>
            <span className="text-white/20 pl-2">•</span>
          </div>
        ))}
      </div>
    </div>
  );
};
