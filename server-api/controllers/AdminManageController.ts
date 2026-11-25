import { Request, Response } from "express";
import { supabase } from "../../src/lib/supabase";
import { supabaseAdmin } from "../utils/supabase";
import { logger } from "../config";

/** Validates the x-admin-key header against ADMIN_SECRET_KEY env var */
function authorizeAdmin(req: Request, res: Response): boolean {
  const adminKey = (process.env.ADMIN_SECRET_KEY || "").trim();
  if (!adminKey) {
    res.status(503).json({ error: "Admin facility is not configured." });
    return false;
  }
  const provided = (req.headers["x-admin-key"] as string | undefined)?.trim();
  if (!provided || provided !== adminKey) {
    res.status(401).json({ error: "Unauthorized — invalid admin key." });
    return false;
  }
  return true;
}

// ── Generic CRUD helpers ───────────────────────────────────────────────────────
async function fetchAll(table: string, filters?: Record<string, unknown>) {
  let q = supabase.from(table).select("*").order("created_at", { ascending: false });
  if (filters) {
    for (const [key, value] of Object.entries(filters)) {
      q = q.eq(key, value);
    }
  }
  return q;
}

async function insertRow(table: string, data: Record<string, unknown>) {
  return supabase.from(table).insert([data]).select().single();
}

async function updateRow(table: string, id: string, data: Record<string, unknown>) {
  return supabase.from(table).update(data).eq("id", id).select().single();
}

async function deleteRow(table: string, id: string) {
  return supabase.from(table).delete().eq("id", id);
}

// ─────────────────────────────────────────────────────────────────────────────


const CRM_LEAD_STAGES = ["NEW", "INTERESTED", "HIGH_INTENT", "PAYMENT_PENDING", "CONVERTED"] as const;
const CRM_LEAD_TYPES = ["external", "webinar", "manual_10_pass", "auditor", "partner_ib", "broker_pilot", "consultation", "tradebook", "custom_algo"] as const;

function crmObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

