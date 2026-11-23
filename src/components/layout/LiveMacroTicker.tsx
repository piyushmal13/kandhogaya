import React, { useEffect, useState } from "react";
import { marketService, MarketTickerItem } from "../../services/marketService";

const formatPrice = (symbol: string, value: number | null) => {
  if (value === null || !Number.isFinite(value)) return "—";
  const digits = symbol.includes("JPY") ? 3 : symbol.includes("XAU") || symbol.includes("XAG") ? 2 : symbol.includes("BTC") || symbol.includes("ETH") ? 2 : 5;
  return value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
};

type TickerDisplayPair = Pick<
  MarketTickerItem,
  "symbol" | "rawPrice" | "status" | "source" | "timestamp" | "changePct"
>;

const statusLabel: Record<TickerDisplayPair["status"], string> = {
  live: "LIVE",
  delayed: "DELAYED",
  stale_cache: "LAST KNOWN",
  last_known: "LAST KNOWN",
  unconfigured: "SETUP REQUIRED",
  unavailable: "UNAVAILABLE"
};

const statusClass: Record<TickerDisplayPair["status"], string> = {
  live: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  delayed: "bg-amber-500/10 text-amber-300 border-amber-500/20",
  stale_cache: "bg-white/[0.05] text-white/55 border-white/10",
  last_known: "bg-white/[0.05] text-white/55 border-white/10",
  unconfigured: "bg-white/[0.04] text-white/40 border-white/10",
  unavailable: "bg-white/[0.04] text-white/40 border-white/10"
};

const statusDotClass: Record<TickerDisplayPair["status"], string> = {
  live: "bg-emerald-400",
  delayed: "bg-amber-300",
  stale_cache: "bg-white/40",
  last_known: "bg-white/40",
  unconfigured: "bg-white/25",
  unavailable: "bg-white/25"
};

export const LiveMacroTicker: React.FC = () => {
  const [pairs, setPairs] = useState<TickerDisplayPair[]>([]);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const next = await marketService.getMarketPairs();
        if (active && Array.isArray(next)) {
          setPairs(next);
        }
      } catch {
        if (active) setPairs([]);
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
      aria-label="Verified market data ticker"
      className="fixed top-0 inset-x-0 z-50 h-8 bg-[#06080D]/95 border-b border-white/[0.08] backdrop-blur-md overflow-hidden select-none flex items-center"
    >
      {displayList.length === 0 ? (
        <div role="status" aria-live="polite" className="px-4 font-mono text-[10px] text-white/45 uppercase tracking-wider">
          Verified market data unavailable
        </div>
      ) : (
        <div className="animate-ticker-roam flex items-center">
          {displayList.map((pair, idx) => {
            const timestampLabel = pair.timestamp
              ? new Date(pair.timestamp).toISOString()
              : "No source timestamp";
            return (
              <div
                key={`${pair.symbol}-${idx}`}
                title={`${pair.source} · ${statusLabel[pair.status]} · ${timestampLabel}`}
                className="flex items-center gap-2 px-4 whitespace-nowrap font-mono text-[11px]"
              >
                <span className={`w-1.5 h-1.5 rounded-full inline-block ${statusDotClass[pair.status]}`} />
                <span className="text-white font-semibold tracking-wide">{pair.symbol}</span>
                <span className={`tabular-nums ${pair.rawPrice === null ? "text-white/35" : "text-[#D4AF37] font-medium"}`}>
                  {formatPrice(pair.symbol, pair.rawPrice)}
                </span>
                <span className={`text-[9px] px-1.5 py-0.2 rounded font-bold border ${statusClass[pair.status]}`}>
                  {statusLabel[pair.status]}
                </span>
                <span className="text-white/20 pl-2">•</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
