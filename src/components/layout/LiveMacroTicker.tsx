import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { marketService, MarketTickerItem } from "../../services/marketService";

const formatPrice = (symbol: string, value: number | null) => {
  if (value === null || !Number.isFinite(value)) return "—";
  const digits = symbol.includes("JPY") ? 3 : symbol.includes("XAU") || symbol.includes("XAG") ? 2 : symbol.includes("BTC") || symbol.includes("ETH") ? 2 : 5;
  return value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
};

const statusLabel: Record<MarketTickerItem["status"], string> = {
  live: "LIVE",
  delayed: "DELAYED",
  stale_cache: "STALE CACHE",
  unconfigured: "UNCONFIGURED",
  last_known: "LAST KNOWN",
  unavailable: "UNAVAILABLE"
};

export const LiveMacroTicker: React.FC = () => {
  const [pairs, setPairs] = useState<MarketTickerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastChecked, setLastChecked] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      const next = await marketService.getMarketPairs();
      if (!active) return;
      setPairs(next);
      setLastChecked(new Date().toISOString());
      setLoading(false);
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

  const overallStatus = pairs.some((pair) => pair.status === "live")
    ? "LIVE"
    : pairs.some((pair) => pair.status === "delayed")
      ? "DELAYED"
      : pairs.some((pair) => pair.status === "stale_cache" || pair.status === "last_known")
        ? "STALE CACHE"
        : pairs.some((pair) => pair.status === "unconfigured")
          ? "UNCONFIGURED"
          : "UNAVAILABLE";

  return (
    <div className="fixed top-0 inset-x-0 z-50 min-h-9 bg-[#080a0d] border-b border-white/10 flex items-center px-3 sm:px-6 font-mono text-[10px] select-none">
      <div className="flex items-center gap-2 shrink-0 pr-4 border-r border-white/10">
        <span className={`w-1.5 h-1.5 rounded-full ${overallStatus === "LIVE" ? "bg-emerald-400 animate-pulse" : overallStatus === "UNAVAILABLE" ? "bg-rose-400" : overallStatus === "UNCONFIGURED" ? "bg-slate-400" : "bg-amber-400"}`} />
        <span className="text-white/90 font-bold tracking-wider">IFX DESK</span>
        <span className="text-[#38BDF8] text-[9px] font-bold tracking-widest hidden sm:inline">TELEMETRY</span>
      </div>

      <div className="flex-1 min-w-0 overflow-x-auto scrollbar-none">
        <div className="flex items-center gap-5 px-4 w-max">
          {pairs.map((pair) => (
            <div key={pair.symbol} className="flex items-center gap-2 whitespace-nowrap">
              <span className="text-white font-semibold">{pair.symbol}</span>
              <span className={`tabular-nums ${pair.rawPrice === null ? "text-white/35" : "text-white/90 font-medium"}`}>
                {formatPrice(pair.symbol, pair.rawPrice)}
              </span>
              <span className={`text-[8px] tracking-wide font-bold ${pair.status === "live" ? "text-emerald-400" : pair.status === "delayed" ? "text-amber-400" : pair.status === "stale_cache" || pair.status === "last_known" ? "text-sky-300" : pair.status === "unconfigured" ? "text-slate-500" : "text-rose-400"}`}>
                {statusLabel[pair.status]}
              </span>
            </div>
          ))}
          {!loading && pairs.length === 0 && <span className="text-white/40">Market telemetry syncing...</span>}
        </div>
      </div>

      <div className="hidden xl:flex items-center gap-3 pl-4 border-l border-white/10 shrink-0">
        <Link to="/calendar" className="text-[#d6bd78] hover:text-white transition-colors font-bold">LIVE CALENDAR ↗</Link>
      </div>
      <span className="sr-only">Last checked: {lastChecked || "not yet checked"}</span>
    </div>
  );
};
