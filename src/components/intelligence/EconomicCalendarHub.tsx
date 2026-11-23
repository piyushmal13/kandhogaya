import React, { useEffect, useMemo, useState } from "react";
import { Activity, AlertTriangle, CalendarDays, Clock3, Globe2, RefreshCw, ShieldAlert } from "lucide-react";
import type { EconomicRelease } from "../../types/intelligence";
import {
  filterEconomicCalendarEvents,
  formatClockInTimeZone,
  getMarketSessionSnapshot,
  getNextHighImpactEvent,
  type CalendarCurrencyFilter,
  type CalendarImpactFilter,
  type CalendarDateRange
} from "../../utils/economicCalendar";

type FeedState = "loading" | "available" | "empty" | "unavailable";

const impactOptions: Array<{ value: CalendarImpactFilter; label: string }> = [
  { value: "all", label: "All impact" },
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" }
];

const currencyOptions: CalendarCurrencyFilter[] = ["all", "USD", "EUR", "GBP", "JPY", "XAU", "CRYPTO"];

function countdownLabel(target: Date, now: Date): string {
  const seconds = Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000));
  if (seconds === 0) return "Releasing now";
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3_600);
  const minutes = Math.floor((seconds % 3_600) / 60);
  const remainder = seconds % 60;
  const clock = [hours, minutes, remainder].map((part) => String(part).padStart(2, "0")).join(":");
  return days > 0 ? String(days) + "d " + clock : clock;
}

function asReleaseArray(payload: unknown): EconomicRelease[] {
  if (Array.isArray(payload)) return payload as EconomicRelease[];
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    const rows = record.data || record.events || record.upcoming_releases;
    return Array.isArray(rows) ? rows as EconomicRelease[] : [];
  }
  return [];
}

function displayValue(value: number | null | undefined, unit?: string | null): string {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  return String(value) + (unit ? " " + unit : "");
}

function impactLabel(impact: string): string {
  const normalized = impact.toLowerCase();
  if (normalized === "extreme" || normalized === "high") return "HIGH";
  return normalized ? normalized.toUpperCase() : "UNRATED";
}

