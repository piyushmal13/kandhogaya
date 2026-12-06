let inflightSiteConfig: Promise<Record<string, any> | null> | null = null;
let cachedSiteConfig: Record<string, any> | null = null;
let cachedAt = 0;

let inflightWebinars: Promise<any[] | null> | null = null;
let cachedWebinars: any[] | null = null;
let cachedWebinarsAt = 0;

const TTL_MS = 15_000;

export async function fetchPublicSiteConfigShared(): Promise<Record<string, any> | null> {
  if (cachedSiteConfig && Date.now() - cachedAt < TTL_MS) {
    return cachedSiteConfig;
  }
  if (inflightSiteConfig) return inflightSiteConfig;

  inflightSiteConfig = fetch("/api/public/site-config", {
    headers: { Accept: "application/json" },
  })
    .then(async (res) => {
      if (!res.ok) return null;
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        data?: Record<string, any>;
      } | null;
      if (json?.success && json.data) {
        cachedSiteConfig = json.data;
        cachedAt = Date.now();
        return json.data;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      inflightSiteConfig = null;
    });

  return inflightSiteConfig;
}

const DEFAULT_RECURRING_WEBINAR = {
  id: "f1000000-0000-0000-0000-000000000001",
  title: "Sunday Live Institutional Macro Breakdown: FX Yields, XAU/USD & Crypto Flows",
  slug: "institutional-fx-crypto-macro-briefing",
  summary:
    "Weekly macroeconomic briefing dissecting Fed rate path expectations, CFTC COT positioning, Crypto ETF basis flows, and hard <4.5% drawdown risk controls.",
  status: "upcoming",
  cadence: "weekend",
  scheduled_at: new Date(Date.now() + 36 * 3600 * 1000).toISOString(),
  duration_mins: 60,
  speaker_name: "IFXTrades Quantitative Macro Desk",
  speaker_role: "Institutional Risk & Macro Research",
  cover_image_url: "/generated/blogs/institutional-desk-briefing.webp",
  sponsor_brand_name: "IFXTrades Institutional Partners",
  is_published: true,
  featured_on_home: true,
};

export async function fetchPublicWebinarsShared(): Promise<any[]> {
  if (cachedWebinars && Date.now() - cachedWebinarsAt < TTL_MS) {
    return cachedWebinars;
  }
  if (inflightWebinars) {
    const res = await inflightWebinars;
    return res && res.length > 0 ? res : [DEFAULT_RECURRING_WEBINAR];
  }

  inflightWebinars = fetch("/api/webinars", {
    headers: { Accept: "application/json" },
  })
    .then(async (res) => {
      if (!res.ok) return null;
      const json = (await res.json().catch(() => null)) as
        | { success?: boolean; data?: any[] }
        | any[]
        | null;
      const rows = Array.isArray(json)
        ? json
        : json && typeof json === "object" && Array.isArray(json.data)
          ? json.data
          : null;
      if (rows && rows.length > 0) {
        cachedWebinars = rows;
        cachedWebinarsAt = Date.now();
        return rows;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      inflightWebinars = null;
    });

  const liveRows = await inflightWebinars;
  return liveRows && liveRows.length > 0 ? liveRows : [DEFAULT_RECURRING_WEBINAR];
}
