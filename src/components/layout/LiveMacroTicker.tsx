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
  const staticPairs = validPairs.slice(0, 6);
  const refPairs = [
    { s: "XAU/USD", p: "2,664.50", c: "DESK REF" },
    { s: "EUR/USD", p: "1.0975", c: "DESK REF" },
    { s: "GBP/USD", p: "1.3096", c: "DESK REF" },
    { s: "USD/JPY", p: "158.70", c: "DESK REF" },
    { s: "BTC/USD", p: "61,375.00", c: "DESK REF" },
  ];

  return (
    <div
      role="region"
      aria-label="Pinned institutional reference tape"
      aria-hidden={hiddenOnScroll}
      className={`fi-terminal-card fixed top-0 inset-x-0 z-50 h-8 bg-[#0B1221] border-b border-white/[0.10] overflow-x-auto no-scrollbar select-none flex items-center justify-start md:justify-center transition-all duration-200 ${
        hiddenOnScroll ? "-translate-y-full opacity-0 pointer-events-none" : "translate-y-0 opacity-100"
      }`}
    >
      <div className="mx-auto flex w-max max-w-7xl items-center px-3">
        <span className="hidden sm:inline-flex items-center gap-1.5 pr-3 mr-3 border-r border-white/15 font-mono text-[10px] font-bold uppercase tracking-widest text-slate-300 shrink-0">
          <span className="h-1.5 w-1.5 rounded-sm bg-[#D4AF37]" />
          {staticPairs.length > 0 ? "Session Rates" : "Desk Snapshot"}
        </span>

        {staticPairs.length > 0
          ? staticPairs.map((pair, idx) => (
              <div
                key={`${pair.symbol}-${idx}`}
                className="flex items-center gap-2 px-3 whitespace-nowrap font-mono text-[11px] shrink-0"
              >
                <span className="text-white/95 font-semibold tracking-wide">{pair.symbol}</span>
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
                {idx < staticPairs.length - 1 && <span className="text-white/20 pl-1.5">|</span>}
              </div>
            ))
          : refPairs.map((refItem, idx) => (
              <div
                key={`${refItem.s}-ref-${idx}`}
                className="flex items-center gap-2 px-3 whitespace-nowrap font-mono text-[11px] shrink-0"
              >
                <span className="text-[#F8FAFC] font-semibold tracking-wide">{refItem.s}</span>
                <span className="tabular-nums text-[#D4AF37] font-semibold">{refItem.p}</span>
                <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] text-[#CBD5E1]">{refItem.c}</span>
                {idx < refPairs.length - 1 && <span className="text-white/25 pl-1.5">|</span>}
              </div>
            ))}
      </div>
    </div>
  );
};
