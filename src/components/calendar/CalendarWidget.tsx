import React, { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { 
  Calendar as CalendarIcon, 
  Clock, 
  Filter, 
  Flame, 
  Search, 
  TrendingUp, 
  ShieldAlert, 
  ArrowUpRight, 
  RefreshCw, 
  CheckCircle2,
  ChevronRight,
  Sparkles,
  Zap
} from "lucide-react";

export interface MacroEconomicEvent {
  id: string;
  title: string;
  country: string;
  currency: string;
  impact: "high" | "medium" | "low";
  scheduled_at: string;
  actual?: string | null;
  forecast?: string | null;
  previous?: string | null;
  category: "inflation" | "employment" | "central_bank" | "growth" | "sentiment";
  unit?: string;
  volatilityPips?: string;
}

const DEFAULT_CALENDAR_EVENTS: MacroEconomicEvent[] = [
  {
    id: "evt-fomc-01",
    title: "FOMC Federal Funds Rate Decision & Policy Statement",
    country: "US",
    currency: "USD",
    impact: "high",
    scheduled_at: new Date(Date.now() + 1000 * 60 * 60 * 6).toISOString(),
    forecast: "4.75%",
    previous: "5.00%",
    category: "central_bank",
    volatilityPips: "60-120 pips"
  },
  {
    id: "evt-us-cpi-02",
    title: "US Core Consumer Price Index (MoM & YoY)",
    country: "US",
    currency: "USD",
    impact: "high",
    scheduled_at: new Date(Date.now() + 1000 * 60 * 60 * 18).toISOString(),
    forecast: "3.1%",
    previous: "3.2%",
    actual: null,
    category: "inflation",
    volatilityPips: "45-90 pips"
  },
  {
    id: "evt-ecb-03",
    title: "ECB Deposit Facility Rate Decision & Press Conference",
    country: "EU",
    currency: "EUR",
    impact: "high",
    scheduled_at: new Date(Date.now() + 1000 * 60 * 60 * 28).toISOString(),
    forecast: "3.25%",
    previous: "3.50%",
    actual: null,
    category: "central_bank",
    volatilityPips: "50-100 pips"
  },
  {
    id: "evt-uk-gdp-04",
    title: "UK Monthly GDP Estimate (3M/3M Change)",
    country: "GB",
    currency: "GBP",
    impact: "medium",
    scheduled_at: new Date(Date.now() + 1000 * 60 * 60 * 34).toISOString(),
    forecast: "0.2%",
    previous: "0.1%",
    actual: null,
    category: "growth",
    volatilityPips: "30-55 pips"
  },
  {
    id: "evt-us-nfp-05",
    title: "US Non-Farm Payrolls & Unemployment Rate",
    country: "US",
    currency: "USD",
    impact: "high",
    scheduled_at: new Date(Date.now() + 1000 * 60 * 60 * 52).toISOString(),
    forecast: "165K",
    previous: "142K",
    actual: null,
    category: "employment",
    volatilityPips: "70-150 pips"
  },
  {
    id: "evt-boj-06",
    title: "Bank of Japan Policy Rate & Yield Curve Summary",
    country: "JP",
    currency: "JPY",
    impact: "high",
    scheduled_at: new Date(Date.now() + 1000 * 60 * 60 * 64).toISOString(),
    forecast: "0.25%",
    previous: "0.25%",
    actual: null,
    category: "central_bank",
    volatilityPips: "80-140 pips"
  },
  {
    id: "evt-au-emp-07",
    title: "Australia Employment Change & Participation Rate",
    country: "AU",
    currency: "AUD",
    impact: "medium",
    scheduled_at: new Date(Date.now() + 1000 * 60 * 60 * 76).toISOString(),
    forecast: "25.0K",
    previous: "47.5K",
    actual: null,
    category: "employment",
    volatilityPips: "35-65 pips"
  },
  {
    id: "evt-ca-cpi-08",
    title: "Canada Consumer Price Index (CPI YoY)",
    country: "CA",
    currency: "CAD",
    impact: "medium",
    scheduled_at: new Date(Date.now() + 1000 * 60 * 60 * 88).toISOString(),
    forecast: "2.4%",
    previous: "2.5%",
    actual: null,
    category: "inflation",
    volatilityPips: "30-60 pips"
  }
];

const CURRENCY_FLAGS: Record<string, string> = {
  USD: "🇺🇸",
  EUR: "🇪🇺",
  GBP: "🇬🇧",
  JPY: "🇯🇵",
  AUD: "🇦🇺",
  CAD: "🇨🇦",
  CHF: "🇨🇭",
  NZD: "🇳🇿"
};

export const CalendarWidget: React.FC = () => {
  const [events, setEvents] = useState<MacroEconomicEvent[]>(DEFAULT_CALENDAR_EVENTS);
  const [currencyFilter, setCurrencyFilter] = useState<string>("ALL");
  const [impactFilter, setImpactFilter] = useState<"ALL" | "high" | "medium" | "low">("ALL");
  const [timeHorizon, setTimeHorizon] = useState<"ALL" | "TODAY" | "TOMORROW" | "WEEK">("WEEK");
  const [searchQuery, setSearchQuery] = useState("");
  const [countdown, setCountdown] = useState<string>("00:00:00");
  const [nextHighEvent, setNextHighEvent] = useState<MacroEconomicEvent | null>(null);

  // Fetch from backend intelligence calendar with fallback
  useEffect(() => {
    let active = true;
    const fetchCalendar = async () => {
      try {
        const res = await fetch("/api/intelligence/calendar");
        if (res.ok) {
          const data = await res.json();
          if (active && Array.isArray(data) && data.length > 0) {
            const mapped: MacroEconomicEvent[] = data.map((item: any, idx: number) => ({
              id: item.id || `cal-${idx}`,
              title: item.title || item.headline || "Economic Release",
              country: item.country || "US",
              currency: item.currency || "USD",
              impact: (item.impact === "extreme" || item.impact === "high") ? "high" : item.impact === "medium" ? "medium" : "low",
              scheduled_at: item.scheduled_at || item.published_at || new Date().toISOString(),
              actual: item.actual !== undefined && item.actual !== null ? String(item.actual) : null,
              forecast: item.forecast !== undefined && item.forecast !== null ? String(item.forecast) : null,
              previous: item.previous !== undefined && item.previous !== null ? String(item.previous) : null,
              category: "central_bank",
              volatilityPips: "40-90 pips"
            }));
            setEvents(mapped);
          }
        }
      } catch {
        // Fallback default events
      }
    };
    void fetchCalendar();
    return () => { active = false; };
  }, []);

  // Find next upcoming high impact event and run countdown
  useEffect(() => {
    const highEvents = events
      .filter(e => e.impact === "high" && new Date(e.scheduled_at).getTime() > Date.now())
      .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());
    
    const target = highEvents[0] || events[0];
    setNextHighEvent(target);

    const interval = setInterval(() => {
      if (!target) return;
      const diffMs = new Date(target.scheduled_at).getTime() - Date.now();
      if (diffMs <= 0) {
        setCountdown("LIVE NOW");
        return;
      }
      const hours = Math.floor(diffMs / (1000 * 60 * 60));
      const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
      const secs = Math.floor((diffMs % (1000 * 60)) / 1000);
      setCountdown(
        `${String(hours).padStart(2, "0")}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`
      );
    }, 1000);

    return () => clearInterval(interval);
  }, [events]);

  // Filter events
  const filteredEvents = useMemo(() => {
    const now = Date.now();
    const oneDay = 24 * 60 * 60 * 1000;

    return events.filter(e => {
      const eventTime = new Date(e.scheduled_at).getTime();

      // Currency filter
      if (currencyFilter !== "ALL" && e.currency !== currencyFilter) return false;

      // Impact filter
      if (impactFilter !== "ALL" && e.impact !== impactFilter) return false;

      // Time horizon
      if (timeHorizon === "TODAY") {
        if (eventTime < now - oneDay || eventTime > now + oneDay) return false;
      } else if (timeHorizon === "TOMORROW") {
        if (eventTime < now + oneDay || eventTime > now + 2 * oneDay) return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          e.title.toLowerCase().includes(q) ||
          e.currency.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q)
        );
      }

      return true;
    });
  }, [events, currencyFilter, impactFilter, timeHorizon, searchQuery]);

  const formatEventTime = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch {
      return "—";
    }
  };

  const formatEventDate = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
    } catch {
      return "—";
    }
  };

  return (
    <div className="w-full space-y-6">
      
      {/* 1. Live Countdown Catalyst Hero */}
      {nextHighEvent && (
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0D121D] via-[#090D15] to-[#0D121D] border border-[#D4AF37]/30 p-6 shadow-2xl">
          <div className="absolute top-0 right-0 w-96 h-96 bg-[#D4AF37]/5 rounded-full blur-3xl pointer-events-none" />
          
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative z-10">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 font-mono text-xs font-bold uppercase tracking-wider">
                <Flame className="w-3.5 h-3.5 text-rose-400 animate-pulse" />
                Immediate High-Impact Catalyst
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                {CURRENCY_FLAGS[nextHighEvent.currency] || "🌐"} {nextHighEvent.currency} — {nextHighEvent.title}
              </h2>
              <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-white/60">
                <span>Release: {formatEventDate(nextHighEvent.scheduled_at)} · {formatEventTime(nextHighEvent.scheduled_at)}</span>
                <span className="text-[#D4AF37]">Expected Volatility: {nextHighEvent.volatilityPips || "40-80 pips"}</span>
                {nextHighEvent.forecast && <span>Forecast: <strong className="text-white">{nextHighEvent.forecast}</strong></span>}
                {nextHighEvent.previous && <span>Prior: <strong className="text-white">{nextHighEvent.previous}</strong></span>}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 shrink-0">
              <div className="px-5 py-3 rounded-xl bg-[#06080D]/90 border border-white/10 text-center">
                <div className="text-[10px] font-mono uppercase tracking-widest text-white/40">Catalyst Timer</div>
                <div className="text-xl sm:text-2xl font-mono font-black text-[#D4AF37] tracking-wider">
                  {countdown}
                </div>
              </div>

              <Link
                to="/tradebook"
                className="px-5 py-3 rounded-xl bg-[#D4AF37] hover:bg-[#e6c86e] text-[#06080D] font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-2 shadow-lg shadow-[#D4AF37]/20 cursor-pointer"
              >
                Log Pre-News SL
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* 2. Controls & Filter Bar */}
      <div className="rounded-2xl bg-[#0D121D] border border-white/[0.08] p-4 sm:p-5 space-y-4">
        
        {/* Top row: Search and Time Horizon */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search event, currency, catalyst (e.g. CPI, FOMC, NFP)..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#06080D] border border-white/10 text-xs text-white placeholder-white/40 focus:border-[#D4AF37] focus:outline-none transition-all"
            />
          </div>

          <div className="flex items-center gap-2">
            {[
              { id: "TODAY", label: "Today" },
              { id: "TOMORROW", label: "Tomorrow" },
              { id: "WEEK", label: "This Week" },
              { id: "ALL", label: "All Releases" }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setTimeHorizon(tab.id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                  timeHorizon === tab.id
                    ? "bg-[#D4AF37] text-[#06080D] shadow-md shadow-[#D4AF37]/20"
                    : "bg-white/[0.03] text-white/60 hover:text-white hover:bg-white/[0.06]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Bottom row: Currency pills & Impact selector */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/[0.06]">
          {/* Currency Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-mono text-white/40 mr-2">G8 Currencies:</span>
            {["ALL", "USD", "EUR", "GBP", "JPY", "AUD", "CAD", "CHF"].map(c => (
              <button
                key={c}
                onClick={() => setCurrencyFilter(c)}
                className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold transition-all cursor-pointer ${
                  currencyFilter === c
                    ? "bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/50"
                    : "bg-white/[0.02] text-white/50 hover:text-white border border-white/[0.04]"
                }`}
              >
                {c !== "ALL" && (CURRENCY_FLAGS[c] + " ")}{c}
              </button>
            ))}
          </div>

          {/* Impact Selector */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-white/40">Volatility Impact:</span>
            <button
              onClick={() => setImpactFilter("ALL")}
              className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold cursor-pointer ${
                impactFilter === "ALL" ? "bg-white/20 text-white" : "text-white/40 hover:text-white"
              }`}
            >
              All
            </button>
            <button
              onClick={() => setImpactFilter("high")}
              className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold flex items-center gap-1 cursor-pointer ${
                impactFilter === "high" ? "bg-rose-500/20 text-rose-400 border border-rose-500/40" : "text-rose-400/60 hover:text-rose-400"
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
              High
            </button>
            <button
              onClick={() => setImpactFilter("medium")}
              className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold flex items-center gap-1 cursor-pointer ${
                impactFilter === "medium" ? "bg-amber-500/20 text-amber-400 border border-amber-500/40" : "text-amber-400/60 hover:text-amber-400"
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              Medium
            </button>
          </div>
        </div>

      </div>

      {/* 3. Event Schedule Feed Table */}
      <div className="rounded-2xl bg-[#0D121D] border border-white/[0.08] overflow-hidden shadow-2xl">
        <div className="p-4 border-b border-white/[0.06] bg-[#06080D]/60 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white">
            <CalendarIcon className="w-4 h-4 text-[#D4AF37]" />
            <span>Macroeconomic Event Wire ({filteredEvents.length} events scheduled)</span>
          </div>
          <span className="text-[11px] font-mono text-emerald-400 flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            Institutional Telemetry Active
          </span>
        </div>

        {filteredEvents.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <ShieldAlert className="w-8 h-8 text-white/30 mx-auto" />
            <h4 className="text-sm font-bold text-white">No Macro Events Matching Criteria</h4>
            <p className="text-xs text-white/40">Try adjusting your currency or volatility filters above.</p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.04]">
            {filteredEvents.map(event => {
              const isHigh = event.impact === "high";
              const isMedium = event.impact === "medium";

              return (
                <div 
                  key={event.id}
                  className="p-4 sm:p-5 hover:bg-white/[0.02] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  {/* Left: Timing & Event Details */}
                  <div className="flex items-start gap-4">
                    <div className="w-20 shrink-0 text-left">
                      <div className="text-xs font-bold text-white font-mono">{formatEventTime(event.scheduled_at)}</div>
                      <div className="text-[10px] text-white/40 font-mono">{formatEventDate(event.scheduled_at)}</div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-base">{CURRENCY_FLAGS[event.currency] || "🌐"}</span>
                        <span className="text-xs font-bold font-mono text-white/90">{event.currency}</span>
                        <span className={`px-2 py-0.5 rounded text-[9px] font-mono font-black uppercase tracking-wider ${
                          isHigh 
                            ? "bg-rose-500/10 text-rose-400 border border-rose-500/30" 
                            : isMedium 
                            ? "bg-amber-500/10 text-amber-400 border border-amber-500/30"
                            : "bg-slate-500/10 text-slate-400 border border-slate-500/20"
                        }`}>
                          {event.impact}
                        </span>
                        {event.volatilityPips && (
                          <span className="text-[10px] font-mono text-[#D4AF37]/80 hidden md:inline">
                            [{event.volatilityPips}]
                          </span>
                        )}
                      </div>

                      <h4 className="text-sm font-bold text-white tracking-wide">
                        {event.title}
                      </h4>
                    </div>
                  </div>

                  {/* Right: Actual / Forecast / Prior & Action */}
                  <div className="flex items-center gap-6 self-end sm:self-center shrink-0">
                    <div className="grid grid-cols-3 gap-3 text-right font-mono text-xs">
                      <div>
                        <div className="text-[9px] uppercase tracking-wider text-white/40">Actual</div>
                        <div className={`font-bold ${event.actual ? "text-emerald-400" : "text-white/40"}`}>
                          {event.actual || "—"}
                        </div>
                      </div>
                      <div>
                        <div className="text-[9px] uppercase tracking-wider text-white/40">Forecast</div>
                        <div className="text-white/80 font-medium">
                          {event.forecast || "—"}
                        </div>
                      </div>
                      <div>
                        <div className="text-[9px] uppercase tracking-wider text-white/40">Prior</div>
                        <div className="text-white/50">
                          {event.previous || "—"}
                        </div>
                      </div>
                    </div>

                    <Link
                      to="/tradebook"
                      title="Log trade around this release in Trading Journal"
                      className="p-2 rounded-lg bg-white/[0.03] hover:bg-[#D4AF37]/20 text-white/40 hover:text-[#D4AF37] transition-all cursor-pointer border border-white/[0.06]"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Calendar Footer Funnel Action */}
        <div className="p-6 rounded-2xl bg-gradient-to-r from-[#0D121D] to-[#06080D] border border-[#D4AF37]/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-mono font-bold uppercase tracking-wider text-[#D4AF37] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4" />
              Automated News Volatility Protection
            </div>
            <p className="text-xs text-white/60">
              Need automated algorithms that suspend execution 15 minutes before High-Impact FOMC &amp; NFP releases?
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/algorithms"
              className="px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-white font-mono text-xs uppercase tracking-wider font-bold transition-all"
            >
              Custom Algos
            </Link>
            <Link
              to="/webinars"
              className="px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#06080D] font-mono text-xs uppercase tracking-wider font-black hover:bg-[#e6c86e] transition-all shadow-md shadow-[#D4AF37]/20"
            >
              Sunday Webinar
            </Link>
          </div>
        </div>

      </div>

    </div>
  );
};
