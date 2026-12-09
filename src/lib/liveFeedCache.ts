/**
 * Unified Frontend Instant-Hydration SWR Store & Background Prefetcher
 * Keeps /, /intelligence, /webinars, and /calendar populated on Frame 0 while syncing fresh data cleanly.
 */

const SWR_PREFIX = "ifx_swr_v3:";
const DEFAULT_MAX_AGE_MS = 20 * 60 * 1000;

export function readFeedSwr<T>(key: string, maxAgeMs = DEFAULT_MAX_AGE_MS): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${SWR_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts?: number; data?: T };
    if (typeof parsed?.ts !== "number" || Date.now() - parsed.ts > maxAgeMs) return null;
    return parsed.data ?? null;
  } catch {
    return null;
  }
}

export function writeFeedSwr<T>(key: string, data: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${SWR_PREFIX}${key}`,
      JSON.stringify({ ts: Date.now(), data })
    );
  } catch {
    // Ignore storage quota errors cleanly
  }
}

let prefetchedOnce = false;

export function warmPlatformDataAndRoutes(): void {
  if (typeof window === "undefined" || prefetchedOnce) return;
  prefetchedOnce = true;

  const warm = () => {
    // Pre-warm lazy route JS bundles cleanly so nav clicks feel instantaneous
    void import("../pages/Intelligence").catch(() => {});
    void import("../pages/Webinars").catch(() => {});
    void import("../pages/TradingJournal").catch(() => {});
    void import("../pages/Pricing").catch(() => {});

    // Pre-warm news feed SWR cache if absent/expired
    if (!readFeedSwr("news_top_16", 90_000)) {
      fetch("/api/news?limit=16&offset=0", { headers: { Accept: "application/json" } })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          const rows = Array.isArray(json?.news)
            ? json.news
            : Array.isArray(json?.data)
            ? json.data
            : [];
          if (rows.length > 0) writeFeedSwr("news_top_16", rows);
        })
        .catch(() => {});
    }
  };

  if ("requestIdleCallback" in window) {
    (window as any).requestIdleCallback(warm, { timeout: 1800 });
  } else {
    setTimeout(warm, 700);
  }
}
