import React, { useEffect, useState } from "react";
import { marketService, MarketTickerItem, normalizeMarketQuote } from "../../services/marketService";
import { formatSpotQuotePrice } from "../../utils/formatQuote";

type TickerDisplayPair = Pick<MarketTickerItem, "symbol" | "rawPrice" | "status" | "change" | "up">;

const EXTENDED_TICKER_SYMBOLS = [
  "EUR/USD",
  "GBP/USD",
  "USD/JPY",
  "AUD/USD",
  "USD/CAD",
  "USD/CHF",
  "NZD/USD",
  "EUR/GBP",
  "EUR/JPY",
  "GBP/JPY",
  "XAU/USD",
  "XAG/USD",
  "BTC/USD",
  "ETH/USD",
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

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const corePairs = await marketService.getMarketPairs();
        let combined: TickerDisplayPair[] = corePairs
          .filter((p) => p.rawPrice !== null && Number.isFinite(p.rawPrice))
          .map(({ symbol, rawPrice, status, change, up }) => ({
            symbol,
            rawPrice,
            status,
            change,
            up,
          }));

        // Expand ticker with additional live FX crosses, Silver & ETH if reachable
        try {
          const res = await fetch(
            `/api/intelligence/market?symbols=${encodeURIComponent(EXTENDED_TICKER_SYMBOLS.join(","))}`,
            { headers: { Accept: "application/json" }, cache: "no-store" }
          );
          if (res.ok) {
            const payload: unknown = await res.json();
            if (Array.isArray(payload)) {
              const seen = new Set(combined.map((p) => p.symbol.toUpperCase()));
              for (const raw of payload) {
                const q = normalizeMarketQuote(raw);
                if (!q || q.price === null || seen.has(q.symbol.toUpperCase())) continue;
                seen.add(q.symbol.toUpperCase());
                const chg = q.change_24h_pct;
                combined.push({
                  symbol: q.symbol,
                  rawPrice: q.price,
                  status: q.status,
                  change: chg === null ? " - " : `${chg >= 0 ? "+" : ""}${chg.toFixed(2)}%`,
                  up: chg === null ? undefined : chg >= 0,
                });
              }
            }
          }
        } catch {
          // keep corePairs
        }

        if (active) {
          setPairs(combined);
        }
      } catch {
        if (active) {
          setPairs([]);
        }
      }
    };

    void refresh();
    const timer = window.setInterval(() => void refresh(), 45_000);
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

  const validPairs = pairs.filter((p) => p.rawPrice !== null && Number.isFinite(p.rawPrice));
  const displayList = validPairs.length > 0 ? [...validPairs, ...validPairs] : [];

  return (
    <div
      role="region"
      aria-label="Market rates ticker"
      aria-hidden={hiddenOnScroll}
      className={`fixed top-0 inset-x-0 z-50 h-8 bg-[#06080D]/95 border-b border-white/[0.08] backdrop-blur-md overflow-hidden select-none pointer-events-none flex items-center transition-all duration-200 ${
        hiddenOnScroll ? "-translate-y-full opacity-0" : "translate-y-0 opacity-100"
      }`}
    >
      {validPairs.length > 0 ? (
        <div className="animate-ticker-roam flex items-center">
          {displayList.map((pair, idx) => (
            <div
              key={`${pair.symbol}-${idx}`}
              className="flex items-center gap-2 px-3.5 whitespace-nowrap font-mono text-[11px]"
            >
              <span className="text-white/90 font-semibold tracking-wide">{pair.symbol}</span>
              <span className="tabular-nums text-[#D4AF37] font-semibold">
                {formatSpotQuotePrice(pair.symbol, pair.rawPrice)}
              </span>
              {pair.change && pair.change !== " - " && (
                <span
                  className={`tabular-nums text-[10px] ${
                    pair.up === true
                      ? "text-emerald-400"
                      : pair.up === false
                      ? "text-rose-400"
                      : "text-slate-400"
                  }`}
                >
                  {pair.change}
                </span>
              )}
              <span className="text-white/20 pl-1.5"> | </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="px-4 font-mono text-[10px] tracking-wider text-white/45">
          MARKET DATA UNAVAILABLE
        </div>
      )}
    </div>
  );
};