export const EconomicCalendarHub: React.FC = () => {
  const [events, setEvents] = useState<EconomicRelease[]>([]);
  const [feedState, setFeedState] = useState<FeedState>("loading");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastChecked, setLastChecked] = useState<Date | null>(null);
  const [impact, setImpact] = useState<CalendarImpactFilter>("all");
  const [currency, setCurrency] = useState<CalendarCurrencyFilter>("all");
  const [dateRange, setDateRange] = useState<CalendarDateRange>("this_week");
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      if (mounted) setIsRefreshing(true);
      try {
        const response = await fetch("/api/intelligence/calendar", {
          headers: { Accept: "application/json" }
        });
        if (!response.ok) throw new Error("Calendar endpoint returned " + response.status);
        const rows = asReleaseArray(await response.json());
        if (!mounted) return;
        setEvents(rows);
        setFeedState(rows.length > 0 ? "available" : "empty");
        setLastChecked(new Date());
      } catch {
        if (mounted) setFeedState("unavailable");
      } finally {
        if (mounted) setIsRefreshing(false);
      }
    };

    void load();
    const refreshHandle = window.setInterval(() => void load(), 60_000);
    const clockHandle = window.setInterval(() => setNow(new Date()), 1_000);
    return () => {
      mounted = false;
      window.clearInterval(refreshHandle);
      window.clearInterval(clockHandle);
    };
  }, []);

  const visibleEvents = useMemo(() => filterEconomicCalendarEvents(events, { impact, currency, dateRange }, now), [events, impact, currency, dateRange, now]);
  const nextHighImpact = useMemo(() => getNextHighImpactEvent(events, now), [events, now]);
  const sessionSnapshot = useMemo(() => getMarketSessionSnapshot(now), [now]);
  const nextEventDate = nextHighImpact?.scheduled_time ? new Date(nextHighImpact.scheduled_time) : null;

  const feedLabel = feedState === "available"
    ? "API RESPONDING · SOURCE FRESHNESS UNVERIFIED"
    : feedState === "empty"
      ? "NO VERIFIED EVENTS RETURNED"
      : feedState === "unavailable"
        ? "SOURCE FEED UNAVAILABLE"
        : "CONNECTING TO CALENDAR";
  const feedColor = feedState === "available" ? "text-emerald-300 border-emerald-400/30 bg-emerald-400/10" : "text-amber-300 border-amber-400/30 bg-amber-400/10";

  return (
    <section className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="rounded-2xl border border-[#D4AF37]/25 bg-[#0D121D] shadow-2xl shadow-black/30 overflow-hidden">
        <header className="p-4 sm:p-6 border-b border-white/10 bg-[#06080D]/70">
          <div className="flex flex-col xl:flex-row xl:items-start xl:justify-between gap-5">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#D4AF37]">
                <CalendarDays className="h-3.5 w-3.5" /> IFX macro event terminal
              </div>
              <h2 className="mt-3 text-xl sm:text-2xl font-black tracking-tight text-[#F8FAFC]">Economic Calendar</h2>
              <p className="mt-1 max-w-2xl text-xs sm:text-sm leading-relaxed text-slate-400">
                Scheduled macro releases, consensus fields and session context. Values are shown only when the connected source supplies them.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <span className={"inline-flex items-center justify-center rounded-lg border px-3 py-2 text-[9px] font-bold tracking-wider " + feedColor}>
                <span className="mr-2 h-1.5 w-1.5 rounded-full bg-current" /> {feedLabel}
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsRefreshing(true);
                  fetch("/api/intelligence/calendar", { headers: { Accept: "application/json" } })
                    .then((response) => {
                      if (!response.ok) throw new Error("Calendar endpoint returned " + response.status);
                      return response.json();
                    })
                    .then((payload) => {
                      const rows = asReleaseArray(payload);
                      setEvents(rows);
                      setFeedState(rows.length > 0 ? "available" : "empty");
                      setLastChecked(new Date());
                    })
                    .catch(() => setFeedState("unavailable"))
                    .finally(() => setIsRefreshing(false));
                }}
                disabled={isRefreshing}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-300 hover:border-[#D4AF37]/50 hover:text-white disabled:opacity-50"
              >
                <RefreshCw className={"h-3.5 w-3.5 " + (isRefreshing ? "animate-spin text-[#D4AF37]" : "")} /> Refresh
              </button>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] font-mono text-slate-500">
            <span>IST {sessionSnapshot.istTime}</span>
            <span>UTC {sessionSnapshot.utcTime}</span>
            <span>{lastChecked ? "Last checked " + formatClockInTimeZone(lastChecked, "Asia/Kolkata") + " IST" : "Awaiting first source check"}</span>
            <span>Auto-refresh 60s</span>
          </div>
        </header>

        <div className="p-4 sm:p-6 space-y-6">
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
                <Globe2 className="h-4 w-4" /> Global trading sessions
              </div>
              <span className="text-[9px] font-mono text-slate-500">Indicative UTC windows · DST may shift regional opens</span>
            </div>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
              {sessionSnapshot.sessions.map((session) => (
                <div key={session.name} className={"rounded-xl border p-3 " + (session.active ? "border-[#D4AF37]/45 bg-[#D4AF37]/[0.07]" : "border-white/[0.08] bg-[#06080D]/60")}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">{session.name}</span>
                    <span className={"h-2 w-2 rounded-full " + (session.active ? "bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.65)]" : "bg-slate-600")} />
                  </div>
                  <div className={"mt-1 text-[9px] font-bold uppercase tracking-widest " + (session.active ? "text-emerald-300" : "text-slate-500")}>{session.active ? "ACTIVE" : "INACTIVE"}</div>
                  <div className="mt-2 text-[10px] font-mono text-slate-400">{session.utcWindow}</div>
                  <div className="text-[10px] font-mono text-slate-500">{session.istWindow}</div>
                </div>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
              <Activity className="h-3.5 w-3.5 text-[#D4AF37]" />
              {sessionSnapshot.hasOverlap
                ? sessionSnapshot.activeSessions.length + " sessions overlapping: " + sessionSnapshot.activeSessions.join(" + ")
                : sessionSnapshot.activeSessions.length ? "Active session: " + sessionSnapshot.activeSessions[0] : "No session marked active in the reference windows"}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(240px,0.7fr)]">
            <div className="rounded-xl border border-rose-400/20 bg-rose-400/[0.05] p-4">
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-rose-300">
                <ShieldAlert className="h-3.5 w-3.5" /> Next high-impact release
              </div>
              {nextHighImpact && nextEventDate && Number.isFinite(nextEventDate.getTime()) ? (
                <>
                  <div className="mt-2 text-lg font-black text-white">{nextHighImpact.event_name || "High-impact event"}</div>
                  <div className="mt-1 text-[10px] font-mono text-slate-400">
                    {nextHighImpact.currency || "Currency not supplied"} · {formatClockInTimeZone(nextEventDate, "Asia/Kolkata")} IST · {formatClockInTimeZone(nextEventDate, "UTC")} UTC
                  </div>
                  <div className="mt-3 font-mono text-2xl font-black tabular-nums text-[#D4AF37]">{countdownLabel(nextEventDate, now)}</div>
                </>
              ) : (
                <div className="mt-3 text-sm text-slate-300">No future high-impact release is currently verified in the connected feed.</div>
              )}
            </div>
            <div className="rounded-xl border border-white/10 bg-[#06080D]/60 p-4">
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                <Clock3 className="h-3.5 w-3.5 text-[#D4AF37]" /> Data integrity
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">Actual, forecast and previous figures are not inferred. A dash means the provider has not supplied that value.</p>
              <p className="mt-2 text-[10px] leading-relaxed text-slate-500">The API currently exposes event rows without a provider freshness timestamp. The UI therefore does not label the feed as independently verified live data.</p>
            </div>
          </div>

          <div className="flex flex-col gap-4 border-y border-white/[0.08] py-4">
            <div>
              <div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">Impact level</div>
              <div className="flex flex-wrap gap-2">
                {impactOptions.map((option) => (
                  <button key={option.value} type="button" aria-pressed={impact === option.value} onClick={() => setImpact(option.value)}
                    className={"rounded-lg border px-3 py-2 text-[10px] font-bold uppercase tracking-wider " + (impact === option.value ? "border-[#D4AF37]/60 bg-[#D4AF37] text-[#06080D]" : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-white")}>
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">Currency / asset</div>
              <div className="flex flex-wrap gap-2">
                {currencyOptions.map((option) => (
                  <button key={option} type="button" aria-pressed={currency === option} onClick={() => setCurrency(option)}
                    className={"rounded-lg border px-3 py-2 text-[10px] font-bold uppercase tracking-wider " + (currency === option ? "border-[#D4AF37]/60 bg-[#D4AF37] text-[#06080D]" : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-white")}>
                    {option === "all" ? "All assets" : option}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <label htmlFor="calendar-date-range" className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Date range</label>
              <select id="calendar-date-range" value={dateRange} onChange={(event) => setDateRange(event.target.value as CalendarDateRange)}
                className="rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-white outline-none focus:border-[#D4AF37]">
                <option value="today">Today (IST)</option>
                <option value="tomorrow">Tomorrow (IST)</option>
                <option value="this_week">This week (IST)</option>
              </select>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-white/[0.08]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#06080D]/70 px-4 py-3">
              <div className="text-xs font-bold uppercase tracking-wider text-white">Scheduled events</div>
              <div className="text-[10px] font-mono text-slate-500">{visibleEvents.length} / {events.length} events · Values from source only</div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-xs">
                <thead className="bg-white/[0.025] text-[9px] uppercase tracking-widest text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Release · IST / UTC</th>
                    <th className="px-4 py-3">Event</th>
                    <th className="px-4 py-3">Impact</th>
                    <th className="px-4 py-3 text-right">Actual</th>
                    <th className="px-4 py-3 text-right">Forecast</th>
                    <th className="px-4 py-3 text-right">Previous</th>
                    <th className="px-4 py-3">Historical volatility</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {visibleEvents.map((event) => {
                    const scheduledAt = event.scheduled_time ? new Date(event.scheduled_time) : null;
                    const displayDate = scheduledAt && Number.isFinite(scheduledAt.getTime()) ? scheduledAt : null;
                    const note = (event as EconomicRelease & { historical_volatility_note?: string }).historical_volatility_note;
                    const impactText = impactLabel(event.impact || "");
                    return (
                      <tr key={event.id} className="align-top hover:bg-white/[0.025]">
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-[10px] text-slate-400">
                          {displayDate ? formatClockInTimeZone(displayDate, "Asia/Kolkata") + " IST" : "Time not supplied"}
                          <div className="mt-1 text-slate-600">{displayDate ? formatClockInTimeZone(displayDate, "UTC") + " UTC" : "—"}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-white">{event.event_name || "Unnamed economic release"}</div>
                          <div className="mt-1 text-[10px] text-slate-500">{event.currency || event.country || "Currency not supplied"} · {event.source || "Source not identified"}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={"rounded-md border px-2 py-1 text-[9px] font-black tracking-wider " + (impactText === "HIGH" ? "border-rose-400/30 bg-rose-400/10 text-rose-300" : impactText === "MEDIUM" ? "border-amber-400/30 bg-amber-400/10 text-amber-300" : "border-slate-500/30 bg-slate-500/10 text-slate-300")}>{impactText}</span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-slate-200">{displayValue(event.actual, event.unit)}</td>
                        <td className="px-4 py-3 text-right font-mono text-slate-400">{displayValue(event.forecast, event.unit)}</td>
                        <td className="px-4 py-3 text-right font-mono text-slate-400">{displayValue(event.previous, event.unit)}</td>
                        <td className="max-w-[220px] px-4 py-3 text-[10px] leading-relaxed text-slate-400">
                          {note || "Historical range statistics are not supplied by the current source. Treat high-impact releases as elevated spread and slippage risk."}
                        </td>
                      </tr>
                    );
                  })}
                  {visibleEvents.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center">
                        <AlertTriangle className="mx-auto h-6 w-6 text-amber-400" />
                        <p className="mt-3 text-sm font-semibold text-white">{feedState === "unavailable" ? "Calendar source is unavailable" : "No events match these filters"}</p>
                        <p className="mt-1 text-xs text-slate-500">{feedState === "empty" ? "The connected API returned no event rows; no sample events have been invented." : "Adjust the filters or refresh the source feed. Missing source values remain blank."}</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
          <p className="text-[10px] leading-relaxed text-slate-600">Trading session windows are indicative reference windows and may shift during regional daylight-saving changes. This calendar is informational and does not constitute trading advice.</p>
        </div>
      </div>
    </section>
  );
};

export default EconomicCalendarHub;
