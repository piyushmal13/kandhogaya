import { supabase } from "../lib/supabase";
import { getAttribution, getOrCreateSessionId, getOrCreateVisitorId } from "../lib/attribution";

/**
 * Institutional Behavioral & IP Telemetry Client (v2)
 * Sends clickstream events to `/api/telemetry/collect` (server extracts IP, Geo, UA)
 * and stitches visitor history to authenticated persons via `/api/telemetry/identify`.
 */

export type EventPriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface TrackingEvent {
  event_type: string;
  priority?: EventPriority;
  metadata?: Record<string, any>;
}

class Tracker {
  private get anonId(): string {
    return getOrCreateVisitorId();
  }

  private forwardToGtag(
    eventType: string,
    path: string,
    attr: ReturnType<typeof getAttribution>,
    metadata: Record<string, any>
  ): void {
    try {
      const gtagFn = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
      if (typeof gtagFn !== "function") return;
      if (eventType === "page_view") {
        gtagFn("event", "page_view", {
          page_path: path,
          page_title: typeof document !== "undefined" ? document.title : undefined,
          page_location: window.location.href,
          campaign_source: attr.channel || undefined,
          campaign_name: attr.campaign || undefined,
          partner_ref: attr.ref || undefined,
        });
        return;
      }
      if (eventType === "page_dwell") return;
      gtagFn("event", eventType, {
        event_category: "ifx_telemetry",
        page_path: path,
        event_label: typeof metadata.cta_label === "string" ? metadata.cta_label : undefined,
        priority: this.inferPriority(eventType),
        partner_ref: attr.ref || undefined,
        campaign: attr.campaign || undefined,
        sponsor: attr.sponsor || undefined,
      });
    } catch {
      // Never block user interaction on GA4 delivery
    }
  }

  /**
   * Captures a behavioral event asynchronously without blocking UI interactions.
   */
  async track(eventType: string, metadata: Record<string, any> = {}): Promise<void> {
    if (typeof window === "undefined") return;
    try {
      const attr = getAttribution();
      const sessionId = getOrCreateSessionId();
      const eventPath = typeof metadata.path === "string" ? metadata.path : window.location.pathname;
      this.forwardToGtag(eventType, eventPath, attr, metadata);
      const payload = {
        visitor_id: this.anonId,
        session_id: sessionId,
        event_type: eventType,
        path: eventPath,
        referrer: document.referrer || null,
        cta_label: typeof metadata.cta_label === "string" ? metadata.cta_label : undefined,
        dwell_ms: typeof metadata.dwell_ms === "number" ? metadata.dwell_ms : undefined,
        email: typeof metadata.email === "string" ? metadata.email : undefined,
        utm: {
          ref: attr.ref || null,
          campaign: attr.campaign || null,
          channel: attr.channel || null,
          sponsor: attr.sponsor || null,
          first_ref: attr.first_ref || null,
        },
        metadata: {
          ...metadata,
          priority: this.inferPriority(eventType),
          timestamp: new Date().toISOString(),
        },
      };

      const bodyStr = JSON.stringify(payload);
      if (
        (eventType === "page_dwell" || eventType === "outbound_click") &&
        typeof navigator !== "undefined" &&
        typeof navigator.sendBeacon === "function"
      ) {
        const blob = new Blob([bodyStr], { type: "application/json" });
        if (navigator.sendBeacon("/api/telemetry/collect", blob)) {
          return;
        }
      }

      if (typeof fetch === "function") {
        void fetch("/api/telemetry/collect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: bodyStr,
          keepalive: true,
        }).catch(() => {});
      }
    } catch {
      // Never break user flow for analytics errors
    }
  }

  private inferPriority(type: string): EventPriority {
    const HIGH = ["purchase_attempt", "algo_click", "form_submit", "signup", "lead_submit"];
    const MEDIUM = ["pricing_click", "signal_view", "webinar_register", "login", "cta_click"];
    const CRITICAL = ["payment_uploaded", "crypto_tx_submitted"];

    if (CRITICAL.includes(type)) return "CRITICAL";
    if (HIGH.includes(type)) return "HIGH";
    if (MEDIUM.includes(type)) return "MEDIUM";
    return "LOW";
  }

  /**
   * Server-side retroactive identity stitching (visitor_id -> user_id & crm_persons).
   */
  async identify(userId: string, email?: string | null): Promise<void> {
    if (!userId || typeof window === "undefined" || typeof fetch !== "function") return;
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (session?.access_token) {
        headers.Authorization = `Bearer ${session.access_token}`;
      }
      void fetch("/api/telemetry/identify", {
        method: "POST",
        headers,
        body: JSON.stringify({
          visitor_id: this.anonId,
          user_id: userId,
          email: email || session?.user?.email || null,
        }),
        keepalive: true,
      }).catch(() => {});
    } catch {
      // Non-fatal
    }
  }
}

export const tracker = new Tracker();
