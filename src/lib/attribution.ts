/**
 * IFXTrades Universal Attribution & First-Party Visitor Identity Engine
 * ──────────────────────────────────────────────────────────────────────
 * Captures UTM / referral params on landing, mints durable visitor_id + session_id
 * across localStorage + first-party cookie, preserves first-touch + last-touch context,
 * and attaches attribution + visitor_id to every form and telemetry payload.
 */

export interface AttributionData {
  ref?: string;
  campaign?: string;
  campaign_slug?: string;
  channel?: string;
  sponsor?: string;
  source_channel?: string;
  first_ref?: string;
  first_campaign?: string;
  landing_path?: string;
  visitor_id?: string;
  session_id?: string;
}

const SESSION_KEY = "ifx_attribution";
const LOCAL_ATTR_KEY = "ifx_attribution_v2";
const VISITOR_KEY = "ifx_anon_id";
const SESSION_ID_KEY = "ifx_session_id";
const VISITOR_COOKIE = "ifx_vid";

function getCookie(name: string): string | null {
  try {
    if (typeof document === "undefined") return null;
    const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
    return match ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}

function setCookie(name: string, value: string, days = 90): void {
  try {
    if (typeof document === "undefined") return;
    const maxAge = days * 86400;
    document.cookie = `${name}=${encodeURIComponent(value)}; Max-Age=${maxAge}; Path=/; SameSite=Lax`;
  } catch {
    // ignore cookie errors in strict environments
  }
}

export function getOrCreateVisitorId(): string {
  if (typeof window === "undefined") return "server";
  try {
    const existing =
      window.localStorage.getItem(VISITOR_KEY) ||
      getCookie(VISITOR_COOKIE);
    if (existing) {
      window.localStorage.setItem(VISITOR_KEY, existing);
      setCookie(VISITOR_COOKIE, existing, 90);
      return existing;
    }
    const created =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? `v_${crypto.randomUUID()}`
        : `anon_${Math.random().toString(36).slice(2, 11)}_${Date.now()}`;
    window.localStorage.setItem(VISITOR_KEY, created);
    setCookie(VISITOR_COOKIE, created, 90);
    return created;
  } catch {
    return "anon_fallback";
  }
}

export function getOrCreateSessionId(): string {
  if (typeof window === "undefined") return "server_session";
  try {
    const existing = window.sessionStorage.getItem(SESSION_ID_KEY);
    if (existing) return existing;
    const created = `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    window.sessionStorage.setItem(SESSION_ID_KEY, created);
    return created;
  } catch {
    return "session_fallback";
  }
}

/** Call once at app boot (e.g. in App.tsx useEffect) */
export function captureAttribution(): void {
  try {
    if (typeof window === "undefined") return;
    const visitorId = getOrCreateVisitorId();
    const sessionId = getOrCreateSessionId();

    const params = new URLSearchParams(window.location.search);
    const data: AttributionData = {
      visitor_id: visitorId,
      session_id: sessionId,
    };

    const ref = params.get("ref") || params.get("utm_source");
    const campaign = params.get("campaign") || params.get("utm_campaign");
    const channel = params.get("channel") || params.get("utm_medium");
    const sponsor = params.get("sponsor");

    if (ref) data.ref = ref;
    if (campaign) {
      data.campaign = campaign;
      data.campaign_slug = campaign;
    }
    if (channel) {
      data.channel = channel;
      data.source_channel = channel;
    }
    if (sponsor) data.sponsor = sponsor;

    const existingRaw =
      window.localStorage.getItem(LOCAL_ATTR_KEY) ||
      window.sessionStorage.getItem(SESSION_KEY);
    const existing = existingRaw ? (JSON.parse(existingRaw) as AttributionData) : {};

    const merged: AttributionData = {
      ...existing,
      ...data,
      first_ref: existing.first_ref || data.ref || existing.ref,
      first_campaign: existing.first_campaign || data.campaign || existing.campaign,
      landing_path: existing.landing_path || window.location.pathname,
    };

    const serialized = JSON.stringify(merged);
    window.localStorage.setItem(LOCAL_ATTR_KEY, serialized);
    window.sessionStorage.setItem(SESSION_KEY, serialized);
  } catch {
    // Storage unavailable - silent fail
  }
}

/** Returns the current attribution + visitor identity payload */
export function getAttribution(): AttributionData {
  try {
    if (typeof window === "undefined") return {};
    const raw =
      window.localStorage.getItem(LOCAL_ATTR_KEY) ||
      window.sessionStorage.getItem(SESSION_KEY);
    const parsed = raw ? (JSON.parse(raw) as AttributionData) : {};
    return {
      ...parsed,
      visitor_id: parsed.visitor_id || getOrCreateVisitorId(),
      session_id: parsed.session_id || getOrCreateSessionId(),
    };
  } catch {
    return {};
  }
}

/** Merges attribution + visitor_id into an existing form payload */
export function withAttribution<T extends Record<string, unknown>>(
  payload: T
): T & AttributionData {
  return { ...payload, ...getAttribution() };
}

/** Clears attribution explicitly if requested */
export function clearAttribution(): void {
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
    window.localStorage.removeItem(LOCAL_ATTR_KEY);
  } catch {
    /* noop */
  }
}
