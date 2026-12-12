import React, { useEffect, useRef, useState } from "react";
import { useTheme } from "../../contexts/ThemeContext";

const SYMBOLS = [
  { proName: "FX_IDC:EURUSD", title: "EUR/USD" },
  { proName: "FX_IDC:GBPUSD", title: "GBP/USD" },
  { proName: "FX_IDC:USDJPY", title: "USD/JPY" },
  { proName: "FX_IDC:AUDUSD", title: "AUD/USD" },
  { proName: "FX_IDC:USDCAD", title: "USD/CAD" },
  { proName: "FX_IDC:USDCHF", title: "USD/CHF" },
  { proName: "OANDA:XAUUSD", title: "Gold/USD" },
  { proName: "OANDA:XAGUSD", title: "Silver/USD" },
  { proName: "BITSTAMP:BTCUSD", title: "BTC/USD" },
  { proName: "BITSTAMP:ETHUSD", title: "ETH/USD" },
];

// TradingView owns the quote connection, exchange/session labels and attribution.
// Its public embed avoids spending our API quota once for every site visitor.
export const LiveMacroTicker: React.FC = () => {
  const { resolvedTheme } = useTheme();
  const host = useRef<HTMLDivElement>(null);
  const [hiddenOnScroll, setHiddenOnScroll] = useState(false);
  const [state, setState] = useState<"loading" | "ready" | "unavailable">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const onScroll = () => setHiddenOnScroll(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    setState("loading");
    let disposed = false;
    let frame: HTMLIFrameElement | null = null;
    const ready = () => {
      if (disposed) return;
      window.clearTimeout(timeout);
      setState("ready");
    };
    const timeout = window.setTimeout(() => setState("unavailable"), 15000);
    const observer = new MutationObserver(() => {
      const nextFrame = container.querySelector("iframe");
      if (nextFrame && nextFrame !== frame) {
        frame = nextFrame;
        frame.title = "Market quotes by TradingView";
        frame.addEventListener("load", ready);
      }
    });
    observer.observe(container, { childList: true, subtree: true });
    const script = document.createElement("script");
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js";
    script.async = true;
    script.onerror = () => {
      if (!disposed) {
        window.clearTimeout(timeout);
        setState("unavailable");
      }
    };
    script.textContent = JSON.stringify({
      symbols: SYMBOLS,
      showSymbolLogo: true,
      isTransparent: true,
      displayMode: "regular",
      colorTheme: resolvedTheme === "pearl" ? "light" : "dark",
      locale: "en",
    });
    container.appendChild(script);
    return () => {
      disposed = true;
      window.clearTimeout(timeout);
      observer.disconnect();
      frame?.removeEventListener("load", ready);
      script.onerror = null;
      container.replaceChildren();
    };
  }, [resolvedTheme, attempt]);

  return (
    <div
      role="region"
      aria-label="Market quotes"
      aria-hidden={hiddenOnScroll}
      inert={hiddenOnScroll}
      className={`fi-ticker-strip fixed top-0 inset-x-0 z-50 h-[86px] transition-transform duration-200 ${
        hiddenOnScroll ? "-translate-y-full pointer-events-none" : "translate-y-0"
      }`}
    >
      <div className="relative h-[58px]">
        <div ref={host} className="tradingview-widget-container h-full w-full" />
        {state !== "ready" && (
          <div role="status" className="absolute inset-0 flex items-center justify-center gap-3 bg-[var(--ifx-bg)] text-xs text-[var(--ifx-text)]">
            <span>{state === "loading" ? "Loading market quotes…" : "Market quotes unavailable"}</span>
            {state === "unavailable" && (
              <button type="button" className="underline" onClick={() => setAttempt(value => value + 1)}>Retry</button>
            )}
          </div>
        )}
      </div>
      <div className="flex h-7 items-center justify-center text-[11px] text-[var(--ifx-text-muted)]">
        <a href="https://www.tradingview.com/markets/currencies/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
          Track all markets on TradingView
        </a>
      </div>
    </div>
  );
};
