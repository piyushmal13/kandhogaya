import { Request, Response } from "express";
import crypto from "node:crypto";
import { ensureOffloadSchema, getOffloadClient } from "../../src/lib/db/client";
import { isCloudinaryConfigured, uploadMediaToCloudinary } from "../services/mediaAssetService";
import { supabaseAdmin } from "../utils/supabase";
import { logger } from "../config";
import { verifyCrmEndpointAccess, type VerifyCrmAccessOptions } from "../utils/crmAccess";

export interface HomepageSiteConfig {
  hero_eyebrow: string;
  hero_title: string;
  hero_subtitle: string;
  primary_cta_label: string;
  primary_cta_url: string;
  secondary_cta_label: string;
  secondary_cta_url: string;
  show_webinar_spotlight: boolean;
  show_ai_briefings_block: boolean;
  show_calendar_block: boolean;
  show_pro_tradebook_block: boolean;
}

export interface CommunitySiteConfig {
  whatsapp_url: string;
  whatsapp_label: string;
  telegram_url: string;
  telegram_label: string;
  pinned_notice: string;
}

export interface ProAlertsSiteConfig {
  enabled: boolean;
  whatsapp_channel_url: string;
  telegram_channel_url: string;
  alert_summary: string;
}

export interface EmergencyBannerConfig {
  enabled: boolean;
  severity: "info" | "warning" | "emergency";
  badge: string;
  message: string;
  cta_label: string;
  cta_url: string;
}

export interface AnalyticsSiteConfig {
  ga4_measurement_id: string;
  meta_pixel_id: string;
  google_ads_id: string;
  gsc_verification_token: string;
  bing_verification_token: string;
}

export interface TrustpilotReviewItem {
  id: string;
  author: string;
  rating: number;
  title: string;
  quote: string;
  dateLabel: string;
  category?: string;
}

export interface TrustpilotSiteConfig {
  profile_url: string;
  evaluate_url: string;
  business_unit_id: string;
  display_score: number | null;
  total_reviews: number | null;
  rating_label: string;
  verified_source: "trustpilot_api" | "trustbox_cdn" | "crm_verified" | "trustpilot_profile";
  last_synced_at: string | null;
  reviews: TrustpilotReviewItem[];
}

export interface FullSiteConfig {
  homepage: HomepageSiteConfig;
  community: CommunitySiteConfig;
  pro_alerts: ProAlertsSiteConfig;
  emergency_banner: EmergencyBannerConfig;
  analytics: AnalyticsSiteConfig;
  trustpilot: TrustpilotSiteConfig;
}

export const DEFAULT_SITE_CONFIG: FullSiteConfig = {
  homepage: {
    hero_eyebrow: "Institutional Desk Infrastructure",
    hero_title: "Precision Tradebook Pro, Macro Intelligence & Custom Desk Systems.",
    hero_subtitle:
      "Sync MT5 accounts via encrypted Read-Only Investor Bridge or Gateway EA, catch high-impact CPI/FOMC catalysts early, and stop drawdown leaks before they breach your account.",
    primary_cta_label: "Unlock Tradebook Pro ($10)",
    primary_cta_url: "/journal",
    secondary_cta_label: "Macro Intelligence",
    secondary_cta_url: "/intelligence",
    show_webinar_spotlight: true,
    show_ai_briefings_block: true,
    show_calendar_block: true,
    show_pro_tradebook_block: true,
  },
  community: {
    whatsapp_url: "https://chat.whatsapp.com/HINCMAtaVMUH5vKYCZI0bP",
    whatsapp_label: "Join WhatsApp Community",
    telegram_url: "https://t.me/+rg9COtEYk2k3MTll",
    telegram_label: "Join Telegram Macro Channel",
    pinned_notice: "Direct desk updates, high-impact release alerts, and live webinar reminders.",
  },
  pro_alerts: {
    enabled: true,
    whatsapp_channel_url: "https://chat.whatsapp.com/HINCMAtaVMUH5vKYCZI0bP",
    telegram_channel_url: "https://t.me/+rg9COtEYk2k3MTll",
    alert_summary: "Direct WhatsApp & Telegram high-impact news alerts 15 minutes before CPI, FOMC & NFP.",
  },
  emergency_banner: {
    enabled: false,
    severity: "info",
    badge: "DESK NOTICE",
    message: "",
    cta_label: "Open Calendar",
    cta_url: "/calendar",
  },
  analytics: {
    ga4_measurement_id: "G-GK6Z1JKXS4",
    meta_pixel_id: "",
    google_ads_id: "",
    gsc_verification_token: "",
    bing_verification_token: "",
  },
  trustpilot: {
    profile_url: "https://www.trustpilot.com/review/ifxtrades.com",
    evaluate_url: "https://www.trustpilot.com/evaluate/ifxtrades.com",
    business_unit_id: (process.env.TRUSTPILOT_BUSINESS_UNIT_ID || "").trim(),
    display_score: null,
    total_reviews: null,
    rating_label: "Inspect Live TrustScore",
    verified_source: "trustpilot_profile",
    last_synced_at: null,
    reviews: [],
  },
};

