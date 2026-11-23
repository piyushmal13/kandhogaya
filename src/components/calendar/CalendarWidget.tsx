import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, CircleAlert, ExternalLink, RefreshCw, Search } from "lucide-react";

interface MacroEconomicEvent {
  id: string;
  title: string;
  country: string;
  currency: string;
  impact: "high" | "medium" | "low" | null;
  scheduledAt: string;
  actual: string | null;
  forecast: string | null;
  previous: string | null;
  category: string;
  source: string;
  sourceUrl: string;
}

type TimeHorizon = "ALL" | "TODAY" | "TOMORROW" | "WEEK";

const isHttpUrl = (value: unknown): value is string => {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
};

const normaliseEvent = (item: any, index: number): MacroEconomicEvent | null => {
  const title = String(item?.title || item?.headline || "").trim();
  const scheduledAt = String(item?.scheduled_at || item?.scheduledAt || "").trim();
  const source = String(item?.source || item?.source_name || "").trim();
  const sourceUrl = item?.source_url || item?.sourceUrl || item?.canonical_url;
  if (!title || !source || !isHttpUrl(sourceUrl) || !Number.isFinite(Date.parse(scheduledAt))) return null;

  const rawImpact = String(item.impact || "").toLowerCase();
  const category = String(item.category || item.event_type || "").trim();
  return {
    id: String(item.id || item.event_id || item.event_key || `${sourceUrl}-${scheduledAt}-${index}`),
    title,
    country: String(item.country || "").trim(),
    currency: String(item.currency || "").trim(),
    impact: (["high", "medium", "low"].includes(rawImpact) ? rawImpact : null) as MacroEconomicEvent["impact"],
    scheduledAt,
    actual: item.actual == null ? null : String(item.actual),
    forecast: item.forecast == null ? null : String(item.forecast),
    previous: item.previous == null ? null : String(item.previous),
    category,
    source,
    sourceUrl
  };
};

