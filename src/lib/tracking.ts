/**
 * Unified First-Party + GA4 + Google Ads + Meta Pixel Tracking Engine
 * Respects CSP rules cleanly, avoids duplicate script tags, and tracks SPA route changes + conversion funnels.
 */

export interface AnalyticsPixelConfig {
  ga4_measurement_id?: string;
  meta_pixel_id?: string;
  google_ads_id?: string;
  gsc_verification_token?: string;
  bing_verification_token?: string;
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: ((...args: unknown[]) => void) & {
      callMethod?: (...args: unknown[]) => void;
      queue?: unknown[];
      loaded?: boolean;
      version?: string;
    };
    _fbq?: unknown;
  }
}

const DEFAULT_GA4_ID =
  (import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined)?.trim() ||
  "G-GK6Z1JKXS4";
const ENV_META_PIXEL_ID =
  (import.meta.env.VITE_META_PIXEL_ID as string | undefined)?.trim() || "";
const ENV_GADS_ID =
  (import.meta.env.VITE_GOOGLE_ADS_ID as string | undefined)?.trim() || "";

let initializedGaId = "";
let initializedAdsId = "";
let initializedMetaId = "";
let lastTrackedPath = "";

function injectScriptOnce(id: string, src: string): void {
  if (typeof document === "undefined") return;
  if (document.getElementById(id)) return;
  const script = document.createElement("script");
  script.id = id;
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
}

function upsertMetaVerification(name: string, content?: string): void {
  if (typeof document === "undefined" || !content?.trim()) return;
  const clean = content.trim();
  let tag = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute("name", name);
    document.head.appendChild(tag);
  }
  tag.setAttribute("content", clean);
}

export function initTrackingPixels(config?: AnalyticsPixelConfig): void {
  if (typeof window === "undefined") return;

  const gaId = (config?.ga4_measurement_id || DEFAULT_GA4_ID || "").trim();
  const adsId = (config?.google_ads_id || ENV_GADS_ID || "").trim();
  const metaId = (config?.meta_pixel_id || ENV_META_PIXEL_ID || "").trim();

  upsertMetaVerification("google-site-verification", config?.gsc_verification_token);
  upsertMetaVerification("msvalidate.01", config?.bing_verification_token);

  if (gaId || adsId) {
    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== "function") {
      window.gtag = function gtag() {
        // eslint-disable-next-line prefer-rest-params
        window.dataLayer?.push(arguments);
      };
      window.gtag("js", new Date());
    }
    const primaryTag = gaId || adsId;
    if (primaryTag && !document.querySelector(`script[src*="gtag/js?id=${encodeURIComponent(primaryTag)}"]`)) {
      injectScriptOnce(
        `ifx-gtag-${primaryTag}`,
        `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(primaryTag)}`
      );
    }
    if (gaId && initializedGaId !== gaId) {
      initializedGaId = gaId;
      window.gtag("config", gaId, { send_page_view: false });
    }
    if (adsId && initializedAdsId !== adsId) {
      initializedAdsId = adsId;
      window.gtag("config", adsId);
    }
  }

  if (metaId && /^\d{6,20}$/.test(metaId) && initializedMetaId !== metaId) {
    initializedMetaId = metaId;
    if (typeof window.fbq !== "function") {
      const n: Window["fbq"] = function fbqStub(...args: unknown[]) {
        if (n?.callMethod) {
          n.callMethod(...args);
        } else {
          n?.queue?.push(args);
        }
      };
      n.queue = [];
      n.loaded = true;
      n.version = "2.0";
      window.fbq = n;
      window._fbq = n;
    }
    injectScriptOnce("ifx-meta-pixel", "https://connect.facebook.net/en_US/fbevents.js");
    window.fbq("init", metaId);
    window.fbq("track", "PageView");
  }
}

import { fetchPublicSiteConfigShared } from "./siteConfigCache";

export async function hydrateSiteTrackingFromConfig(): Promise<void> {
  initTrackingPixels();
  try {
    const cfg = await fetchPublicSiteConfigShared();
    if (cfg?.analytics) {
      initTrackingPixels(cfg.analytics as AnalyticsPixelConfig);
    }
  } catch {
    // non-fatal fallback to index.html / env config
  }
}

export function trackPageView(pathname: string, search = "", title?: string): void {
  if (typeof window === "undefined") return;
  const fullPath = `${pathname}${search}`;
  if (fullPath === lastTrackedPath) return;
  lastTrackedPath = fullPath;

  const pageTitle = title || document.title || "IFXTrades";
  const pageLocation = `${window.location.origin}${fullPath}`;

  if (typeof window.gtag === "function") {
    window.gtag("event", "page_view", {
      page_title: pageTitle,
      page_path: fullPath,
      page_location: pageLocation,
    });
  }

  if (typeof window.fbq === "function") {
    window.fbq("track", "PageView");
  }
}

export type ConversionEventName =
  | "Lead"
  | "CompleteRegistration"
  | "InitiateCheckout"
  | "Purchase"
  | "ViewContent"
  | "Search"
  | "Share"
  | "ToolUsed";

export function trackConversion(
  event: ConversionEventName,
  params: {
    label?: string;
    category?: string;
    valueUsd?: number;
    currency?: string;
    searchTerm?: string;
    contentType?: string;
    metadata?: Record<string, unknown>;
  } = {}
): void {
  if (typeof window === "undefined") return;
  const value = typeof params.valueUsd === "number" ? params.valueUsd : undefined;
  const currency = params.currency || "USD";

  if (typeof window.gtag === "function") {
    const gaEventMap: Record<ConversionEventName, string> = {
      Lead: "generate_lead",
      CompleteRegistration: "sign_up",
      InitiateCheckout: "begin_checkout",
      Purchase: "purchase",
      ViewContent: "view_item",
      Search: "view_search_results",
      Share: "share",
      ToolUsed: "tool_execution",
    };
    window.gtag("event", gaEventMap[event], {
      event_category: params.category || "conversion",
      event_label: params.label,
      value,
      currency,
      search_term: params.searchTerm,
      ...(params.metadata || {}),
    });
  }

  if (typeof window.fbq === "function") {
    const fbStandardEvents = new Set([
      "Lead",
      "CompleteRegistration",
      "InitiateCheckout",
      "Purchase",
      "ViewContent",
      "Search",
    ]);
    const payload: Record<string, unknown> = {
      content_name: params.label,
      content_category: params.category,
    };
    if (value !== undefined) {
      payload.value = value;
      payload.currency = currency;
    }
    if (params.searchTerm) payload.search_string = params.searchTerm;
    if (fbStandardEvents.has(event)) {
      window.fbq("track", event, payload);
    } else {
      window.fbq("trackCustom", event, payload);
    }
  }
}
