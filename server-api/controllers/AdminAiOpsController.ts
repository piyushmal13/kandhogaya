/**
 * IFXTrades Enterprise Ops Controller:
 * - Multi-Employee Team Seats & RBAC Roles (Turso `crm_staff_seats`)
 * - Dynamic RSS News Sources Registry (`admin_rss_sources`)
 * - Free AI Waterfall Config & Custom Google Colab / Ollama Endpoint Bridge
 * - Google NotebookLM Research Pack Exporter & Structured Markdown Importer
 * - Zero/Tiny-Credit Auto-Image Studio (Satori WebP + Optional Cached Flux)
 * - Real n8n Webhook Connectivity Ping + Downloadable JSON Workflows
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { Request, Response } from "express";
import { getOffloadClient, ensureOffloadSchema } from "../../src/lib/db/client";
import { getAiWaterfallStatus, runFreeAiWaterfall, setRuntimeCustomAiEndpoint } from "../services/freeAiWaterfall";
import { getTokenGovernorReport, updateTokenGovernorPolicy, type GovernorAgentRole } from "../services/aiTokenGovernor";
import { getAllRssFeeds, refreshFreeNewsWire } from "../services/freeNewsWireService";
import {
  generateAndPublishSeoNewsBatch,
  getEditorialAgentRoster,
} from "../services/seoEditorialService";
import { generateAutoEditorialWebp } from "../services/autoImagePipeline";
import { readServerMdxBrokers, readServerMdxBlogs } from "../services/mdxRepository";
import {
  isCloudinaryConfigured,
  searchUnsplashPhotos,
  uploadMediaToCloudinary,
  resolveTopicEditorialImage,
} from "../services/mediaAssetService";
import { sanitizeEditorialText, containsForbiddenBranding } from "../services/validationPipeline";
import { websiteIntelligenceAdapter } from "../../ifx-os/website/adapters/websiteAdapter";
import { supabaseAdmin } from "../utils/supabase";
import {
  CANONICAL_BOSS_EMAIL,
  isBossEmail,
  verifyCrmEndpointAccess,
  type VerifyCrmAccessOptions,
} from "../utils/crmAccess";

const FORBIDDEN_PATTERN = /\b(CHIMERA|CHIMERA EA|ifxBTCBOT|guaranteed returns|guaranteed profit)\b/gi;

async function enforceOpsAccess(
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

async function ensureOpsTables() {
  await ensureOffloadSchema();
  const client = getOffloadClient();
  if (!client) return null;
  await client.execute(`CREATE TABLE IF NOT EXISTS crm_staff_seats (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    role TEXT NOT NULL,
    desk_region TEXT NOT NULL DEFAULT 'Global',
    permissions_json TEXT NOT NULL DEFAULT '[]',
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  )`);
  try {
    await client.execute(
      `ALTER TABLE crm_staff_seats ADD COLUMN permissions_json TEXT NOT NULL DEFAULT '[]'`
    );
  } catch {
    // Column already exists
  }
  await client.execute(`CREATE TABLE IF NOT EXISTS admin_rss_sources (
    id TEXT PRIMARY KEY,
    url TEXT NOT NULL,
    source TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'macro',
    currencies_json TEXT NOT NULL DEFAULT '["USD"]',
    impact TEXT NOT NULL DEFAULT 'MEDIUM',
    created_at TEXT NOT NULL
  )`);
  await client.execute(`CREATE TABLE IF NOT EXISTS admin_ai_config (
    id TEXT PRIMARY KEY,
    custom_endpoint_url TEXT,
    custom_api_key TEXT,
    updated_at TEXT NOT NULL
  )`);
  await client.execute(`CREATE TABLE IF NOT EXISTS generated_blog_drafts (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    cover_url TEXT NOT NULL,
    markdown_body TEXT NOT NULL,
    remotion_props_json TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft',
    created_at TEXT NOT NULL
  )`);
  return client;
}

export class AdminAiOpsController {
  static async getOpsOverview(req: Request, res: Response): Promise<void> {
    if (!(await enforceOpsAccess(req, res, { permission: "ai_ops" }))) return;

    try {
      const client = await ensureOpsTables();
      let seats: any[] = [];
      let drafts: any[] = [];

      if (client) {
        try {
          const [sRes, aRes, dRes] = await Promise.all([
            client.execute(`SELECT * FROM crm_staff_seats ORDER BY created_at DESC LIMIT 50`),
            client.execute(`SELECT * FROM admin_ai_config WHERE id = 'default' LIMIT 1`),
            client.execute(`SELECT id, slug, title, category, cover_url, status, created_at FROM generated_blog_drafts ORDER BY created_at DESC LIMIT 20`),
          ]);
          seats = (sRes.rows || []).map((r: any) => {
            let permissions: string[] = [];
            try {
              const parsed = JSON.parse(String(r.permissions_json || "[]"));
              if (Array.isArray(parsed)) permissions = parsed.map(String);
            } catch {
              permissions = [];
            }
            return {
              id: String(r.id),
              full_name: String(r.full_name),
              email: String(r.email),
              role: String(r.role),
              desk_region: String(r.desk_region || "Global"),
              permissions,
              active: Boolean(r.active),
              created_at: String(r.created_at),
            };
          });
          if (aRes.rows?.[0]?.custom_endpoint_url) {
            setRuntimeCustomAiEndpoint(
              String(aRes.rows[0].custom_endpoint_url),
              aRes.rows[0].custom_api_key ? String(aRes.rows[0].custom_api_key) : undefined
            );
          }
          drafts = dRes.rows || [];
        } catch {
          // Non-fatal
        }
      }

      if (seats.length === 0) {
        try {
          const { data: pgSeats } = await supabaseAdmin
            .from("crm_staff_seats")
            .select("id, full_name, email, role, desk_region, permissions_json, active, created_at")
            .order("created_at", { ascending: false })
            .limit(50);
          if (Array.isArray(pgSeats) && pgSeats.length > 0) {
            seats = pgSeats.map((r: any) => ({
              id: String(r.id || r.email),
              full_name: String(r.full_name || ""),
              email: String(r.email || ""),
              role: String(r.role || "SALES"),
              desk_region: String(r.desk_region || "Global"),
              permissions: Array.isArray(r.permissions_json) ? r.permissions_json.map(String) : [],
              active: Boolean(r.active ?? true),
              created_at: String(r.created_at || new Date().toISOString()),
            }));
          }
        } catch {
          // non-fatal
        }
      }

      const bossPresent = seats.some((s: any) => isBossEmail(s?.email));
      if (!bossPresent) {
        seats = [
          {
            id: "boss-owner",
            full_name: "Primary Owner (Boss)",
            email: CANONICAL_BOSS_EMAIL,
            role: "OWNER",
            desk_region: "Global HQ",
            permissions: ["all"],
            active: 1,
            created_at: new Date(2018, 0, 1).toISOString(),
          },
          ...seats,
        ];
      }

      const feeds = await getAllRssFeeds();
      const n8nDir = path.join(process.cwd(), "n8n");
      const n8nFiles = fs.existsSync(n8nDir)
        ? fs.readdirSync(n8nDir).filter((f) => f.endsWith(".json")).sort()
        : [];

      res.status(200).json({
        success: true,
        data: {
          ai: getAiWaterfallStatus(),
          token_governor: getTokenGovernorReport(),
          editorial_team_agents: getEditorialAgentRoster(),
          rss_feeds: feeds,
          staff_seats: seats,
          drafts,
          n8n_workflows: n8nFiles,
          n8n_configured: Boolean(process.env.N8N_WEBHOOK_URL),
          turso_connected: Boolean(client),
        },
        error: null,
        meta: {},
      });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Failed loading AI Ops", meta: {} });
    }
  }

  static async saveCustomAiConfig(req: Request, res: Response): Promise<void> {
    if (!(await enforceOpsAccess(req, res, { requireFullAdmin: true }))) return;

    try {
      const endpointUrl = String(req.body?.custom_endpoint_url || "").trim();
      const apiKey = String(req.body?.custom_api_key || "").trim();
      const testPing = Boolean(req.body?.test_ping);

      if (endpointUrl && !/^https?:\/\//i.test(endpointUrl)) {
        res.status(400).json({ success: false, data: null, error: "Endpoint URL must start with http:// or https://", meta: {} });
        return;
      }

      setRuntimeCustomAiEndpoint(endpointUrl || undefined, apiKey || undefined);

      const nowIso = new Date().toISOString();
      const client = await ensureOpsTables();
      if (client) {
        await client.execute({
          sql: `INSERT INTO admin_ai_config (id, custom_endpoint_url, custom_api_key, updated_at)
                VALUES ('default', ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET custom_endpoint_url = excluded.custom_endpoint_url, custom_api_key = excluded.custom_api_key, updated_at = excluded.updated_at`,
          args: [endpointUrl, apiKey, nowIso],
        });
      }
      try {
        await supabaseAdmin
          .from("site_settings")
          .upsert(
            {
              key: "admin_ai_config",
              value: JSON.stringify({ custom_endpoint_url: endpointUrl, custom_api_key: apiKey, updated_at: nowIso }),
            },
            { onConflict: "key" }
          );
      } catch {
        // non-fatal postgres mirror
      }

      let testResult: any = null;
      if (testPing) {
        testResult = await runFreeAiWaterfall({
          systemPrompt: "Respond with one concise sentence verifying connectivity.",
          userPrompt: "Reply with: IFXTrades AI router online.",
          maxTokens: 60,
          preferredCustomUrl: endpointUrl || undefined,
          preferredCustomKey: apiKey || undefined,
        });
      }

      res.status(200).json({
        success: true,
        data: { ai: getAiWaterfallStatus(), testResult },
        error: null,
        meta: {},
      });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Failed saving AI config", meta: {} });
    }
  }

  static async addRssSource(req: Request, res: Response): Promise<void> {
    if (!(await enforceOpsAccess(req, res, { permission: ["ai_ops", "blogs"] }))) return;

    try {
      const url = String(req.body?.url || "").trim();
      const source = String(req.body?.source || "").trim();
      const category = String(req.body?.category || "macro").trim();
      const impact = ["HIGH", "MEDIUM", "LOW"].includes(String(req.body?.impact)) ? String(req.body.impact) : "MEDIUM";
      const currencies = Array.isArray(req.body?.currencies)
        ? req.body.currencies.map(String)
        : String(req.body?.currencies || "USD").split(",").map((s) => s.trim()).filter(Boolean);

      if (!/^https?:\/\//i.test(url) || !source) {
        res.status(400).json({ success: false, data: null, error: "Valid RSS URL and source label are required", meta: {} });
        return;
      }

      const id = `rss_${crypto.randomUUID()}`;
      const nowIso = new Date().toISOString();
      const client = await ensureOpsTables();
      if (client) {
        await client.execute({
          sql: `INSERT INTO admin_rss_sources (id, url, source, category, currencies_json, impact, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          args: [id, url, source, category, JSON.stringify(currencies), impact, nowIso],
        });
      } else {
        const { data: existingRow } = await supabaseAdmin
          .from("site_settings")
          .select("value")
          .eq("key", "admin_rss_sources")
          .maybeSingle();
        let list: any[] = [];
        try {
          if (existingRow?.value) list = JSON.parse(String(existingRow.value));
        } catch {
          list = [];
        }
        list.unshift({ id, url, source, category, currencies, impact, created_at: nowIso });
        await supabaseAdmin
          .from("site_settings")
          .upsert({ key: "admin_rss_sources", value: JSON.stringify(list.slice(0, 100)) }, { onConflict: "key" });
      }

      res.status(201).json({ success: true, data: { id, url, source, category, impact, currencies }, error: null, meta: {} });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Failed adding RSS feed", meta: {} });
    }
  }

  static async deleteRssSource(req: Request, res: Response): Promise<void> {
    if (!(await enforceOpsAccess(req, res, { permission: ["ai_ops", "blogs"] }))) return;
    try {
      const client = await ensureOpsTables();
      if (req.params.id) {
        if (client) {
          await client.execute({ sql: `DELETE FROM admin_rss_sources WHERE id = ?`, args: [req.params.id] });
        } else {
          const { data: existingRow } = await supabaseAdmin
            .from("site_settings")
            .select("value")
            .eq("key", "admin_rss_sources")
            .maybeSingle();
          if (existingRow?.value) {
            try {
              const list = JSON.parse(String(existingRow.value)).filter((item: any) => item?.id !== req.params.id);
              await supabaseAdmin
                .from("site_settings")
                .upsert({ key: "admin_rss_sources", value: JSON.stringify(list) }, { onConflict: "key" });
            } catch {
              // ignore
            }
          }
        }
      }
      res.status(200).json({ success: true, data: { id: req.params.id, deleted: true }, error: null, meta: {} });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Failed deleting feed", meta: {} });
    }
  }

  static async upsertStaffSeat(req: Request, res: Response): Promise<void> {
    if (!(await enforceOpsAccess(req, res, { requireOwner: true }))) return;

    try {
      const fullName = String(req.body?.full_name || "").trim();
      const email = String(req.body?.email || "").trim().toLowerCase();
      const validRoles = [
        "OWNER",
        "ADMIN",
        "COO",
        "OPERATIONS",
        "BUSINESS_HEAD",
        "GROWTH_MANAGER",
        "COURSE_MANAGER",
        "SALES",
        "MARKETING",
        "DESIGNER",
        "SUPPORT",
        "WEBINAR_MANAGER",
        "SPONSOR_MANAGER",
        "BDM_BROKER",
        "ACCOUNT_MANAGER",
        "CONTENT_EDITOR",
        "QUANT_ANALYST",
      ];
      const requestedRole = String(req.body?.role || "").toUpperCase();
      let role = validRoles.includes(requestedRole) ? requestedRole : "ACCOUNT_MANAGER";
      const deskRegion = String(req.body?.desk_region || "Global").trim();
      let rawPerms = Array.isArray(req.body?.permissions)
        ? req.body.permissions.map((p: unknown) => String(p).trim()).filter(Boolean)
        : [];

      if (isBossEmail(email)) {
        role = "OWNER";
        rawPerms = ["all"];
      }
      const permissionsJson = JSON.stringify(rawPerms);

      if (!fullName || !email.includes("@")) {
        res.status(400).json({ success: false, data: null, error: "Valid employee full_name and email are required", meta: {} });
        return;
      }

      const nowIso = new Date().toISOString();
      let id = `seat_${crypto.randomUUID()}`;
      let existingId = "";
      const client = await ensureOpsTables();
      if (client) {
        const existing = await client.execute({
          sql: `SELECT id FROM crm_staff_seats WHERE lower(email) = ? LIMIT 1`,
          args: [email],
        });
        existingId = existing.rows?.[0]?.id ? String(existing.rows[0].id) : "";
        if (existingId) id = existingId;

        if (existingId) {
          await client.execute({
            sql: `UPDATE crm_staff_seats SET full_name = ?, role = ?, desk_region = ?, permissions_json = ?, active = 1 WHERE id = ?`,
            args: [fullName, role, deskRegion, permissionsJson, id],
          });
        } else {
          await client.execute({
            sql: `INSERT INTO crm_staff_seats (id, full_name, email, role, desk_region, permissions_json, active, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
            args: [id, fullName, email, role, deskRegion, permissionsJson, nowIso],
          });
        }
      }

      // Durable canonical seat in Postgres (works with or without Turso)
      try {
        const { data: upserted } = await supabaseAdmin
          .from("crm_staff_seats")
          .upsert(
            {
              full_name: fullName,
              email,
              role,
              desk_region: deskRegion,
              permissions_json: rawPerms,
              active: true,
              updated_at: nowIso,
            },
            { onConflict: "email_normalized" }
          )
          .select("id")
          .maybeSingle();
        if (upserted?.id && !existingId) {
          id = String(upserted.id);
        }
      } catch (mirrorErr: any) {
        console.warn("[AdminAiOps] staff seat postgres upsert skipped:", mirrorErr?.message);
      }

      res.status(existingId ? 200 : 201).json({
        success: true,
        data: { id, full_name: fullName, email, role, desk_region: deskRegion, permissions: rawPerms, active: true },
        error: null,
        meta: {},
      });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Failed saving team seat", meta: {} });
    }
  }

  static async deleteStaffSeat(req: Request, res: Response): Promise<void> {
    if (!(await enforceOpsAccess(req, res, { requireOwner: true }))) return;
    try {
      const targetId = String(req.params.id || "").trim();
      if (targetId === "boss-owner") {
        res.status(403).json({
          success: false,
          data: null,
          error: `Cannot revoke primary Boss owner seat (${CANONICAL_BOSS_EMAIL}).`,
          meta: {},
        });
        return;
      }
      const client = await ensureOpsTables();
      if (targetId) {
        let email = "";
        if (client) {
          const seat = await client.execute({
            sql: `SELECT email FROM crm_staff_seats WHERE id = ?`,
            args: [targetId],
          });
          email = seat.rows?.[0]?.email ? String(seat.rows[0].email).toLowerCase() : "";
          if (isBossEmail(email)) {
            res.status(403).json({
              success: false,
              data: null,
              error: `Cannot revoke primary Boss owner seat (${CANONICAL_BOSS_EMAIL}).`,
              meta: {},
            });
            return;
          }
          await client.execute({ sql: `DELETE FROM crm_staff_seats WHERE id = ?`, args: [targetId] });
        }
        try {
          if (email) {
            await supabaseAdmin.from("crm_staff_seats").delete().eq("email_normalized", email);
          } else {
            await supabaseAdmin.from("crm_staff_seats").delete().eq("id", targetId);
          }
        } catch (mirrorErr: any) {
          console.warn("[AdminAiOps] staff seat postgres delete skipped:", mirrorErr?.message);
        }
      }
      res.status(200).json({ success: true, data: { id: targetId, deleted: true }, error: null, meta: {} });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Failed deleting seat", meta: {} });
    }
  }

  static async exportNotebookLmPack(req: Request, res: Response): Promise<void> {
    if (!(await enforceOpsAccess(req, res, { permission: "ai_ops" }))) return;

    try {
      const [wire, cal] = await Promise.all([
        refreshFreeNewsWire(false).catch(() => []),
        websiteIntelligenceAdapter
          .getHomepageIntelligence()
          .then((intel) => intel.upcoming_releases || [])
          .catch(() => []),
      ]);
      const brokers = readServerMdxBrokers();
      const dateStr = new Date().toISOString().slice(0, 10);

      const markdown = [
        `# IFXTrades Institutional Research Pack (${dateStr})`,
        ``,
        `## Compliance & Voice Guardrails (NotebookLM / Colab Prompt Context)`,
        `- Non-broker disclaimer: Informational research only. Zero signal selling or guaranteed return claims.`,
        `- Strictly preserve source provenance URLs below.`,
        ``,
        `## 1. Live Multi-Source Macro Wire (${wire.length} headlines)`,
        ...wire.slice(0, 15).map((w) => `- **[${w.impact}] ${w.headline}** (${w.source_name}) — ${w.summary.slice(0, 180)} [Source](${w.source_url})`),
        ``,
        `## 2. Scheduled High-Impact Economic Releases`,
        ...cal.slice(0, 10).map((ev: any) => `- **${ev.currency} ${ev.title || ev.event_name}** (${ev.impact}) @ ${ev.scheduled_at || ev.scheduled_time}`),
        ``,
        `## 3. Audited Broker Execution Benchmarks`,
        ...brokers.map((b) => `- **${b.name}** (${b.regulators.join(", ")}) | EURUSD Raw: ${b.raw_spread_eurusd} | XAUUSD Raw: ${b.raw_spread_xauusd} | Comm: $${b.commission_per_lot_usd} RT | Avg Fill: ${b.avg_execution_ms}ms`),
      ].join("\n");

      const promptSuggestion = `Using ONLY the uploaded IFXTrades Research Pack, write a 700-word institutional market briefing focused on spread/drawdown risk ahead of the next Tier-1 event. Include 3 concrete bullet insights and preserve every cited source URL cleanly without signal hype.`;

      res.status(200).json({
        success: true,
        data: { filename: `ifxtrades-notebooklm-pack-${dateStr}.md`, markdown, promptSuggestion },
        error: null,
        meta: {},
      });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Failed generating Research Pack", meta: {} });
    }
  }

  static async importNotebookLmDraft(req: Request, res: Response): Promise<void> {
    if (!(await enforceOpsAccess(req, res, { permission: "ai_ops" }))) return;

    try {
      const title = String(req.body?.title || "").trim();
      const rawMarkdown = String(req.body?.markdown || "").trim();
      const category = String(req.body?.category || "Macro Research").trim();
      const imageMode = req.body?.image_mode === "flux_or_satori" ? "flux_or_satori" : "satori";
      const publishNow = Boolean(req.body?.publish_now);

      if (!title || rawMarkdown.length < 40) {
        res.status(400).json({ success: false, data: null, error: "Title and at least 40 characters of Markdown content are required", meta: {} });
        return;
      }

      if (FORBIDDEN_PATTERN.test(title) || FORBIDDEN_PATTERN.test(rawMarkdown)) {
        res.status(400).json({
          success: false,
          data: null,
          error: "AGENTS.md Compliance Gate rejected draft: forbidden black-box bot or guaranteed-return phrase detected.",
          meta: {},
        });
        return;
      }

      const slug = title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 68);

      const cover = await generateAutoEditorialWebp({
        slug,
        title,
        category,
        mode: imageMode,
      });

      const lines = rawMarkdown.split("\n").map((l) => l.trim()).filter((l) => l.startsWith("- ") || l.startsWith("* "));
      const insights = lines.slice(0, 3).map((l) => l.replace(/^[-*]\s+/, "").replace(/\*\*/g, ""));
      const remotionProps = {
        category,
        title,
        subtitle: rawMarkdown.split("\n").find((l) => l && !l.startsWith("#") && !l.startsWith("-"))?.slice(0, 140) || title,
        insights: insights.length ? insights : ["Verify spreads prior to central bank releases.", "Enforce daily drawdown guardrails.", "Separate news slippage from strategy expectancy."],
        metrics: [
          { label: "Spread Discipline", value: "Raw ECN", delta: "Raw ECN Bench" },
          { label: "Daily Guard", value: "< 2.5%", delta: "Prop Safe Cap" },
          { label: "Source Status", value: "Attributed", delta: "IFX Desk Verified" },
        ],
        sourceDomain: "ifxtrades.com",
      };

      const draftId = `drf_${crypto.randomUUID()}`;
      const client = await ensureOpsTables();
      if (client) {
        await client.execute({
          sql: `INSERT INTO generated_blog_drafts (id, slug, title, category, cover_url, markdown_body, remotion_props_json, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            draftId,
            slug,
            title,
            category,
            cover.publicUrl,
            rawMarkdown,
            JSON.stringify(remotionProps),
            publishNow ? "published" : "draft",
            new Date().toISOString(),
          ],
        });
      }

      let dbSaved = false;
      try {
        const { error } = await supabaseAdmin.from("content_posts").insert([{
          slug,
          title,
          content_type: "blog",
          category,
          image_url: cover.publicUrl,
          body: rawMarkdown,
          content: rawMarkdown,
          status: publishNow ? "published" : "draft",
          published_at: publishNow ? new Date().toISOString() : null,
          metadata: { key_insights: remotionProps.insights, source: "notebooklm_bridge" },
        }]);
        if (!error) dbSaved = true;
      } catch {
        // Resilient offload even without Supabase table
      }

      res.status(201).json({
        success: true,
        data: {
          id: draftId,
          slug,
          title,
          cover_url: cover.publicUrl,
          image_source: cover.source,
          status: publishNow ? "published" : "draft",
          supabase_synced: dbSaved,
          remotion_props: remotionProps,
        },
        error: null,
        meta: {},
      });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Failed importing draft", meta: {} });
    }
  }

  static async generateImagePreview(req: Request, res: Response): Promise<void> {
    if (!(await enforceOpsAccess(req, res, { permission: "ai_ops" }))) return;

    try {
      const title = String(req.body?.title || "IFXTrades Institutional Research").trim();
      const category = String(req.body?.category || "Macro Research").trim();
      const mode = req.body?.mode === "flux_or_satori" ? "flux_or_satori" : "satori";
      const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64) || "preview-cover";
      const result = await generateAutoEditorialWebp({ slug, title, category, mode });
      res.status(200).json({ success: true, data: result, error: null, meta: {} });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Image generation failed", meta: {} });
    }
  }

  static async pingWebhook(req: Request, res: Response): Promise<void> {
    if (!(await enforceOpsAccess(req, res, { requireFullAdmin: true }))) return;

    const url = String(req.body?.webhook_url || process.env.N8N_WEBHOOK_URL || "").trim();
    if (!/^https?:\/\//i.test(url)) {
      res.status(400).json({ success: false, data: null, error: "Provide an HTTP(S) webhook_url or set N8N_WEBHOOK_URL.", meta: {} });
      return;
    }

    const t0 = Date.now();
    try {
      const pingRes = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: "ifxtrades.ops.ping",
          timestamp: new Date().toISOString(),
          source: "IFXTrades Control Plane",
        }),
        signal: AbortSignal.timeout(6000),
      });
      res.status(200).json({
        success: true,
        data: { ok: pingRes.ok, status: pingRes.status, latency_ms: Date.now() - t0, target: url },
        error: null,
        meta: {},
      });
    } catch (err: any) {
      res.status(200).json({
        success: true,
        data: { ok: false, status: 0, latency_ms: Date.now() - t0, error: err?.message || "Connection failed", target: url },
        error: null,
        meta: {},
      });
    }
  }

  static async downloadN8nWorkflow(req: Request, res: Response): Promise<void> {
    if (!(await enforceOpsAccess(req, res, { requireFullAdmin: true }))) return;
    const rawName = path.basename(String(req.params.filename || ""));
    if (!rawName.endsWith(".json") || !/^[a-zA-Z0-9_.-]+$/.test(rawName)) {
      res.status(400).json({ success: false, data: null, error: "Invalid workflow filename", meta: {} });
      return;
    }
    const target = path.join(process.cwd(), "n8n", rawName);
    if (!fs.existsSync(target)) {
      res.status(404).json({ success: false, data: null, error: "Workflow file not found", meta: {} });
      return;
    }
    const jsonText = fs.readFileSync(target, "utf8");
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Content-Disposition", `attachment; filename="${rawName}"`);
    res.status(200).send(jsonText);
  }

  static async uploadMedia(req: Request, res: Response): Promise<void> {
    if (!(await enforceOpsAccess(req, res, { permission: ["ai_ops", "blogs"] }))) return;

    const input = String(req.body?.dataUrl || req.body?.url || req.body?.file || "").trim();
    const folder = String(req.body?.folder || "ifxtrades/cms").trim() || "ifxtrades/cms";
    if (!input) {
      res.status(400).json({ success: false, data: null, error: "Image dataUrl or URL is required.", meta: {} });
      return;
    }

    if (!isCloudinaryConfigured()) {
      res.status(503).json({
        success: false,
        data: null,
        error: "Cloudinary credentials are not configured on this server.",
        meta: {},
      });
      return;
    }

    try {
      const uploaded = await uploadMediaToCloudinary(input, folder);
      res.status(200).json({ success: true, data: uploaded, error: null, meta: {} });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Cloudinary upload failed", meta: {} });
    }
  }

  static async searchUnsplash(req: Request, res: Response): Promise<void> {
    if (!(await enforceOpsAccess(req, res, { permission: ["ai_ops", "blogs"] }))) return;

    const q = String(req.query.q || "financial markets trading").trim();
    const limit = Math.min(12, Math.max(1, Number.parseInt(String(req.query.limit || "8"), 10) || 8));
    try {
      const photos = await searchUnsplashPhotos(q, limit);
      res.status(200).json({ success: true, data: photos, error: null, meta: { count: photos.length } });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Unsplash search failed", meta: {} });
    }
  }

  static async listAdminBlogs(req: Request, res: Response): Promise<void> {
    if (!(await enforceOpsAccess(req, res, { permission: ["ai_ops", "blogs"] }))) return;

    try {
      const client = await ensureOpsTables();
      let tursoDrafts: Record<string, unknown>[] = [];
      if (client) {
        const resRows = await client.execute(
          `SELECT id, slug, title, category, cover_url, markdown_body, remotion_props_json, status, created_at FROM generated_blog_drafts ORDER BY created_at DESC LIMIT 60`
        );
        tursoDrafts = (resRows.rows || []).map((r: any) => {
          let meta: Record<string, unknown> = {};
          try {
            meta = JSON.parse(String(r.remotion_props_json || "{}"));
          } catch {
            meta = {};
          }
          return {
            id: String(r.id),
            slug: String(r.slug),
            title: String(r.title),
            category: String(r.category),
            image_url: String(r.cover_url),
            body: String(r.markdown_body),
            status: String(r.status || "draft"),
            symbol: typeof meta.symbol === "string" ? meta.symbol : "XAUUSD",
            key_insights: Array.isArray(meta.insights) ? meta.insights : [],
            created_at: String(r.created_at),
            origin: "cms_turso",
          };
        });
      }

      let dbPosts: Record<string, unknown>[] = [];
      try {
        const { data } = await supabaseAdmin
          .from("content_posts")
          .select("id, slug, title, category, image_url, body, content, status, metadata, created_at")
          .order("created_at", { ascending: false })
          .limit(40);
        if (Array.isArray(data)) {
          dbPosts = data.map((p: any) => ({
            id: String(p.id),
            slug: String(p.slug || p.id),
            title: String(p.title || ""),
            category: String(p.category || "Macro Research"),
            image_url: String(p.image_url || ""),
            body: String(p.body || p.content || ""),
            status: String(p.status || "published"),
            symbol: p.metadata?.symbol || "XAUUSD",
            key_insights: Array.isArray(p.metadata?.key_insights) ? p.metadata.key_insights : [],
            created_at: String(p.created_at || new Date().toISOString()),
            origin: "supabase",
          }));
        }
      } catch {
        // Non-fatal fallback
      }

      const mdxPosts = readServerMdxBlogs().map((m) => ({
        id: `mdx-${m.slug}`,
        slug: m.slug,
        title: m.title,
        category: m.category,
        image_url: m.image_url,
        body: m.body,
        status: "published",
        symbol: "XAUUSD",
        key_insights: m.key_insights || [],
        created_at: m.published_at,
        origin: "mdx_repo",
      }));

      const seen = new Set<string>();
      const merged = [...tursoDrafts, ...dbPosts, ...mdxPosts].filter((item) => {
        const slug = String(item.slug || "").toLowerCase();
        if (!slug || seen.has(slug)) return false;
        seen.add(slug);
        return true;
      });

      res.status(200).json({ success: true, data: merged, error: null, meta: { count: merged.length } });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Failed loading CMS blogs", meta: {} });
    }
  }

  static async saveAdminBlog(req: Request, res: Response): Promise<void> {
    if (!(await enforceOpsAccess(req, res, { permission: ["ai_ops", "blogs"] }))) return;

    const body = req.body || {};
    const title = sanitizeEditorialText(String(body.title || ""), 180);
    const markdown = sanitizeEditorialText(String(body.body || body.content || ""), 25000);
    const category = sanitizeEditorialText(String(body.category || "Macro Research"), 80) || "Macro Research";
    const symbol = String(body.symbol || "XAUUSD").toUpperCase().replace(/[^A-Z0-9]/g, "") || "XAUUSD";
    const status = body.status === "draft" ? "draft" : "published";

    if (!title || markdown.length < 40) {
      res.status(400).json({ success: false, data: null, error: "Title and full article content (min 40 chars) are required.", meta: {} });
      return;
    }

    if (containsForbiddenBranding(`${title}\n${markdown}`)) {
      res.status(400).json({ success: false, data: null, error: "Compliance gate rejected prohibited bot/location phrasing.", meta: {} });
      return;
    }

    try {
      const slugBase = String(body.slug || title).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 72);
      const slug = slugBase || `article-${Date.now()}`;
      let imageUrl = String(body.image_url || "").trim();
      if (!imageUrl) {
        const topicImg = await resolveTopicEditorialImage(category, title);
        imageUrl = topicImg.imageUrl;
      }
      const keyInsights: string[] = Array.isArray(body.key_insights)
        ? body.key_insights.map((s: unknown) => sanitizeEditorialText(String(s), 220)).filter(Boolean).slice(0, 6)
        : [];
      const id = typeof body.id === "string" && body.id.trim() && !body.id.startsWith("mdx-") ? body.id.trim() : `blog_${crypto.randomUUID().slice(0, 12)}`;
      const now = new Date().toISOString();

      let tursoSaved = false;
      const client = await ensureOpsTables();
      if (client) {
        await client.execute({
          sql: `INSERT INTO generated_blog_drafts (id, slug, title, category, cover_url, markdown_body, remotion_props_json, status, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET slug=excluded.slug, title=excluded.title, category=excluded.category, cover_url=excluded.cover_url, markdown_body=excluded.markdown_body, remotion_props_json=excluded.remotion_props_json, status=excluded.status`,
          args: [
            id,
            slug,
            title,
            category,
            imageUrl,
            markdown,
            JSON.stringify({ insights: keyInsights, symbol, author: body.author || "IFXTrades Research Desk" }),
            status,
            now,
          ],
        });
        tursoSaved = true;
      }

      let supabaseSynced = false;
      try {
        const { data: existing } = await supabaseAdmin.from("content_posts").select("id").eq("slug", slug).maybeSingle();
        const payload = {
          slug,
          title,
          content_type: "blog",
          category,
          image_url: imageUrl,
          body: markdown,
          content: markdown,
          status,
          published_at: status === "published" ? now : null,
          metadata: {
            symbol,
            key_insights: keyInsights,
            author_name: String(body.author || "IFXTrades Research Desk"),
            source: "crm_cms",
          },
        };
        const op = existing?.id
          ? await supabaseAdmin.from("content_posts").update(payload).eq("id", existing.id)
          : await supabaseAdmin.from("content_posts").insert([payload]);
        if (!op.error) supabaseSynced = true;
      } catch {
        // Resilient Turso storage handled above
      }

      if (!tursoSaved && !supabaseSynced) {
        res.status(503).json({
          success: false,
          data: null,
          error: "No persistent blog storage available (Turso & Supabase unavailable).",
          meta: {},
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: { id, slug, title, category, image_url: imageUrl, status, symbol, turso_saved: tursoSaved, supabase_synced: supabaseSynced },
        error: null,
        meta: {},
      });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Failed saving blog", meta: {} });
    }
  }

  static async deleteAdminBlog(req: Request, res: Response): Promise<void> {
    if (!(await enforceOpsAccess(req, res, { permission: ["ai_ops", "blogs"] }))) return;

    const idOrSlug = String(req.params.id || "").trim();
    if (!idOrSlug) {
      res.status(400).json({ success: false, data: null, error: "Blog id or slug required", meta: {} });
      return;
    }

    try {
      let tursoDeleted = false;
      const client = await ensureOpsTables();
      if (client) {
        await client.execute({ sql: `DELETE FROM generated_blog_drafts WHERE id = ? OR slug = ?`, args: [idOrSlug, idOrSlug] });
        tursoDeleted = true;
      }
      let supabaseDeleted = false;
      try {
        const op = await supabaseAdmin.from("content_posts").delete().or(`id.eq.${idOrSlug},slug.eq.${idOrSlug}`);
        if (!op.error) supabaseDeleted = true;
      } catch {
        // Non-fatal if Turso succeeded
      }
      if (!tursoDeleted && !supabaseDeleted) {
        res.status(503).json({ success: false, data: null, error: "No persistent blog storage available to delete article.", meta: {} });
        return;
      }
      res.status(200).json({ success: true, data: { deleted: true, id: idOrSlug }, error: null, meta: {} });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Failed deleting blog", meta: {} });
    }
  }

  static async run16DeskPipeline(req: Request, res: Response): Promise<void> {
    if (!(await enforceOpsAccess(req, res, { permission: "ai_ops" }))) return;

    try {
      const requestedBatch = Number.parseInt(String(req.body?.batch_size || "6"), 10);
      const batchSize = Math.min(10, Math.max(1, Number.isFinite(requestedBatch) ? requestedBatch : 6));
      const wireItems = await refreshFreeNewsWire(true);
      const seoResult = await generateAndPublishSeoNewsBatch(batchSize);

      res.status(200).json({
        success: true,
        data: {
          agents_executed: getEditorialAgentRoster().length,
          roster: getEditorialAgentRoster(),
          wire_refreshed_count: wireItems.length,
          seo_batch: seoResult,
        },
        error: null,
        meta: { pipeline: "16_agent_autonomous_newsroom" },
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        data: null,
        error: err?.message || "Failed executing 16-agent newsroom pipeline",
        meta: {},
      });
    }
  }

  static async manageTokenGovernor(req: Request, res: Response): Promise<void> {
    if (!(await enforceOpsAccess(req, res, { permission: "ai_ops" }))) return;
    try {
      const action = String(req.body?.action || "update_policy").trim().toLowerCase();
      if (action === "execute_governed_task") {
        const role = String(req.body?.agent_role || "coo_orchestrator") as GovernorAgentRole;
        const prompt = String(req.body?.task_prompt || "Summarize highest-priority macro catalysts & CRM bottlenecks in 3 bullet points.").trim();
        const wf = await runFreeAiWaterfall({
          systemPrompt: "You are a concise fintech COO operator. Maximum signal in fewest tokens.",
          userPrompt: prompt,
          agentRole: role,
        });
        res.status(200).json({
          success: true,
          data: {
            output: wf?.text || "Deterministic zero-token policy active — no external LLM call spent.",
            provider: wf?.provider || "deterministic_zero_token",
            latency_ms: wf?.latencyMs || 1,
            token_governor: getTokenGovernorReport(),
          },
          error: null,
          meta: {},
        });
        return;
      }

      const report = await updateTokenGovernorPolicy({
        dailyBudgetTokens: typeof req.body?.daily_budget_tokens === "number" ? req.body.daily_budget_tokens : undefined,
        zeroTokenFirst: typeof req.body?.zero_token_first === "boolean" ? req.body.zero_token_first : undefined,
        promptCompression: typeof req.body?.prompt_compression === "boolean" ? req.body.prompt_compression : undefined,
        roleCaps: req.body?.role_caps && typeof req.body.role_caps === "object" ? req.body.role_caps : undefined,
      });
      res.status(200).json({
        success: true,
        data: { token_governor: report },
        error: null,
        meta: {},
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        data: null,
        error: err?.message || "Token Governor update failed",
        meta: {},
      });
    }
  }
}
