import React, { useEffect, useState } from "react";
import { marketService, MarketTickerItem } from "../../services/marketService";

type TickerDisplayPair = Pick<MarketTickerItem, "symbol" | "rawPrice" | "status">;

const STATUS_LABELS: Record<MarketTickerItem["status"], string> = {
  live: "LIVE",
  delayed: "DELAYED",
  stale_cache: "CACHED",
  unconfigured: "UNCONFIGURED",
  last_known: "LAST KNOWN",
  unavailable: "UNAVAILABLE",
  reference_rate: "REF RATE"
};

const formatPrice = (symbol: string, value: number | null) => {
  if (value === null || !Number.isFinite(value)) return "—";
  const digits = symbol.includes("JPY") ? 3 : symbol.includes("XAU") || symbol.includes("XAG") ? 2 : symbol.includes("BTC") || symbol.includes("ETH") ? 2 : 5;
  return value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
};

export const LiveMacroTicker: React.FC = () => {
  const [pairs, setPairs] = useState<TickerDisplayPair[]>([]);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const next = await marketService.getMarketPairs();
        if (active && Array.isArray(next)) {
          setPairs(next.map(({ symbol, rawPrice, status }) => ({ symbol, rawPrice, status })));
        }
      } catch {
        if (active) {
          setPairs(current => current.map(pair => ({ ...pair, rawPrice: null, status: "unavailable" })));
        }
      }
    };

    void refresh();
    const timer = window.setInterval(() => void refresh(), 60_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const displayList = pairs.length > 0 ? [...pairs, ...pairs] : [];

  const availablePairs = pairs.filter((p) => p.rawPrice !== null);

  return (
    <div
      role="region"
      aria-label="Market rates ticker"
      className="fixed top-0 inset-x-0 z-50 h-8 bg-[#06080D]/95 border-b border-white/[0.08] backdrop-blur-md overflow-hidden select-none flex items-center"
    >
      {availablePairs.length > 0 ? (
        <div className="animate-ticker-roam flex items-center">
          {displayList.map((pair, idx) => {
            const isLive = pair.status === "live" && pair.rawPrice !== null;
            const displayStatus = isLive ? "live" : pair.status === "live" ? "unavailable" : pair.status;
            return (
              <div
                key={`${pair.symbol}-${idx}`}
                className="flex items-center gap-2 px-4 whitespace-nowrap font-mono text-[11px]"
              >
                <span className={`w-1.5 h-1.5 rounded-full inline-block ${isLive ? "bg-emerald-400 animate-pulse" : "bg-white/25"}`} />
                <span className="text-white font-semibold tracking-wide">{pair.symbol}</span>
                <span className={`tabular-nums ${pair.rawPrice === null ? "text-white/35" : "text-[#D4AF37] font-medium"}`}>
                  {formatPrice(pair.symbol, pair.rawPrice)}
                </span>
                <span className={`text-[9px] px-1.5 py-0.2 rounded font-bold border ${isLive ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-white/[0.04] text-white/45 border-white/10"}`}>
                  {STATUS_LABELS[displayStatus]}
                </span>
                <span className="text-white/20 pl-2">•</span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="px-4 font-mono text-[10px] tracking-wider text-white/45 flex items-center gap-2">
          <span>Market data initializing…</span>
          <button
            type="button"
            onClick={() => {
              void window.dispatchEvent(new Event("ifx:retry-market-data"));
            }}
            className="rounded border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2 py-0.5 font-mono text-[10px] font-bold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#06080D]"
          >
            Retry
          </button>
        </div>
      )}
    </div>
  );
};
