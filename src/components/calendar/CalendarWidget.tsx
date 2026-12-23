import React, { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Calendar as CalendarIcon,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Flame,
  LayoutGrid,
  List,
  Search,
  ShieldAlert,
  ArrowUpRight,
} from "lucide-react";

function buildGoogleCalendarUrl(event: MacroEconomicEvent): string {
  const start = new Date(event.scheduled_at);
  if (Number.isNaN(start.getTime())) {
    return "https://calendar.google.com/calendar/render?action=TEMPLATE";
  }
  const end = new Date(start.getTime() + 30 * 60 * 1000);
  const fmt = (d: Date) =>
    d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const title = `[${event.currency}] ${event.title}`;
  const details = [
    `Impact: ${event.impact.toUpperCase()}`,
    event.forecast ? `Forecast: ${event.forecast}` : null,
    event.previous ? `Prior: ${event.previous}` : null,
    event.volatilityPips ? `Expected Range: ${event.volatilityPips}` : null,
    `Tracked via IFXTrades Economic Calendar: https://www.ifxtrades.com/calendar`,
  ]
    .filter(Boolean)
    .join("\n");

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${fmt(start)}/${fmt(end)}`,
    details,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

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
  source?: string;
  volatilityPips?: string;
}

const CURRENCY_CODES: Record<string, string> = {
  USD: "US",
  EUR: "EU",
  GBP: "GB",
  JPY: "JP",
  AUD: "AU",
  CAD: "CA",
  CHF: "CH",
  NZD: "NZ"
};

export interface CalendarWidgetProps {
  initialCurrency?: string;
}

export const CalendarWidget: React.FC<CalendarWidgetProps> = ({ initialCurrency }) => {
  const [events, setEvents] = useState<MacroEconomicEvent[]>([]);
  const [calendarStatus, setCalendarStatus] = useState<"loading" | "available" | "empty" | "unavailable">("loading");
  const [currencyFilter, setCurrencyFilter] = useState<string>(() =>
    initialCurrency ? initialCurrency.toUpperCase() : "ALL"
  );

  useEffect(() => {
    if (initialCurrency) {
      setCurrencyFilter(initialCurrency.toUpperCase());
    }
  }, [initialCurrency]);
  const [impactFilter, setImpactFilter] = useState<"ALL" | "high" | "medium" | "low">("ALL");
  const [timeHorizon, setTimeHorizon] = useState<"ALL" | "TODAY" | "TOMORROW" | "WEEK">("WEEK");
  const [viewMode, setViewMode] = useState<"weekly" | "monthly">("weekly");
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [countdown, setCountdown] = useState<string>("00:00:00");
  const [nextHighEvent, setNextHighEvent] = useState<MacroEconomicEvent | null>(null);

  // A calendar is useful only when its event time and provider data are present.
  useEffect(() => {
    let active = true;
    const fetchCalendar = async () => {
      try {
        const res = await fetch("/api/intelligence/calendar", {
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        if (!res.ok) {
          if (active) setCalendarStatus("unavailable");
          return;
        }

        const payload: unknown = await res.json();
        if (!active) return;
        if (!Array.isArray(payload)) {
          setCalendarStatus("unavailable");
          return;
        }

        const validCategories = new Set(["inflation", "employment", "central_bank", "growth", "sentiment"]);
        const mapped = payload.flatMap((value): MacroEconomicEvent[] => {
          if (typeof value !== "object" || value === null || Array.isArray(value)) return [];
          const item = value as Record<string, unknown>;
          const scheduledAt = typeof item.scheduled_at === "string" ? item.scheduled_at : "";
          const time = Date.parse(scheduledAt);
          const title = typeof item.title === "string" ? item.title.trim() : "";
          const currency = typeof item.currency === "string" ? item.currency.trim().toUpperCase() : "";
          if (!title || !/^[A-Z]{3}$/.test(currency) || !Number.isFinite(time)) return [];

          const category = typeof item.category === "string" && validCategories.has(item.category)
            ? item.category as MacroEconomicEvent["category"]
            : "sentiment";
          const impact = item.impact === "extreme" || item.impact === "high"
            ? "high"
            : item.impact === "medium"
              ? "medium"
              : "low";
          const metric = (input: unknown): string | null =>
            input === null || input === undefined || String(input).trim() === ""
              ? null
              : String(input).trim();

          return [{
            id: typeof item.id === "string" && item.id.trim() ? item.id : `cal-${currency}-${time}`,
            title,
            country: typeof item.country === "string" && item.country.trim() ? item.country : currency,
            currency,
            impact,
            scheduled_at: new Date(time).toISOString(),
            actual: metric(item.actual),
            forecast: metric(item.forecast),
            previous: metric(item.previous),
            category,
            source: typeof item.source === "string" && item.source.trim() ? item.source.trim() : undefined,
          }];
        });

        setEvents(mapped);
        setCalendarStatus(mapped.length > 0 ? "available" : "empty");
      } catch {
        if (active) setCalendarStatus("unavailable");
      }
    };
    void fetchCalendar();
    return () => { active = false; };
  }, []);

  // Find next upcoming high-impact event, expire LIVE NOW after 10m, and roll over cleanly
  useEffect(() => {
    const LIVE_WINDOW_MS = 10 * 60 * 1000;
    const highSorted = events
      .filter((e) => e.impact === "high" && Number.isFinite(new Date(e.scheduled_at).getTime()))
      .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());

    const update = () => {
      const now = Date.now();
      const target =
        highSorted.find((e) => new Date(e.scheduled_at).getTime() + LIVE_WINDOW_MS > now) || null;
      setNextHighEvent(target);
      if (!target) {
        setCountdown("--:--:--");
        return false;
      }
      const diffMs = new Date(target.scheduled_at).getTime() - now;
      if (diffMs <= 0) {
        setCountdown("LIVE NOW");
        return true;
      }
      const hours = Math.floor(diffMs / (1000 * 60 * 60));
      const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
      const secs = Math.floor((diffMs % (1000 * 60)) / 1000);
      setCountdown(
        `${String(hours).padStart(2, "0")}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`
      );
      return true;
    };

    if (!update()) return;
    const interval = setInterval(() => {
      if (!update()) clearInterval(interval);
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
        if (eventTime < now - oneDay || eventTime > now + 7 * oneDay) return false;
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
      return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", timeZoneName: "short" });
    } catch {
      return " - ";
    }
  };

  const formatEventDate = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    } catch {
      return " - ";
    }
  };

  return (
    <div className="w-full space-y-6">

      {/* 1. Live Countdown Catalyst Hero */}
      {nextHighEvent && (
        <div className="relative overflow-hidden rounded-2xl bg-[#0D121D] border border-[#D4AF37]/35 p-5 sm:p-6 shadow-[var(--shadow-card)] [[data-theme=pearl]_&]:border-[#9A6F0C]/30">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5 relative z-10">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 font-mono text-[11px] font-bold uppercase tracking-wider [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:text-rose-700">
                <Flame className="w-3.5 h-3.5 text-rose-400 [[data-theme=pearl]_&]:text-rose-700" />
                Immediate High-Impact Catalyst
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-[#05070B] border border-white/15 font-mono text-xs text-[#D4AF37] [[data-theme=pearl]_&]:border-[#9A6F0C]/35">
                  {CURRENCY_CODES[nextHighEvent.currency] || "GLB"}
                </span>
                <span>{nextHighEvent.currency} - {nextHighEvent.title}</span>
              </h2>
              <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-white/60">
                <span>Release: {formatEventDate(nextHighEvent.scheduled_at)} | {formatEventTime(nextHighEvent.scheduled_at)}</span>
                {nextHighEvent.source && <span>Source: {nextHighEvent.source}</span>}
                {nextHighEvent.forecast && <span>Forecast: <strong className="text-white">{nextHighEvent.forecast}</strong></span>}
                {nextHighEvent.previous && <span>Prior: <strong className="text-white">{nextHighEvent.previous}</strong></span>}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <div className="px-4 py-2.5 rounded-xl bg-[#05070B] border border-white/10 text-center [[data-theme=pearl]_&]:border-slate-200">
                <div className="text-[10px] font-mono uppercase tracking-widest text-white/50">Catalyst Timer</div>
                <div className="text-lg sm:text-xl font-mono font-black text-[#E6C86E] tracking-wider tabular-nums [[data-theme=pearl]_&]:text-[#7A5404]">
                  {countdown}
                </div>
              </div>

              <a
                href={buildGoogleCalendarUrl(nextHighEvent)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 px-4 rounded-xl bg-[#06080D]/80 hover:border-[#D4AF37]/50 border border-white/15 text-white font-semibold text-xs uppercase tracking-wider transition-all [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:hover:bg-slate-100"
              >
                <CalendarPlus className="w-4 h-4 text-[#D4AF37]" />
                Add to Google Cal
              </a>

              <Link
                to="/journal"
                className="fi-btn-gold inline-flex h-10 items-center gap-2 px-5 rounded-xl bg-[#D4AF37] hover:bg-[#E6C25A] text-[#05070B] font-bold text-xs uppercase tracking-wider transition-all shadow-sm cursor-pointer"
              >
                <span className="text-[#05070B]">Log Pre-News SL</span>
                <ArrowUpRight className="w-4 h-4 text-[#05070B]" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* 2. Controls & Filter Bar */}
      <div className="rounded-2xl bg-[#0D121D] border border-white/[0.08] p-4 sm:p-5 space-y-4 shadow-[var(--shadow-card)] [[data-theme=pearl]_&]:border-slate-200">

        {/* Top row: Search and Time Horizon */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search event, currency, catalyst (e.g. CPI, FOMC, NFP)..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#06080D] border border-white/15 text-xs text-white placeholder-white/40 focus:border-[#D4AF37] focus:outline-none transition-all"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Dual View Toggle: Weekly Schedule vs Monthly Grid */}
            <div className="inline-flex rounded-lg bg-[#06080D] border border-white/15 p-0.5 mr-1 [[data-theme=pearl]_&]:border-slate-300">
              <button
                type="button"
                onClick={() => setViewMode("weekly")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono font-bold transition-all cursor-pointer ${
                  viewMode === "weekly"
                    ? "fi-btn-gold bg-[#D4AF37] text-[#05070B] hover:bg-[#E6C25A]"
                    : "text-white/60 hover:text-white"
                }`}
              >
                <List className="w-3.5 h-3.5" />
                Weekly Schedule
              </button>
              <button
                type="button"
                onClick={() => setViewMode("monthly")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono font-bold transition-all cursor-pointer ${
                  viewMode === "monthly"
                    ? "fi-btn-gold bg-[#D4AF37] text-[#05070B] hover:bg-[#E6C25A]"
                    : "text-white/60 hover:text-white"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Monthly View
              </button>
            </div>

            {viewMode === "weekly" && [
              { id: "TODAY", label: "Today" },
              { id: "TOMORROW", label: "Tomorrow" },
              { id: "WEEK", label: "This Week" },
              { id: "ALL", label: "All Releases" }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setTimeHorizon(tab.id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${timeHorizon === tab.id
                  ? "fi-btn-gold bg-[#D4AF37] text-[#05070B] hover:bg-[#E6C25A] shadow-md shadow-[#D4AF37]/20"
                  : "border border-white/10 bg-[#05070B] text-[#D1D5DB] hover:border-[#D4AF37]/45 hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300"
                  }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Bottom row: Currency pills & Impact selector */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/[0.08] [[data-theme=pearl]_&]:border-slate-200">
          {/* Currency Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-mono text-white/40 mr-2">G8 Currencies:</span>
            {["ALL", "USD", "EUR", "GBP", "JPY", "AUD", "CAD", "CHF"].map(c => (
              <button
                key={c}
                onClick={() => setCurrencyFilter(c)}
                className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold transition-all cursor-pointer ${currencyFilter === c
                  ? "fi-btn-gold bg-[#D4AF37] text-[#05070B] border border-[#D4AF37] hover:bg-[#E6C25A]"
                  : "bg-[#05070B] text-[#D1D5DB] hover:text-white border border-white/[0.10] [[data-theme=pearl]_&]:border-slate-300"
                  }`}
              >
                {c !== "ALL" && `${CURRENCY_CODES[c] || c} · `}{c}
              </button>
            ))}
          </div>

          {/* Impact Selector */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-white/50">Volatility Impact:</span>
            <button
              onClick={() => setImpactFilter("ALL")}
              className={`px-3 py-1 rounded-md text-xs font-mono font-bold cursor-pointer border transition ${
                impactFilter === "ALL"
                  ? "fi-btn-gold bg-[#D4AF37] text-[#05070B] border-[#D4AF37] hover:bg-[#E6C25A]"
                  : "bg-[#05070B] border-white/10 text-[#D1D5DB] hover:text-white [[data-theme=pearl]_&]:border-slate-300"
              }`}
            >
              All
            </button>
            <button
              onClick={() => setImpactFilter("high")}
              className={`px-3 py-1 rounded-md text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer border transition ${
                impactFilter === "high"
                  ? "bg-rose-500/15 text-rose-400 border-rose-500/45 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-700 [[data-theme=pearl]_&]:border-rose-400"
                  : "bg-[#05070B] border-white/10 text-rose-400 hover:border-rose-500/35 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:text-rose-700"
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-rose-400 [[data-theme=pearl]_&]:bg-rose-600" />
              High
            </button>
            <button
              onClick={() => setImpactFilter("medium")}
              className={`px-3 py-1 rounded-md text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer border transition ${
                impactFilter === "medium"
                  ? "bg-amber-500/15 text-amber-400 border-amber-500/45 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-amber-700 [[data-theme=pearl]_&]:border-amber-400"
                  : "bg-[#05070B] border-white/10 text-amber-300 hover:border-amber-500/35 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:text-amber-700"
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400 [[data-theme=pearl]_&]:bg-amber-600" />
              Medium
            </button>
          </div>
        </div>

      </div>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-400/25 bg-sky-400/5 p-4">
        <div className="max-w-lg">
          <h3 className="font-semibold">All high-impact news</h3>
          <p className="mt-1 text-xs leading-5">Subscribe once for every currency, independent of your filters. Confirm in Google Calendar. Refresh timing and notifications depend on Google.</p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <a target="_blank" rel="noopener noreferrer"
             href={"https://calendar.google.com/calendar/render?cid=" + encodeURIComponent("webcal://" + window.location.host + "/api/intelligence/calendar?format=ics")}
             className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#D4AF37] px-4 text-sm font-semibold text-[#05070B]">
            <CalendarPlus size={17}/> Add all to Google Calendar
          </a>
          <a href="/api/intelligence/calendar?format=ics" className="text-xs underline">Download .ics</a>
        </div>
      </section>

      {/* 3. Event Schedule Feed (Weekly Schedule OR Monthly Grid) */}
      <div className="rounded-2xl bg-[#0D121D] border border-white/[0.08] overflow-hidden shadow-[var(--shadow-card)] [[data-theme=pearl]_&]:border-slate-200">
        <div className="p-4 border-b border-white/[0.08] bg-[#06080D] flex flex-wrap items-center justify-between gap-2 [[data-theme=pearl]_&]:border-slate-200">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white">
            <CalendarIcon className="w-4 h-4 text-[#D4AF37]" />
            <span>
              {viewMode === "monthly"
                ? `${calendarMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" })} - Macro Schedule`
                : `Macroeconomic Event Wire (${filteredEvents.length} events scheduled)`}
            </span>
          </div>
          {viewMode === "monthly" ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}
                className="p-1.5 rounded-lg bg-[#0B101B] hover:border-[#D4AF37]/50 border border-white/15 text-white cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:hover:bg-slate-100"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setCalendarMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                  setSelectedDayKey(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`);
                }}
                className="px-2.5 py-1 rounded-lg bg-[#0B101B] hover:border-[#D4AF37]/50 border border-white/15 text-[11px] font-mono text-white cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:hover:bg-slate-100"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}
                className="p-1.5 rounded-lg bg-[#0B101B] hover:border-[#D4AF37]/50 border border-white/15 text-white cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:hover:bg-slate-100"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400 [[data-theme=pearl]_&]:bg-emerald-600" />
              Macro Release Feed
            </span>
          )}
        </div>

        {viewMode === "monthly" ? (() => {
          const year = calendarMonth.getFullYear();
          const month = calendarMonth.getMonth();
          const firstDay = new Date(year, month, 1).getDay();
          const daysInMonth = new Date(year, month + 1, 0).getDate();
          const eventsByDay = new Map<string, MacroEconomicEvent[]>();
          for (const ev of events) {
            if (currencyFilter !== "ALL" && ev.currency !== currencyFilter) continue;
            if (impactFilter !== "ALL" && ev.impact !== impactFilter) continue;
            const d = new Date(ev.scheduled_at);
            if (Number.isNaN(d.getTime())) continue;
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
            const list = eventsByDay.get(key) || [];
            list.push(ev);
            eventsByDay.set(key, list);
          }
          const cells: Array<{ day: number | null; key: string | null }> = [];
          for (let i = 0; i < firstDay; i++) cells.push({ day: null, key: null });
          for (let d = 1; d <= daysInMonth; d++) {
            const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
            cells.push({ day: d, key });
          }
          const dayEvents = selectedDayKey ? (eventsByDay.get(selectedDayKey) || []) : [];

          return (
            <div className="p-4 sm:p-5 space-y-5">
              <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-mono uppercase tracking-wider text-white/40">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(w => (
                  <div key={w} className="py-1">{w}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {cells.map((cell, idx) => {
                  if (!cell.day || !cell.key) {
                    return <div key={`empty-${idx}`} className="h-14 sm:h-20 rounded-xl bg-[#05070B] border border-white/[0.06] opacity-50 [[data-theme=pearl]_&]:border-slate-200" />;
                  }
                  const list = eventsByDay.get(cell.key) || [];
                  const isSelected = selectedDayKey === cell.key;
                  const highCount = list.filter(e => e.impact === "high").length;
                  const medCount = list.filter(e => e.impact === "medium").length;
                  return (
                    <button
                      type="button"
                      key={cell.key}
                      onClick={() => setSelectedDayKey(cell.key)}
                      className={`h-14 sm:h-20 rounded-xl p-1.5 sm:p-2 text-left flex flex-col justify-between transition-all cursor-pointer border ${
                        isSelected
                          ? "bg-[#D4AF37]/15 border-[#D4AF37]/60 text-white [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:border-[#9A6F0C]"
                          : "bg-[#05070B] border-white/[0.08] hover:border-white/20 text-[#E2E8F0] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:hover:border-slate-400"
                      }`}
                    >
                      <span className="text-xs font-mono font-bold">{cell.day}</span>
                      {list.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1">
                          {highCount > 0 && <span className="h-2 w-2 rounded-full bg-rose-400 [[data-theme=pearl]_&]:bg-rose-600" title={`${highCount} High impact`} />}
                          {medCount > 0 && <span className="h-2 w-2 rounded-full bg-amber-400 [[data-theme=pearl]_&]:bg-amber-600" title={`${medCount} Medium impact`} />}
                          <span className="text-[9px] font-mono text-white/50 hidden sm:inline">{list.length}</span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl bg-[#06080D]/80 border border-white/[0.08] p-4 space-y-3 [[data-theme=pearl]_&]:border-slate-200">
                <div className="text-xs font-mono uppercase tracking-wider text-[#E6C86E] font-bold [[data-theme=pearl]_&]:text-[#7A5404]">
                  {selectedDayKey ? `Releases on ${selectedDayKey}` : "Select a day"} ({dayEvents.length})
                </div>
                {dayEvents.length === 0 ? (
                  <p className="text-xs text-white/50">No scheduled releases on this date matching current filters.</p>
                ) : (
                  <div className="divide-y divide-white/[0.08] [[data-theme=pearl]_&]:divide-slate-200">
                    {dayEvents.map(ev => (
                      <div key={ev.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 text-xs font-mono">
                            <span className="text-white/60">{formatEventTime(ev.scheduled_at)}</span>
                            <span className="font-bold text-white">{CURRENCY_CODES[ev.currency] || "GLB"} · {ev.currency}</span>
                            <span className={`px-1.5 py-0.5 rounded text-[9px] uppercase font-bold ${ev.impact === "high" ? "bg-rose-500/15 text-rose-400 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-700" : "bg-amber-500/15 text-amber-400 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-amber-700"}`}>
                              {ev.impact}
                            </span>
                          </div>
                          <div className="text-sm font-semibold text-white">{ev.title}</div>
                        </div>
                        <a
                          href={buildGoogleCalendarUrl(ev)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B101B] hover:bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#D4AF37] text-[11px] font-semibold transition-all self-start sm:self-auto [[data-theme=pearl]_&]:border-[#9A6F0C]/40"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                          Add to Google Calendar
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })() : filteredEvents.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <ShieldAlert className="w-8 h-8 text-[#9CA3AF] mx-auto" />
            <h4 className="text-sm font-bold text-white">No Macro Events Matching Criteria</h4>
            <p className="text-xs text-white/40">
              {calendarStatus === "loading"
                ? "Loading releases from the configured provider…"
                : calendarStatus === "unavailable"
                  ? "Calendar data is temporarily unavailable. No estimated release times or forecasts are being shown."
                  : calendarStatus === "empty"
                    ? "The provider returned no events for this period."
                    : "Try adjusting your currency, impact, or time filters."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.08] [[data-theme=pearl]_&]:divide-slate-200">
            {filteredEvents.map(event => {
              const isHigh = event.impact === "high";
              const isMedium = event.impact === "medium";

              return (
                <div
                  key={event.id}
                  className="p-4 sm:p-5 hover:bg-white/[0.02] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 [[data-theme=pearl]_&]:hover:bg-slate-50"
                >
                  {/* Left: Timing & Event Details */}
                  <div className="flex items-start gap-4">
                    <div className="w-20 shrink-0 text-left">
                      <div className="text-xs font-bold text-white font-mono">{formatEventTime(event.scheduled_at)}</div>
                      <div className="text-[10px] text-white/40 font-mono">{formatEventDate(event.scheduled_at)}</div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded bg-[#05070B] border border-white/15 font-mono text-[10px] font-bold text-[#E6C86E] [[data-theme=pearl]_&]:border-[#9A6F0C]/35 [[data-theme=pearl]_&]:text-[#7A5404]">
                          {CURRENCY_CODES[event.currency] || "GLB"}
                        </span>
                        <span className="text-xs font-bold font-mono text-[#F8FAFC]">{event.currency}</span>
                        <span className={`px-2 py-0.5 rounded text-[9px] font-mono font-black uppercase tracking-wider ${isHigh
                          ? "bg-rose-500/10 text-rose-400 border border-rose-500/30 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-700 [[data-theme=pearl]_&]:border-rose-300"
                          : isMedium
                            ? "bg-amber-500/10 text-amber-400 border border-amber-500/30 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-amber-700 [[data-theme=pearl]_&]:border-amber-300"
                            : "bg-slate-500/10 text-slate-400 border border-slate-500/20 [[data-theme=pearl]_&]:bg-slate-100 [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:border-slate-300"
                          }`}>
                          {event.impact}
                        </span>
                        {event.source && <span className="text-[10px] font-mono text-white/50">Source: {event.source}</span>}
                      </div>

                      <h4 className="text-sm font-bold text-white tracking-wide">
                        {event.title}
                      </h4>
                    </div>
                  </div>

                  {/* Right: Actual / Forecast / Prior, Google Calendar & Tradebook */}
                  <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 w-full lg:w-auto pt-3 lg:pt-0 border-t border-white/[0.08] lg:border-t-0 shrink-0 [[data-theme=pearl]_&]:border-slate-200">
                    {(() => {
                      const parseNum = (v?: string | null) => {
                        if (!v) return null;
                        const cleaned = v.replace(/[,%\s]/g, "").replace(/[KMBT]$/i, "");
                        const num = Number.parseFloat(cleaned);
                        return Number.isFinite(num) ? num : null;
                      };
                      const actN = parseNum(event.actual);
                      const fcN = parseNum(event.forecast);
                      const diffPct =
                        actN !== null && fcN !== null && Math.abs(fcN) > 0.0001
                          ? ((actN - fcN) / Math.abs(fcN)) * 100
                          : null;
                      return (
                        <div className="flex flex-col items-center sm:items-end gap-1 w-full sm:w-auto">
                          {diffPct !== null && (
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider ${
                                Math.abs(diffPct) < 0.25
                                  ? "bg-[#05070B] text-slate-300 border border-white/10 [[data-theme=pearl]_&]:border-slate-300"
                                  : diffPct > 0
                                    ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:border-emerald-300"
                                    : "bg-rose-500/15 text-rose-300 border border-rose-500/30 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-700 [[data-theme=pearl]_&]:border-rose-300"
                              }`}
                            >
                              {Math.abs(diffPct) < 0.25
                                ? "IN-LINE"
                                : `${diffPct > 0 ? "BEAT +" : "MISS "}${diffPct.toFixed(1)}%`}
                            </span>
                          )}
                          <div className="grid grid-cols-3 gap-3 w-full sm:w-auto text-center sm:text-right font-mono text-xs tabular-nums bg-[#05070B] sm:bg-transparent p-2 sm:p-0 rounded-lg sm:rounded-none border border-white/[0.08] sm:border-0 [[data-theme=pearl]_&]:border-slate-200">
                            <div>
                              <div className="text-[9px] uppercase tracking-wider text-white/40">Actual</div>
                              <div className={`font-bold ${event.actual ? "text-emerald-400" : "text-white/40"}`}>
                                {event.actual || " - "}
                              </div>
                            </div>
                            <div>
                              <div className="text-[9px] uppercase tracking-wider text-white/40">Forecast</div>
                              <div className="text-[#E2E8F0] font-medium">
                                {event.forecast || " - "}
                              </div>
                            </div>
                            <div>
                              <div className="text-[9px] uppercase tracking-wider text-white/40">Prior</div>
                              <div className="text-white/50">
                                {event.previous || " - "}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    <a
                      href={buildGoogleCalendarUrl(event)}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Add this release to Google Calendar"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0B101B] hover:bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/35 text-[11px] font-semibold transition-all [[data-theme=pearl]_&]:border-[#9A6F0C]/35"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      <span className="hidden xl:inline">Google Cal</span>
                    </a>

                    <Link
                      to="/tradebook"
                      title="Log trade around this release in Trading Journal"
                      className="p-2 rounded-lg bg-[#05070B] hover:border-[#D4AF37]/50 text-white/50 hover:text-[#D4AF37] transition-all cursor-pointer border border-white/[0.10] [[data-theme=pearl]_&]:border-slate-300"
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
        <div className="p-6 rounded-2xl bg-[#0D121D] border border-[#D4AF37]/25 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-[var(--shadow-card)] [[data-theme=pearl]_&]:border-[#9A6F0C]/30">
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
              className="inline-flex h-10 items-center px-4 rounded-xl bg-[#05070B] hover:border-[#D4AF37]/50 border border-white/15 text-white font-mono text-xs uppercase tracking-wider font-bold transition-all [[data-theme=pearl]_&]:border-slate-300"
            >
              Custom Algos
            </Link>
            <Link
              to="/webinars"
              className="fi-btn-gold inline-flex h-10 items-center px-4 rounded-xl bg-[#D4AF37] text-[#05070B] font-mono text-xs uppercase tracking-wider font-black hover:bg-[#E6C25A] transition-all shadow-sm"
            >
              <span className="text-[#05070B]">Live Webinars</span>
            </Link>
          </div>
        </div>

      </div>

    </div>
  );
};
