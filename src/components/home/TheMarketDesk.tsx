import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, RefreshCw } from "lucide-react";
import { marketService, MarketTickerItem } from "../../services/marketService";

const SYMBOLS = ["EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD", "USD/CAD", "USD/CHF", "XAU/USD", "BTC/USD"];

const STATUS: Record<MarketTickerItem["status"], { label: string; tone: string; note: string }> = {
  live: { label: "Live", tone: "border-emerald-400/25 bg-emerald-400/10 text-emerald-300", note: "Provider reports a live quote." },
  delayed: { label: "Delayed", tone: "border-amber-400/25 bg-amber-400/10 text-amber-300", note: "Provider reports delayed data." },
  stale_cache: { label: "Cached", tone: "border-amber-400/25 bg-amber-400/10 text-amber-300", note: "Showing a recent cached value." },
  unconfigured: { label: "Not configured", tone: "border-white/10 bg-white/[0.04] text-slate-400", note: "No provider is configured for this instrument." },
  last_known: { label: "Last known", tone: "border-white/10 bg-white/[0.04] text-slate-300", note: "This is the last known value supplied by the provider." },
  unavailable: { label: "Unavailable", tone: "border-rose-400/25 bg-rose-400/10 text-rose-300", note: "A usable quote is not currently available." },
  reference_rate: { label: "Reference rate", tone: "border-sky-400/25 bg-sky-400/10 text-sky-300", note: "Reference-rate data only; not an executable trading quote." },
};

const digitsFor = (symbol: string) => symbol.includes("JPY") ? 3 : symbol.includes("XAU") || symbol.includes("XAG") || symbol.includes("BTC") ? 2 : 5;
const formatPrice = (symbol: string, value: number | null | undefined) => {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return value.toLocaleString("en-US", { minimumFractionDigits: digitsFor(symbol), maximumFractionDigits: digitsFor(symbol) });
};
const formatTime = (value: string | null | undefined) => {
  if (!value) return "Timestamp not supplied";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Timestamp not supplied" : date.toLocaleString();
};

