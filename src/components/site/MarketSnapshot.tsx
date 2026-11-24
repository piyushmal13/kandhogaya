import React, { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import { marketService, MarketTickerItem } from "../../services/marketService";

const STATUS_LABELS: Record<MarketTickerItem["status"], string> = {
  live: "Live",
  delayed: "Delayed",
  stale_cache: "Cached",
  unconfigured: "Not configured",
  last_known: "Last known",
  unavailable: "Unavailable"
};

const formatPrice = (symbol: string, value: number | null): string => {
  if (value === null || !Number.isFinite(value)) return "—";
  const normalized = symbol.toUpperCase();
  const digits = normalized.includes("JPY") ? 3
    : normalized.includes("XAU") || normalized.includes("XAG") ? 2
    : normalized.includes("BTC") || normalized.includes("ETH") ? 2 : 5;
  return value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
};

const formatChange = (value: number | null): string => {
  if (value === null || !Number.isFinite(value)) return "—";
  return (value > 0 ? "+" : "") + value.toFixed(2) + "%";
};

export const MarketSnapshot: React.FC = () => {
  const [quotes, setQuotes] = useState<MarketTickerItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const refresh = useCallback(async (manual = false) => {
    if (manual) setIsRefreshing(true);
    try {
      const result = await marketService.getMarketPairs();
      setQuotes(Array.isArray(result) ? result : []);
      setUpdatedAt(new Date().toISOString());
    } catch {
      setQuotes([]);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 60_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const updatedLabel = updatedAt
    ? new Date(updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
    : "Waiting for provider";

  return (
    <section className="ifx-market-snapshot" aria-labelledby="ifx-market-snapshot-title">
      <div className="ifx-market-snapshot-head">
        <div>
          <p className="ifx-eyebrow">Market overview</p>
          <h2 id="ifx-market-snapshot-title">Latest available quotes</h2>
        </div>
        <button
          type="button"
          className="ifx-icon-button"
          onClick={() => void refresh(true)}
          aria-label="Refresh market quotes"
          disabled={isRefreshing}
        >
          <RefreshCw size={16} className={isRefreshing ? "ifx-spin" : ""} />
        </button>
      </div>

      <div className="ifx-market-table-wrap">
        <table className="ifx-market-table">
          <thead>
            <tr>
              <th scope="col">Instrument</th>
              <th scope="col">Last price</th>
              <th scope="col">24h change</th>
              <th scope="col">Status</th>
              <th scope="col">Source / timestamp</th>
            </tr>
          </thead>
          <tbody>
            {quotes.slice(0, 8).map((quote) => {
              const hasPrice = quote.rawPrice !== null && Number.isFinite(quote.rawPrice);
              const hasChange = quote.changePct !== null && Number.isFinite(quote.changePct);
              const isLive = quote.status === "live" && hasPrice;
              const changeClass = !hasChange ? "" : quote.changePct! > 0 ? "is-positive" : quote.changePct! < 0 ? "is-negative" : "";
              const sourceTime = quote.timestamp && Number.isFinite(Date.parse(quote.timestamp))
                ? new Date(quote.timestamp).toLocaleString()
                : "Timestamp not supplied";
              return (
                <tr key={quote.symbol}>
                  <th scope="row">
                    <span className="ifx-instrument-name">{quote.symbol}</span>
                  </th>
                  <td className="ifx-quote-price">{formatPrice(quote.symbol, quote.rawPrice)}</td>
                  <td className={"ifx-quote-change " + changeClass}>{formatChange(quote.changePct)}</td>
                  <td>
                    <span className={"ifx-quote-status " + (isLive ? "is-live" : "")}>
                      <span aria-hidden="true" />
                      {STATUS_LABELS[quote.status]}
                    </span>
                  </td>
                  <td className="ifx-quote-provenance">
                    <strong>{quote.source || "Provider not identified"}</strong>
                    <span>{sourceTime}</span>
                  </td>
                </tr>
              );
            })}
            {isLoading && quotes.length === 0 && (
              <tr><td colSpan={5} className="ifx-market-empty">Connecting to the configured market-data source…</td></tr>
            )}
            {!isLoading && quotes.length === 0 && (
              <tr><td colSpan={4} className="ifx-market-empty">No quote response is currently available. No sample prices are shown.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="ifx-market-snapshot-foot">
        <span>Request checked {updatedLabel}</span>
        <span>Each instrument carries its own provider status and timestamp.</span>
        <a href="/intelligence" className="ifx-text-link">Market intelligence <ArrowUpRight size={13} /></a>
      </div>
    </section>
  );
};

export default MarketSnapshot;
