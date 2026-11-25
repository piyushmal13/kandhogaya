import React, { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import {
  Calendar as CalendarIcon,
  Flame,
  Search,
  ShieldAlert,
  ArrowUpRight,
  ChevronRight,
} from "lucide-react";
import { ExplainWithAiButton } from "../intelligence/AiEventExplainerModal";
import { BrokerSponsorSlot } from "../ads/BrokerSponsorSlot";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

type TimeHorizon = "ALL" | "TODAY" | "TOMORROW" | "WEEK";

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
  source?: string;
  sourceUrl?: string;
}

const DEFAULT_CALENDAR_EVENTS: MacroEconomicEvent[] = [];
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
  const [feedStatus, setFeedStatus] = useState<"loading" | "available" | "unavailable">("loading");
  const [currencyFilter, setCurrencyFilter] = useState<string>("ALL");
  const [impactFilter, setImpactFilter] = useState<"ALL" | "high" | "medium" | "low">("ALL");
  const [timeHorizon, setTimeHorizon] = useState<TimeHorizon>("WEEK");
  const [searchQuery, setSearchQuery] = useState("");
  const [countdown, setCountdown] = useState<string>("00:00:00");
  const [nextHighEvent, setNextHighEvent] = useState<MacroEconomicEvent | null>(null);

  // Load calendar records from the backend. Never fabricate future releases when the feed is empty.
  useEffect(() => {
    let active = true;
    const fetchCalendar = async () => {
      try {
        const res = await fetch("/api/intelligence/calendar");
        if (!res.ok) throw new Error(`Calendar service returned ${res.status}`);
        const data: unknown = await res.json();
        if (!Array.isArray(data)) throw new Error("Calendar service returned an unexpected response");
        const validCategories = new Set<MacroEconomicEvent["category"]>([
          "inflation",
          "employment",
          "central_bank",
          "growth",
          "sentiment",
        ]);
        const mapped: MacroEconomicEvent[] = [];
        for (let idx = 0; idx < data.length; idx += 1) {
          const item = data[idx];
          if (!isRecord(item)) continue;
          const title = typeof item.title === "string" && item.title.trim()
            ? item.title.trim()
            : typeof item.headline === "string" && item.headline.trim()
            ? item.headline.trim()
            : typeof item.event_name === "string" && item.event_name.trim()
            ? item.event_name.trim()
            : "";
          const scheduledAt = typeof item.scheduled_at === "string"
            ? item.scheduled_at
            : typeof item.scheduled_time === "string"
            ? item.scheduled_time
            : "";
          const currency = typeof item.currency === "string" ? item.currency.trim() : "";
          if (!title || !scheduledAt || !currency) continue;

          const impactStr = typeof item.impact === "string" ? item.impact.toLowerCase() : "low";
          const impact: MacroEconomicEvent["impact"] =
            impactStr === "extreme" || impactStr === "high"
              ? "high"
              : impactStr === "medium"
              ? "medium"
              : "low";
          const catStr = typeof item.category === "string" ? item.category : "growth";
          const category: MacroEconomicEvent["category"] = validCategories.has(
            catStr as MacroEconomicEvent["category"]
          )
            ? (catStr as MacroEconomicEvent["category"])
            : "growth";

          mapped.push({
            id: typeof item.id === "string" && item.id ? item.id : `cal-${idx}`,
            title,
            country: typeof item.country === "string" && item.country ? item.country : "—",
            currency,
            impact,
            scheduled_at: scheduledAt,
            actual: item.actual !== undefined && item.actual !== null ? String(item.actual) : null,
            forecast: item.forecast !== undefined && item.forecast !== null ? String(item.forecast) : null,
            previous: item.previous !== undefined && item.previous !== null ? String(item.previous) : null,
            category,
            volatilityPips: item.volatilityPips ? String(item.volatilityPips) : undefined,
            source: typeof item.source === "string" && item.source ? item.source : undefined,
            sourceUrl:
              typeof item.source_url === "string" && /^https?:\/\//i.test(item.source_url)
                ? item.source_url
                : undefined,
          });
        }
        if (active) {
          setEvents(mapped);
          setFeedStatus("available");
        }
      } catch (error) {
        console.error("Economic calendar feed unavailable:", error);
        if (active) {
          setEvents([]);
          setFeedStatus("unavailable");
        }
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

    const target = highEvents[0] || null;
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
      } else if (timeHorizon === "WEEK") {
        if (eventTime < now || eventTime > now + 7 * oneDay) return false;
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
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0D121D] via-[#090D15] to-[#0D121D] border border-[#D4AF37]/30 p-6 shadow-2xl"
        >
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
              <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums text-[#CBD5E1]">
                <span>Release: {formatEventDate(nextHighEvent.scheduled_at)} · {formatEventTime(nextHighEvent.scheduled_at)}</span>
                {nextHighEvent.volatilityPips && <span className="text-[#D4AF37]">Expected Volatility: {nextHighEvent.volatilityPips}</span>}
                {nextHighEvent.forecast && <span>Forecast: <strong className="text-white">{nextHighEvent.forecast}</strong></span>}
                {nextHighEvent.previous && <span>Prior: <strong className="text-white">{nextHighEvent.previous}</strong></span>}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <div className="px-5 py-3 rounded-xl bg-[#06080D]/90 border border-white/10 text-center">
                <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400">Catalyst Timer</div>
                <div className="text-xl sm:text-2xl font-mono font-black tabular-nums text-[#D4AF37] tracking-wider">
                  {countdown}
                </div>
              </div>

              <ExplainWithAiButton
                title={nextHighEvent.title}
                eventName={nextHighEvent.title}
                currency={nextHighEvent.currency}
                impact={nextHighEvent.impact}
                forecast={nextHighEvent.forecast}
                previous={nextHighEvent.previous}
                actual={nextHighEvent.actual}
                scheduledTime={nextHighEvent.scheduled_at}
                sourceName={nextHighEvent.source || "IFXTrades Market Desk"}
                label="Explain With AI Desk"
                size="md"
              />

              <Link
                to="/tradebook"
                className="px-5 py-3 rounded-xl bg-[#D4AF37] hover:bg-[#e6c86e] text-[#06080D] font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-2 shadow-lg shadow-[#D4AF37]/20 cursor-pointer"
              >
                Log Pre-News SL
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </motion.div>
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
            {([
              { id: "TODAY", label: "Today" },
              { id: "TOMORROW", label: "Tomorrow" },
              { id: "WEEK", label: "This Week" },
              { id: "ALL", label: "All Releases" }
            ] as const satisfies ReadonlyArray<{ id: TimeHorizon; label: string }>).map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTimeHorizon(tab.id)}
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
          </div>
        </div>

      </div>

      {/* Calendar CRM Sponsor Banner */}
      <BrokerSponsorSlot placement="calendar_banner" />

      {/* 3. Event Schedule Feed Table */}
      <div className="rounded-2xl bg-[#0D121D] border border-white/[0.08] overflow-hidden shadow-2xl">
        <div className="p-4 border-b border-white/[0.06] bg-[#06080D]/60 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white">
            <CalendarIcon className="w-4 h-4 text-[#D4AF37]" />
            <span>Macroeconomic Event Wire ({filteredEvents.length} events scheduled)</span>
          </div>
          <span className={`text-[11px] font-mono flex items-center gap-1.5 ${feedStatus === "available" ? "text-emerald-400" : feedStatus === "loading" ? "text-amber-300" : "text-rose-300"}`}>
            <span className={`h-2 w-2 rounded-full ${feedStatus === "available" ? "bg-emerald-400" : feedStatus === "loading" ? "bg-amber-300 animate-pulse" : "bg-rose-300"}`} />
            {feedStatus === "loading" ? "Checking calendar feed" : feedStatus === "available" ? "Feed connected" : "Feed unavailable"}
          </span>
        </div>

        {filteredEvents.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <ShieldAlert className="w-8 h-8 text-white/30 mx-auto" />
            <h4 className="text-sm font-bold text-white">{feedStatus === "loading" ? "Loading calendar events" : feedStatus === "unavailable" ? "Calendar feed is unavailable" : events.length === 0 ? "No sourced events are currently available" : "No events match these filters"}</h4>
            <p className="text-xs text-white/40">{feedStatus === "unavailable" ? "The calendar service could not be reached. Please try again later." : events.length === 0 ? "Events will appear here when the connected calendar feed supplies scheduled releases." : "Try adjusting your currency or impact filters above."}</p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.04]">
            {filteredEvents.map(event => {
              const isHigh = event.impact === "high";
              const isMedium = event.impact === "medium";

              return (
                <div
                  key={event.id}
                  className="p-4 sm:p-5 hover:bg-white/[0.02] transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  {/* Left: Timing & Event Details */}
                  <div className="flex items-start gap-4">
                    <div className="w-20 shrink-0 text-left tabular-nums">
                      <div className="text-xs font-bold text-white font-mono">{formatEventTime(event.scheduled_at)}</div>
                      <div className="text-[10px] text-white/50 font-mono">{formatEventDate(event.scheduled_at)}</div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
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
                      <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                        <span>{event.source ? `Source: ${event.source}` : "IFXTrades Market Desk"}</span>
                        {event.sourceUrl && (
                          <a href={event.sourceUrl} target="_blank" rel="noreferrer" className="text-[#D4AF37] hover:underline">
                            Open reference
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Actual / Forecast / Prior, AI Explainer & Action */}
                  <div className="flex flex-wrap items-center justify-end gap-4 self-end lg:self-center shrink-0">
                    <div className="grid grid-cols-3 gap-3 text-right font-mono text-xs tabular-nums">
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

                    <ExplainWithAiButton
                      title={event.title}
                      eventName={event.title}
                      currency={event.currency}
                      impact={event.impact}
                      forecast={event.forecast}
                      previous={event.previous}
                      actual={event.actual}
                      scheduledTime={event.scheduled_at}
                      sourceName={event.source || "IFXTrades Market Desk"}
                      label="Explain With AI"
                      size="xs"
                    />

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
