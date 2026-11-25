/**
 * Live Macroeconomic Calendar Service
 * Fetches current-week economic releases from public ForexFactory calendar JSON
 * and optional Finnhub economic calendar, normalizes strictly, and caches in
 * memory (20-min TTL) + Turso (`calendar_events_cache`).
 */

import crypto from "node:crypto";
import { getOffloadClient } from "../../src/lib/db/client";

export type CalendarImpact = "high" | "medium" | "low";
export type CalendarCategory =
  | "inflation"
  | "employment"
  | "central_bank"
  | "growth"
  | "sentiment";

export interface LiveCalendarEvent {
  id: string;
  title: string;
  country: string;
  currency: string;
  impact: CalendarImpact;
  scheduled_at: string;
  actual: string | null;
  forecast: string | null;
  previous: string | null;
  category: CalendarCategory;
  source: string;
}

export interface CalendarFetchOptions {
  forceRefresh?: boolean;
  currency?: string;
  impact?: CalendarImpact;
  category?: CalendarCategory;
}

export interface CalendarSyncVerificationResult {
  count: number;
  verifiedReadback: boolean;
  sources: string[];
}

const FF_CALENDAR_URL = "https://nfs.faireconomy.media/ff_calendar_thisweek.json";
const FINNHUB_CALENDAR_URL = "https://finnhub.io/api/v1/calendar/economic";
const CALENDAR_SNAPSHOT_ID = "ff_calendar_thisweek_v1";
const CACHE_TTL_MS = 20 * 60 * 1000;
const FETCH_TIMEOUT_MS = 7000;
const REALISTIC_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const CURRENCY_TO_COUNTRY: Readonly<Record<string, string>> = {
  USD: "United States",
  EUR: "Euro Area",
  GBP: "United Kingdom",
  JPY: "Japan",
  AUD: "Australia",
  CAD: "Canada",
  CHF: "Switzerland",
  NZD: "New Zealand",
  CNY: "China",
  CNH: "China",
};

const ISO_COUNTRY_TO_CURRENCY: Readonly<Record<string, string>> = {
  US: "USD",
  EU: "EUR",
  EMU: "EUR",
  DE: "EUR",
  FR: "EUR",
  IT: "EUR",
  ES: "EUR",
  GB: "GBP",
  UK: "GBP",
  JP: "JPY",
  AU: "AUD",
  CA: "CAD",
  CH: "CHF",
  NZ: "NZD",
  CN: "CNY",
};

