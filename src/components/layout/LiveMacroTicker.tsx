import React, { useEffect, useState } from "react";
import { marketService, MarketTickerItem } from "../../services/marketService";

type TickerItem = Pick<MarketTickerItem, "symbol" | "rawPrice" | "status" | "changePct" | "timestamp" | "source">;

const STATUS_LABELS: Record<MarketTickerItem["status"], string> = {
  live: "LIVE",
  delayed: "DELAYED",
  stale_cache: "CACHED",
  unconfigured: "NOT SET",
  last_known: "LAST KNOWN",
  unavailable: "UNAVAILABLE"
};

const formatPrice = (symbol: string, value: number | null): string => {
  if (value === null || !Number.isFinite(value)) return "—";
  const key = symbol.toUpperCase();
  const digits = key.includes("JPY") ? 3 : key.includes("XAU") || key.includes("XAG") ? 2 : key.includes("BTC") || key.includes("ETH") ? 2 : 5;
  return value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
};

export const LiveMacroTicker: React.FC = () => {
  const [pairs, setPairs] = useState<TickerItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const result = await marketService.getMarketPairs();
        if (active) {
          setPairs(Array.isArray(result)
            ? result.map(({ symbol, rawPrice, status, changePct, timestamp, source }) => ({
                symbol, rawPrice, status, changePct, timestamp, source
              }))
            : []);
        }
      } catch {
        if (active) setPairs([]);
      } finally {
        if (active) setIsLoading(false);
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

  return (
    <div className="ifx-market-rail" role="region" aria-label="Market rates">
      <div className="ifx-market-rail-label">Markets</div>
      <div className="ifx-market-rail-list">
        {pairs.map((pair) => {
          const hasPrice = pair.rawPrice !== null && Number.isFinite(pair.rawPrice);
          const live = pair.status === "live" && hasPrice;
          const effectiveStatus = hasPrice ? pair.status : pair.status === "live" ? "unavailable" : pair.status;
          const change = pair.changePct;
          const changeText = change === null || !Number.isFinite(change) ? "—" : (change > 0 ? "+" : "") + change.toFixed(2) + "%";
          const changeClass = change === null ? "" : change > 0 ? "positive" : change < 0 ? "negative" : "";
          const title = "Source: " + pair.source + " · " + (pair.timestamp ? new Date(pair.timestamp).toLocaleString() : "Timestamp not supplied");
          return (
            <span className="ifx-market-rail-item" key={pair.symbol} title={title}>
              <span className={"ifx-market-rail-dot " + (live ? "is-live" : "")} aria-hidden="true" />
              <strong>{pair.symbol}</strong>
              <span className="ifx-market-rail-price">{formatPrice(pair.symbol, pair.rawPrice)}</span>
              <span className={"ifx-market-rail-change " + changeClass}>{changeText}</span>
              <span className="ifx-market-rail-status">{STATUS_LABELS[effectiveStatus]}</span>
            </span>
          );
        })}
        {!isLoading && pairs.length === 0 && <span className="ifx-market-rail-empty">MARKET DATA UNAVAILABLE · no indicative prices displayed</span>}
        {isLoading && pairs.length === 0 && <span className="ifx-market-rail-empty">Connecting to market-data provider…</span>}
      </div>
    </div>
  );
};

export default LiveMacroTicker;