export const CalendarWidget: React.FC = () => {
  const [events, setEvents] = useState<MacroEconomicEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lastChecked, setLastChecked] = useState<string | null>(null);
  const [currencyFilter, setCurrencyFilter] = useState("ALL");
  const [impactFilter, setImpactFilter] = useState<"ALL" | "high" | "medium" | "low">("ALL");
  const [timeHorizon, setTimeHorizon] = useState<TimeHorizon>("WEEK");
  const [searchQuery, setSearchQuery] = useState("");

  const loadEvents = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const response = await fetch("/api/intelligence/calendar", { headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error(`Calendar endpoint returned ${response.status}`);
      const payload = await response.json();
      const rows = Array.isArray(payload) ? payload
        : Array.isArray(payload.events) ? payload.events
        : Array.isArray(payload.data) ? payload.data : [];
      const mapped = rows.map(normaliseEvent).filter((event: MacroEconomicEvent | null): event is MacroEconomicEvent => event !== null);
      mapped.sort((a: MacroEconomicEvent, b: MacroEconomicEvent) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt));
      setEvents(mapped);
      setLastChecked(new Date().toISOString());
    } catch {
      setEvents([]);
      setLoadError("The calendar source is unavailable. No sample releases, dates, forecasts or volatility estimates are substituted.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { void loadEvents(); }, [loadEvents]);

  const currencies = useMemo(
    () => Array.from(new Set(events.map(event => event.currency).filter(Boolean))).sort(),
    [events]
  );

  const filteredEvents = useMemo(() => {
    const now = Date.now();
    const oneDay = 24 * 60 * 60 * 1000;
    return events.filter(event => {
      const scheduled = Date.parse(event.scheduledAt);
      if (currencyFilter !== "ALL" && event.currency !== currencyFilter) return false;
      if (impactFilter !== "ALL" && event.impact !== impactFilter) return false;
      if (timeHorizon === "TODAY" && (scheduled < now || scheduled > now + oneDay)) return false;
      if (timeHorizon === "TOMORROW" && (scheduled < now + oneDay || scheduled > now + 2 * oneDay)) return false;
      if (timeHorizon === "WEEK" && (scheduled < now || scheduled > now + 7 * oneDay)) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        return [event.title, event.country, event.currency, event.category].some(value => value.toLowerCase().includes(q));
      }
      return true;
    });
  }, [events, currencyFilter, impactFilter, timeHorizon, searchQuery]);

  return (
    <section className="w-full space-y-6" aria-label="Source-backed economic calendar">
      <div className="ifx-panel p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="ifx-kicker mb-2 flex items-center gap-2"><CalendarDays size={14} /> Published calendar records</p>
            <p className="text-sm" style={{ color: "var(--ifx-editorial-muted)" }}>
              {isLoading ? "Checking the calendar source…" : loadError ? "Source unavailable" : `${events.length} source-backed records available`}
              {lastChecked && !loadError ? ` · checked ${new Date(lastChecked).toLocaleTimeString()}` : ""}
            </p>
          </div>
          <button type="button" onClick={() => void loadEvents()} disabled={isLoading} className="ifx-button-secondary !w-auto disabled:opacity-50">
            <RefreshCw size={14} className={isLoading ? "animate-spin" : ""} /> Refresh
          </button>
        </div>
      </div>

      <div className="ifx-panel p-4 sm:p-5 space-y-4">
        <div className="relative">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: "var(--ifx-editorial-muted)" }} />
          <input value={searchQuery} onChange={event => setSearchQuery(event.target.value)} placeholder="Search event, currency or category" className="w-full min-h-11 pl-10 pr-4 bg-transparent border ifx-rule text-sm outline-none focus:ring-2 focus:ring-[#ad704b]" />
        </div>
        <div className="flex flex-wrap gap-2">
          {(["WEEK", "TODAY", "TOMORROW", "ALL"] as TimeHorizon[]).map(horizon => (
            <button key={horizon} type="button" aria-pressed={timeHorizon === horizon} onClick={() => setTimeHorizon(horizon)} className={timeHorizon === horizon ? "ifx-button-primary !w-auto !min-h-9 !px-4" : "ifx-button-secondary !w-auto !min-h-9 !px-4"}>
              {horizon === "WEEK" ? "Next 7 days" : horizon === "ALL" ? "All dates" : horizon.toLowerCase()}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="ifx-kicker mr-1">Currency</span>
          {["ALL", ...currencies].map(currency => (
            <button key={currency} type="button" aria-pressed={currencyFilter === currency} onClick={() => setCurrencyFilter(currency)} className={currencyFilter === currency ? "ifx-button-primary !w-auto !min-h-8 !px-3" : "ifx-button-secondary !w-auto !min-h-8 !px-3"}>{currency}</button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="ifx-kicker mr-1">Impact</span>
          {(["ALL", "high", "medium", "low"] as const).map(impact => (
            <button key={impact} type="button" aria-pressed={impactFilter === impact} onClick={() => setImpactFilter(impact)} className={impactFilter === impact ? "ifx-button-primary !w-auto !min-h-8 !px-3" : "ifx-button-secondary !w-auto !min-h-8 !px-3"}>
              {impact === "ALL" ? "Any" : impact}
            </button>
          ))}
        </div>
      </div>

      {loadError ? (
        <div className="ifx-panel p-7" role="alert">
          <div className="flex items-center gap-2 font-semibold mb-3"><CircleAlert size={18} /> Calendar unavailable</div>
          <p className="text-sm leading-7" style={{ color: "var(--ifx-editorial-muted)" }}>{loadError}</p>
        </div>
      ) : isLoading ? (
        <div className="ifx-panel p-7 text-sm" style={{ color: "var(--ifx-editorial-muted)" }}>Loading source records…</div>
      ) : filteredEvents.length ? (
        <div className="space-y-3">
          {filteredEvents.map(event => (
            <article key={event.id} className="ifx-panel p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap gap-2 mb-3 text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--ifx-editorial-muted)" }}>
                    {event.currency && <span>{event.currency}</span>}
                    {event.country && <span>{event.country}</span>}
                    {event.category && <span>{event.category.replaceAll("_", " ")}</span>}
                    {event.impact && <span>{event.impact} impact</span>}
                  </div>
                  <h3 className="font-semibold text-base sm:text-lg mb-3">{event.title}</h3>
                  <p className="text-xs leading-6" style={{ color: "var(--ifx-editorial-muted)" }}>
                    Scheduled: {new Date(event.scheduledAt).toLocaleString()}
                  </p>
                </div>
                <a href={event.sourceUrl} target="_blank" rel="noopener noreferrer" className="ifx-link inline-flex shrink-0 items-center gap-2 text-xs">Source: {event.source} <ExternalLink size={13} /></a>
              </div>
              {(event.actual || event.forecast || event.previous) && (
                <div className="grid grid-cols-3 gap-3 border-t ifx-rule mt-4 pt-4 text-xs">
                  <div><span style={{ color: "var(--ifx-editorial-muted)" }}>Actual</span><p className="font-semibold mt-1">{event.actual || "—"}</p></div>
                  <div><span style={{ color: "var(--ifx-editorial-muted)" }}>Forecast</span><p className="font-semibold mt-1">{event.forecast || "—"}</p></div>
                  <div><span style={{ color: "var(--ifx-editorial-muted)" }}>Previous</span><p className="font-semibold mt-1">{event.previous || "—"}</p></div>
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="ifx-panel p-8 sm:p-10">
          <p className="ifx-kicker mb-3">No qualifying calendar entries</p>
          <h3 className="ifx-display text-3xl mb-3">No source-backed releases are available for this view.</h3>
          <p className="text-sm leading-7" style={{ color: "var(--ifx-editorial-muted)" }}>The calendar requires an identifiable publisher, a valid source URL and a valid scheduled timestamp. Forecasts and volatility estimates are displayed only when supplied by the source.</p>
        </div>
      )}
    </section>
  );
};

export default CalendarWidget;
