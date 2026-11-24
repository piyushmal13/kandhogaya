import React, { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { 
  Calendar as CalendarIcon, 
  Flame, 
  Search, 
  ShieldAlert, 
  ArrowUpRight, 
  RefreshCw,
  ChevronRight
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

const zonedDayStart = (date: Date, timeZone: string): number => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(date);
  const part = (type: string) => Number(parts.find(item => item.type === type)?.value || 0);
  const year = part("year");
  const month = part("month");
  const day = part("day");
  const utcGuess = Date.UTC(year, month - 1, day);
  const localAtGuess = new Intl.DateTimeFormat("en-US", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
  }).formatToParts(new Date(utcGuess));
  const get = (type: string) => Number(localAtGuess.find(item => item.type === type)?.value || 0);
  const representedAsUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return utcGuess - (representedAsUtc - utcGuess);
};

export const CalendarWidget: React.FC = () => {
  const [events, setEvents] = useState<MacroEconomicEvent[]>([]);
  const [feedState, setFeedState] = useState<"loading" | "available" | "unavailable">("loading");
  const [currencyFilter, setCurrencyFilter] = useState<string>("ALL");
  const [countryFilter, setCountryFilter] = useState<string>("ALL");
  const [timezone, setTimezone] = useState<string>(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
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
        if (!res.ok) throw new Error(`Calendar feed returned ${res.status}`);
        const payload = await res.json();
        const rows = Array.isArray(payload) ? payload : Array.isArray(payload?.events) ? payload.events : [];
        const mapped: MacroEconomicEvent[] = rows.flatMap((item: any, idx: number) => {
          const scheduledAt = typeof item?.scheduled_at === "string" ? item.scheduled_at
            : typeof item?.date === "string" ? item.date : "";
          const title = typeof item?.title === "string" ? item.title
            : typeof item?.headline === "string" ? item.headline : "";
          if (!title || !scheduledAt || !Number.isFinite(Date.parse(scheduledAt))) return [];
          const rawImpact = String(item?.impact || "").toLowerCase();
          const rawCategory = String(item?.category || "").toLowerCase();
          const category: MacroEconomicEvent["category"] =
            ["inflation", "employment", "central_bank", "growth", "sentiment"].includes(rawCategory)
              ? rawCategory as MacroEconomicEvent["category"] : "sentiment";
          return [{
            id: String(item?.id || `calendar-${idx}`), title,
            country: String(item?.country || "—"), currency: String(item?.currency || "—"),
            impact: rawImpact === "extreme" || rawImpact === "high" ? "high"
              : rawImpact === "medium" ? "medium" : "low",
            scheduled_at: scheduledAt,
            actual: item?.actual == null ? null : String(item.actual),
            forecast: item?.forecast == null ? null : String(item.forecast),
            previous: item?.previous == null ? null : String(item.previous),
            category,
            ...(typeof item?.volatilityPips === "string" ? { volatilityPips: item.volatilityPips } : {})
          }];
        });
        if (active) {
          setEvents(mapped);
          setFeedState("available");
        }
      } catch {
        if (active) { setEvents([]); setFeedState("unavailable"); }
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

    const target = highEvents[0] || null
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
      if (countryFilter !== "ALL" && e.country !== countryFilter) return false;

      // Impact filter
      if (impactFilter !== "ALL" && e.impact !== impactFilter) return false;

      // Time horizon
      const todayStart = zonedDayStart(new Date(), timezone);
      const tomorrowStart = zonedDayStart(new Date(todayStart + 36 * 60 * 60 * 1000), timezone);
      const nextDayStart = zonedDayStart(new Date(tomorrowStart + 36 * 60 * 60 * 1000), timezone);
      if (timeHorizon === "TODAY" && (eventTime < todayStart || eventTime >= tomorrowStart)) return false;
      if (timeHorizon === "TOMORROW" && (eventTime < tomorrowStart || eventTime >= nextDayStart)) return false;
      if (timeHorizon === "WEEK" && (eventTime < now || eventTime > now + 7 * oneDay)) return false;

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
  }, [events, currencyFilter, countryFilter, impactFilter, timeHorizon, searchQuery, timezone]);

  const formatEventTime = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", timeZone: timezone });
    } catch {
      return "—";
    }
  };

  const formatEventDate = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric", timeZone: timezone });
    } catch {
      return "—";
    }
  };

  return (
    <div className="w-full space-y-6 ifx-calendar-widget">

      {/* 1. Live Countdown Catalyst Hero */}
      {nextHighEvent && (
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0D121D] via-[#090D15] to-[#0D121D] border border-[#D4AF37]/30 p-6 shadow-2xl">
          <div className="absolute top-0 right-0 w-96 h-96 bg-[#D4AF37]/5 rounded-full blur-3xl pointer-events-none" />

          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative z-10">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 font-mono text-xs font-bold uppercase tracking-wider">
                <Flame className="w-3.5 h-3.5 text-rose-400 animate-pulse" />
                Next scheduled high-impact release
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                {CURRENCY_FLAGS[nextHighEvent.currency] || "🌐"} {nextHighEvent.currency} — {nextHighEvent.title}
              </h2>
              <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-white/60">
                <span>Release: {formatEventDate(nextHighEvent.scheduled_at)} · {formatEventTime(nextHighEvent.scheduled_at)}</span>
                {nextHighEvent.volatilityPips && <span className="text-[#D4AF37]">Source estimate: {nextHighEvent.volatilityPips}</span>}
                {nextHighEvent.forecast && <span>Forecast: <strong className="text-white">{nextHighEvent.forecast}</strong></span>}
                {nextHighEvent.previous && <span>Prior: <strong className="text-white">{nextHighEvent.previous}</strong></span>}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 shrink-0">
              <div className="px-5 py-3 rounded-xl bg-[#06080D]/90 border border-white/10 text-center">
                <div className="text-[10px] font-mono uppercase tracking-widest text-white/40">Time to release</div>
                <div className="text-xl sm:text-2xl font-mono font-black text-[#D4AF37] tracking-wider">
                  {countdown}
                </div>
              </div>

              <Link
                to="/journal"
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

          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="calendar-timezone">Calendar timezone</label>
            <select id="calendar-timezone" value={timezone} onChange={event => setTimezone(event.target.value)}
              className="rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none">
              {[...new Set([timezone, "UTC", "Asia/Kolkata", "Europe/London", "America/New_York", "Asia/Tokyo"])].map(zone => <option key={zone} value={zone}>{zone === timezone ? `${zone} · selected` : zone}</option>)}
            </select>
            {[
              { id: "TODAY", label: "Today" },
              { id: "TOMORROW", label: "Tomorrow" },
              { id: "WEEK", label: "This Week" },
              { id: "ALL", label: "All Releases" }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setTimeHorizon(tab.id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${timeHorizon === tab.id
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
                className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold transition-all cursor-pointer ${currencyFilter === c
                  ? "bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/50"
                  : "bg-white/[0.02] text-white/50 hover:text-white border border-white/[0.04]"
                  }`}
              >
                {c !== "ALL" && (CURRENCY_FLAGS[c] + " ")}{c}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <label className="text-[11px] font-mono text-white/40 mr-2" htmlFor="calendar-country">Country:</label>
            <select id="calendar-country" value={countryFilter} onChange={event => setCountryFilter(event.target.value)}
              className="rounded-md border border-white/10 bg-[#06080D] px-2.5 py-1.5 text-xs text-white focus:border-[#D4AF37] focus:outline-none">
              <option value="ALL">All countries</option>
              {[...new Set(events.map(event => event.country).filter(country => country && country !== "—"))].sort().map(country => <option key={country} value={country}>{country}</option>)}
            </select>
          </div>

          {/* Impact Selector */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-white/40">Volatility Impact:</span>
            <button
              onClick={() => setImpactFilter("ALL")}
              className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold cursor-pointer ${impactFilter === "ALL" ? "bg-white/20 text-white" : "text-white/40 hover:text-white"
                }`}
            >
              All
            </button>
            <button
              onClick={() => setImpactFilter("high")}
              className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold flex items-center gap-1 cursor-pointer ${impactFilter === "high" ? "bg-rose-500/20 text-rose-400 border border-rose-500/40" : "text-rose-400/60 hover:text-rose-400"
                }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
              High
            </button>
            <button
              onClick={() => setImpactFilter("medium")}
              className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold flex items-center gap-1 cursor-pointer ${impactFilter === "medium" ? "bg-amber-500/20 text-amber-400 border border-amber-500/40" : "text-amber-400/60 hover:text-amber-400"
                }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              Medium
            </button>
            <button
              onClick={() => setImpactFilter("low")}
              className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold flex items-center gap-1 cursor-pointer ${impactFilter === "low" ? "bg-slate-500/20 text-slate-300 border border-slate-500/40" : "text-slate-400/60 hover:text-slate-300"}`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
              Low
            </button>
          </div>
        </div>

      </div>

      {/* 3. Event Schedule Feed Table */}
      <div className="rounded-2xl bg-[#0D121D] border border-white/[0.08] overflow-hidden shadow-2xl">
        <div className="p-4 border-b border-white/[0.06] bg-[#06080D]/60 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white">
            <CalendarIcon className="w-4 h-4 text-[#D4AF37]" />
            <span>Scheduled economic releases ({filteredEvents.length} events scheduled)</span>
          </div>
          <span className={`text-[11px] font-mono flex items-center gap-1.5 ${feedState === "available" ? "text-emerald-400" : "text-amber-400"}`}>
            <span className={`h-2 w-2 rounded-full ${feedState === "available" ? "bg-emerald-400" : "bg-amber-400"}`} />
            {feedState === "loading" ? "Checking source feed" : feedState === "available" ? "Calendar endpoint responding" : "Source feed unavailable"}
          </span>
        </div>

        {filteredEvents.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <ShieldAlert className="w-8 h-8 text-white/30 mx-auto" />
            <h4 className="text-sm font-bold text-white">{feedState === "loading" ? "Loading calendar events" : feedState === "unavailable" ? "Calendar source currently unavailable" : events.length === 0 ? "No events in the source response" : "No events match these filters"}</h4>
            <p className="text-xs text-white/40">{feedState === "unavailable" ? "No sample events are substituted. Please try again when the connected source is available." : events.length === 0 ? "The connected endpoint returned no events. Sample releases are never inserted." : "Adjust the date, currency or impact filters to broaden your results."}</p>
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
                        <span className={`px-2 py-0.5 rounded text-[9px] font-mono font-black uppercase tracking-wider ${isHigh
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
              Plan around scheduled news
            </div>
            <p className="text-xs text-white/60">
              Review scheduled releases alongside your own trading plan. Event data and availability depend on the connected source.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/journal"
              className="px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-white font-mono text-xs uppercase tracking-wider font-bold transition-all"
            >
              Trading Journal
            </Link>
            <Link
              to="/research"
              className="px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#06080D] font-mono text-xs uppercase tracking-wider font-black hover:bg-[#e6c86e] transition-all shadow-md shadow-[#D4AF37]/20"
            >
              Read Research
            </Link>
          </div>
        </div>

      </div>

    </div>
  );
};
