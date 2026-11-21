import React, { useEffect, useRef, useState } from "react";
import { 
  Calendar as CalendarIcon, 
  Clock, 
  Globe, 
  Filter, 
  AlertTriangle, 
  Info, 
  ChevronRight,
  TrendingUp,
  ShieldCheck,
  RefreshCw
} from "lucide-react";

export const CalendarWidget: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let scriptElement: HTMLScriptElement | null = null;
    try {
      if (containerRef.current) {
        containerRef.current.innerHTML = "";
        
        scriptElement = document.createElement("script");
        scriptElement.src = "https://s3.tradingview.com/external-embedding/embed-widget-events.js";
        scriptElement.async = true;
        scriptElement.type = "text/javascript";
        scriptElement.innerHTML = JSON.stringify({
          colorTheme: "dark",
          isTransparent: true,
          width: "100%",
          height: "100%",
          locale: "en",
          importanceFilter: "0,1", // High and Medium impact events
          currencyFilter: "USD,EUR,GBP,JPY,AUD,CAD,CHF"
        });

        scriptElement.onload = () => setIsLoaded(true);
        scriptElement.onerror = () => setLoadError(true);

        containerRef.current.appendChild(scriptElement);
      }
    } catch (err) {
      console.error("Failed to mount TradingView calendar widget:", err);
      setLoadError(true);
    }

    return () => {
      if (containerRef.current) {
        containerRef.current.innerHTML = "";
      }
    };
  }, []);

  return (
    <div className="w-full relative min-h-[680px] rounded-2xl bg-[#0D121D] border border-white/[0.08] overflow-hidden shadow-2xl flex flex-col">
      {/* Top Header Bar */}
      <div className="p-4 sm:p-5 border-b border-white/[0.06] bg-[#06080D]/80 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
            <CalendarIcon className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-[#F8FAFC] tracking-wide">
                Live Macroeconomic Catalyst Stream
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-mono text-[9px] font-black uppercase">
                Live Feed
              </span>
            </div>
            <p className="text-[11px] text-white/50 font-mono">
              Filtered for High & Medium Volatility Events Across G8 Currencies
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-mono text-white/40">
          <Clock className="w-3.5 h-3.5 text-[#D4AF37]" />
          <span>Local Timezone Auto-Detected</span>
        </div>
      </div>

      {/* Embedded Widget Area */}
      <div className="flex-1 w-full relative min-h-[620px] p-2 sm:p-4">
        {loadError ? (
          <div className="h-full min-h-[400px] flex flex-col items-center justify-center text-center p-8 space-y-4">
            <AlertTriangle className="w-10 h-10 text-amber-400" />
            <h3 className="text-lg font-bold text-white">Live Calendar Feed Interrupted</h3>
            <p className="text-xs text-white/60 max-w-md">
              Unable to load real-time macro calendar. Please check your network connection or ad-blocker settings.
            </p>
            <button 
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-[#D4AF37] text-[#06080D] font-bold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reload Feed
            </button>
          </div>
        ) : (
          <div className="tradingview-widget-container h-full w-full" ref={containerRef}>
            <div className="tradingview-widget-container__widget h-full w-full"></div>
          </div>
        )}
      </div>

      {/* Attribution & Legal Compliance Footer */}
      <div className="px-5 py-3 border-t border-white/[0.06] bg-[#06080D]/90 flex flex-wrap items-center justify-between gap-3 text-[10px] text-white/40 font-mono">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>Verified Economic Event Stream • Consensus & Prior Values Sourced in Real-Time</span>
        </div>
        <div>
          <span>Data Stream Powered by TradingView Events Engine</span>
        </div>
      </div>
    </div>
  );
};
