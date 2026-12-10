import React, { useCallback, useEffect, useState } from "react";
import { marketService, MarketTickerItem, normalizeMarketQuote } from "../../services/marketService";
import { formatSpotQuotePrice } from "../../utils/formatQuote";
import { useVisibilityInterval } from "../../hooks/useVisibilityInterval";

type TickerDisplayPair = Pick<MarketTickerItem, "symbol" | "rawPrice" | "status" | "change" | "up" | "timestamp" | "source">;

const statusLabel: Record<MarketTickerItem["status"], string> = {
  live: "Live snapshot",
  delayed: "Delayed",
  stale_cache: "Stale cache",
  unconfigured: "Unconfigured",
  last_known: "Last known",
  unavailable: "Unavailable",
  reference_rate: "Reference rate",
};

const statusShortLabel: Record<MarketTickerItem["status"], string> = {
  live: "LIVE",
  delayed: "DELAYED",
  stale_cache: "STALE",
  unconfigured: "OFF",
  last_known: "LAST",
  unavailable: "OFF",
  reference_rate: "REF",
};

const EXTENDED_TICKER_SYMBOLS = [
  "EUR/USD",
  "GBP/USD",
  "USD/JPY",
  "XAU/USD",
  "BTC/USD",
  "ETH/USD",
  "SOL/USD",
  "XAG/USD",
  "WTI",
  "SPX",
  "NDX",
  "AUD/USD",
  "USD/CAD",
  "USD/CHF",
  "EUR/JPY",
  "GBP/JPY",
];

export const LiveMacroTicker: React.FC = () => {
  const [pairs, setPairs] = useState<TickerDisplayPair[]>([]);
  const [hiddenOnScroll, setHiddenOnScroll] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setHiddenOnScroll(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const extRes = await fetch(`/api/intelligence/market?symbols=${encodeURIComponent(EXTENDED_TICKER_SYMBOLS.join(","))}`, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      }).then((r) => (r.ok ? r.json() : null)).catch(() => null);

      const byKey = new Map<string, TickerDisplayPair>();
      const formatSymLabel = (sym: string) => {
        const clean = sym.trim().toUpperCase();
        if (clean === "EURUSD") return "EUR/USD";
        if (clean === "GBPUSD") return "GBP/USD";
        if (clean === "USDJPY") return "USD/JPY";
        if (clean === "AUDUSD") return "AUD/USD";
        if (clean === "USDCAD") return "USD/CAD";
        if (clean === "USDCHF") return "USD/CHF";
        if (clean === "XAUUSD") return "XAU/USD";
        if (clean === "XAGUSD") return "XAG/USD";
        if (clean === "BTCUSD") return "BTC/USD";
        if (clean === "ETHUSD") return "ETH/USD";
        if (clean === "SOLUSD") return "SOL/USD";
        return clean;
      };

      const normalizedExt = Array.isArray(extRes)
        ? extRes
            .map(normalizeMarketQuote)
            .filter((q): q is NonNullable<typeof q> => q !== null)
        : [];

      for (const q of normalizedExt) {
        if (q.price === null || !Number.isFinite(q.price)) continue;
        const label = formatSymLabel(q.symbol);
        if (byKey.has(label)) continue;
        const chg =
          typeof q.change_24h_pct === "number" && Number.isFinite(q.change_24h_pct)
            ? q.change_24h_pct
            : null;
        byKey.set(label, {
          symbol: label,
          rawPrice: q.price,
          status: q.status,
          change: chg !== null ? `${chg >= 0 ? "+" : ""}${chg.toFixed(2)}%` : " - ",
          up: chg !== null ? chg >= 0 : undefined,
          timestamp: q.timestamp || null,
          source: q.source,
        });
      }

      if (byKey.size === 0) {
        const fallbackList = await marketService.getMarketPairs();
        for (const item of fallbackList) {
          if (item.rawPrice === null || !Number.isFinite(item.rawPrice)) continue;
          const label = formatSymLabel(item.symbol);
          if (byKey.has(label)) continue;
          byKey.set(label, {
            symbol: label,
            rawPrice: item.rawPrice,
            status: item.status,
            change: item.change,
            up: item.up,
            timestamp: item.timestamp,
            source: item.source,
          });
        }
      }

      setPairs(Array.from(byKey.values()));
    } catch {
      setPairs([]);
    }
  }, []);

  useVisibilityInterval(refresh, 90_000, { minFocusGapMs: 30_000 });

  const validPairs = pairs.filter((p) => p.rawPrice !== null && Number.isFinite(p.rawPrice));
  const seamlessLoop = [...validPairs, ...validPairs];

  return (
    <div
      role="region"
      aria-label="Market rates ticker"
      aria-hidden={hiddenOnScroll}
      className={`fi-ticker-strip fixed top-0 inset-x-0 z-50 h-8 overflow-hidden select-none flex items-center transition-all duration-200 ${
        hiddenOnScroll ? "-translate-y-full opacity-0 pointer-events-none" : "translate-y-0 opacity-100"
      }`}
    >
      <div className="relative flex-1 overflow-hidden">
        {validPairs.length === 0 ? (
          <p role="status" className="px-4 text-[10px] font-mono font-semibold tracking-wide text-[#9CA3AF]">
            Market data temporarily unavailable. No fallback prices are being shown.
          </p>
        ) : (
        <div className="animate-ticker-roam flex items-center">
          {seamlessLoop.map((pair, idx) => (
            <div
              key={`${pair.symbol}-${idx}`}
              title={`${statusLabel[pair.status]} · ${pair.source || "Unknown source"}${pair.timestamp ? ` · as of ${new Date(pair.timestamp).toLocaleString()}` : ""}`}
              className="flex items-center gap-2 px-3.5 whitespace-nowrap font-mono text-[11px] shrink-0"
            >
              <span className="fi-ticker-sym font-semibold tracking-wide">{pair.symbol}</span>
              <span className="fi-ticker-price tabular-nums font-semibold">
                {formatSpotQuotePrice(pair.symbol, pair.rawPrice)}
              </span>
              <span
                className={`tabular-nums rounded px-1.5 py-0.5 text-[9px] font-semibold ${
                  pair.up === true
                    ? "fi-ticker-up"
                    : pair.up === false
                    ? "fi-ticker-down"
                    : "fi-ticker-flat"
                }`}
              >
                {pair.change && pair.change !== " - " ? pair.change : "—"}
              </span>
              <span className="rounded bg-white/[0.08] px-1 py-0.5 text-[8px] font-semibold text-[#9CA3AF]" aria-label={statusLabel[pair.status]}>
                {statusShortLabel[pair.status]}
              </span>
              <span className="fi-ticker-sep pl-1">|</span>
            </div>
          ))}
        </div>
        )}
      </div>
    </div>
  );
};