export const TheMarketDesk: React.FC = () => {
  const [quotes, setQuotes] = useState<MarketTickerItem[]>([]);
  const [selectedSymbol, setSelectedSymbol] = useState("EUR/USD");
  const [isLoading, setIsLoading] = useState(true);
  const [lastChecked, setLastChecked] = useState<string | null>(null);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const next = await marketService.getMarketPairs();
      setQuotes(Array.isArray(next) ? next : []);
      setLastChecked(new Date().toISOString());
    } catch {
      setError("Market data could not be refreshed. Existing values have not been replaced.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const next = await marketService.getMarketPairs();
        if (active) {
          setQuotes(Array.isArray(next) ? next : []);
          setLastChecked(new Date().toISOString());
          setError("");
        }
      } catch {
        if (active) setError("Market data could not be refreshed. Please try again.");
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void load();
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void load(); }, 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const selectedQuote = useMemo(
    () => quotes.find((quote) => quote.symbol.toUpperCase() === selectedSymbol.toUpperCase()),
    [quotes, selectedSymbol]
  );

  const availableSymbols = useMemo(() => {
    const returned = new Set(quotes.map((quote) => quote.symbol.toUpperCase()));
    return SYMBOLS.filter((symbol) => returned.has(symbol.toUpperCase()));
  }, [quotes]);

  const quoteStatus = selectedQuote ? STATUS[selectedQuote.status] : null;
  const hasBidAsk = selectedQuote?.bid !== null && selectedQuote?.bid !== undefined && selectedQuote?.ask !== null && selectedQuote?.ask !== undefined;
  const spread = hasBidAsk ? selectedQuote!.ask! - selectedQuote!.bid! : null;

  return (
    <section id="market-desk" className="border-b border-white/[0.08] bg-[#090D13] py-16 sm:py-20">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
        <div className="flex flex-col justify-between gap-5 border-b border-white/10 pb-6 sm:flex-row sm:items-end">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D6B46A]">Market overview</div>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Market desk</h2>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-400">Provider-sourced reference values with clear status, source and timestamp. Missing information stays unavailable rather than being estimated.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs text-slate-500">{lastChecked ? `Checked ${formatTime(lastChecked)}` : "Waiting for provider response"}</span>
            <button type="button" onClick={() => void refresh()} disabled={isLoading} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/15 px-3.5 text-xs font-medium text-slate-200 transition hover:border-[#D6B46A]/50 hover:text-white disabled:cursor-wait disabled:opacity-50">
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} /> Refresh
            </button>
          </div>
        </div>

        {error && <p role="status" className="mt-4 rounded-lg border border-rose-400/20 bg-rose-400/[0.06] px-4 py-3 text-sm text-rose-200">{error}</p>}

        <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {SYMBOLS.map((symbol) => {
            const quote = quotes.find((item) => item.symbol.toUpperCase() === symbol.toUpperCase());
            const active = selectedSymbol === symbol;
            const status = quote ? STATUS[quote.status] : null;
            const change = quote?.changePct ?? null;
            return (
              <button key={symbol} type="button" onClick={() => setSelectedSymbol(symbol)} aria-pressed={active} className={`min-w-0 rounded-xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6B46A] ${active ? "border-[#D6B46A]/55 bg-[#171B22]" : "border-white/10 bg-[#10151D] hover:border-white/25"}`}>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-white">{symbol}</span>
                  {status && <span className={`rounded px-2 py-1 text-[9px] font-semibold ${status.tone}`}>{status.label}</span>}
                </div>
                <div className="mt-4 flex items-end justify-between gap-3">
                  <span className="truncate text-xl font-semibold tabular-nums tracking-tight text-white">{formatPrice(symbol, quote?.rawPrice)}</span>
                  <span className={`shrink-0 text-xs tabular-nums ${change === null ? "text-slate-500" : change >= 0 ? "text-emerald-300" : "text-rose-300"}`}>{change === null ? "—" : `${change > 0 ? "+" : ""}${change.toFixed(2)}%`}</span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[1.3fr_.7fr]">
          <div className="rounded-xl border border-white/10 bg-[#10151D] p-5 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Selected instrument</div>
                <h3 className="mt-2 text-2xl font-semibold text-white">{selectedSymbol}</h3>
              </div>
              {quoteStatus && <span className={`rounded-md px-2.5 py-1.5 text-[10px] font-semibold ${quoteStatus.tone}`}>{quoteStatus.label}</span>}
            </div>

            <div className="grid gap-5 py-6 sm:grid-cols-2">
              <div>
                <div className="text-xs text-slate-500">Provider value</div>
                <div className="mt-2 text-3xl font-semibold tabular-nums tracking-tight text-white">{formatPrice(selectedSymbol, selectedQuote?.rawPrice)}</div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><div className="text-xs text-slate-500">Bid</div><div className="mt-2 text-sm font-semibold tabular-nums text-slate-200">{formatPrice(selectedSymbol, selectedQuote?.bid)}</div></div>
                <div><div className="text-xs text-slate-500">Ask</div><div className="mt-2 text-sm font-semibold tabular-nums text-slate-200">{formatPrice(selectedSymbol, selectedQuote?.ask)}</div></div>
                <div className="col-span-2"><div className="text-xs text-slate-500">Bid / ask difference</div><div className="mt-2 text-sm font-semibold tabular-nums text-slate-200">{spread === null ? "Not supplied" : formatPrice(selectedSymbol, spread)}</div></div>
              </div>
            </div>

            <div className="grid gap-3 border-t border-white/10 pt-4 text-xs sm:grid-cols-2">
              <div><span className="text-slate-500">Source</span><div className="mt-1 break-words text-slate-200">{selectedQuote?.source || "Source not supplied"}</div></div>
              <div><span className="text-slate-500">Provider timestamp</span><div className="mt-1 text-slate-200">{formatTime(selectedQuote?.timestamp)}</div></div>
            </div>
            {selectedQuote && <p className="mt-4 text-xs leading-5 text-slate-500">{STATUS[selectedQuote.status].note}</p>}
          </div>

          <aside className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#10151D] p-5 sm:p-7">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#D6B46A]">Continue exploring</div>
              <h3 className="mt-3 text-xl font-semibold text-white">Put the numbers in context.</h3>
              <p className="mt-3 text-sm leading-6 text-slate-400">Use research and scheduled-event information alongside market data. Always check the source and the data type before relying on a value.</p>
            </div>
            <div className="mt-7 flex flex-col gap-3">
              <Link to="/research" className="inline-flex items-center justify-between rounded-lg border border-white/10 px-4 py-3 text-sm font-medium text-white transition hover:border-[#D6B46A]/40">Read market research <ArrowUpRight className="h-4 w-4 text-[#D6B46A]" /></Link>
              <Link to="/calendar" className="inline-flex items-center justify-between rounded-lg border border-white/10 px-4 py-3 text-sm font-medium text-white transition hover:border-[#D6B46A]/40">Open economic calendar <ArrowRight className="h-4 w-4 text-[#D6B46A]" /></Link>
            </div>
          </aside>
        </div>

        <p className="mt-4 text-[11px] leading-5 text-slate-500">Market information may be delayed, cached or reference-only. It is not an offer, an execution quote or investment advice. Historical OHLC data is not displayed until a verified historical series is connected.</p>
      </div>
    </section>
  );
};

export default TheMarketDesk;