async function enforceSiteControlAccess(
  req: Request,
  res: Response,
  options: VerifyCrmAccessOptions
): Promise<boolean> {
  const verdict = await verifyCrmEndpointAccess(req, options);
  if (!verdict.ok) {
    res.status(verdict.status).json({
      success: false,
      data: null,
      error: verdict.error || "Unauthorized",
      meta: {},
    });
    return false;
  }
  return true;
}

async function ensureSiteControlTables() {
  await ensureOffloadSchema();
  const client = getOffloadClient();
  if (!client) return null;
  await client.batch(
    [
      `CREATE TABLE IF NOT EXISTS crm_site_config (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS crm_media_assets (
        id TEXT PRIMARY KEY,
        label TEXT NOT NULL,
        folder TEXT NOT NULL DEFAULT 'general',
        url TEXT NOT NULL,
        mime_type TEXT NOT NULL DEFAULT 'image/webp',
        created_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS crm_pro_alert_subscribers (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        whatsapp_number TEXT,
        telegram_handle TEXT,
        high_impact_only INTEGER NOT NULL DEFAULT 1,
        currencies_json TEXT NOT NULL DEFAULT '["USD","XAU","EUR"]',
        active INTEGER NOT NULL DEFAULT 1,
        updated_at TEXT NOT NULL
      )`,
    ],
    "write"
  );
  return client;
}

function asRecord(val: unknown): Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : {};
}

function mergeSiteConfig(partial: Partial<FullSiteConfig>): FullSiteConfig {
  const mergedHomepage = { ...DEFAULT_SITE_CONFIG.homepage, ...asRecord(partial.homepage) };
  if (/micro\s*news/i.test(mergedHomepage.hero_title)) {
    mergedHomepage.hero_title = DEFAULT_SITE_CONFIG.homepage.hero_title;
  }
  if (/micro\s*news/i.test(mergedHomepage.secondary_cta_label)) {
    mergedHomepage.secondary_cta_label = DEFAULT_SITE_CONFIG.homepage.secondary_cta_label;
  }
  const rawTp = asRecord(partial.trustpilot);
  const scoreNum = typeof rawTp.display_score === "number" && Number.isFinite(rawTp.display_score)
    ? Math.max(1, Math.min(5, Number(rawTp.display_score.toFixed(1))))
    : null;
  const countNum = typeof rawTp.total_reviews === "number" && Number.isFinite(rawTp.total_reviews)
    ? Math.max(0, Math.round(rawTp.total_reviews))
    : null;
  return {
    homepage: mergedHomepage,
    community: { ...DEFAULT_SITE_CONFIG.community, ...asRecord(partial.community) },
    pro_alerts: { ...DEFAULT_SITE_CONFIG.pro_alerts, ...asRecord(partial.pro_alerts) },
    emergency_banner: { ...DEFAULT_SITE_CONFIG.emergency_banner, ...asRecord(partial.emergency_banner) },
    analytics: { ...DEFAULT_SITE_CONFIG.analytics, ...asRecord(partial.analytics) },
    trustpilot: {
      ...DEFAULT_SITE_CONFIG.trustpilot,
      ...rawTp,
      display_score: scoreNum,
      total_reviews: countNum,
      reviews: Array.isArray(rawTp.reviews) ? (rawTp.reviews as TrustpilotReviewItem[]) : [],
    } as TrustpilotSiteConfig,
  };
}

const TRUSTPILOT_SYNC_TTL_MS = 30 * 60 * 1000;

