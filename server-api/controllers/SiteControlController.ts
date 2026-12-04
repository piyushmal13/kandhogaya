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

export interface FullSiteConfig {
  homepage: HomepageSiteConfig;
  community: CommunitySiteConfig;
  pro_alerts: ProAlertsSiteConfig;
  emergency_banner: EmergencyBannerConfig;
  analytics: AnalyticsSiteConfig;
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
    whatsapp_url: "https://chat.whatsapp.com/IFXTradesDesk",
    whatsapp_label: "Join WhatsApp Trader Desk",
    telegram_url: "https://t.me/ifxtrades_official",
    telegram_label: "Join Telegram Macro Channel",
    pinned_notice: "Direct desk updates, high-impact release alerts, and live webinar reminders.",
  },
  pro_alerts: {
    enabled: true,
    whatsapp_channel_url: "https://chat.whatsapp.com/IFXTradesProAlerts",
    telegram_channel_url: "https://t.me/ifxtrades_pro_alerts",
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
  return {
    homepage: mergedHomepage,
    community: { ...DEFAULT_SITE_CONFIG.community, ...asRecord(partial.community) },
    pro_alerts: { ...DEFAULT_SITE_CONFIG.pro_alerts, ...asRecord(partial.pro_alerts) },
    emergency_banner: { ...DEFAULT_SITE_CONFIG.emergency_banner, ...asRecord(partial.emergency_banner) },
    analytics: { ...DEFAULT_SITE_CONFIG.analytics, ...asRecord(partial.analytics) },
  };
}

let inMemoryConfig: FullSiteConfig = mergeSiteConfig({});
let inMemoryCachedAt = 0;
const SITE_CONFIG_CACHE_TTL_MS = 5_000;

async function readSiteConfigFromStorage(bypassCache = false): Promise<FullSiteConfig> {
  if (!bypassCache && inMemoryCachedAt > 0 && Date.now() - inMemoryCachedAt < SITE_CONFIG_CACHE_TTL_MS) {
    return inMemoryConfig;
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
    // fallback to Turso mirror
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

  return inMemoryConfig;
}

export class SiteControlController {
  static async getPublicSiteConfig(_req: Request, res: Response): Promise<void> {
    try {
      const config = await readSiteConfigFromStorage();
      res.setHeader("Cache-Control", "public, max-age=0, s-maxage=5, stale-while-revalidate=10");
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
      const nextConfig = mergeSiteConfig({
        homepage: { ...current.homepage, ...asRecord(body.homepage) } as HomepageSiteConfig,
        community: { ...current.community, ...asRecord(body.community) } as CommunitySiteConfig,
        pro_alerts: { ...current.pro_alerts, ...asRecord(body.pro_alerts) } as ProAlertsSiteConfig,
        emergency_banner: { ...current.emergency_banner, ...asRecord(body.emergency_banner) } as EmergencyBannerConfig,
        analytics: { ...current.analytics, ...asRecord(body.analytics) } as AnalyticsSiteConfig,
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
          finalUrl = dataUrl;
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

      const client = await ensureSiteControlTables();
      const record = {
        id,
        label: label.slice(0, 100),
        folder: folder.slice(0, 80),
        url: finalUrl,
        mime_type: mimeType,
        created_at: nowIso,
      };
      if (client) {
        await client.execute({
          sql: `INSERT INTO crm_media_assets (id, label, folder, url, mime_type, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
          args: [record.id, record.label, record.folder, record.url, record.mime_type, record.created_at],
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
        const nextList = [record, ...(Array.isArray(list) ? list : [])].slice(0, 80);
        await supabaseAdmin
          .from("site_settings")
          .upsert({ key: "ifx_media_vault_v1", value: JSON.stringify(nextList) }, { onConflict: "key" });
      } catch {
        // non-fatal postgres mirror
      }

      res.status(201).json({
        success: true,
        data: { ...record, provider: storageProvider },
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
}

