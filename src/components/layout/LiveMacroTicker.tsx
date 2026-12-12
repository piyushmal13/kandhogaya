import React, { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useVisibilityInterval } from "../../hooks/useVisibilityInterval";
import { normalizeMarketQuote } from "../../services/marketService";
import { formatSpotQuotePrice } from "../../utils/formatQuote";
import type { WebsiteMarketQuote } from "../../../ifx-os/website/contracts/types";

const instruments = [
  ["EUR/USD", "FX"], ["GBP/USD", "FX"], ["USD/JPY", "FX"], ["XAU/USD", "Gold"],
  ["BTC/USD", "Bitcoin"], ["AUD/USD", "FX"], ["USD/CAD", "FX"], ["USD/CHF", "FX"],
] as const;
const priceUrl = "/api/intelligence/market";
const cacheKey = "ifx-market-ticker-v1";
const refreshInterval = 20_000;
const day = 86_400_000;
type Quotes = Record<string, WebsiteMarketQuote>;

function parseQuotes(data: unknown, now: number): Quotes {
  if (!Array.isArray(data)) return {};
  const quotes: Quotes = {};
  for (const item of data) {
    const quote = normalizeMarketQuote(item);
    if (!quote || quote.price === null || !instruments.some(([symbol]) => symbol === quote.symbol)) continue;
    if (quote.status === "unconfigured" || quote.status === "unavailable") continue;
    const age = now - Date.parse(quote.timestamp);
    const limit = quote.status === "reference_rate" ? 7 * day : quote.symbol === "BTC/USD" ? day / 24 : 4 * day;
    if (!Number.isFinite(age) || age < -60_000 || age > limit) continue;
    quotes[quote.symbol] = quote;
  }
  return quotes;
}

function readCache(): Quotes {
  try {
    return parseQuotes(JSON.parse(localStorage.getItem(cacheKey) || "[]"), Date.now());
  } catch {
    return {};
  }
}

function quoteLabel(quote: WebsiteMarketQuote | undefined, now: number, pending: boolean) {
  if (!quote) return pending ? "Updating" : "Unavailable";
  if (quote.status === "reference_rate") return "Reference";
  if (quote.status === "live" && now - Date.parse(quote.timestamp) <= 60_000 && quote.delay_seconds <= 60) return "Live";
  return quote.status === "delayed" ? "Delayed" : "Last quote";
}

export const LiveMacroTicker: React.FC = () => {
  const [quotes, setQuotes] = useState(readCache);
  const [now, setNow] = useState(Date.now);
  const [pending, setPending] = useState(true);
  const [hiddenOnScroll, setHiddenOnScroll] = useState(false);
  const rail = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    const onScroll = () => setHiddenOnScroll(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    const clock = window.setInterval(() => setNow(Date.now()), 5000);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearInterval(clock);
      request.current?.abort();
      request.current = null;
    };
  }, []);

  useVisibilityInterval(async () => {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 6500);
    try {
      const response = await fetch(priceUrl, { signal: controller.signal, headers: { Accept: "application/json" } });
      if (!response.ok) return;
      const data: unknown = await response.json();
      if (controller.signal.aborted) return;
      const next = parseQuotes(data, Date.now());
      // Older responses can arrive from the edge cache. Keep the newer observation.
      setQuotes(previous => {
        const merged = { ...previous };
        for (const [symbol, quote] of Object.entries(next)) {
          if (!previous[symbol] || Date.parse(quote.timestamp) >= Date.parse(previous[symbol].timestamp)) merged[symbol] = quote;
        }
        return parseQuotes(Object.values(merged), Date.now());
      });
    } catch {
      // The last valid observations stay visible and age out independently.
    } finally {
      window.clearTimeout(timeout);
      if (request.current === controller) {
        request.current = null;
        setPending(false);
        setNow(Date.now());
      }
    }
  }, refreshInterval);

  useEffect(() => {
    if (!Object.keys(quotes).length) return;
    try { localStorage.setItem(cacheKey, JSON.stringify(Object.values(quotes))); } catch { /* Storage is optional. */ }
  }, [quotes]);

  const visibleQuotes = parseQuotes(Object.values(quotes), now);
  function scrollRail(direction: number) {
    rail.current?.scrollBy({ left: direction * 320, behavior: "instant" });
  }

  return (
    <section
      aria-label="IFXTrades market quotes"
      aria-hidden={hiddenOnScroll}
      inert={hiddenOnScroll}
      className={`fi-ticker-strip ifx-market-ticker fixed inset-x-0 top-0 z-50 transition-transform duration-200 motion-reduce:transition-none ${hiddenOnScroll ? "-translate-y-full" : "translate-y-0"}`}
    >
      <a className="ifx-ticker-label" href="/intelligence" aria-label="IFXTrades market intelligence">
        <span className="ifx-ticker-mark" aria-hidden="true">IFX</span>
        <span>Markets</span>
      </a>
      <div className="ifx-ticker-rail" ref={rail} tabIndex={0} aria-label="Scroll market quotes">
        {instruments.map(([symbol, asset]) => {
          const quote = visibleQuotes[symbol];
          const status = quoteLabel(quote, now, pending);
          const change = quote?.change_24h_pct;
          return (
            <div key={symbol} className="ifx-ticker-quote" title={quote ? `${quote.source} · ${quote.timestamp}` : undefined}>
              <div className="flex items-center justify-between gap-2">
                <strong className="fi-ticker-sym">{symbol}</strong>
                <span className={status === "Live" ? "ifx-ticker-live" : "ifx-ticker-meta"}>{status}</span>
              </div>
              <div className="flex items-center justify-between gap-2 tabular-nums">
                <span className="ifx-ticker-value">{quote ? formatSpotQuotePrice(symbol, quote.price) : "—"}</span>
                {change != null && status === "Live"
                  ? <span className={change < 0 ? "fi-ticker-down rounded px-1" : change > 0 ? "fi-ticker-up rounded px-1" : "ifx-ticker-meta"}>{change > 0 ? "+" : ""}{change.toFixed(2)}%</span>
                  : <span className="ifx-ticker-meta">{asset}</span>}
              </div>
            </div>
          );
        })}
      </div>
      <div className="ifx-ticker-controls">
        <button type="button" aria-label="Previous quotes" onClick={() => scrollRail(-1)}><ChevronLeft size={15} /></button>
        <button type="button" aria-label="Next quotes" onClick={() => scrollRail(1)}><ChevronRight size={15} /></button>
      </div>
    </section>
  );
};