async function syncTrustpilotFromUpstream(current: TrustpilotSiteConfig): Promise<TrustpilotSiteConfig | null> {
  const buId = (current.business_unit_id || process.env.TRUSTPILOT_BUSINESS_UNIT_ID || "").trim();
  const tpApiKey = (process.env.TRUSTPILOT_API_KEY || "").trim();
  const nowIso = new Date().toISOString();

  if (tpApiKey && buId) {
    try {
      const [unitRes, revRes] = await Promise.all([
        fetch(`https://api.trustpilot.com/v1/business-units/${encodeURIComponent(buId)}`, {
          headers: { apikey: tpApiKey },
          signal: AbortSignal.timeout(5000),
        }),
        fetch(`https://api.trustpilot.com/v1/business-units/${encodeURIComponent(buId)}/reviews?perPage=6`, {
          headers: { apikey: tpApiKey },
          signal: AbortSignal.timeout(5000),
        }),
      ]);
      if (unitRes.ok) {
        const unitJson: any = await unitRes.json();
        const revJson: any = revRes.ok ? await revRes.json().catch(() => ({})) : {};
        const score = Number(unitJson?.score?.trustScore ?? unitJson?.trustScore);
        const total = Number(unitJson?.numberOfReviews?.total ?? 0);
        const reviews = Array.isArray(revJson?.reviews)
          ? revJson.reviews.slice(0, 6).map((r: any, idx: number) => ({
              id: String(r.id || `tp-${idx}`),
              author: String(r.consumer?.displayName || "Verified Client"),
              rating: Math.max(1, Math.min(5, Number(r.stars || 5))),
              title: String(r.title || "Verified Trustpilot Review"),
              quote: String(r.text || ""),
              dateLabel: r.createdAt ? String(r.createdAt).slice(0, 10) : "Recent",
              category: "Trustpilot Verified",
            }))
          : current.reviews;
        if (Number.isFinite(score) && score > 0) {
          return {
            ...current,
            business_unit_id: buId,
            display_score: Number(score.toFixed(1)),
            total_reviews: Number.isFinite(total) ? total : current.total_reviews,
            rating_label: score >= 4.3 ? "Excellent" : score >= 3.8 ? "Great" : "Verified on Trustpilot",
            verified_source: "trustpilot_api",
            last_synced_at: nowIso,
            reviews,
          };
        }
      }
    } catch {
      // Fallback to TrustBox CDN below
    }
  }

  if (/^[a-f0-9]{24}$/i.test(buId)) {
    try {
      const tbRes = await fetch(
        `https://widget.trustpilot.com/trustbox-data/539ad60defb9600b94d7df2c?businessUnitId=${encodeURIComponent(buId)}&locale=en-US`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (tbRes.ok) {
        const tbJson: any = await tbRes.json();
        const bu = tbJson?.businessUnit;
        const score = Number(bu?.score?.trustScore ?? bu?.trustScore);
        const total = Number(bu?.numberOfReviews?.total ?? bu?.numberOfReviews ?? 0);
        const reviews = Array.isArray(tbJson?.reviews)
          ? tbJson.reviews.slice(0, 6).map((r: any, idx: number) => ({
              id: String(r.id || `tp-box-${idx}`),
              author: String(r.consumer?.displayName || "Verified Client"),
              rating: Math.max(1, Math.min(5, Number(r.stars || 5))),
              title: String(r.title || "Trustpilot Verified Review"),
              quote: String(r.text || ""),
              dateLabel: r.dates?.publishedDate ? String(r.dates.publishedDate).slice(0, 10) : "Recent",
              category: "Trustpilot Verified",
            }))
          : current.reviews;
        if (Number.isFinite(score) && score > 0) {
          return {
            ...current,
            business_unit_id: buId,
            display_score: Number(score.toFixed(1)),
            total_reviews: Number.isFinite(total) ? total : current.total_reviews,
            rating_label: score >= 4.3 ? "Excellent" : score >= 3.8 ? "Great" : "Verified on Trustpilot",
            verified_source: "trustbox_cdn",
            last_synced_at: nowIso,
            reviews,
          };
        }
      }
    } catch {
      // Non-fatal TrustBox fetch fallback
    }
  }

  return null;
}

let inMemoryConfig: FullSiteConfig = mergeSiteConfig({});
let inMemoryCachedAt = 0;
const SITE_CONFIG_CACHE_TTL_MS = 60_000;

async function readSiteConfigFromStorage(bypassCache = false): Promise<FullSiteConfig> {
  if (!bypassCache && inMemoryCachedAt > 0 && Date.now() - inMemoryCachedAt < SITE_CONFIG_CACHE_TTL_MS) {
    return inMemoryConfig;
  }

  try {
    const client = await ensureSiteControlTables();
    if (client) {
      const res = await client.execute(`SELECT key, value_json FROM crm_site_config LIMIT 20`);
      const partial: Record<string, unknown> = {};
      for (const row of res.rows || []) {
        const key = String(row.key || "");
        try {
          partial[key] = JSON.parse(String(row.value_json || "{}"));
        } catch {
          // ignore malformed JSON
        }
      }
      if (Object.keys(partial).length > 0) {
        inMemoryConfig = mergeSiteConfig(partial as Partial<FullSiteConfig>);
        inMemoryCachedAt = Date.now();
        return inMemoryConfig;
      }
    }
  } catch (err) {
    logger.warn({ err }, "Turso site config read fallback");
  }

  try {
    const { data } = await supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", "ifx_site_config_v1")
      .maybeSingle();
    if (data?.value) {
      const parsed = typeof data.value === "string" ? JSON.parse(data.value) : data.value;
      inMemoryConfig = mergeSiteConfig(parsed as Partial<FullSiteConfig>);
      inMemoryCachedAt = Date.now();
      return inMemoryConfig;
    }
  } catch {
    // non-fatal fallback
  }

  return inMemoryConfig;
}

export class SiteControlController {
  static async getPublicSiteConfig(_req: Request, res: Response): Promise<void> {
    try {
      const config = await readSiteConfigFromStorage();
      res.setHeader("Cache-Control", "public, max-age=30, s-maxage=300, stale-while-revalidate=900");
      res.status(200).json({ success: true, data: config, error: null, meta: {} });
    } catch {
      res.status(200).json({ success: true, data: DEFAULT_SITE_CONFIG, error: null, meta: { fallback: true } });
    }
  }

  static async getAdminSiteConfig(req: Request, res: Response): Promise<void> {
    if (!(await enforceSiteControlAccess(req, res, { permission: ["ai_ops", "blogs", "sponsors"] }))) {
      return;
    }
    const config = await readSiteConfigFromStorage(true);
    res.status(200).json({ success: true, data: config, error: null, meta: {} });
  }

  static async saveAdminSiteConfig(req: Request, res: Response): Promise<void> {
    if (!(await enforceSiteControlAccess(req, res, { requireFullAdmin: true }))) {
      return;
    }
    try {
      const current = await readSiteConfigFromStorage(true);
      const body = asRecord(req.body);
      const rawTpInput = asRecord(body.trustpilot);
      const nextScore =
        rawTpInput.display_score === null || rawTpInput.display_score === ""
          ? null
          : typeof rawTpInput.display_score === "number" || typeof rawTpInput.display_score === "string"
            ? Number(rawTpInput.display_score)
            : current.trustpilot.display_score;
      const nextCount =
        rawTpInput.total_reviews === null || rawTpInput.total_reviews === ""
          ? null
          : typeof rawTpInput.total_reviews === "number" || typeof rawTpInput.total_reviews === "string"
            ? Number(rawTpInput.total_reviews)
            : current.trustpilot.total_reviews;
      const nextConfig = mergeSiteConfig({
        homepage: { ...current.homepage, ...asRecord(body.homepage) } as HomepageSiteConfig,
        community: { ...current.community, ...asRecord(body.community) } as CommunitySiteConfig,
        pro_alerts: { ...current.pro_alerts, ...asRecord(body.pro_alerts) } as ProAlertsSiteConfig,
        emergency_banner: { ...current.emergency_banner, ...asRecord(body.emergency_banner) } as EmergencyBannerConfig,
        analytics: { ...current.analytics, ...asRecord(body.analytics) } as AnalyticsSiteConfig,
        trustpilot: {
          ...current.trustpilot,
          ...rawTpInput,
          display_score: Number.isFinite(nextScore as number) ? (nextScore as number) : null,
          total_reviews: Number.isFinite(nextCount as number) ? (nextCount as number) : null,
          verified_source:
            Number.isFinite(nextScore as number) && !rawTpInput.verified_source
              ? "crm_verified"
              : (rawTpInput.verified_source as TrustpilotSiteConfig["verified_source"]) || current.trustpilot.verified_source,
        } as TrustpilotSiteConfig,
      });
      let tursoSaved = false;
      const nowIso = new Date().toISOString();
      const client = await ensureSiteControlTables();
      if (client) {
        await client.batch(
          [
            {
              sql: `INSERT INTO crm_site_config (key, value_json, updated_at) VALUES ('homepage', ?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
              args: [JSON.stringify(nextConfig.homepage), nowIso],
            },
            {
              sql: `INSERT INTO crm_site_config (key, value_json, updated_at) VALUES ('community', ?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
              args: [JSON.stringify(nextConfig.community), nowIso],
            },
            {
              sql: `INSERT INTO crm_site_config (key, value_json, updated_at) VALUES ('pro_alerts', ?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
              args: [JSON.stringify(nextConfig.pro_alerts), nowIso],
            },
            {
              sql: `INSERT INTO crm_site_config (key, value_json, updated_at) VALUES ('emergency_banner', ?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
              args: [JSON.stringify(nextConfig.emergency_banner), nowIso],
            },
            {
              sql: `INSERT INTO crm_site_config (key, value_json, updated_at) VALUES ('analytics', ?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
              args: [JSON.stringify(nextConfig.analytics), nowIso],
            },
            {
              sql: `INSERT INTO crm_site_config (key, value_json, updated_at) VALUES ('trustpilot', ?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
              args: [JSON.stringify(nextConfig.trustpilot), nowIso],
            },
          ],
          "write"
        );
        tursoSaved = true;
      }

      let supabaseSaved = false;
      try {
        const sbRes = await supabaseAdmin
          .from("site_settings")
          .upsert({ key: "ifx_site_config_v1", value: JSON.stringify(nextConfig) }, { onConflict: "key" });
        if (!sbRes.error) supabaseSaved = true;
      } catch {
        // non-blocking when Turso succeeded
      }

      if (!tursoSaved && !supabaseSaved) {
        res.status(503).json({
          success: false,
          data: null,
          error: "No persistent storage available (Turso & Supabase unavailable).",
          meta: {},
        });
        return;
      }

      inMemoryConfig = nextConfig;
      inMemoryCachedAt = Date.now();

      res.status(200).json({
        success: true,
        data: nextConfig,
        error: null,
        meta: { turso_saved: tursoSaved, supabase_saved: supabaseSaved },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: err instanceof Error ? err.message : "Failed saving site config",
        meta: {},
      });
    }
  }

  static async listMediaAssets(req: Request, res: Response): Promise<void> {
    if (!(await enforceSiteControlAccess(req, res, { permission: ["ai_ops", "blogs", "sponsors"] }))) {
      return;
    }
    try {
      const client = await ensureSiteControlTables();
      if (client) {
        const result = await client.execute(
          `SELECT id, label, folder, url, mime_type, created_at FROM crm_media_assets ORDER BY created_at DESC LIMIT 80`
        );
        const assets = (result.rows || []).map((r) => ({
          id: String(r.id),
          label: String(r.label),
          folder: String(r.folder || "general"),
          url: String(r.url),
          mime_type: String(r.mime_type || "image/webp"),
          created_at: String(r.created_at),
        }));
        res.status(200).json({
          success: true,
          data: assets,
          error: null,
          meta: { cloudinary: isCloudinaryConfigured(), store: "turso" },
        });
        return;
      }

      const { data } = await supabaseAdmin
        .from("site_settings")
        .select("value")
        .eq("key", "ifx_media_vault_v1")
        .maybeSingle();
      let pgAssets: unknown[] = [];
      try {
        if (data?.value) pgAssets = JSON.parse(String(data.value));
      } catch {
        pgAssets = [];
      }
      res.status(200).json({
        success: true,
        data: Array.isArray(pgAssets) ? pgAssets : [],
        error: null,
        meta: { cloudinary: isCloudinaryConfigured(), store: "postgres" },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: err instanceof Error ? err.message : "Failed loading media vault",
        meta: {},
      });
    }
  }

  static async uploadMediaAsset(req: Request, res: Response): Promise<void> {
    if (!(await enforceSiteControlAccess(req, res, { permission: ["ai_ops", "blogs", "sponsors"] }))) {
      return;
    }
    try {
      const body = asRecord(req.body);
      const dataUrl = typeof body.dataUrl === "string" ? body.dataUrl.trim() : "";
      const directUrl = typeof body.url === "string" ? body.url.trim() : "";
      const folder = (typeof body.folder === "string" && body.folder.trim()) || "ifxtrades/crm";
      const label = (typeof body.label === "string" && body.label.trim()) || "CRM Asset";

      let finalUrl = "";
      let storageProvider = "vault_db";

      if (dataUrl.startsWith("data:image/")) {
        if (dataUrl.length > 2_500_000) {
          res.status(400).json({
            success: false,
            data: null,
            error: "Image payload exceeds 1.8 MB limit. Compress image before uploading.",
            meta: {},
          });
          return;
        }
        if (isCloudinaryConfigured()) {
          const uploaded = await uploadMediaToCloudinary(dataUrl, folder);
          if (uploaded?.url) {
            finalUrl = uploaded.url;
            storageProvider = "cloudinary";
          }
        }
        if (!finalUrl) {
          storageProvider = "vault_db";
        }
      } else if (/^https?:\/\//i.test(directUrl) || directUrl.startsWith("/")) {
        finalUrl = directUrl;
        storageProvider = "external_url";
      } else {
        res.status(400).json({ success: false, data: null, error: "Provide a valid image file or URL.", meta: {} });
        return;
      }

      const id = `asset_${crypto.randomUUID()}`;
      const nowIso = new Date().toISOString();
      const mimeType = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);/)?.[1] || "image/webp";
      const publicUrl = finalUrl || `/api/media/${id}`;
      const storedBinaryOrUrl = finalUrl || dataUrl;

      const client = await ensureSiteControlTables();
      const record = {
        id,
        label: label.slice(0, 100),
        folder: folder.slice(0, 80),
        url: publicUrl,
        stored_url: storedBinaryOrUrl,
        mime_type: mimeType,
        created_at: nowIso,
      };
      if (client) {
        await client.execute({
          sql: `INSERT INTO crm_media_assets (id, label, folder, url, mime_type, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
          args: [record.id, record.label, record.folder, record.stored_url, record.mime_type, record.created_at],
        });
      }
      try {
        const { data: existingRow } = await supabaseAdmin
          .from("site_settings")
          .select("value")
          .eq("key", "ifx_media_vault_v1")
          .maybeSingle();
        let list: unknown[] = [];
        try {
          if (existingRow?.value) list = JSON.parse(String(existingRow.value));
        } catch {
          list = [];
        }
        const pgRecord = {
          id: record.id,
          label: record.label,
          folder: record.folder,
          url: record.stored_url,
          public_url: record.url,
          mime_type: record.mime_type,
          created_at: record.created_at,
        };
        const nextList = [pgRecord, ...(Array.isArray(list) ? list : [])].slice(0, 80);
        await supabaseAdmin
          .from("site_settings")
          .upsert({ key: "ifx_media_vault_v1", value: JSON.stringify(nextList) }, { onConflict: "key" });
      } catch {
        // non-fatal postgres mirror
      }

      res.status(201).json({
        success: true,
        data: {
          id: record.id,
          label: record.label,
          folder: record.folder,
          url: record.url,
          direct_url: record.url,
          mime_type: record.mime_type,
          created_at: record.created_at,
          provider: storageProvider,
        },
        error: null,
        meta: {},
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: err instanceof Error ? err.message : "Failed storing media asset",
        meta: {},
      });
    }
  }

  static async serveMediaAsset(req: Request, res: Response): Promise<void> {
    const id = typeof req.params.id === "string" ? req.params.id.trim() : "";
    if (!id) {
      res.status(400).send("Missing media id");
      return;
    }
    try {
      let rawUrl = "";
      let mimeHint = "image/webp";

      const client = await ensureSiteControlTables();
      if (client) {
        const result = await client.execute({
          sql: `SELECT url, mime_type FROM crm_media_assets WHERE id = ? LIMIT 1`,
          args: [id],
        });
        if (result.rows.length > 0) {
          rawUrl = String(result.rows[0].url || "");
          mimeHint = String(result.rows[0].mime_type || "image/webp");
        }
      }

      if (!rawUrl) {
        const { data } = await supabaseAdmin
          .from("site_settings")
          .select("value")
          .eq("key", "ifx_media_vault_v1")
          .maybeSingle();
        if (data?.value) {
          try {
            const parsed: unknown = JSON.parse(String(data.value));
            if (Array.isArray(parsed)) {
              const found = parsed.find((entry) => asRecord(entry).id === id);
              const foundRec = asRecord(found);
              if (foundRec.url) {
                rawUrl = String(foundRec.url || "");
                mimeHint = String(foundRec.mime_type || "image/webp");
              }
            }
          } catch {
            // ignore JSON errors
          }
        }
      }

      if (!rawUrl) {
        res.status(404).send("Media asset not found");
        return;
      }

      if (rawUrl.startsWith("data:image/")) {
        const match = rawUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/i);
        if (match) {
          const allowedRasterMimes = new Set([
            "image/png",
            "image/jpeg",
            "image/jpg",
            "image/webp",
            "image/gif",
            "image/avif",
          ]);
          const mime = match[1].toLowerCase();
          if (!allowedRasterMimes.has(mime)) {
            res.status(415).send("Unsupported SVG or non-raster media type");
            return;
          }
          const buf = Buffer.from(match[2], "base64");
          res.setHeader("Content-Type", mime || mimeHint);
          res.setHeader("X-Content-Type-Options", "nosniff");
          res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
          res.status(200).send(buf);
          return;
        }
      }

      if (/^https?:\/\//i.test(rawUrl)) {
        try {
          const parsedRedirect = new URL(rawUrl);
          const host = parsedRedirect.hostname.toLowerCase();
          if (
            host === "localhost" ||
            host === "127.0.0.1" ||
            host === "0.0.0.0" ||
            host.startsWith("10.") ||
            host.startsWith("192.168.") ||
            host.startsWith("169.254.") ||
            host.endsWith(".local") ||
            host.endsWith(".internal")
          ) {
            res.status(403).send("Forbidden media target host");
            return;
          }
          res.setHeader("Cache-Control", "public, max-age=3600");
          res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
          res.redirect(302, parsedRedirect.toString());
          return;
        } catch {
          res.status(400).send("Invalid media redirect target");
          return;
        }
      }

      res.status(404).send("Unsupported media format");
    } catch {
      res.status(500).send("Failed serving media asset");
    }
  }

  static async deleteMediaAsset(req: Request, res: Response): Promise<void> {
    if (!(await enforceSiteControlAccess(req, res, { permission: ["ai_ops", "blogs", "sponsors"] }))) {
      return;
    }
    try {
      const client = await ensureSiteControlTables();
      if (req.params.id) {
        if (client) {
          await client.execute({ sql: `DELETE FROM crm_media_assets WHERE id = ?`, args: [req.params.id] });
        }
        try {
          const { data: existingRow } = await supabaseAdmin
            .from("site_settings")
            .select("value")
            .eq("key", "ifx_media_vault_v1")
            .maybeSingle();
          if (existingRow?.value) {
            const parsed = JSON.parse(String(existingRow.value));
            if (Array.isArray(parsed)) {
              const filtered = parsed.filter((item: any) => item?.id !== req.params.id);
              await supabaseAdmin
                .from("site_settings")
                .upsert({ key: "ifx_media_vault_v1", value: JSON.stringify(filtered) }, { onConflict: "key" });
            }
          }
        } catch {
          // non-fatal postgres mirror
        }
      }
      res.status(200).json({ success: true, data: { id: req.params.id, deleted: true }, error: null, meta: {} });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: err instanceof Error ? err.message : "Failed deleting asset",
        meta: {},
      });
    }
  }

  static async getAlertPreferences(req: Request, res: Response): Promise<void> {
    try {
      const email = String(req.query.email || "").trim().toLowerCase();
      if (!email) {
        res.status(200).json({ success: true, data: null, error: null, meta: {} });
        return;
      }
      const client = await ensureSiteControlTables();
      if (!client) {
        res.status(200).json({ success: true, data: null, error: null, meta: {} });
        return;
      }
      const result = await client.execute({
        sql: `SELECT * FROM crm_pro_alert_subscribers WHERE lower(email) = ? LIMIT 1`,
        args: [email],
      });
      const row = result.rows?.[0];
      if (!row) {
        res.status(200).json({ success: true, data: null, error: null, meta: {} });
        return;
      }
      let currencies = ["USD", "XAU", "EUR"];
      try {
        currencies = JSON.parse(String(row.currencies_json || "[]"));
      } catch {
        // default
      }
      res.status(200).json({
        success: true,
        data: {
          email: String(row.email),
          whatsapp_number: row.whatsapp_number ? String(row.whatsapp_number) : "",
          telegram_handle: row.telegram_handle ? String(row.telegram_handle) : "",
          high_impact_only: Boolean(row.high_impact_only),
          currencies,
          active: Boolean(row.active),
          updated_at: String(row.updated_at),
        },
        error: null,
        meta: {},
      });
    } catch {
      res.status(200).json({ success: true, data: null, error: null, meta: {} });
    }
  }

  static async saveAlertPreferences(req: Request, res: Response): Promise<void> {
    try {
      const body = asRecord(req.body);
      const email = String(body.email || "").trim().toLowerCase();
      const whatsapp = String(body.whatsapp_number || "").trim().slice(0, 32);
      const telegram = String(body.telegram_handle || "").trim().slice(0, 64);
      const highImpactOnly = body.high_impact_only !== false;
      const active = body.active !== false;
      const currencies = Array.isArray(body.currencies)
        ? body.currencies.map((c) => String(c).toUpperCase().slice(0, 6)).slice(0, 10)
        : ["USD", "XAU", "EUR"];

      if (!email || !email.includes("@")) {
        res.status(400).json({ success: false, data: null, error: "Valid subscriber email required.", meta: {} });
        return;
      }
      if (!whatsapp && !telegram) {
        res.status(400).json({
          success: false,
          data: null,
          error: "Enter at least a WhatsApp number or Telegram handle to receive high-impact alerts.",
          meta: {},
        });
        return;
      }

      const id = `alert_${crypto.randomUUID()}`;
      const nowIso = new Date().toISOString();
      const client = await ensureSiteControlTables();
      if (!client) {
        res.status(503).json({
          success: false,
          data: null,
          error: "Alert preferences database storage is unavailable.",
          meta: {},
        });
        return;
      }

      await client.execute({
        sql: `INSERT INTO crm_pro_alert_subscribers (id, email, whatsapp_number, telegram_handle, high_impact_only, currencies_json, active, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(email) DO UPDATE SET
                whatsapp_number = excluded.whatsapp_number,
                telegram_handle = excluded.telegram_handle,
                high_impact_only = excluded.high_impact_only,
                currencies_json = excluded.currencies_json,
                active = excluded.active,
                updated_at = excluded.updated_at`,
        args: [
          id,
          email,
          whatsapp,
          telegram,
          highImpactOnly ? 1 : 0,
          JSON.stringify(currencies),
          active ? 1 : 0,
          nowIso,
        ],
      });

      res.status(200).json({
        success: true,
        data: {
          email,
          whatsapp_number: whatsapp,
          telegram_handle: telegram,
          high_impact_only: highImpactOnly,
          currencies,
          active,
          updated_at: nowIso,
        },
        error: null,
        meta: {},
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: err instanceof Error ? err.message : "Failed saving alert preferences",
        meta: {},
      });
    }
  }

  static async adminListProAlerts(req: Request, res: Response): Promise<void> {
    if (!(await enforceSiteControlAccess(req, res, { permission: ["ai_ops", "blogs", "sponsors"] }))) {
      return;
    }
    try {
      const client = await ensureSiteControlTables();
      if (!client) {
        res.status(200).json({ success: true, data: [], error: null, meta: {} });
        return;
      }
      const resRows = await client.execute(
        `SELECT id, email, whatsapp_number, telegram_handle, high_impact_only, currencies_json, active, updated_at
         FROM crm_pro_alert_subscribers ORDER BY updated_at DESC LIMIT 200`
      );
      const list = (resRows.rows || []).map((r) => {
        let currencies: string[] = [];
        try {
          currencies = JSON.parse(String(r.currencies_json || "[]"));
        } catch {
          currencies = [];
        }
        return {
          id: String(r.id),
          email: String(r.email),
          whatsapp_number: r.whatsapp_number ? String(r.whatsapp_number) : "",
          telegram_handle: r.telegram_handle ? String(r.telegram_handle) : "",
          high_impact_only: Boolean(r.high_impact_only),
          currencies,
          active: Boolean(r.active),
          updated_at: String(r.updated_at),
        };
      });
      res.status(200).json({ success: true, data: list, error: null, meta: {} });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: err instanceof Error ? err.message : "Failed loading pro alert subscribers",
        meta: {},
      });
    }
  }

  /**
   * GET /api/public/trustpilot
   * Serves verified Trustpilot profile links plus auto-refreshed TrustScore/reviews
   * from Trustpilot CDN/API when Business Unit ID or API key is linked.
   */
  static async getPublicTrustpilot(_req: Request, res: Response): Promise<void> {
    try {
      const cfg = await readSiteConfigFromStorage();
      let tp = cfg.trustpilot || DEFAULT_SITE_CONFIG.trustpilot;
      const lastSyncMs = tp.last_synced_at ? Date.parse(tp.last_synced_at) : 0;
      if (
        (tp.business_unit_id || process.env.TRUSTPILOT_BUSINESS_UNIT_ID) &&
        (!lastSyncMs || Date.now() - lastSyncMs > TRUSTPILOT_SYNC_TTL_MS)
      ) {
        const refreshed = await syncTrustpilotFromUpstream(tp);
        if (refreshed) {
          tp = refreshed;
          const next = mergeSiteConfig({ ...cfg, trustpilot: refreshed });
          inMemoryConfig = next;
          inMemoryCachedAt = Date.now();
          supabaseAdmin
            .from("site_settings")
            .upsert({ key: "ifx_site_config_v1", value: JSON.stringify(next) }, { onConflict: "key" })
            .then(() => null, () => null);
        }
      }
      res.setHeader("Cache-Control", "public, max-age=60, s-maxage=900, stale-while-revalidate=3600");
      res.status(200).json({ success: true, data: tp, error: null, meta: {} });
    } catch {
      res.status(200).json({ success: true, data: DEFAULT_SITE_CONFIG.trustpilot, error: null, meta: { fallback: true } });
    }
  }

  /**
   * POST /api/admin/trustpilot/sync
   * Manually triggers Trustpilot sync or saves updated verified score/profile URL from CRM.
   */
  static async syncAdminTrustpilot(req: Request, res: Response): Promise<void> {
    if (!(await enforceSiteControlAccess(req, res, { requireFullAdmin: true }))) {
      return;
    }
    try {
      const cfg = await readSiteConfigFromStorage(true);
      const body = asRecord(req.body);
      const mergedInput: TrustpilotSiteConfig = {
        ...cfg.trustpilot,
        ...(typeof body.profile_url === "string" && body.profile_url.trim()
          ? { profile_url: body.profile_url.trim() }
          : {}),
        ...(typeof body.evaluate_url === "string" && body.evaluate_url.trim()
          ? { evaluate_url: body.evaluate_url.trim() }
          : {}),
        ...(typeof body.business_unit_id === "string"
          ? { business_unit_id: body.business_unit_id.trim() }
          : {}),
        ...(body.display_score !== undefined && body.display_score !== ""
          ? { display_score: Number(body.display_score) }
          : {}),
        ...(body.total_reviews !== undefined && body.total_reviews !== ""
          ? { total_reviews: Number(body.total_reviews) }
          : {}),
      };
      const syncedUpstream = await syncTrustpilotFromUpstream(mergedInput);
      const finalTp: TrustpilotSiteConfig = syncedUpstream || {
        ...mergedInput,
        verified_source: mergedInput.display_score ? "crm_verified" : "trustpilot_profile",
        last_synced_at: new Date().toISOString(),
      };
      const next = mergeSiteConfig({ ...cfg, trustpilot: finalTp });
      inMemoryConfig = next;
      inMemoryCachedAt = Date.now();
      await supabaseAdmin
        .from("site_settings")
        .upsert({ key: "ifx_site_config_v1", value: JSON.stringify(next) }, { onConflict: "key" });
      res.status(200).json({
        success: true,
        data: { trustpilot: finalTp, fetched_from_upstream: Boolean(syncedUpstream) },
        error: null,
        meta: {},
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: err instanceof Error ? err.message : "Trustpilot sync failed",
        meta: {},
      });
    }
  }
}

