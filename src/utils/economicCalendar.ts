export type CalendarImpactFilter = "all" | "high" | "medium" | "low";
export type CalendarCurrencyFilter = "all" | "USD" | "EUR" | "GBP" | "JPY" | "XAU" | "CRYPTO";
export type CalendarDateRange = "today" | "tomorrow" | "this_week";

export interface CalendarEventLike {
  id?: string | number;
  event_name?: string;
  currency?: string | null;
  scheduled_time?: string | null;
  impact?: string | null;
}

export interface CalendarFilters {
  impact: CalendarImpactFilter;
  currency: CalendarCurrencyFilter;
  dateRange: CalendarDateRange;
}

export interface TradingSession {
  name: "Sydney" | "Tokyo" | "London" | "New York";
  utcWindow: string;
  istWindow: string;
  active: boolean;
}

const IST_ZONE = "Asia/Kolkata";

export function formatClockInTimeZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).format(date);
}

export function getISTDateKey(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);
  const values: Record<string, string> = {};
  for (const part of parts) values[part.type] = part.value;
  return values.year + "-" + values.month + "-" + values.day;
}

function addDateKeyDays(dateKey: string, days: number): string {
  const date = new Date(dateKey + "T00:00:00.000Z");
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function getMondayDateKey(dateKey: string): string {
  const date = new Date(dateKey + "T00:00:00.000Z");
  const weekday = date.getUTCDay();
  return addDateKeyDays(dateKey, -((weekday + 6) % 7));
}

function matchesCurrency(event: CalendarEventLike, currency: CalendarCurrencyFilter): boolean {
  if (currency === "all") return true;
  const code = String(event.currency || "").toUpperCase();
  const name = String(event.event_name || "").toLowerCase();
  if (currency === "XAU") return code.includes("XAU") || /gold|bullion|xau/.test(name);
  if (currency === "CRYPTO") return code.includes("CRYPTO") || /bitcoin|ethereum|crypto|btc|eth/.test(name);
  return code === currency || code.split(/[\/,\s]+/).includes(currency);
}

function matchesImpact(event: CalendarEventLike, impact: CalendarImpactFilter): boolean {
  if (impact === "all") return true;
  const normalized = String(event.impact || "").toLowerCase();
  if (impact === "high") return normalized === "high" || normalized === "extreme";
  return normalized === impact;
}

export function filterEconomicCalendarEvents<T extends CalendarEventLike>(
  events: T[],
  filters: CalendarFilters,
  now: Date
): T[] {
  const today = getISTDateKey(now);
  const tomorrow = addDateKeyDays(today, 1);
  const weekStart = getMondayDateKey(today);
  const weekEnd = addDateKeyDays(weekStart, 6);

  return events.filter((event) => {
    if (!matchesImpact(event, filters.impact) || !matchesCurrency(event, filters.currency)) return false;
    const timestamp = event.scheduled_time ? Date.parse(event.scheduled_time) : Number.NaN;
    if (!Number.isFinite(timestamp)) return false;
    const eventDate = getISTDateKey(new Date(timestamp));
    if (filters.dateRange === "today") return eventDate === today;
    if (filters.dateRange === "tomorrow") return eventDate === tomorrow;
    return eventDate >= today && eventDate >= weekStart && eventDate <= weekEnd;
  });
}

export function getNextHighImpactEvent<T extends CalendarEventLike>(events: T[], now: Date): T | null {
  return events
    .filter((event) => {
      const impact = String(event.impact || "").toLowerCase();
      const timestamp = event.scheduled_time ? Date.parse(event.scheduled_time) : Number.NaN;
      return (impact === "high" || impact === "extreme") && Number.isFinite(timestamp) && timestamp > now.getTime();
    })
    .sort((left, right) => Date.parse(String(left.scheduled_time)) - Date.parse(String(right.scheduled_time)))[0] || null;
}


function getZonedDateParts(date: Date, timeZone: string): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const values: Record<string, string> = {};
  for (const part of parts) values[part.type] = part.value;
  return { year: Number(values.year), month: Number(values.month), day: Number(values.day) };
}

function zonedDateTimeToUtc(year: number, month: number, day: number, hour: number, minute: number, timeZone: string): Date {
  const targetWallClock = Date.UTC(year, month - 1, day, hour, minute);
  let utcGuess = targetWallClock;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).formatToParts(new Date(utcGuess));
    const values: Record<string, string> = {};
    for (const part of parts) values[part.type] = part.value;
    const representedWallClock = Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day), Number(values.hour), Number(values.minute));
    const adjustment = targetWallClock - representedWallClock;
    utcGuess += adjustment;
    if (adjustment === 0) break;
  }
  return new Date(utcGuess);
}

export function getMarketSessionSnapshot(now: Date): {
  istTime: string;
  utcTime: string;
  sessions: TradingSession[];
  activeSessions: string[];
  hasOverlap: boolean;
} {
  const definitions = [
    { name: "Sydney" as const, timeZone: "Australia/Sydney", openHour: 8, closeHour: 17 },
    { name: "Tokyo" as const, timeZone: "Asia/Tokyo", openHour: 9, closeHour: 18 },
    { name: "London" as const, timeZone: "Europe/London", openHour: 8, closeHour: 17 },
    { name: "New York" as const, timeZone: "America/New_York", openHour: 8, closeHour: 17 }
  ];
  const sessions: TradingSession[] = definitions.map((definition) => {
    const date = getZonedDateParts(now, definition.timeZone);
    const start = zonedDateTimeToUtc(date.year, date.month, date.day, definition.openHour, 0, definition.timeZone);
    const end = zonedDateTimeToUtc(date.year, date.month, date.day, definition.closeHour, 0, definition.timeZone);
    return {
      name: definition.name,
      utcWindow: formatClockInTimeZone(start, "UTC") + "–" + formatClockInTimeZone(end, "UTC") + " UTC",
      istWindow: formatClockInTimeZone(start, IST_ZONE) + "–" + formatClockInTimeZone(end, IST_ZONE) + " IST",
      active: now.getTime() >= start.getTime() && now.getTime() < end.getTime()
    };
  });
  const activeSessions = sessions.filter((session) => session.active).map((session) => session.name);
  return {
    istTime: formatClockInTimeZone(now, IST_ZONE),
    utcTime: formatClockInTimeZone(now, "UTC"),
    sessions,
    activeSessions,
    hasOverlap: activeSessions.length > 1
  };
}
