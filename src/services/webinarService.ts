import { supabase } from "../lib/supabase";
import { Webinar } from "../types";
import { mapWebinar } from "../utils/dataMapper";

const WEBINAR_EVENT_FIELDS = "id, title, slug, summary, speaker_name, speaker_role, speaker_image_url, cover_image_url, sponsor_broker_name, sponsor_deal_id, co_brand_name, co_brand_logo_url, co_brand_banner_url, scheduled_at, stream_or_join_url, recording_url, duration_minutes, event_status, price_amount, currency, is_paid, capacity, is_published, registration_open, learning_points, agenda, about_content";

export const webinarService = {
  getWebinars: async (): Promise<Webinar[]> => {
    const { data, error } = await supabase
      .from("webinar_events")
      .select(WEBINAR_EVENT_FIELDS)
      .eq("is_published", true)
      .order("scheduled_at", { ascending: true });

    if (error) throw error;
    return Array.isArray(data) ? data.map(mapWebinar) : [];
  },

  getWebinarById: async (id: string): Promise<Webinar | null> => {
    const { data, error } = await supabase
      .from("webinar_events")
      .select(WEBINAR_EVENT_FIELDS)
      .eq("id", id)
      .eq("is_published", true)
      .maybeSingle();

    if (error) throw error;
    return data ? mapWebinar(data) : null;
  },

  checkRegistration: async (webinarId: string, email: string): Promise<boolean> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return false;

    const { data, error } = await supabase
      .from("webinar_registrations")
      .select("id")
      .eq("webinar_id", webinarId)
      .eq("email", cleanEmail)
      .maybeSingle();

    if (error) throw error;
    return !!data;
  },

  register: async (webinarId: string, _userId: string, email: string) => {
    try {
      const response = await fetch(`/api/webinars/${encodeURIComponent(webinarId)}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() })
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        return { success: false, error: result.error || "Registration could not be saved." };
      }
      return { success: true, data: result.data };
    } catch {
      return { success: false, error: "Registration could not be saved. Please try again." };
    }
  },

  subscribe: (callback: (payload: any) => void) => {
    return supabase
      .channel("public:webinar_events")
      .on("postgres_changes", { event: "*", schema: "public", table: "webinar_events" }, callback)
      .subscribe();
  }
};
