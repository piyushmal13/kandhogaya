let inflightSiteConfig: Promise<Record<string, any> | null> | null = null;
let cachedSiteConfig: Record<string, any> | null = null;
let cachedAt = 0;

let inflightWebinars: Promise<any[]> | null = null;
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

export async function fetchPublicWebinarsShared(): Promise<any[]> {
  if (cachedWebinars !== null && Date.now() - cachedWebinarsAt < TTL_MS) {
    return cachedWebinars;
  }
  if (inflightWebinars) {
    return inflightWebinars;
  }

  inflightWebinars = fetch("/api/webinars", {
    headers: { Accept: "application/json" },
  })
    .then(async (res) => {
      if (!res.ok) {
        cachedWebinars = [];
        cachedWebinarsAt = Date.now();
        return [];
      }
      const json = (await res.json().catch(() => null)) as
        | { success?: boolean; data?: any[] }
        | any[]
        | null;
      const rows = Array.isArray(json)
        ? json
        : json && typeof json === "object" && Array.isArray(json.data)
          ? json.data
          : [];
      cachedWebinars = rows;
      cachedWebinarsAt = Date.now();
      return rows;
    })
    .catch(() => {
      cachedWebinars = [];
      cachedWebinarsAt = Date.now();
      return [];
    })
    .finally(() => {
      inflightWebinars = null;
    });

  return inflightWebinars;
}
