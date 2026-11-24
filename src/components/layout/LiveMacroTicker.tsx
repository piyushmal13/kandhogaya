import React, { useEffect, useState } from "react";
import { marketService, MarketTickerItem } from "../../services/marketService";

type TickerDisplayPair = Pick<MarketTickerItem, "symbol" | "rawPrice" | "status" | "changePct" | "timestamp" | "source">;

const STATUS_LABELS: Record<MarketTickerItem["status"], string> = {
  live: "LIVE",
  delayed: "DELAYED",
  stale_cache: "CACHED",
  unconfigured: "UNCONFIGURED",
  last_known: "LAST KNOWN",
  unavailable: "UNAVAILABLE"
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
          setPairs(next.map(({ symbol, rawPrice, status, changePct, timestamp, source }) => ({ symbol, rawPrice, status, changePct, timestamp, source })));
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

  return (
    <div
      role="region"
      aria-label="Market rates ticker"
      className="fixed top-0 inset-x-0 z-50 h-8 bg-[#06080D]/95 border-b border-white/[0.08] backdrop-blur-md overflow-hidden select-none flex items-center"
    >
      {displayList.length > 0 ? (
        <div className="animate-ticker-roam flex items-center">
          {displayList.map((pair, idx) => {
            const isLive = pair.status === "live" && pair.rawPrice !== null;
            const displayStatus = isLive ? "live" : pair.status === "live" ? "unavailable" : pair.status;
            return (
              <div
                key={`${pair.symbol}-${idx}`}
                title={pair.timestamp ? `${pair.source} · Updated ${new Date(pair.timestamp).toLocaleString()}` : pair.source}
                className="flex items-center gap-2 px-4 whitespace-nowrap font-mono text-[11px]"
              >
                <span className={`w-1.5 h-1.5 rounded-full inline-block ${isLive ? "bg-emerald-400 animate-pulse" : "bg-white/25"}`} />
                <span className="text-white font-semibold tracking-wide">{pair.symbol}</span>
                <span className={`tabular-nums ${pair.rawPrice === null ? "text-white/35" : "text-[#D4AF37] font-medium"}`}>
                  {formatPrice(pair.symbol, pair.rawPrice)}
                </span>
                <span className={`tabular-nums text-[10px] ${typeof pair.changePct !== "number" || !Number.isFinite(pair.changePct) ? "text-white/35" : pair.changePct >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                  {typeof pair.changePct !== "number" || !Number.isFinite(pair.changePct) ? "—" : `${pair.changePct >= 0 ? "+" : ""}${pair.changePct.toFixed(2)}%`}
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
        <span className="px-4 font-mono text-[10px] tracking-wider text-white/45">
          MARKET DATA UNAVAILABLE
        </span>
      )}
    </div>
  );
};
