/**
 * IFXTrades Universal Attribution Engine
 * ───────────────────────────────────────
 * Captures UTM / referral params from initial page load and
 * persists them in sessionStorage so every form submission
 * across /academy, /auditor, /partners, /brokers gets tagged.
 */

export interface AttributionData {
  ref?: string;
  campaign?: string;
  campaign_slug?: string;
  channel?: string;
  sponsor?: string;
  source_channel?: string;
}

const SESSION_KEY = "ifx_attribution";

/** Call once at app boot (e.g. in App.tsx useEffect) */
export function captureAttribution(): void {
  try {
    const params = new URLSearchParams(window.location.search);
    const data: AttributionData = {};

    const ref = params.get("ref") || params.get("utm_source");
    const campaign = params.get("campaign") || params.get("utm_campaign");
    const channel = params.get("channel") || params.get("utm_medium");
    const sponsor = params.get("sponsor");

    if (ref)       data.ref = ref;
    if (campaign)  { data.campaign = campaign; data.campaign_slug = campaign; }
    if (channel)   { data.channel = channel; data.source_channel = channel; }
    if (sponsor)   data.sponsor = sponsor;

    // Preserve first-touch fields while refreshing when an explicit campaign/ref query is supplied
    if (Object.keys(data).length > 0) {
      const existingRaw = sessionStorage.getItem(SESSION_KEY);
      const existing = existingRaw ? (JSON.parse(existingRaw) as AttributionData) : {};
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ ...existing, ...data }));
    }
  } catch {
    // sessionStorage unavailable (private mode / SSR guard)  -  silent fail
  }
}

/** Returns the current attribution payload (or empty object) */
export function getAttribution(): AttributionData {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AttributionData) : {};
  } catch {
    return {};
  }
}

/** Merges attribution data into an existing form payload */
export function withAttribution<T extends Record<string, unknown>>(
  payload: T
): T & AttributionData {
  return { ...payload, ...getAttribution() };
}

/** Clears attribution on hard navigation away */
export function clearAttribution(): void {
  try { sessionStorage.removeItem(SESSION_KEY); } catch { /* noop */ }
}
