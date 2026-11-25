import { supabaseAdmin, safeQuery } from "../utils/supabase";

export const ContentService = {
  getPosts: async (type = 'blog', page = 1, limit = 9, search = "") => {
    const offset = (page - 1) * limit;
    let query = supabaseAdmin
      .from('content_posts')
      .select('*')
      .eq('content_type', type)
      .eq('status', 'published');

    if (search) {
      query = query.or(`title.ilike.%${search}%,body.ilike.%${search}%`);
    }

    return safeQuery<any[]>(
      async () => await query.order('created_at', { ascending: false }).range(offset, offset + limit - 1),
      "ContentService.getPosts"
    );
  },

  getPostBySlug: async (slug: string) => {
    return safeQuery<any>(
      async () => await supabaseAdmin.from('content_posts').select('*').eq('slug', slug).single(),
      "ContentService.getPostBySlug"
    );
  },

  getWebinars: async () => {
    return safeQuery<any[]>(
      async () => await supabaseAdmin
        .from("webinar_events")
        .select("id, title, slug, summary, speaker_name, speaker_role, speaker_image_url, cover_image_url, sponsor_broker_name, sponsor_deal_id, co_brand_name, co_brand_logo_url, co_brand_banner_url, scheduled_at, stream_or_join_url, is_published, duration_minutes, price_amount, currency, is_paid, capacity, registration_open, recording_url, agenda, learning_points, about_content, event_status, sort_order")
        .eq("is_published", true)
        .order("scheduled_at", { ascending: true }),
      "ContentService.getWebinars"
    );
  },

  registerForWebinar: async (webinarId: string, name: string, email: string) => {
    const identifier = typeof webinarId === "string" ? webinarId.trim() : "";
    const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    const cleanName = typeof name === "string" && name.trim() ? name.trim().slice(0, 120) : cleanEmail.split("@")[0];

    if (!identifier || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { success: false, error: "A published webinar and valid email address are required." };
    }

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identifier);
    const eventResult = await supabaseAdmin
      .from("webinar_events")
      .select("id, title, scheduled_at, is_published")
      .eq("is_published", true)
      .match(isUuid ? { id: identifier } : { slug: identifier })
      .maybeSingle();

    if (eventResult.error) {
      throw new Error("The webinar schedule could not be checked.");
    }
    if (!eventResult.data) {
      return { success: false, error: "This webinar is not currently published." };
    }

    const saved = await supabaseAdmin
      .from("webinar_registrations")
      .upsert([{
        webinar_id: eventResult.data.id,
        contact_id: null,
        full_name: cleanName,
        email: cleanEmail,
        trading_segment: "forex",
        attended: false,
        metadata_json: {}
      }], { onConflict: "webinar_id,email" })
      .select("id")
      .single();

    if (saved.error || !saved.data?.id) {
      throw new Error("The webinar registration could not be saved.");
    }

    return {
      success: true,
      data: {
        registration_id: saved.data.id,
        webinar_id: eventResult.data.id,
        webinar_title: eventResult.data.title,
        scheduled_at: eventResult.data.scheduled_at,
        status: "registered"
      },
      message: "Your registration details have been saved. No calendar invitation or email has been sent automatically."
    };
  },

  getProducts: async () => {
    return safeQuery<any[]>(
      async () => await supabaseAdmin.from('products').select('*, product_variants(*)'),
      "ContentService.getProducts"
    );
  }
};
