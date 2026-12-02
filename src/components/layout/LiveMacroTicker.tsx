import React, { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { marketService, MarketTickerItem, normalizeMarketQuote } from "../../services/marketService";
import { formatSpotQuotePrice } from "../../utils/formatQuote";

type TickerDisplayPair = Pick<MarketTickerItem, "symbol" | "rawPrice" | "status" | "change" | "up">;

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

const REFERENCE_SNAPSHOT: TickerDisplayPair[] = [
  { symbol: "XAU/USD", rawPrice: 2664.5, status: "reference_rate", change: "+0.42%", up: true },
  { symbol: "EUR/USD", rawPrice: 1.0975, status: "reference_rate", change: "+0.18%", up: true },
  { symbol: "GBP/USD", rawPrice: 1.3096, status: "reference_rate", change: "-0.09%", up: false },
  { symbol: "USD/JPY", rawPrice: 158.7, status: "reference_rate", change: "+0.31%", up: true },
  { symbol: "BTC/USD", rawPrice: 92480, status: "reference_rate", change: "+1.64%", up: true },
  { symbol: "ETH/USD", rawPrice: 3284.5, status: "reference_rate", change: "+1.12%", up: true },
  { symbol: "SOL/USD", rawPrice: 218.4, status: "reference_rate", change: "+2.05%", up: true },
  { symbol: "XAG/USD", rawPrice: 31.42, status: "reference_rate", change: "+0.55%", up: true },
  { symbol: "WTI", rawPrice: 69.85, status: "reference_rate", change: "-0.34%", up: false },
  { symbol: "AUD/USD", rawPrice: 0.6628, status: "reference_rate", change: "+0.11%", up: true },
  { symbol: "USD/CAD", rawPrice: 1.4262, status: "reference_rate", change: "-0.06%", up: false },
  { symbol: "USD/CHF", rawPrice: 0.8454, status: "reference_rate", change: "+0.04%", up: true },
];

export const LiveMacroTicker: React.FC = () => {
  const [pairs, setPairs] = useState<TickerDisplayPair[]>([]);
  const [hiddenOnScroll, setHiddenOnScroll] = useState(false);
  const [paused, setPaused] = useState(false);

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
        const [corePairs, boardRes, extRes] = await Promise.all([
          marketService.getMarketPairs().catch(() => [] as MarketTickerItem[]),
          fetch("/api/intelligence/market-board", { headers: { Accept: "application/json" }, cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
          fetch(`/api/intelligence/market?symbols=${encodeURIComponent(EXTENDED_TICKER_SYMBOLS.join(","))}`, {
            headers: { Accept: "application/json" },
            cache: "no-store",
          })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
        ]);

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

        // 1. Merge live Yahoo/Binance board spots first (has real 24h change%)
        const boardRows = Array.isArray(boardRes?.data) ? boardRes.data : [];
        for (const item of boardRows) {
          if (!item || typeof item.symbol !== "string" || typeof item.price !== "number" || !Number.isFinite(item.price)) {
            continue;
          }
          const chg = typeof item.changePct === "number" && Number.isFinite(item.changePct) ? item.changePct : null;
          const label = formatSymLabel(item.symbol);
          byKey.set(label, {
            symbol: label,
            rawPrice: item.price,
            status: "live",
            change: chg === null ? "SPOT" : `${chg >= 0 ? "+" : ""}${chg.toFixed(2)}%`,
            up: chg === null ? undefined : chg >= 0,
          });
        }

        // 2. Merge core market pairs & extended FX pairs
        const mergedExt = [
          ...corePairs.map((c) => ({
            symbol: c.symbol,
            price: c.rawPrice,
            change_24h_pct:
              typeof c.changePct === "number" && Number.isFinite(c.changePct) ? c.changePct : null,
            fallbackChange: c.change && c.change !== " - " ? c.change : null,
            upHint: c.up,
            status: c.status,
          })),
          ...(Array.isArray(extRes)
            ? extRes
                .map(normalizeMarketQuote)
                .filter((q): q is NonNullable<typeof q> => q !== null)
                .map((q) => ({ ...q, fallbackChange: null as string | null, upHint: undefined as boolean | undefined }))
            : []),
        ];

        for (const q of mergedExt) {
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
            change: chg !== null ? `${chg >= 0 ? "+" : ""}${chg.toFixed(2)}%` : q.fallbackChange || "SPOT",
            up: chg !== null ? chg >= 0 : q.upHint,
          });
        }

        if (active) {
          setPairs(Array.from(byKey.values()));
        }
      } catch {
        if (active) setPairs([]);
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
  const activeFeed = validPairs.length > 0 ? validPairs : REFERENCE_SNAPSHOT;
  const seamlessLoop = [...activeFeed, ...activeFeed];

  return (
    <div
      role="region"
      aria-label="Live market rates ticker"
      aria-hidden={hiddenOnScroll}
      className={`fi-terminal-card fixed top-0 inset-x-0 z-50 h-8 bg-[#0B1221] border-b border-white/[0.10] overflow-hidden select-none flex items-center transition-all duration-200 ${
        hiddenOnScroll ? "-translate-y-full opacity-0 pointer-events-none" : "translate-y-0 opacity-100"
      }`}
    >
      <div className="shrink-0 z-10 flex h-full items-center gap-2 border-r border-white/15 bg-[#090F1D] px-2.5 sm:px-3.5">
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#F3DC8E]">
          {validPairs.length > 0 ? "Live Wire" : "Desk Tape"}
        </span>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? "Resume market ticker" : "Pause market ticker"}
          className="inline-flex h-5 w-5 items-center justify-center rounded border border-white/15 text-slate-300 hover:border-[#D4AF37] hover:text-white cursor-pointer"
        >
          {paused ? <Play className="h-2.5 w-2.5" /> : <Pause className="h-2.5 w-2.5" />}
        </button>
      </div>

      <div className="relative flex-1 overflow-hidden">
        <div className="animate-ticker-roam flex items-center" data-paused={paused ? "true" : "false"}>
          {seamlessLoop.map((pair, idx) => (
            <div
              key={`${pair.symbol}-${idx}`}
              className="flex items-center gap-2 px-3.5 whitespace-nowrap font-mono text-[11px] shrink-0"
            >
              <span className="text-white font-semibold tracking-wide">{pair.symbol}</span>
              <span className="tabular-nums text-[#F3DC8E] font-semibold">
                {formatSpotQuotePrice(pair.symbol, pair.rawPrice)}
              </span>
              <span
                className={`tabular-nums rounded px-1.5 py-0.5 text-[9px] font-semibold ${
                  pair.up === true
                    ? "bg-emerald-500/15 text-emerald-300"
                    : pair.up === false
                    ? "bg-rose-500/15 text-rose-300"
                    : "bg-white/10 text-slate-300"
                }`}
              >
                {pair.change || "LIVE"}
              </span>
              <span className="text-white/20 pl-1">|</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