export const AdminManageController = {

  // ── SITE BANNERS & PROMOTIONS ─────────────────────────────────────────────
  getBanners: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const { data, error } = await supabaseAdmin.from("banners").select("*").order("priority", { ascending: false }).order("created_at", { ascending: false });
      if (error) throw error;
      return res.json({ success: true, data: data || [] });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  },

  createBanner: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const body = req.body || {};
      const title = typeof body.title === "string" ? body.title.trim() : "";
      const placement = typeof body.placement === "string" ? body.placement : "";
      const allowed = ["global", "home", "webinar", "marketplace", "partner", "header", "footer", "sidebar"];
      if (!title || title.length > 140) return res.status(400).json({ success: false, error: "Banner title is required (maximum 140 characters)." });
      if (!allowed.includes(placement)) return res.status(400).json({ success: false, error: "Unsupported banner placement." });
      const record = {
        name: title, title,
        description: typeof body.description === "string" ? body.description.trim().slice(0, 1000) : "",
        placement,
        image_url: typeof body.image_url === "string" ? body.image_url.trim() : null,
        link_url: typeof body.link_url === "string" ? body.link_url.trim() : null,
        is_active: body.is_active !== false,
        priority: Number.isFinite(Number(body.priority)) ? Math.trunc(Number(body.priority)) : 0,
        metadata: body.metadata && typeof body.metadata === "object" ? body.metadata : {},
        start_at: body.start_at || null,
        end_at: body.end_at || null
      };
      const { data, error } = await supabaseAdmin.from("banners").insert(record).select("*").single();
      if (error) throw error;
      return res.status(201).json({ success: true, data });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  },

  updateBanner: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const body = req.body || {};
      const updates: Record<string, unknown> = {};
      if (typeof body.title === "string") { const title = body.title.trim(); if (!title || title.length > 140) return res.status(400).json({ success: false, error: "Banner title is invalid." }); updates.title = title; updates.name = title; }
      if (typeof body.description === "string") updates.description = body.description.trim().slice(0, 1000);
      if (typeof body.placement === "string") { if (!["global", "home", "webinar", "marketplace", "partner", "header", "footer", "sidebar"].includes(body.placement)) return res.status(400).json({ success: false, error: "Unsupported banner placement." }); updates.placement = body.placement; }
      if (typeof body.image_url === "string" || body.image_url === null) updates.image_url = body.image_url;
      if (typeof body.link_url === "string" || body.link_url === null) updates.link_url = body.link_url;
      if (typeof body.is_active === "boolean") updates.is_active = body.is_active;
      if (body.priority !== undefined && Number.isFinite(Number(body.priority))) updates.priority = Math.trunc(Number(body.priority));
      if (body.metadata && typeof body.metadata === "object") updates.metadata = body.metadata;
      if (body.start_at !== undefined) updates.start_at = body.start_at || null;
      if (body.end_at !== undefined) updates.end_at = body.end_at || null;
      updates.updated_at = new Date().toISOString();
      const { data, error } = await supabaseAdmin.from("banners").update(updates).eq("id", req.params.id).select("*").maybeSingle();
      if (error) throw error;
      if (!data) return res.status(404).json({ success: false, error: "Banner not found." });
      return res.json({ success: true, data });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  },

  deleteBanner: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const { error } = await supabaseAdmin.from("banners").delete().eq("id", req.params.id);
      if (error) throw error;
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  },

  // ── CANONICAL WEBINAR EVENT CATALOGUE ─────────────────────────────────────
  getWebinarEvents: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const { data, error } = await supabaseAdmin.from("webinar_events").select("*").order("scheduled_at", { ascending: false });
      if (error) throw error;
      return res.json({ success: true, data: data || [] });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  },

  createWebinarEvent: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const body = req.body || {};
      const title = typeof body.title === "string" ? body.title.trim() : "";
      const slug = typeof body.slug === "string" ? body.slug.trim() : "";
      const scheduledAt = typeof body.scheduled_at === "string" ? body.scheduled_at : "";
      if (!title || !slug || !Number.isFinite(new Date(scheduledAt).getTime())) return res.status(400).json({ success: false, error: "A title, unique slug and valid scheduled date are required." });
      const record = {
        title, slug, summary: typeof body.summary === "string" ? body.summary : "",
        scheduled_at: scheduledAt,
        speaker_name: body.speaker_name || null, speaker_role: body.speaker_role || null,
        speaker_image_url: body.speaker_image_url || null, cover_image_url: body.cover_image_url || null,
        event_status: body.event_status || "draft", price_amount: Number(body.price_amount) || 0,
        currency: typeof body.currency === "string" ? body.currency.toUpperCase().slice(0, 3) : "USD",
        duration_minutes: Math.max(1, Number(body.duration_minutes) || 60),
        is_paid: body.is_paid === true, capacity: Number(body.capacity) > 0 ? Number(body.capacity) : null,
        recording_url: body.recording_url || null, stream_or_join_url: body.stream_or_join_url || null,
        co_brand_name: body.co_brand_name || null, co_brand_logo_url: body.co_brand_logo_url || null,
        co_brand_banner_url: body.co_brand_banner_url || null, about_content: body.about_content || null,
        learning_points: Array.isArray(body.learning_points) ? body.learning_points.filter((v: unknown) => typeof v === "string") : [],
        agenda: Array.isArray(body.agenda) ? body.agenda.filter((v: unknown) => typeof v === "string") : [],
        is_published: body.is_published === true && body.event_status !== "draft",
        registration_open: body.registration_open === true && body.event_status !== "draft" && body.event_status !== "past",
        updated_at: new Date().toISOString()
      };
      const { data, error } = await supabaseAdmin.from("webinar_events").insert(record).select("*").single();
      if (error) throw error;
      return res.status(201).json({ success: true, data });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  },

  updateWebinarEvent: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const body = req.body || {};
      const updates: Record<string, unknown> = {};
      const allowed = ["title", "slug", "summary", "scheduled_at", "speaker_name", "speaker_role", "speaker_image_url", "cover_image_url", "event_status", "price_amount", "currency", "duration_minutes", "is_paid", "capacity", "recording_url", "stream_or_join_url", "co_brand_name", "co_brand_logo_url", "co_brand_banner_url", "about_content", "learning_points", "agenda", "is_published", "registration_open"];
      for (const key of allowed) if (body[key] !== undefined) updates[key] = body[key];
      if (typeof updates.title === "string") updates.title = updates.title.trim();
      if (typeof updates.slug === "string") updates.slug = updates.slug.trim();
      if (updates.event_status === "draft" || updates.event_status === "past") {
        updates.registration_open = false;
        if (updates.event_status === "draft") updates.is_published = false;
      }
      updates.updated_at = new Date().toISOString();
      const { data, error } = await supabaseAdmin.from("webinar_events").update(updates).eq("id", req.params.id).select("*").maybeSingle();
      if (error) throw error;
      if (!data) return res.status(404).json({ success: false, error: "Webinar event not found." });
      return res.json({ success: true, data });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  },

  unpublishWebinarEvent: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const { data, error } = await supabaseAdmin.from("webinar_events").update({ is_published: false, registration_open: false, event_status: "draft", updated_at: new Date().toISOString() }).eq("id", req.params.id).select("id").maybeSingle();
      if (error) throw error;
      if (!data) return res.status(404).json({ success: false, error: "Webinar event not found." });
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  },

  getWebinarRegistrations: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const { data, error, count } = await supabaseAdmin.from("webinar_registrations")
        .select("id, webinar_id, full_name, email, telegram_handle, trading_segment, attended, created_at, metadata_json", { count: "exact" })
        .eq("webinar_id", req.params.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return res.json({ success: true, data: data || [], meta: { count: count ?? data?.length ?? 0 } });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }
  },

  // ── EDITORIAL CONTENT & BLOG COMMENT MODERATION ───────────────────────────
  getContentPosts: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const { data, error } = await supabaseAdmin.from("content_posts").select("*, author:users(full_name)").order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return res.json({ success: true, data: data || [] });
    } catch (err: any) { return res.status(400).json({ success: false, error: err.message }); }
  },

  createContentPost: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const body = req.body || {};
      const title = typeof body.title === "string" ? body.title.trim() : "";
      const slug = typeof body.slug === "string" ? body.slug.trim() : "";
      const status = ["draft", "published", "archived"].includes(body.status) ? body.status : "draft";
      if (!title || !slug) return res.status(400).json({ success: false, error: "Title and slug are required." });
      const { data: adminUser } = await supabaseAdmin.from("users").select("id").in("role", ["admin", "editor", "superadmin"]).limit(1).maybeSingle();
      if (!adminUser?.id) return res.status(409).json({ success: false, error: "No administrator author profile is configured." });
      const record = {
        title, slug, content_type: body.content_type || "blog", content: body.content || body.body || "", body: body.body || body.content || "",
        status, image_url: body.image_url || body.featured_image || null, featured_image: body.featured_image || body.image_url || null,
        category: body.category || "Research", author_bio: body.author_bio || "", metadata: body.metadata && typeof body.metadata === "object" ? body.metadata : {},
        author_id: adminUser.id, updated_at: new Date().toISOString()
      };
      const { data, error } = await supabaseAdmin.from("content_posts").insert(record).select("*").single();
      if (error) throw error;
      return res.status(201).json({ success: true, data });
    } catch (err: any) { return res.status(400).json({ success: false, error: err.message }); }
  },

  updateContentPost: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const body = req.body || {};
      const updates: Record<string, unknown> = {};
      for (const key of ["title", "slug", "content_type", "status", "category", "author_bio"]) if (typeof body[key] === "string") updates[key] = body[key];
      if (typeof body.content === "string" || typeof body.body === "string") { updates.content = body.content ?? body.body; updates.body = body.body ?? body.content; }
      if (typeof body.image_url === "string" || body.image_url === null) updates.image_url = body.image_url;
      if (typeof body.featured_image === "string" || body.featured_image === null) updates.featured_image = body.featured_image;
      if (body.metadata && typeof body.metadata === "object") updates.metadata = body.metadata;
      updates.updated_at = new Date().toISOString();
      const { data, error } = await supabaseAdmin.from("content_posts").update(updates).eq("id", req.params.id).select("*").maybeSingle();
      if (error) throw error;
      if (!data) return res.status(404).json({ success: false, error: "Content post not found." });
      return res.json({ success: true, data });
    } catch (err: any) { return res.status(400).json({ success: false, error: err.message }); }
  },

  deleteContentPost: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const { error } = await supabaseAdmin.from("content_posts").delete().eq("id", req.params.id);
      if (error) throw error;
      return res.json({ success: true });
    } catch (err: any) { return res.status(400).json({ success: false, error: err.message }); }
  },

  importContentPosts: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const rows = Array.isArray(req.body?.items) ? req.body.items.slice(0, 100) : [];
      if (!rows.length) return res.status(400).json({ success: false, error: "No valid content rows supplied." });
      const { data: adminUser } = await supabaseAdmin.from("users").select("id").eq("role", "admin").limit(1).maybeSingle();
      if (!adminUser?.id) return res.status(409).json({ success: false, error: "No administrator author profile is configured." });
      const records = rows.filter((row: any) => typeof row?.title === "string" && row.title.trim() && typeof row?.slug === "string" && row.slug.trim()).map((row: any) => ({
        title: row.title.trim(), slug: row.slug.trim(), content_type: row.content_type || "blog", content: row.content || "", body: row.body || row.content || "",
        status: ["draft", "published", "archived"].includes(row.status) ? row.status : "draft", category: row.category || "Research",
        author_bio: row.author_bio || "", metadata: row.metadata && typeof row.metadata === "object" ? row.metadata : {}, author_id: adminUser.id,
        image_url: row.image_url || row.featured_image || null, featured_image: row.featured_image || row.image_url || null
      }));
      if (!records.length) return res.status(400).json({ success: false, error: "No rows contained a valid title and slug." });
      const { data, error } = await supabaseAdmin.from("content_posts").insert(records).select("id, title, slug");
      if (error) throw error;
      return res.status(201).json({ success: true, data: data || [], meta: { imported: data?.length || 0 } });
    } catch (err: any) { return res.status(400).json({ success: false, error: err.message }); }
  },

  getPendingBlogComments: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const { data, error } = await supabaseAdmin.from("blog_comments").select("id, post_slug, author_name, body, created_at").eq("status", "pending").order("created_at", { ascending: true }).limit(100);
      if (error) throw error;
      return res.json({ success: true, data: data || [] });
    } catch (err: any) { return res.status(400).json({ success: false, error: err.message }); }
  },

  moderateBlogComment: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const status = req.body?.status;
      if (status !== "approved" && status !== "rejected") return res.status(400).json({ success: false, error: "Comment status must be approved or rejected." });
      const { data, error } = await supabaseAdmin.from("blog_comments").update({ status, moderated_at: new Date().toISOString() }).eq("id", req.params.id).eq("status", "pending").select("id").maybeSingle();
      if (error) throw error;
      if (!data) return res.status(404).json({ success: false, error: "Pending comment not found." });
      return res.json({ success: true });
    } catch (err: any) { return res.status(400).json({ success: false, error: err.message }); }
  },

  // ── PUBLISHER TERMS & SOURCE APPROVAL ─────────────────────────────────────
  getPublisherReviewQueue: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const { data, error } = await supabaseAdmin.from("publishers")
        .select("id, name, slug, tier, category, country, website_url, feed_url, allowed_usage, attribution_text, status, credibility_score")
        .in("status", ["pending_review", "suspended"])
        .order("tier", { ascending: true })
        .order("name", { ascending: true });
      if (error) throw error;
      return res.json({ success: true, data: data || [] });
    } catch (err: any) { return res.status(400).json({ success: false, error: err.message }); }
  },

  reviewPublisher: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const body = req.body || {};
      const action = body.action;
      if (!["approve", "reject", "suspend"].includes(action)) return res.status(400).json({ success: false, error: "Publisher action must be approve, reject or suspend." });
      const { data: current, error: fetchError } = await supabaseAdmin.from("publishers").select("id").eq("id", req.params.id).maybeSingle();
      if (fetchError) throw fetchError;
      if (!current) return res.status(404).json({ success: false, error: "Publisher not found." });
      const allowedUsage = typeof body.allowed_usage === "string" ? body.allowed_usage.trim() : "";
      const attributionText = typeof body.attribution_text === "string" ? body.attribution_text.trim() : "";
      if (action === "approve" && (!allowedUsage || /unverified|review publisher terms/i.test(allowedUsage) || !attributionText)) {
        return res.status(400).json({ success: false, error: "Confirm the permitted-use terms and exact attribution text before approving this publisher." });
      }
      const status = action === "approve" ? "active" : action === "reject" ? "rejected" : "suspended";
      const updates: Record<string, unknown> = { status, updated_at: new Date().toISOString() };
      if (action === "approve") {
        updates.allowed_usage = allowedUsage;
        updates.attribution_text = attributionText;
      }
      const { data, error } = await supabaseAdmin.from("publishers").update(updates).eq("id", req.params.id).select("id, name, status").single();
      if (error) throw error;
      return res.json({ success: true, data });
    } catch (err: any) { return res.status(400).json({ success: false, error: err.message }); }
  },

  // ── MARKET INTELLIGENCE EDITORIAL REVIEW QUEUE ────────────────────────────
  getArticleReviewQueue: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const { data, error } = await supabaseAdmin.from("canonical_articles")
        .select("id, publisher_id, original_title, editorial_headline, editorial_summary, original_url, attribution_name, attribution_url, category, impact, bias, published_at, why_it_matters, market_implications, risk_factors, verification_status, editorial_status, first_seen_at")
        .eq("editorial_status", "review_required")
        .order("first_seen_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return res.json({ success: true, data: data || [] });
    } catch (err: any) { return res.status(400).json({ success: false, error: err.message }); }
  },

  reviewArticle: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const body = req.body || {};
      const action = body.action;
      if (action !== "publish" && action !== "archive") return res.status(400).json({ success: false, error: "Review action must be publish or archive." });
      const { data: current, error: fetchError } = await supabaseAdmin.from("canonical_articles")
        .select("id, publisher_id, original_url, attribution_url, attribution_name")
        .eq("id", req.params.id)
        .maybeSingle();
      if (fetchError) throw fetchError;
      if (!current) return res.status(404).json({ success: false, error: "Article not found." });
      const { data: publisher, error: publisherError } = await supabaseAdmin.from("publishers")
        .select("id, status, allowed_usage, attribution_text, website_url")
        .eq("id", current.publisher_id)
        .maybeSingle();
      if (publisherError) throw publisherError;
      if (action === "publish" && (!publisher || publisher.status !== "active" || !publisher.allowed_usage || /unverified|review publisher terms/i.test(publisher.allowed_usage))) {
        return res.status(409).json({ success: false, error: "Approve this publisher and confirm its permitted-use terms before publishing its articles." });
      }
      if (action === "publish" && (!current.original_url || !current.attribution_url || !current.attribution_name || !body.editorial_headline?.trim() || !body.editorial_summary?.trim())) {
        return res.status(400).json({ success: false, error: "A source URL, attribution, editorial headline and summary are required before publication." });
      }
      const allowedCategories = ["forex", "gold", "commodities", "crypto", "economy", "indices", "regulation", "central_banks", "macro", "industry", "other"];
      const allowedImpact = ["HIGH", "MEDIUM", "LOW", "UNKNOWN"];
      const allowedBias = ["BULLISH", "BEARISH", "NEUTRAL", "UNKNOWN"];
      const updates: Record<string, unknown> = {
        editorial_status: action === "publish" ? "published" : "archived",
        verification_status: action === "publish" ? "verified" : "rejected",
        last_checked_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      if (action === "publish") {
        if (typeof body.editorial_headline === "string") updates.editorial_headline = body.editorial_headline.trim().slice(0, 220);
        if (typeof body.editorial_summary === "string") updates.editorial_summary = body.editorial_summary.trim().slice(0, 2400);
        if (typeof body.category === "string" && allowedCategories.includes(body.category)) updates.category = body.category;
        if (typeof body.impact === "string" && allowedImpact.includes(body.impact)) updates.impact = body.impact;
        if (typeof body.bias === "string" && allowedBias.includes(body.bias)) updates.bias = body.bias;
        for (const key of ["why_it_matters", "market_implications", "risk_factors"]) if (typeof body[key] === "string") updates[key] = body[key].trim().slice(0, 1200);
      }
      const { data, error } = await supabaseAdmin.from("canonical_articles").update(updates).eq("id", req.params.id).select("id, editorial_status, verification_status").single();
      if (error) throw error;
      return res.json({ success: true, data });
    } catch (err: any) { return res.status(400).json({ success: false, error: err.message }); }
  },

  // ── WEBINAR SPONSORS ──────────────────────────────────────────────────────
  getSponsors: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const { data, error } = await fetchAll("webinar_sponsors");
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      logger.error(`[AdminManage] getSponsors: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  },

  createSponsor: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const { data, error } = await insertRow("webinar_sponsors", req.body);
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  updateSponsor: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const { data, error } = await updateRow("webinar_sponsors", req.params.id, req.body);
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  deleteSponsor: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const { error } = await deleteRow("webinar_sponsors", req.params.id);
      if (error) throw error;
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // ── EXECUTION PARTNERS ────────────────────────────────────────────────────
  getPartners: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const { data, error } = await fetchAll("execution_partners");
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  createPartner: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const { data, error } = await insertRow("execution_partners", req.body);
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  updatePartner: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const { data, error } = await updateRow("execution_partners", req.params.id, req.body);
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // ── CAMPAIGNS ─────────────────────────────────────────────────────────────
  getCampaigns: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const { data, error } = await fetchAll("campaigns");
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  createCampaign: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const { data, error } = await insertRow("campaigns", req.body);
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  updateCampaign: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const { data, error } = await updateRow("campaigns", req.params.id, req.body);
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // ── LEADS FEED ────────────────────────────────────────────────────────────
  getLeads: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      let q = supabase
        .from("leads")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);

      const { lead_type, source_channel } = req.query;
      if (lead_type) q = q.eq("lead_type", lead_type as string);
      if (source_channel) q = q.eq("source_channel", source_channel as string);

      const { data, error } = await q;
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },


  // ── CRM MUTATIONS (admin-key protected; return only confirmed database rows) ──
  createLead: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const body = crmObject(req.body);
      const fullName = typeof body.full_name === "string" ? body.full_name.trim() : "";
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const leadType = typeof body.lead_type === "string" ? body.lead_type : "external";
      const stage = typeof body.stage === "string" ? body.stage : "NEW";
      const phone = typeof body.phone === "string" ? body.phone.trim() : "";
      const notes = typeof body.notes === "string" ? body.notes.trim() : "";

      if (!fullName) return res.status(400).json({ success: false, error: "Contact name is required." });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ success: false, error: "A valid email address is required." });
      }
      if (!(CRM_LEAD_TYPES as readonly string[]).includes(leadType)) {
        return res.status(400).json({ success: false, error: "Unsupported lead type." });
      }
      if (!(CRM_LEAD_STAGES as readonly string[]).includes(stage)) {
        return res.status(400).json({ success: false, error: "Unsupported lead stage." });
      }

      const now = new Date().toISOString();
      const activityLog = notes
        ? [{ id: "activity-" + Date.now(), title: "Initial note", detail: notes, created_at: now }]
        : [];
      const record = {
        full_name: fullName,
        email,
        telegram_or_phone: phone || null,
        lead_type: leadType,
        source_channel: typeof body.source_channel === "string" && body.source_channel.trim()
          ? body.source_channel.trim()
          : "manual_admin",
        stage,
        status: "new",
        metadata: { manual_entry: true },
        crm_metadata: { activity_log: activityLog }
      };

      const { data, error } = await supabase.from("leads").insert([record]).select("*").single();
      if (error) {
        logger.error("[AdminManage] createLead: " + error.message);
        return res.status(400).json({ success: false, error: error.message });
      }
      if (!data || !data.id) {
        return res.status(502).json({ success: false, error: "Database did not return a persisted lead." });
      }
      return res.status(201).json({ success: true, data });
    } catch (err: any) {
      logger.error("[AdminManage] createLead: " + err.message);
      return res.status(500).json({ success: false, error: "Unable to create lead." });
    }
  },

  updateLeadStage: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const stage = typeof req.body?.stage === "string" ? req.body.stage : "";
      if (!(CRM_LEAD_STAGES as readonly string[]).includes(stage)) {
        return res.status(400).json({ success: false, error: "Unsupported lead stage." });
      }

      const { data: current, error: readError } = await supabase
        .from("leads").select("id,stage,crm_metadata").eq("id", req.params.id).maybeSingle();
      if (readError) return res.status(400).json({ success: false, error: readError.message });
      if (!current) return res.status(404).json({ success: false, error: "Lead not found." });

      const now = new Date().toISOString();
      const metadata = crmObject(current.crm_metadata);
      const activityLog = Array.isArray(metadata.activity_log) ? metadata.activity_log : [];
      const previousStage = typeof current.stage === "string" ? current.stage : "UNKNOWN";
      const activity = {
        id: "activity-" + Date.now(),
        title: "Pipeline stage updated",
        detail: previousStage + " → " + stage,
        event: "stage_change",
        created_at: now
      };
      const { data, error } = await supabase.from("leads").update({
        stage,
        last_action_at: now,
        crm_metadata: { ...metadata, activity_log: [...activityLog, activity] }
      }).eq("id", req.params.id).select("*").single();

      if (error) return res.status(400).json({ success: false, error: error.message });
      if (!data || !data.id) return res.status(502).json({ success: false, error: "Database did not confirm the stage update." });
      return res.json({ success: true, data });
    } catch (err: any) {
      logger.error("[AdminManage] updateLeadStage: " + err.message);
      return res.status(500).json({ success: false, error: "Unable to update lead stage." });
    }
  },

  addLeadActivity: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const note = typeof req.body?.note === "string" ? req.body.note.trim() : "";
      if (!note || note.length > 2000) {
        return res.status(400).json({ success: false, error: "Activity note must contain 1–2000 characters." });
      }

      const { data: current, error: readError } = await supabase
        .from("leads").select("id,crm_metadata").eq("id", req.params.id).maybeSingle();
      if (readError) return res.status(400).json({ success: false, error: readError.message });
      if (!current) return res.status(404).json({ success: false, error: "Lead not found." });

      const now = new Date().toISOString();
      const metadata = crmObject(current.crm_metadata);
      const activityLog = Array.isArray(metadata.activity_log) ? metadata.activity_log : [];
      const activity = {
        id: "activity-" + Date.now(),
        title: "Note added",
        detail: note,
        event: "note",
        created_at: now
      };
      const { data, error } = await supabase.from("leads").update({
        last_action_at: now,
        crm_metadata: { ...metadata, activity_log: [...activityLog, activity] }
      }).eq("id", req.params.id).select("*").single();

      if (error) return res.status(400).json({ success: false, error: error.message });
      if (!data || !data.id) return res.status(502).json({ success: false, error: "Database did not confirm the activity note." });
      return res.json({ success: true, data });
    } catch (err: any) {
      logger.error("[AdminManage] addLeadActivity: " + err.message);
      return res.status(500).json({ success: false, error: "Unable to save activity note." });
    }
  },

  createCrmPartner: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const body = crmObject(req.body);
      const brokerName = typeof body.broker_name === "string" ? body.broker_name.trim() : "";
      const regulationTier = typeof body.regulation_tier === "string" ? body.regulation_tier.trim() : "";
      const trackingUrl = typeof body.ib_tracking_url === "string" ? body.ib_tracking_url.trim() : "";

      if (!brokerName || !regulationTier || !trackingUrl) {
        return res.status(400).json({ success: false, error: "Broker, regulation tier, and IB tracking URL are required." });
      }
      let parsedUrl: URL;
      try { parsedUrl = new URL(trackingUrl); } catch {
        return res.status(400).json({ success: false, error: "Enter a valid IB tracking URL." });
      }
      if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
        return res.status(400).json({ success: false, error: "IB tracking URL must use HTTP or HTTPS." });
      }

      const rebate = body.rebate_per_lot === undefined || body.rebate_per_lot === ""
        ? 6.5
        : Number(body.rebate_per_lot);
      if (!Number.isFinite(rebate) || rebate < 0) {
        return res.status(400).json({ success: false, error: "Rebate per lot must be a non-negative number." });
      }
      const record = {
        broker_name: brokerName,
        regulation_tier: regulationTier,
        ib_tracking_url: trackingUrl,
        min_spread: typeof body.min_spread === "string" && body.min_spread.trim() ? body.min_spread.trim() : "Not specified",
        avg_latency: typeof body.avg_latency === "string" && body.avg_latency.trim() ? body.avg_latency.trim() : "Not specified",
        rebate_per_lot: rebate,
        prop_compatible: body.prop_compatible !== false,
        display_order: 1,
        is_active: true
      };
      const { data, error } = await supabase.from("execution_partners").insert([record]).select("*").single();
      if (error) {
        logger.error("[AdminManage] createCrmPartner: " + error.message);
        return res.status(400).json({ success: false, error: error.message });
      }
      if (!data || !data.id) return res.status(502).json({ success: false, error: "Database did not return a persisted partner." });
      return res.status(201).json({ success: true, data });
    } catch (err: any) {
      logger.error("[AdminManage] createCrmPartner: " + err.message);
      return res.status(500).json({ success: false, error: "Unable to create partner." });
    }
  },

  // ── DASHBOARD STATS ───────────────────────────────────────────────────────
  getDashboard: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const [{ count: leadCount }, { count: partnerCount }, { count: campaignCount }, { count: sponsorCount }] =
        await Promise.all([
          supabase.from("leads").select("*", { count: "exact", head: true }),
          supabase.from("execution_partners").select("*", { count: "exact", head: true }).eq("is_active", true),
          supabase.from("campaigns").select("*", { count: "exact", head: true }).eq("is_active", true),
          supabase.from("webinar_sponsors").select("*", { count: "exact", head: true }).eq("is_active", true),
        ]);

      res.json({
        success: true,
        stats: {
          totalLeads: leadCount ?? 0,
          activePartners: partnerCount ?? 0,
          activeCampaigns: campaignCount ?? 0,
          activeSponsor: sponsorCount ?? 0,
        },
      });
    } catch (err: any) {
      logger.error(`[AdminManage] getDashboard: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  },
};
