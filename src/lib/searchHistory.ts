export const SEARCH_HISTORY_STORAGE_KEY = "ifx_recent_site_searches_v1";
export const SEARCH_HISTORY_EVENT = "ifx:search-history-updated";
const MAX_RECENT_SEARCHES = 8;
const MAX_QUERY_LENGTH = 120;

export interface QuickDeskDestination {
  id: string;
  label: string;
  summary: string;
  url: string;
  type: "intelligence" | "calculator" | "academy";
  keywords: string;
}

export const QUICK_DESK_DESTINATIONS: QuickDeskDestination[] = [
  {
    id: "dest-journal",
    label: "Tradebook Pro",
    summary: "MT5 execution log, session matrix, and risk guardrails",
    url: "/journal",
    type: "academy",
    keywords: "tradebook journal mt5 execution diary pro pass",
  },
  {
    id: "dest-intelligence",
    label: "Market Intelligence",
    summary: "FX, Gold, and central bank macro desk briefings",
    url: "/intelligence",
    type: "intelligence",
    keywords: "markets intelligence news macro xauusd eurusd fomc central bank",
  },
  {
    id: "dest-calendar",
    label: "Economic Calendar",
    summary: "CPI, FOMC, NFP, ECB, and BoJ policy release schedule",
    url: "/calendar",
    type: "intelligence",
    keywords: "calendar cpi fomc nfp ecb boj economic events",
  },
  {
    id: "dest-calculators",
    label: "Crypto & FX Calculators",
    summary: "Position size, pip value, drawdown, and crypto perps",
    url: "/calculators",
    type: "calculator",
    keywords: "calculators lot size pip margin drawdown crypto xauusd btcusd",
  },
  {
    id: "dest-academy",
    label: "Trading Courses",
    summary: "Structured Track 01 lessons on liquidity and risk rules",
    url: "/academy",
    type: "academy",
    keywords: "courses academy lessons manual study training",
  },
  {
    id: "dest-auditor",
    label: "Risk Auditor",
    summary: "Check MQL4, MQL5, Python, and PineScript strategies",
    url: "/auditor",
    type: "calculator",
    keywords: "auditor risk mql4 mql5 python pinescript strategy drawdown",
  },
];

function normalizeSearchQuery(raw: string): string {
  return String(raw || "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, MAX_QUERY_LENGTH);
}

function deduplicateQueries(entries: unknown[]): string[] {
  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const entry of entries) {
    if (typeof entry !== "string") continue;
    const clean = normalizeSearchQuery(entry);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push(clean);
    if (normalized.length >= MAX_RECENT_SEARCHES) break;
  }

  return normalized;
}

function notifyHistoryUpdated(): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new CustomEvent(SEARCH_HISTORY_EVENT));
  } catch {
    // ignore event dispatch failures
  }
}

function writeRecentSearches(items: string[]): void {
  if (typeof window === "undefined") return;
  try {
    if (items.length === 0) {
      window.localStorage.removeItem(SEARCH_HISTORY_STORAGE_KEY);
    } else {
      window.localStorage.setItem(SEARCH_HISTORY_STORAGE_KEY, JSON.stringify(items));
    }
    notifyHistoryUpdated();
  } catch {
    // ignore storage failures in SSR / incognito / restricted contexts
  }
}

export function getRecentSearches(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SEARCH_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return deduplicateQueries(parsed);
  } catch {
    return [];
  }
}

export function recordSearchQuery(query: string): string[] {
  const clean = normalizeSearchQuery(query);
  const existing = getRecentSearches();
  if (!clean) return existing;

  const key = clean.toLowerCase();
  const next = [clean, ...existing.filter((item) => item.toLowerCase() !== key)].slice(
    0,
    MAX_RECENT_SEARCHES
  );
  writeRecentSearches(next);
  return next;
}

export function removeSearchQuery(query: string): string[] {
  const clean = normalizeSearchQuery(query);
  const existing = getRecentSearches();
  if (!clean) return existing;

  const key = clean.toLowerCase();
  const next = existing.filter((item) => item.toLowerCase() !== key);
  writeRecentSearches(next);
  return next;
}

export function clearRecentSearches(): void {
  writeRecentSearches([]);
}
