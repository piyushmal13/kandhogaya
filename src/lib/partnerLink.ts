const STORAGE_KEY = "ifx_partner_tracking_url";
export const DEFAULT_PARTNER_TRACKING_URL = "/partners";

export function getCachedPartnerTrackingUrl(): string {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val && val.trim().length > 0) return val.trim();
  } catch {
    // ignore storage errors
  }
  return DEFAULT_PARTNER_TRACKING_URL;
}

export function setCachedPartnerTrackingUrl(url: string): void {
  try {
    const trimmed = url.trim();
    if (trimmed) {
      localStorage.setItem(STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export async function fetchPartnerTrackingUrl(): Promise<string> {
  try {
    const res = await fetch("/api/public/partner-link");
    if (res.ok) {
      const json = await res.json();
      const url = json?.data?.url;
      if (typeof url === "string" && url.trim().length > 0) {
        setCachedPartnerTrackingUrl(url);
        return url.trim();
      }
    }
  } catch {
    // fallback to cache
  }
  return getCachedPartnerTrackingUrl();
}