let memoryCache: { events: LiveCalendarEvent[]; fetchedAt: number } = {
  events: [],
  fetchedAt: 0,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanOptionalMetric(value: unknown, unit?: unknown): string | null {
  if (value === null || value === undefined) return null;
  const raw = String(value).trim();
  if (!raw || raw.toLowerCase() === "null" || raw.toLowerCase() === "undefined") {
    return null;
  }
  const unitStr = typeof unit === "string" ? unit.trim() : "";
  if (unitStr && !raw.endsWith(unitStr) && /^-?\d+(\.\d+)?$/.test(raw)) {
    return `${raw}${unitStr}`;
  }
  return raw;
}

export function inferCalendarCategory(title: string): CalendarCategory {
  if (/CPI|PCE|Inflation|PPI/i.test(title)) return "inflation";
  if (/NFP|Payrolls|Unemployment|Jobless|Employment/i.test(title)) return "employment";
  if (/Rate Decision|FOMC|ECB|BoE|BoJ|RBA|Minutes|Speech|Press Conference/i.test(title)) {
    return "central_bank";
  }
  if (/GDP|Retail Sales|PMI|Manufacturing|Services|Trade Balance/i.test(title)) {
    return "growth";
  }
  return "sentiment";
}

export function inferCountryFromCurrency(currency: string): string {
  const code = currency.trim().toUpperCase();
  return CURRENCY_TO_COUNTRY[code] || code || "Global";
}

function normalizeImpact(rawImpact: unknown): CalendarImpact {
  const normalized = String(rawImpact ?? "").trim().toLowerCase();
  if (normalized === "high" || normalized === "3") return "high";
  if (normalized === "medium" || normalized === "med" || normalized === "2") return "medium";
  return "low";
}

function normalizeCurrency(rawCurrency: unknown, rawCountry?: unknown): string {
  const primary = String(rawCurrency ?? "").trim().toUpperCase();
  if (/^[A-Z]{3}$/.test(primary)) return primary;

  const countryCode = String(rawCountry ?? "").trim().toUpperCase();
  if (/^[A-Z]{3}$/.test(countryCode)) return countryCode;
  if (ISO_COUNTRY_TO_CURRENCY[countryCode]) return ISO_COUNTRY_TO_CURRENCY[countryCode];

  return countryCode || "USD";
}

function parseIsoTimestamp(rawDate: unknown): string | null {
  if (typeof rawDate !== "string" && typeof rawDate !== "number") return null;
  const raw = String(rawDate).trim();
  if (!raw) return null;

  // Finnhub timestamps often look like "2025-02-07 13:30:00" in UTC
  const candidate = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(raw)
    ? `${raw.replace(" ", "T")}Z`
    : raw;

  const parsed = new Date(candidate);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

function buildEventId(currency: string, title: string, scheduledAtIso: string): string {
  const digest = crypto
    .createHash("sha256")
    .update(`${currency}|${title.toLowerCase().trim()}|${scheduledAtIso.slice(0, 13)}`)
    .digest("hex")
    .slice(0, 16);
  return `cal_${digest}`;
}

function isValidLiveCalendarEvent(item: unknown): item is LiveCalendarEvent {
  if (!isRecord(item)) return false;
  return (
    typeof item.id === "string" &&
    typeof item.title === "string" &&
    item.title.length > 0 &&
    typeof item.country === "string" &&
    typeof item.currency === "string" &&
    (item.impact === "high" || item.impact === "medium" || item.impact === "low") &&
    typeof item.scheduled_at === "string" &&
    !Number.isNaN(new Date(item.scheduled_at).getTime()) &&
    typeof item.category === "string" &&
    typeof item.source === "string"
  );
}

async function fetchForexFactoryCalendar(): Promise<LiveCalendarEvent[]> {
  try {
    const response = await fetch(FF_CALENDAR_URL, {
      method: "GET",
      headers: {
        "User-Agent": REALISTIC_USER_AGENT,
        Accept: "application/json, text/plain, */*",
        "Accept-Language": "en-US,en;q=0.9",
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!response.ok) return [];
    const payload: unknown = await response.json();
    if (!Array.isArray(payload)) return [];

    const events: LiveCalendarEvent[] = [];
    for (const row of payload) {
      if (!isRecord(row)) continue;
      const title = typeof row.title === "string" ? row.title.trim() : "";
      const scheduledAt = parseIsoTimestamp(row.date);
      if (!title || !scheduledAt) continue;

      const currency = normalizeCurrency(row.currency, row.country);
      const country = inferCountryFromCurrency(currency);
      const impact = normalizeImpact(row.impact);

      events.push({
        id: buildEventId(currency, title, scheduledAt),
        title,
        country,
        currency,
        impact,
        scheduled_at: scheduledAt,
        actual: cleanOptionalMetric(row.actual),
        forecast: cleanOptionalMetric(row.forecast),
        previous: cleanOptionalMetric(row.previous),
        category: inferCalendarCategory(title),
        source: "ForexFactory",
      });
    }
    return events;
  } catch {
    return [];
  }
}

function getCurrentWeekUtcBounds(): { from: string; to: string } {
  const now = new Date();
  const day = now.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + diffToMonday));
  const sunday = new Date(monday.getTime() + 6 * 24 * 60 * 60 * 1000);
  return {
    from: monday.toISOString().slice(0, 10),
    to: sunday.toISOString().slice(0, 10),
  };
}

async function fetchFinnhubCalendar(): Promise<LiveCalendarEvent[]> {
  const apiKey = (process.env.FINNHUB_API_KEY || "").trim();
  if (!apiKey) return [];

  try {
    const { from, to } = getCurrentWeekUtcBounds();
    const url = `${FINNHUB_CALENDAR_URL}?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&token=${encodeURIComponent(apiKey)}`;
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent": REALISTIC_USER_AGENT,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    // Silently ignore 403/401/429 free-tier gating or upstream errors
    if (!response.ok) return [];

    const payload: unknown = await response.json();
    if (!isRecord(payload) || !Array.isArray(payload.economicCalendar)) {
      return [];
    }

    const events: LiveCalendarEvent[] = [];
    for (const row of payload.economicCalendar) {
      if (!isRecord(row)) continue;
      const title = typeof row.event === "string" ? row.event.trim() : "";
      const scheduledAt = parseIsoTimestamp(row.time);
      if (!title || !scheduledAt) continue;

      const currency = normalizeCurrency(row.currency, row.country);
      const country = inferCountryFromCurrency(currency);
      const impact = normalizeImpact(row.impact);

      events.push({
        id: buildEventId(currency, title, scheduledAt),
        title,
        country,
        currency,
        impact,
        scheduled_at: scheduledAt,
        actual: cleanOptionalMetric(row.actual, row.unit),
        forecast: cleanOptionalMetric(row.estimate, row.unit),
        previous: cleanOptionalMetric(row.prev, row.unit),
        category: inferCalendarCategory(title),
        source: "Finnhub",
      });
    }
    return events;
  } catch {
    return [];
  }
}

function mergeAndDeduplicateEvents(
  primary: LiveCalendarEvent[],
  secondary: LiveCalendarEvent[]
): LiveCalendarEvent[] {
  const byKey = new Map<string, LiveCalendarEvent>();

  const register = (ev: LiveCalendarEvent) => {
    const dedupeKey = `${ev.currency}|${ev.title.toLowerCase().replace(/[^a-z0-9]+/g, "")}|${ev.scheduled_at.slice(0, 13)}`;
    const existing = byKey.get(dedupeKey);
    if (!existing) {
      byKey.set(dedupeKey, ev);
      return;
    }

    byKey.set(dedupeKey, {
      ...existing,
      actual: existing.actual ?? ev.actual,
      forecast: existing.forecast ?? ev.forecast,
      previous: existing.previous ?? ev.previous,
      source: existing.source.includes(ev.source)
        ? existing.source
        : `${existing.source}+${ev.source}`,
    });
  };

  for (const ev of primary) register(ev);
  for (const ev of secondary) register(ev);

  return Array.from(byKey.values()).sort(
    (a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()
  );
}

async function ensureCalendarTable(): Promise<boolean> {
  const client = getOffloadClient();
  if (!client) return false;
  try {
    await client.execute(
      `CREATE TABLE IF NOT EXISTS calendar_events_cache (
        id TEXT PRIMARY KEY,
        payload_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`
    );
    return true;
  } catch {
    return false;
  }
}

async function readTursoCalendarCache(): Promise<{
  events: LiveCalendarEvent[];
  updatedAtMs: number;
} | null> {
  const client = getOffloadClient();
  if (!client) return null;

  try {
    const ready = await ensureCalendarTable();
    if (!ready) return null;

    const result = await client.execute({
      sql: `SELECT payload_json, updated_at FROM calendar_events_cache WHERE id = ? LIMIT 1`,
      args: [CALENDAR_SNAPSHOT_ID],
    });

    const row = result.rows[0];
    if (!row) return null;

    const payloadRaw = typeof row.payload_json === "string" ? row.payload_json : "";
    const updatedAtRaw = typeof row.updated_at === "string" ? row.updated_at : "";
    if (!payloadRaw) return null;

    const parsed: unknown = JSON.parse(payloadRaw);
    if (!Array.isArray(parsed)) return null;

    const events = parsed.filter(isValidLiveCalendarEvent);
    if (events.length === 0) return null;

    const updatedAtMs = new Date(updatedAtRaw).getTime();
    return {
      events,
      updatedAtMs: Number.isNaN(updatedAtMs) ? 0 : updatedAtMs,
    };
  } catch {
    return null;
  }
}

async function writeTursoCalendarCache(events: LiveCalendarEvent[]): Promise<boolean> {
  const client = getOffloadClient();
  if (!client) return false;

  try {
    const ready = await ensureCalendarTable();
    if (!ready) return false;

    const nowIso = new Date().toISOString();
    await client.execute({
      sql: `INSERT INTO calendar_events_cache (id, payload_json, updated_at)
            VALUES (?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              payload_json = excluded.payload_json,
              updated_at = excluded.updated_at`,
      args: [CALENDAR_SNAPSHOT_ID, JSON.stringify(events), nowIso],
    });
    return true;
  } catch {
    return false;
  }
}

function applyEventFilters(
  events: LiveCalendarEvent[],
  options: CalendarFetchOptions
): LiveCalendarEvent[] {
  return events.filter((ev) => {
    if (options.currency && ev.currency !== options.currency.trim().toUpperCase()) {
      return false;
    }
    if (options.impact && ev.impact !== options.impact) {
      return false;
    }
    if (options.category && ev.category !== options.category) {
      return false;
    }
    return true;
  });
}

async function fetchMergedLiveSources(): Promise<{
  events: LiveCalendarEvent[];
  sources: string[];
}> {
  const [ffResult, fhResult] = await Promise.allSettled([
    fetchForexFactoryCalendar(),
    fetchFinnhubCalendar(),
  ]);

  const ffEvents = ffResult.status === "fulfilled" ? ffResult.value : [];
  const fhEvents = fhResult.status === "fulfilled" ? fhResult.value : [];

  const sources: string[] = [];
  if (ffEvents.length > 0) sources.push("ForexFactory");
  if (fhEvents.length > 0) sources.push("Finnhub");

  return {
    events: mergeAndDeduplicateEvents(ffEvents, fhEvents),
    sources,
  };
}

/**
 * Returns normalized current-week macroeconomic events from live feeds with
 * 20-minute memory + Turso cache. Falls back to stored Turso events if upstream
 * is temporarily unreachable; returns `[]` honestly if no live cache exists.
 */
export async function getLiveEconomicCalendar(
  optionsOrForceRefresh: boolean | CalendarFetchOptions = false
): Promise<LiveCalendarEvent[]> {
  const options: CalendarFetchOptions =
    typeof optionsOrForceRefresh === "boolean"
      ? { forceRefresh: optionsOrForceRefresh }
      : optionsOrForceRefresh;

  const forceRefresh = Boolean(options.forceRefresh);
  const now = Date.now();

  if (
    !forceRefresh &&
    memoryCache.events.length > 0 &&
    now - memoryCache.fetchedAt < CACHE_TTL_MS
  ) {
    return applyEventFilters(memoryCache.events, options);
  }

  if (!forceRefresh) {
    const cached = await readTursoCalendarCache();
    if (cached && cached.events.length > 0 && now - cached.updatedAtMs < CACHE_TTL_MS) {
      memoryCache = { events: cached.events, fetchedAt: cached.updatedAtMs };
      return applyEventFilters(cached.events, options);
    }
  }

  const { events: liveEvents } = await fetchMergedLiveSources();
  if (liveEvents.length > 0) {
    memoryCache = { events: liveEvents, fetchedAt: Date.now() };
    await writeTursoCalendarCache(liveEvents);
    return applyEventFilters(liveEvents, options);
  }

  // Upstream unavailable: fall back safely to stale memory or Turso cache if present
  if (memoryCache.events.length > 0) {
    return applyEventFilters(memoryCache.events, options);
  }

  const staleTurso = await readTursoCalendarCache();
  if (staleTurso && staleTurso.events.length > 0) {
    memoryCache = { events: staleTurso.events, fetchedAt: staleTurso.updatedAtMs };
    return applyEventFilters(staleTurso.events, options);
  }

  return [];
}

/**
 * Forces a fresh live calendar fetch, writes to Turso `calendar_events_cache`,
 * and reads back the persisted payload to verify storage integrity.
 */
export async function syncAndVerifyEconomicCalendar(): Promise<CalendarSyncVerificationResult> {
  const { events: liveEvents, sources } = await fetchMergedLiveSources();

  if (liveEvents.length > 0) {
    memoryCache = { events: liveEvents, fetchedAt: Date.now() };
    const wrote = await writeTursoCalendarCache(liveEvents);
    if (!wrote) {
      return {
        count: liveEvents.length,
        verifiedReadback: false,
        sources,
      };
    }

    const readback = await readTursoCalendarCache();
    const verifiedReadback = Boolean(
      readback && readback.events.length > 0 && readback.events.length === liveEvents.length
    );

    return {
      count: liveEvents.length,
      verifiedReadback,
      sources,
    };
  }

  // Live fetch failed; report honestly whether any existing Turso cache is readable
  const existing = await readTursoCalendarCache();
  if (existing && existing.events.length > 0) {
    memoryCache = { events: existing.events, fetchedAt: existing.updatedAtMs };
    return {
      count: existing.events.length,
      verifiedReadback: false,
      sources: [],
    };
  }

  return {
    count: 0,
    verifiedReadback: false,
    sources: [],
  };
}
