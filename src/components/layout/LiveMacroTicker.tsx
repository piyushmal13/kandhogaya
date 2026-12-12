import React, { useEffect, useRef, useState } from "react";
import { useVisibilityInterval } from "../../hooks/useVisibilityInterval";
import { normalizeMarketQuote } from "../../services/marketService";
import { formatSpotQuotePrice } from "../../utils/formatQuote";
import type { WebsiteMarketQuote } from "../../../ifx-os/website/contracts/types";

const instruments = ["EUR/USD", "GBP/USD", "USD/JPY", "XAU/USD", "BTC/USD", "ETH/USD", "AUD/USD", "USD/CAD", "USD/CHF"];
const priceUrl = `/api/intelligence/market?symbols=${instruments.join(",")}`;
const cacheKey = "ifx-market-ticker-live-v1";
const refreshInterval = 15_000;
const maxQuoteAge = 60_000;
const quoteWidth = 160;
type Quotes = Record<string, WebsiteMarketQuote>;

function parseQuotes(data: unknown, now: number): Quotes {
  if (!Array.isArray(data)) return {};
  const quotes: Quotes = {};
  for (const item of data) {
    const quote = normalizeMarketQuote(item);
    if (!quote || quote.price === null || !instruments.includes(quote.symbol)) continue;
    if (quote.status !== "live" || quote.delay_seconds * 1000 > maxQuoteAge) continue;
    const age = now - Date.parse(quote.timestamp);
    if (!Number.isFinite(age) || age < -5_000 || age >= maxQuoteAge) continue;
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

export const LiveMacroTicker: React.FC = () => {
  const [quotes, setQuotes] = useState(readCache);
  const [now, setNow] = useState(Date.now);
  const [pending, setPending] = useState(true);
  const [hiddenOnScroll, setHiddenOnScroll] = useState(false);
  const rail = useRef<HTMLDivElement>(null);
  const [railWidth, setRailWidth] = useState(0);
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

  useEffect(() => {
    const element = rail.current;
    if (!element) return;
    const measure = () => setRailWidth(element.clientWidth);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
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
  const liveQuotes = instruments.flatMap(symbol => visibleQuotes[symbol] ? [visibleQuotes[symbol]] : []);
  const repetitions = liveQuotes.length ? Math.max(1, Math.ceil(railWidth / (liveQuotes.length * quoteWidth))) : 0;

  return (
    <section
      aria-label="IFXTrades market quotes"
      aria-hidden={hiddenOnScroll}
      inert={hiddenOnScroll}
      className={`fi-ticker-strip ifx-market-ticker fixed inset-x-0 top-0 z-50 transition-transform duration-200 motion-reduce:transition-none ${hiddenOnScroll ? "-translate-y-full" : "translate-y-0"}`}
    >
      <div className="ifx-ticker-rail" ref={rail} tabIndex={0} aria-label="Live market quotes">
        {liveQuotes.length ? (
          <div
            className="ifx-ticker-loop"
            style={{ animationDuration: `${liveQuotes.length * repetitions * 4}s` }}
          >
            {Array.from({ length: repetitions * 2 }, (_, copy) => (
              <div key={copy} className={`ifx-ticker-group ${copy > 0 ? "ifx-ticker-copy" : ""}`} aria-hidden={copy > 0 || undefined}>
                {liveQuotes.map(quote => {
                  const change = quote.change_24h_pct;
                  return (
                    <div key={quote.symbol} className="ifx-ticker-quote" title={`${quote.source} · ${quote.timestamp}`}>
                      <strong className="fi-ticker-sym">{quote.symbol}</strong>
                      <span className="ifx-ticker-value">{formatSpotQuotePrice(quote.symbol, quote.price)}</span>
                      {change != null && (
                        <span className={change < 0 ? "fi-ticker-down rounded px-1" : change > 0 ? "fi-ticker-up rounded px-1" : ""}>
                          {change > 0 ? "+" : ""}{change.toFixed(2)}%
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        ) : (
          <p className="ifx-ticker-empty" role="status">{pending ? "Connecting to market feed" : "Live quotes unavailable"}</p>
        )}
      </div>
    </section>
  );
};
