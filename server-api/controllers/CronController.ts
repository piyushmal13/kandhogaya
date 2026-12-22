/**
 * IFXTrades — 24/7 Cloud Cron Orchestrator & Signed n8n Bridge Controller
 * Location: server-api/controllers/CronController.ts
 *
 * Orchestrates external cron triggers (GitHub Actions, cron-job.org, Vercel Cron),
 * verifies Turso cache readbacks via `recordCronRunHealth`, enforces Broadcast kill switches,
 * monitors 24h CRM SLA breaches, and provides a compliance-gated n8n pull/push bridge.
 */

import crypto from "node:crypto";
import type { Client, Row } from "@libsql/client";
import type { Request, Response } from "express";
import {
  crmLeadsOffload,
  ensureOffloadSchema,
  getOffloadClient,
  getOffloadDb,
} from "../../src/lib/db/client";
import { config, logger } from "../config";
import { runEscalation } from "../services/crmGrowthService";
import { refreshFreeNewsWire } from "../services/freeNewsWireService";
import { syncAndVerifyEconomicCalendar } from "../services/liveCalendarService";
import { summarizeLinkedInDelivery } from "../services/linkedinDeliveryDiagnostics";
import {
  containsForbiddenBranding,
  getRecentCronHealth,
  recordCronRunHealth,
  sanitizeEditorialText,
  type CronHealthRecord,
} from "../services/validationPipeline";
import { getOwnerEmail, verifyCrmEndpointAccess, type CrmModulePermission } from "../utils/crmAccess";
import { supabaseAdmin } from "../utils/supabase";
import { BroadcastController } from "./BroadcastController";
import { pingIndexNowUrls } from "./SeoController";
import {
  ensureDailyOriginalBlogPost,
  generateAndPublishSeoNewsBatch,
} from "../services/seoEditorialService";
import { pickHqCategoryPhoto } from "../../src/utils/hqEditorialPhotos";

export type N8nBridgeType = "blog" | "webinar" | "lead";

interface AuthenticatedUser {
  id?: string;
  email?: string;
  role?: string;
}

interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

const VALID_BRIDGE_TYPES: ReadonlyArray<N8nBridgeType> = [
  "blog",
  "webinar",
  "lead",
];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EXTRA_FORBIDDEN_REGEX =
  /\bequinix\b|ny4\s*\/?\s*ld4|non-broker\s+research\s+desk/i;
const SLA_HOURS = 24;

const ensuredBridgeClients = new WeakSet<Client>();

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "string" && err.trim()) return err;
  return fallback;
}

function readStr(obj: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string" && val.trim()) return val.trim();
  }
  return "";
}

function readOptStr(obj: Record<string, unknown>, ...keys: string[]): string | null {
  return readStr(obj, ...keys) || null;
}

function sendError(res: Response, status: number, error: string, data: unknown = null): void {
  res.status(status).json({ success: false, data, error, meta: {} });
}

async function requireCronAccess(
  req: Request,
  res: Response,
  permission: CrmModulePermission = "ai_ops"
): Promise<boolean> {
  if (await verifyCronOrCrmAdmin(req, permission)) return true;
  sendError(res, 401, "Unauthorized cron trigger");
  return false;
}

async function handleCronFailure(
  res: Response,
  jobName: string,
  startedAt: number,
  err: unknown
): Promise<void> {
  const errMsg = getErrorMessage(err, `${jobName} failed`);
  const health = await recordCronRunHealth({
    jobName,
    status: "FAIL",
    fetchedCount: 0,
    validatedCount: 0,
    rejectedCount: 0,
    verifiedReadback: false,
    durationMs: Date.now() - startedAt,
    details: { error: errMsg },
  });
  sendError(res, 503, errMsg, { health });
}

async function respondBridgePush(
  res: Response,
  startedAt: number,
  persistedTurso: boolean,
  persistedSupabase: boolean,
  details: Record<string, unknown>,
  payload: Record<string, unknown>
): Promise<void> {
  const health = await recordCronRunHealth({
    jobName: "n8n-push-bridge",
    status: persistedTurso || persistedSupabase ? "PASS" : "WARN",
    fetchedCount: 1,
    validatedCount: 1,
    rejectedCount: 0,
    verifiedReadback: persistedTurso,
    durationMs: Date.now() - startedAt,
    details,
  });
  res.status(201).json({
    success: true,
    data: {
      ...payload,
      persisted_turso: persistedTurso,
      persisted_supabase: persistedSupabase,
      health,
    },
    error: null,
    meta: {},
  });
}

function rowStr(row: Row, key: string): string | null {
  const val = row[key];
  if (typeof val === "string") return val;
  if (typeof val === "number" || typeof val === "bigint") return String(val);
  return null;
}

function rowNum(row: Row, key: string, fallback = 0): number {
  const val = row[key];
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "bigint") return Number(val);
  if (typeof val === "string" && val.trim()) {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function hasComplianceViolation(text: string): boolean {
  if (!text) return false;
  return containsForbiddenBranding(text) || EXTRA_FORBIDDEN_REGEX.test(text);
}

function sanitizeMultilineContent(raw: string, maxLen = 15000): string {
  const cleaned = raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, "$1")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return cleaned.length > maxLen ? cleaned.slice(0, maxLen).trim() : cleaned;
}

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
  return base || `item-${Date.now()}`;
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}

function timingSafeHexMatch(expectedHex: string, providedRaw: string): boolean {
  const normalizedProvided = providedRaw.trim().replace(/^sha256=/i, "");
  if (
    expectedHex.length !== normalizedProvided.length ||
    !/^[0-9a-f]+$/i.test(normalizedProvided)
  ) {
    return false;
  }
  const expectedBuf = Buffer.from(expectedHex.toLowerCase(), "utf8");
  const providedBuf = Buffer.from(normalizedProvided.toLowerCase(), "utf8");
  return (
    expectedBuf.length === providedBuf.length &&
    crypto.timingSafeEqual(expectedBuf, providedBuf)
  );
}

/**
 * Verifies cron or admin authorization via:
 * - `Authorization: Bearer ${CRON_SECRET}`
 * - `?secret=${CRON_SECRET}`
 * - `x-admin-key === ADMIN_SECRET_KEY`
 * Allows local dev bypass ONLY when `NODE_ENV !== 'production'` AND neither secret is set.
 */
export function isCronOrAdminAuthorized(req: Request): boolean {
  const cronSecret = (process.env.CRON_SECRET || "").trim();
  const adminSecret = (process.env.ADMIN_SECRET_KEY || "").trim();
  const hasAnySecret = cronSecret.length > 0 || adminSecret.length > 0;

  if (!hasAnySecret) {
    return process.env.NODE_ENV !== "production";
  }

  const authHeader =
    typeof req.headers.authorization === "string"
      ? req.headers.authorization.trim()
      : "";
  const querySecret =
    typeof req.query.secret === "string" ? req.query.secret.trim() : "";
  const adminHeader =
    typeof req.headers["x-admin-key"] === "string"
      ? req.headers["x-admin-key"].trim()
      : "";

  if (
    cronSecret.length > 0 &&
    (authHeader === `Bearer ${cronSecret}` || querySecret === cronSecret)
  ) {
    return true;
  }

  if (adminSecret.length > 0 && adminHeader === adminSecret) {
    return true;
  }

  return false;
}

async function verifyCronOrCrmAdmin(
  req: Request,
  permission: CrmModulePermission = "ai_ops"
): Promise<boolean> {
  if (isCronOrAdminAuthorized(req)) return true;
  const verdict = await verifyCrmEndpointAccess(req, { permission }).catch(() => ({ ok: false }));
  return verdict.ok;
}

function isAdminAuthorizedForStatus(req: Request): boolean {
  if (isCronOrAdminAuthorized(req)) return true;
  const crmPrincipal = (req as { crmPrincipal?: { authorized?: boolean; isOwner?: boolean; role?: string; permissions?: string[] } }).crmPrincipal;
  if (crmPrincipal?.authorized) {
    return Boolean(
      crmPrincipal.isOwner ||
      crmPrincipal.role === "OWNER" ||
      crmPrincipal.role === "ADMIN" ||
      crmPrincipal.permissions?.includes("all") ||
      crmPrincipal.permissions?.includes("ai_ops")
    );
  }
  const user = (req as AuthenticatedRequest).user;
  return Boolean(
    user &&
      typeof user.role === "string" &&
      user.role === "admin"
  );
}

function isN8nBridgeAuthorized(req: Request): boolean {
  if (isCronOrAdminAuthorized(req)) return true;

  const bridgeSecret = (process.env.N8N_BRIDGE_SECRET || "").trim();
  const signature =
    typeof req.headers["x-n8n-signature"] === "string"
      ? req.headers["x-n8n-signature"].trim()
      : "";

  if (!bridgeSecret || !signature) {
    return false;
  }

  const canonical =
    req.method === "GET"
      ? String(req.query.type || "")
      : JSON.stringify(asRecord(req.body));
  const expected = crypto
    .createHmac("sha256", bridgeSecret)
    .update(canonical)
    .digest("hex");

  return timingSafeHexMatch(expected, signature);
}

async function ensureBridgeTursoTables(): Promise<Client | null> {
  await ensureOffloadSchema();
  const client = getOffloadClient();
  if (!client) return null;

  if (ensuredBridgeClients.has(client)) {
    return client;
  }

  try {
    await client.batch(
      [
        `CREATE TABLE IF NOT EXISTS generated_blog_drafts (
          id TEXT PRIMARY KEY,
          slug TEXT NOT NULL,
          title TEXT NOT NULL,
          category TEXT NOT NULL,
          cover_url TEXT NOT NULL,
          markdown_body TEXT NOT NULL,
          remotion_props_json TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'draft',
          created_at TEXT NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS cms_webinars (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          slug TEXT NOT NULL UNIQUE,
          summary TEXT NOT NULL,
          about_content TEXT NOT NULL,
          cadence TEXT NOT NULL DEFAULT 'weekend',
          scheduled_at TEXT NOT NULL,
          duration_mins INTEGER NOT NULL DEFAULT 60,
          status TEXT NOT NULL DEFAULT 'upcoming',
          speaker_name TEXT NOT NULL,
          speaker_role TEXT NOT NULL,
          speaker_photo_url TEXT,
          cover_image_url TEXT,
          banner_image_url TEXT,
          sponsor_brand_name TEXT NOT NULL,
          sponsor_logos_json TEXT NOT NULL DEFAULT '[]',
          stream_url TEXT,
          recording_url TEXT,
          max_attendees INTEGER NOT NULL DEFAULT 250,
          registration_count INTEGER NOT NULL DEFAULT 0,
          is_published INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`,
      ],
      "write"
    );
    ensuredBridgeClients.add(client);
    return client;
  } catch (err: unknown) {
    logger.warn(
      { err: getErrorMessage(err, "bridge schema error") },
      "Turso n8n bridge schema check failed"
    );
    return null;
  }
}

async function checkBroadcastKillSwitch(): Promise<{
  active: boolean;
  reason: string | null;
}> {
  if (
    process.env.BROADCAST_KILL_SWITCH === "true" ||
    process.env.IFX_GLOBAL_KILL_SWITCH === "true"
  ) {
    return {
      active: true,
      reason: "Environment kill switch (BROADCAST_KILL_SWITCH / IFX_GLOBAL_KILL_SWITCH) is active.",
    };
  }

  // When live auto-dispatch is requested, also enforce the DB control-plane kill switch.
  if (process.env.BROADCAST_AUTO_LIVE === "true") {
    try {
      const { data, error } = await supabaseAdmin
        .from("ifx_distribution_control_state")
        .select("global_kill_switch, frozen")
        .eq("id", 1)
        .maybeSingle();

      if (!error && data) {
        const rec = asRecord(data);
        if (rec.global_kill_switch === true || rec.frozen === true) {
          return {
            active: true,
            reason:
              "Control-plane global kill switch is armed in ifx_distribution_control_state.",
          };
        }
      }
    } catch {
      // Non-blocking: table absent in light deployments
    }
  }

  return { active: false, reason: null };
}

function summarizeLatestByJob(
  records: CronHealthRecord[]
): Record<string, CronHealthRecord> {
  const map: Record<string, CronHealthRecord> = {};
  for (const record of records) {
    if (!map[record.jobName]) {
      map[record.jobName] = record;
    }
  }
  return map;
}

export class CronController {
  /**
   * GET /api/cron/sync-news-media
   * Refreshes RSS wire, validates compliance + non-zero count, and records health telemetry.
   */
  static async syncNewsMedia(req: Request, res: Response): Promise<void> {
    if (!(await requireCronAccess(req, res, "ai_ops"))) return;

    const startedAt = Date.now();
    try {
      const rawItems = await refreshFreeNewsWire(true);
      const validatedHeadlines: string[] = [];
      let rejectedCount = 0;

      for (const item of rawItems) {
        const headline = sanitizeEditorialText(item.headline, 240);
        const summary = sanitizeEditorialText(item.summary, 400);
        const combined = `${headline} ${summary}`;
        if (
          !headline ||
          !item.source_url.startsWith("http") ||
          hasComplianceViolation(combined)
        ) {
          rejectedCount += 1;
          continue;
        }
        validatedHeadlines.push(headline);
      }

      let verifiedReadback = false;
      const client = getOffloadClient();
      if (client) {
        try {
          const rb = await client.execute({
            sql: `SELECT cache_key, updated_at FROM market_pulse_cache WHERE cache_key = 'live_rss_wire' LIMIT 1`,
            args: [],
          });
          verifiedReadback = rb.rows.length > 0;
        } catch {
          verifiedReadback = false;
        }
      }

      const fetchedCount = rawItems.length;
      const validatedCount = validatedHeadlines.length;
      const status: CronHealthRecord["status"] =
        validatedCount > 0 ? "PASS" : "FAIL";
      const durationMs = Date.now() - startedAt;

      if (validatedCount > 0) {
        const indexUrls = rawItems
          .slice(0, 15)
          .map((it) => `https://www.ifxtrades.com/intelligence/${encodeURIComponent(it.id)}`);
        void pingIndexNowUrls(["https://www.ifxtrades.com/intelligence", ...indexUrls]);
      }

      const health = await recordCronRunHealth({
        jobName: "sync-news-media",
        status,
        fetchedCount,
        validatedCount,
        rejectedCount,
        verifiedReadback,
        durationMs,
        details: {
          nonZeroValidated: validatedCount > 0,
          sampleHeadlines: validatedHeadlines.slice(0, 3),
        },
      });

      res.status(200).json({
        success: true,
        data: {
          job: "sync-news-media",
          fetched_count: fetchedCount,
          validated_count: validatedCount,
          rejected_count: rejectedCount,
          verified_non_zero: validatedCount > 0,
          verified_readback: verifiedReadback,
          sample_headlines: validatedHeadlines.slice(0, 3),
          health,
        },
        error: null,
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err: unknown) {
      await handleCronFailure(res, "sync-news-media", startedAt, err);
    }
  }

  /**
   * GET /api/cron/sync-calendar
   * Syncs and verifies current-week economic calendar with Turso readback telemetry.
   */
  static async syncCalendar(req: Request, res: Response): Promise<void> {
    if (!(await requireCronAccess(req, res, "ai_ops"))) return;

    const startedAt = Date.now();
    try {
      const syncResult = await syncAndVerifyEconomicCalendar();
      const durationMs = Date.now() - startedAt;

      const status: CronHealthRecord["status"] =
        syncResult.count > 0 && syncResult.verifiedReadback
          ? "PASS"
          : syncResult.count > 0
          ? "WARN"
          : "FAIL";

      const health = await recordCronRunHealth({
        jobName: "sync-calendar",
        status,
        fetchedCount: syncResult.count,
        validatedCount: syncResult.count,
        rejectedCount: 0,
        verifiedReadback: syncResult.verifiedReadback,
        durationMs,
        details: {
          sources: syncResult.sources,
        },
      });

      res.status(200).json({
        success: true,
        data: {
          job: "sync-calendar",
          count: syncResult.count,
          readback_count: syncResult.verifiedReadback ? syncResult.count : 0,
          verified_readback: syncResult.verifiedReadback,
          sources: syncResult.sources,
          health,
        },
        error: null,
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err: unknown) {
      await handleCronFailure(res, "sync-calendar", startedAt, err);
    }
  }

  /**
   * GET /api/cron/live-broadcaster
   * Enforces global kill switch, delegates to BroadcastController.cronAutoBroadcast,
   * and persists health telemetry safely.
   */
  static async liveBroadcaster(req: Request, res: Response): Promise<void> {
    if (!(await requireCronAccess(req, res, "broadcast"))) return;

    const startedAt = Date.now();
    try {
      const killSwitch = await checkBroadcastKillSwitch();
      if (killSwitch.active) {
        const health = await recordCronRunHealth({
          jobName: "live-broadcaster",
          status: "WARN",
          fetchedCount: 0,
          validatedCount: 0,
          rejectedCount: 0,
          verifiedReadback: true,
          durationMs: Date.now() - startedAt,
          details: {
            mode: "BLOCKED_BY_KILL_SWITCH",
            reason: killSwitch.reason,
            linkedin_delivery: summarizeLinkedInDelivery({ mode: "BLOCKED_BY_KILL_SWITCH" }),
          },
        });

        res.status(200).json({
          success: true,
          data: {
            job: "live-broadcaster",
            mode: "BLOCKED_BY_KILL_SWITCH",
            kill_switch_active: true,
            reason: killSwitch.reason,
            health,
          },
          error: null,
          meta: {},
        });
        return;
      }

      const cronSecret = (process.env.CRON_SECRET || "").trim();
      const forwardReq = cronSecret
        ? ({
            ...req,
            headers: {
              ...req.headers,
              authorization: `Bearer ${cronSecret}`,
            },
            query: req.query,
          } as unknown as Request)
        : req;

      let capturedStatus = 200;
      let capturedBody: Record<string, unknown> = {};

      const captureRes = {
        status(code: number) {
          capturedStatus = code;
          return captureRes;
        },
        json(payload: unknown) {
          capturedBody = asRecord(payload);
          return captureRes;
        },
      } as unknown as Response;

      await BroadcastController.cronAutoBroadcast(forwardReq, captureRes);

      const dataRecord = asRecord(capturedBody.data);
      const mode = readStr(dataRecord, "mode") || "UNKNOWN";
      const ok = capturedStatus < 400 && capturedBody.success !== false;
      const linkedinDelivery = summarizeLinkedInDelivery(dataRecord);

      const health = await recordCronRunHealth({
        jobName: "live-broadcaster",
        status: !ok ? "FAIL" : linkedinDelivery.attention_required ? "WARN" : "PASS",
        fetchedCount: 1,
        validatedCount: ok ? 1 : 0,
        rejectedCount: ok ? 0 : 1,
        verifiedReadback: true,
        durationMs: Date.now() - startedAt,
        details: {
          mode,
          httpStatus: capturedStatus,
          linkedin_delivery: linkedinDelivery,
        },
      });

      res.status(capturedStatus).json({
        ...capturedBody,
        meta: {
          ...asRecord(capturedBody.meta),
          health,
        },
      });
    } catch (err: unknown) {
      await handleCronFailure(res, "live-broadcaster", startedAt, err);
    }
  }

  /**
   * GET /api/cron/crm-sla-digest
   * Scans Turso `crm_leads` for overdue leads (>24h in stage 'NEW') and logs SLA telemetry.
   */
  static async crmSlaDigest(req: Request, res: Response): Promise<void> {
    if (!(await requireCronAccess(req, res, "leads"))) return;

    const startedAt = Date.now();
    try {
      let client: ReturnType<typeof getOffloadClient> = null;
      let tursoAvailable = false;
      try {
        await ensureOffloadSchema();
        client = getOffloadClient();
      } catch (tursoErr: unknown) {
        logger.warn({ err: getErrorMessage(tursoErr, "Turso schema error") }, "crmSlaDigest Turso init warning");
      }
      const nowMs = Date.now();
      const cutoffIso = new Date(nowMs - SLA_HOURS * 3600 * 1000).toISOString();

      let totalNewCount = 0;
      const overdueLeads: Array<{
        id: string;
        full_name: string;
        email: string;
        lead_type: string;
        segment: string;
        intent_score: number;
        created_at: string;
        hours_overdue: number;
      }> = [];

      if (client) {
        try {
          const [countRes, overdueRes] = await Promise.all([
            client.execute({
              sql: `SELECT COUNT(*) AS cnt FROM crm_leads WHERE UPPER(stage) = 'NEW'`,
              args: [],
            }),
            client.execute({
              sql: `SELECT id, full_name, email, lead_type, segment, intent_score, created_at
                    FROM crm_leads
                    WHERE UPPER(stage) = 'NEW' AND created_at < ?
                    ORDER BY created_at ASC
                    LIMIT 100`,
              args: [cutoffIso],
            }),
          ]);
          tursoAvailable = true;

          if (countRes.rows.length > 0) {
            totalNewCount = rowNum(countRes.rows[0], "cnt", 0);
          }

          for (const row of overdueRes.rows) {
            const id = rowStr(row, "id");
            const createdAt = rowStr(row, "created_at");
            if (!id || !createdAt) continue;

            const createdMs = Date.parse(createdAt);
            const ageHours = Number.isNaN(createdMs)
              ? SLA_HOURS
              : Math.max(0, Math.round((nowMs - createdMs) / 3600000));

            overdueLeads.push({
              id,
              full_name: rowStr(row, "full_name") || "Lead Contact",
              email: rowStr(row, "email") || "",
              lead_type: rowStr(row, "lead_type") || "external",
              segment: rowStr(row, "segment") || "trader",
              intent_score: rowNum(row, "intent_score", 10),
              created_at: createdAt,
              hours_overdue: Math.max(0, ageHours - SLA_HOURS),
            });
          }
        } catch (queryErr: unknown) {
          logger.warn({ err: getErrorMessage(queryErr, "Turso query error") }, "crmSlaDigest Turso query warning");
        }
      }

      const oldestLead = overdueLeads.length > 0 ? overdueLeads[0] : null;
      const overdueCount = overdueLeads.length;

      const health = await recordCronRunHealth({
        jobName: "crm-sla-digest",
        status: !tursoAvailable || overdueCount > 0 ? "WARN" : "PASS",
        fetchedCount: totalNewCount,
        validatedCount: overdueCount,
        rejectedCount: 0,
        verifiedReadback: tursoAvailable,
        durationMs: Date.now() - startedAt,
        details: {
          slaHours: SLA_HOURS,
          totalNewLeads: totalNewCount,
          overdueCount,
          tursoAvailable,
          oldestLeadId: oldestLead?.id || null,
          oldestLeadCreatedAt: oldestLead?.created_at || null,
        },
      });

      res.status(200).json({
        success: true,
        data: {
          job: "crm-sla-digest",
          sla_hours: SLA_HOURS,
          total_new_leads: totalNewCount,
          overdue_count: overdueCount,
          oldest_lead: oldestLead,
          overdue_leads: overdueLeads.slice(0, 25),
          turso_connected: tursoAvailable,
          health,
        },
        error: null,
        meta: { cutoff_iso: cutoffIso },
      });
    } catch (err: unknown) {
      await handleCronFailure(res, "crm-sla-digest", startedAt, err);
    }
  }

  /**
   * GET /api/cron/crm-escalation
   * Applies the unified CRM SLA policy without a human in the loop: breached
   * follow-ups are escalated and untouched hot intake gets a task. Idempotent,
   * so repeated runs never double-escalate or open a duplicate task.
   */
  static async crmEscalation(req: Request, res: Response): Promise<void> {
    if (!(await requireCronAccess(req, res, "leads"))) return;

    const startedAt = Date.now();
    try {
      const readInt = (value: unknown): number | undefined => {
        const parsed = Number.parseInt(String(value ?? ""), 10);
        return Number.isFinite(parsed) ? parsed : undefined;
      };

      const result = await runEscalation(
        {
          userId: null,
          email: getOwnerEmail(),
          role: "SYSTEM",
          type: "system",
        },
        {
          hotIntakeMinutes: readInt(req.query.hot_intake_minutes),
          maxTasks: readInt(req.query.max_tasks),
        }
      );

      // 90-day telemetry retention cleanup (non-blocking)
      try {
        const { pruneExpiredTelemetryEvents } = await import("./TelemetryController");
        await pruneExpiredTelemetryEvents(90);
      } catch {
        // non-fatal
      }

      const actions =
        result.tasks_escalated +
        result.intake_tasks_created +
        result.deal_breaches_recorded;
      const status: CronHealthRecord["status"] =
        result.notes.length > 0 && actions === 0 ? "WARN" : "PASS";

      const health = await recordCronRunHealth({
        jobName: "crm-escalation",
        status,
        fetchedCount: actions,
        validatedCount: result.tasks_escalated + result.intake_tasks_created,
        rejectedCount: result.skipped_duplicates,
        verifiedReadback: true,
        durationMs: Date.now() - startedAt,
        details: {
          tasksEscalated: result.tasks_escalated,
          intakeTasksCreated: result.intake_tasks_created,
          dealBreachesRecorded: result.deal_breaches_recorded,
          untouchedEvents: result.untouched_events,
          skippedDuplicates: result.skipped_duplicates,
          notes: result.notes.slice(0, 5),
        },
      });

      res.status(200).json({
        success: true,
        data: { job: "crm-escalation", ...result, health },
        error: null,
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err: unknown) {
      await handleCronFailure(res, "crm-escalation", startedAt, err);
    }
  }

  /**
   * GET|POST /api/cron/generate-seo-news
   * Runs the 24/7 autonomous News SEO Writer and guarantees today's original daily blog edition
   * across Turso (`seo_news_articles`, `generated_blog_drafts`) and Supabase (`content_posts`).
   */
  static async generateSeoNewsBriefs(req: Request, res: Response): Promise<void> {
    if (!(await requireCronAccess(req, res, "ai_ops"))) return;

    const startedAt = Date.now();
    try {
      const requestedMax = Number(req.query.max || req.body?.max || 3);
      const maxArticles = Number.isFinite(requestedMax) ? Math.min(5, Math.max(1, requestedMax)) : 3;
      const result = await generateAndPublishSeoNewsBatch(maxArticles);
      const dailyBlog = await ensureDailyOriginalBlogPost().catch(() => null);
      const hasPublished = result.published > 0 || Boolean(dailyBlog);
      const dailySummary = dailyBlog
        ? {
            id: dailyBlog.id,
            slug: dailyBlog.slug,
            title: dailyBlog.title,
            word_count: dailyBlog.word_count,
            url: `https://www.ifxtrades.com/blog/${encodeURIComponent(dailyBlog.slug)}`,
          }
        : null;

      const health = await recordCronRunHealth({
        jobName: "generate-seo-news",
        status: hasPublished ? "PASS" : "WARN",
        fetchedCount: result.created,
        validatedCount: result.published + (dailyBlog ? 1 : 0),
        rejectedCount: result.drafts,
        verifiedReadback: hasPublished,
        durationMs: Date.now() - startedAt,
        details: { ...result, daily_blog: dailySummary },
      });

      res.status(200).json({
        success: true,
        data: { job: "generate-seo-news", ...result, daily_blog: dailySummary, health },
        error: null,
        meta: { maxArticles },
      });
    } catch (err: unknown) {
      await handleCronFailure(res, "generate-seo-news", startedAt, err);
    }
  }

  /**
   * GET /api/cron/health-status
   * Admin-protected cron dashboard endpoint returning recent cron logs and automation setup URLs.
   */
  static async getHealthStatus(req: Request, res: Response): Promise<void> {
    if (!(isAdminAuthorizedForStatus(req) || (await verifyCronOrCrmAdmin(req, "ai_ops")))) {
      res.status(401).json({
        success: false,
        data: null,
        error: "Unauthorized",
        meta: {},
      });
      return;
    }

    try {
      const logs = await getRecentCronHealth(30);
      const latestByJob = summarizeLatestByJob(logs);
      const baseUrl = config.appUrl.replace(/\/+$/, "");

      res.status(200).json({
        success: true,
        data: {
          logs,
          latest_by_job: latestByJob,
          setup_urls: {
            github_actions: {
              auth_header: "Authorization: Bearer ${{ secrets.CRON_SECRET }}",
              endpoints: [
                {
                  job: "sync-news-media",
                  schedule: "0 */2 * * *",
                  url: `${baseUrl}/api/cron/sync-news-media`,
                },
                {
                  job: "sync-calendar",
                  schedule: "15 */4 * * *",
                  url: `${baseUrl}/api/cron/sync-calendar`,
                },
                {
                  job: "live-broadcaster",
                  schedule: "0 7,13 * * 1-5",
                  url: `${baseUrl}/api/cron/live-broadcaster`,
                },
                {
                  job: "crm-sla-digest",
                  schedule: "30 */6 * * *",
                  url: `${baseUrl}/api/cron/crm-sla-digest`,
                },
              ],
            },
            cron_job_org: {
              auth_example: `${baseUrl}/api/cron/sync-news-media?secret=<CRON_SECRET>`,
              endpoints: [
                `${baseUrl}/api/cron/sync-news-media`,
                `${baseUrl}/api/cron/sync-calendar`,
                `${baseUrl}/api/cron/live-broadcaster`,
                `${baseUrl}/api/cron/crm-sla-digest`,
              ],
            },
            n8n_bridge: {
              pull_url: `${baseUrl}/api/n8n/bridge?type=blog|webinar|lead`,
              push_url: `${baseUrl}/api/n8n/bridge`,
              auth_headers: ["x-admin-key", "Authorization: Bearer <CRON_SECRET>", "x-n8n-signature"],
            },
          },
        },
        error: null,
        meta: { count: logs.length },
      });
    } catch (err: unknown) {
      res.status(503).json({
        success: false,
        data: null,
        error: getErrorMessage(err, "Failed retrieving cron health status"),
        meta: {},
      });
    }
  }

  /**
   * GET /api/n8n/bridge?type=blog|webinar|lead
   * Signed pull endpoint for local Docker n8n workflows.
   */
  static async n8nPullBridge(req: Request, res: Response): Promise<void> {
    if (!(isN8nBridgeAuthorized(req) || (await verifyCronOrCrmAdmin(req, "ai_ops")))) {
      res.status(401).json({
        success: false,
        data: null,
        error: "Unauthorized n8n bridge access",
        meta: {},
      });
      return;
    }

    try {
      const rawType =
        typeof req.query.type === "string" ? req.query.type.trim().toLowerCase() : "";
      if (!(VALID_BRIDGE_TYPES as ReadonlyArray<string>).includes(rawType)) {
        res.status(400).json({
          success: false,
          data: null,
          error: "Query parameter type must be one of: blog, webinar, lead",
          meta: {},
        });
        return;
      }
      const bridgeType = rawType as N8nBridgeType;
      const client = await ensureBridgeTursoTables().catch(() => null);
      const items: Array<Record<string, unknown>> = [];

      if (bridgeType === "blog") {
        if (client) {
          try {
            const rowsRes = await client.execute(
              `SELECT id, slug, title, category, cover_url, markdown_body, status, created_at
               FROM generated_blog_drafts ORDER BY created_at DESC LIMIT 30`
            );
            for (const row of rowsRes.rows) {
              const title = sanitizeEditorialText(rowStr(row, "title") || "", 200);
              const body = sanitizeMultilineContent(rowStr(row, "markdown_body") || "", 8000);
              if (!title || hasComplianceViolation(`${title} ${body}`)) continue;
              items.push({
                id: rowStr(row, "id"),
                slug: rowStr(row, "slug"),
                title,
                category: sanitizeEditorialText(rowStr(row, "category") || "Macro", 80),
                cover_url: rowStr(row, "cover_url"),
                markdown: body,
                status: rowStr(row, "status") || "draft",
                created_at: rowStr(row, "created_at"),
                source: "turso",
              });
            }
          } catch (tursoErr: unknown) {
            logger.warn({ err: getErrorMessage(tursoErr, "Turso blog read error") }, "n8nPullBridge blog Turso fallback");
          }
        }

        if (items.length === 0) {
          try {
            const { data } = await supabaseAdmin
              .from("content_posts")
              .select("id, slug, title, category, image_url, body, status, created_at")
              .order("created_at", { ascending: false })
              .limit(20);
            if (Array.isArray(data)) {
              for (const raw of data) {
                const rec = asRecord(raw);
                const title = sanitizeEditorialText(readStr(rec, "title"), 200);
                const body = sanitizeMultilineContent(readStr(rec, "body"), 8000);
                if (!title || hasComplianceViolation(`${title} ${body}`)) continue;
                items.push({
                  id: readStr(rec, "id"),
                  slug: readStr(rec, "slug"),
                  title,
                  category: sanitizeEditorialText(readStr(rec, "category") || "Macro", 80),
                  cover_url: readOptStr(rec, "image_url"),
                  markdown: body,
                  status: readStr(rec, "status") || "draft",
                  created_at: readOptStr(rec, "created_at"),
                  source: "supabase",
                });
              }
            }
          } catch {
            // Non-blocking
          }
        }
      } else if (bridgeType === "webinar") {
        if (client) {
          try {
            const rowsRes = await client.execute(
              `SELECT id, slug, title, summary, cadence, scheduled_at, status, speaker_name, sponsor_brand_name, is_published
               FROM cms_webinars ORDER BY scheduled_at ASC LIMIT 30`
            );
            for (const row of rowsRes.rows) {
              const title = sanitizeEditorialText(rowStr(row, "title") || "", 200);
              const summary = sanitizeEditorialText(rowStr(row, "summary") || "", 600);
              if (!title || hasComplianceViolation(`${title} ${summary}`)) continue;
              items.push({
                id: rowStr(row, "id"),
                slug: rowStr(row, "slug"),
                title,
                summary,
                cadence: rowStr(row, "cadence") || "weekend",
                scheduled_at: rowStr(row, "scheduled_at"),
                status: rowStr(row, "status") || "upcoming",
                speaker_name: sanitizeEditorialText(
                  rowStr(row, "speaker_name") || "Lead Macro Strategist",
                  100
                ),
                sponsor_brand_name: sanitizeEditorialText(
                  rowStr(row, "sponsor_brand_name") || "Vetted Partner Desk",
                  120
                ),
                is_published: rowNum(row, "is_published", 1) === 1,
                source: "turso",
              });
            }
          } catch (tursoErr: unknown) {
            logger.warn({ err: getErrorMessage(tursoErr, "Turso webinar read error") }, "n8nPullBridge webinar Turso warning");
          }
        }
      } else if (bridgeType === "lead") {
        if (client) {
          try {
            const cutoffMs = Date.now() - SLA_HOURS * 3600 * 1000;
            const rowsRes = await client.execute(
              `SELECT id, full_name, email, contact_handle, lead_type, segment, stage, intent_score, source_channel, campaign_slug, sponsor_slug, created_at
               FROM crm_leads ORDER BY created_at DESC LIMIT 50`
            );
            for (const row of rowsRes.rows) {
              const fullName = sanitizeEditorialText(rowStr(row, "full_name") || "", 120);
              const email = (rowStr(row, "email") || "").trim().toLowerCase();
              if (!email) continue;
              const createdAt = rowStr(row, "created_at") || new Date().toISOString();
              const stage = (rowStr(row, "stage") || "NEW").toUpperCase();
              const createdMs = Date.parse(createdAt);
              const overdue24h =
                stage === "NEW" && !Number.isNaN(createdMs) && createdMs < cutoffMs;

              items.push({
                id: rowStr(row, "id"),
                full_name: fullName || "Lead Contact",
                email,
                contact_handle: rowStr(row, "contact_handle"),
                lead_type: rowStr(row, "lead_type") || "external",
                segment: rowStr(row, "segment") || "trader",
                stage,
                intent_score: rowNum(row, "intent_score", 10),
                source_channel: rowStr(row, "source_channel") || "direct",
                campaign_slug: rowStr(row, "campaign_slug"),
                sponsor_slug: rowStr(row, "sponsor_slug"),
                overdue_24h: overdue24h,
                created_at: createdAt,
                source: "turso",
              });
            }
          } catch (tursoErr: unknown) {
            logger.warn({ err: getErrorMessage(tursoErr, "Turso lead read error") }, "n8nPullBridge lead Turso warning");
          }
        }
      }

      res.status(200).json({
        success: true,
        data: {
          type: bridgeType,
          items,
          count: items.length,
        },
        error: null,
        meta: { pulled_at: new Date().toISOString() },
      });
    } catch (err: unknown) {
      res.status(503).json({
        success: false,
        data: null,
        error: getErrorMessage(err, "n8n bridge pull failed"),
        meta: {},
      });
    }
  }

  /**
   * POST /api/n8n/bridge
   * Signed push endpoint for local Docker n8n workflows (`type=blog|webinar|lead`),
   * validated strictly with `sanitizeEditorialText` + `containsForbiddenBranding`.
   */
  static async n8nPushBridge(req: Request, res: Response): Promise<void> {
    if (!(isN8nBridgeAuthorized(req) || (await verifyCronOrCrmAdmin(req, "ai_ops")))) {
      res.status(401).json({
        success: false,
        data: null,
        error: "Unauthorized n8n bridge access",
        meta: {},
      });
      return;
    }

    const startedAt = Date.now();
    try {
      const body = asRecord(req.body);
      const rawType = (
        readStr(body, "type") ||
        (typeof req.query.type === "string" ? req.query.type.trim() : "")
      ).toLowerCase();

      if (!(VALID_BRIDGE_TYPES as ReadonlyArray<string>).includes(rawType)) {
        res.status(400).json({
          success: false,
          data: null,
          error: "type must be one of: blog, webinar, lead",
          meta: {},
        });
        return;
      }

      const bridgeType = rawType as N8nBridgeType;
      const client = await ensureBridgeTursoTables().catch(() => null);
      const nowIso = new Date().toISOString();

      if (bridgeType === "blog") {
        const rawTitle = readStr(body, "title");
        const rawMarkdown = readStr(body, "markdown", "body", "content");
        const title = sanitizeEditorialText(rawTitle, 200);
        const markdown = sanitizeMultilineContent(rawMarkdown, 15000);
        const category = sanitizeEditorialText(
          readStr(body, "category") || "Macro Research",
          80
        );
        const coverUrl =
          readOptStr(body, "cover_url", "coverUrl") ||
          pickHqCategoryPhoto(category, title, undefined, 1400, "webp");
        const status = readStr(body, "status") === "published" ? "published" : "draft";

        if (!title || markdown.length < 20) {
          res.status(400).json({
            success: false,
            data: null,
            error: "blog requires title and at least 20 characters of markdown/body content",
            meta: {},
          });
          return;
        }

        if (
          hasComplianceViolation(`${rawTitle} ${rawMarkdown} ${title} ${markdown}`)
        ) {
          res.status(400).json({
            success: false,
            data: null,
            error:
              "Compliance Gate rejected n8n blog payload: forbidden branding or datacenter claim detected.",
            meta: {},
          });
          return;
        }

        const slug = slugify(readOptStr(body, "slug") || title);
        const id = readOptStr(body, "id") || `drf_${crypto.randomUUID().slice(0, 12)}`;
        let persistedTurso = false;

        if (client) {
          try {
            await client.execute({
              sql: `INSERT INTO generated_blog_drafts (
                      id, slug, title, category, cover_url, markdown_body, remotion_props_json, status, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(id) DO UPDATE SET
                      slug = excluded.slug,
                      title = excluded.title,
                      category = excluded.category,
                      cover_url = excluded.cover_url,
                      markdown_body = excluded.markdown_body,
                      status = excluded.status`,
              args: [
                id,
                slug,
                title,
                category,
                coverUrl,
                markdown,
                JSON.stringify({ category, title, source: "n8n_bridge" }),
                status,
                nowIso,
              ],
            });
            persistedTurso = true;
          } catch (tursoErr: unknown) {
            logger.warn({ err: getErrorMessage(tursoErr, "Turso blog write failed") }, "n8nPushBridge blog Turso fallback");
          }
        }

        let persistedSupabase = false;
        try {
          const { error } = await supabaseAdmin.from("content_posts").insert([
            {
              slug,
              title,
              content_type: "blog",
              category,
              image_url: coverUrl,
              body: markdown,
              content: markdown,
              status,
              published_at: status === "published" ? nowIso : null,
              metadata: { source: "n8n_bridge" },
            },
          ]);
          if (!error) persistedSupabase = true;
        } catch {
          // Non-blocking
        }

        await respondBridgePush(
          res,
          startedAt,
          persistedTurso,
          persistedSupabase,
          { type: "blog", id, slug },
          { type: "blog", id, slug, title, status }
        );
        return;
      }

      if (bridgeType === "webinar") {
        const rawTitle = readStr(body, "title");
        const rawSummary = readStr(body, "summary", "description") || rawTitle;
        const rawAbout = readStr(body, "about_content", "aboutContent") || rawSummary;
        const rawSpeaker =
          readStr(body, "speaker_name", "speakerName") || "Lead Macro Strategist";
        const rawSponsor =
          readStr(
            body,
            "sponsor_brand_name",
            "sponsorBrandName",
            "sponsor_broker_name"
          ) || "Vetted Partner Desk";

        if (
          hasComplianceViolation(
            `${rawTitle} ${rawSummary} ${rawAbout} ${rawSpeaker} ${rawSponsor}`
          )
        ) {
          res.status(400).json({
            success: false,
            data: null,
            error:
              "Compliance Gate rejected n8n webinar payload: forbidden branding or datacenter claim detected.",
            meta: {},
          });
          return;
        }

        const title = sanitizeEditorialText(rawTitle, 200);
        if (!title) {
          res.status(400).json({
            success: false,
            data: null,
            error: "webinar requires title",
            meta: {},
          });
          return;
        }

        const summary = sanitizeEditorialText(rawSummary, 600);
        const aboutContent = sanitizeMultilineContent(rawAbout, 8000);
        const speakerName = sanitizeEditorialText(rawSpeaker, 100);
        const sponsorBrandName = sanitizeEditorialText(rawSponsor, 120);
        const slug = slugify(readOptStr(body, "slug") || title);
        const id = readOptStr(body, "id") || crypto.randomUUID();
        const scheduledAt =
          readOptStr(body, "scheduled_at", "scheduledAt") ||
          new Date(Date.now() + 3 * 86400000).toISOString();
        const isPublished =
          body.is_published === undefined ? true : Boolean(body.is_published);

        let persistedTurso = false;
        const webinarCoverUrl = pickHqCategoryPhoto("macro", `${slug}-${title}`, undefined, 1400, "webp");
        const webinarBannerUrl = pickHqCategoryPhoto("majors", `${slug}-banner-${title}`, undefined, 1400, "webp");
        if (client) {
          try {
            await client.execute({
              sql: `INSERT INTO cms_webinars (
                      id, title, slug, summary, about_content, cadence, scheduled_at,
                      duration_mins, status, speaker_name, speaker_role, cover_image_url,
                      banner_image_url, sponsor_brand_name, sponsor_logos_json,
                      max_attendees, registration_count, is_published, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, 'weekend', ?, 60, 'upcoming', ?, 'Institutional Research Desk',
                      ?,
                      ?,
                      ?, '[]', 250, 0, ?, ?, ?)
                    ON CONFLICT(id) DO UPDATE SET
                      title = excluded.title,
                      summary = excluded.summary,
                      about_content = excluded.about_content,
                      scheduled_at = excluded.scheduled_at,
                      sponsor_brand_name = excluded.sponsor_brand_name,
                      is_published = excluded.is_published,
                      updated_at = excluded.updated_at`,
              args: [
                id,
                title,
                slug,
                summary,
                aboutContent,
                scheduledAt,
                speakerName,
                webinarCoverUrl,
                webinarBannerUrl,
                sponsorBrandName,
                isPublished ? 1 : 0,
                nowIso,
                nowIso,
              ],
            });
            persistedTurso = true;
          } catch (tursoErr: unknown) {
            logger.warn({ err: getErrorMessage(tursoErr, "Turso webinar write failed") }, "n8nPushBridge webinar Turso fallback");
          }
        }

        let persistedSupabase = false;
        if (isUuid(id)) {
          try {
            const { error } = await supabaseAdmin.from("webinar_events").upsert(
              [
                {
                  id,
                  title,
                  slug,
                  summary,
                  speaker_name: speakerName,
                  sponsor_broker_name: sponsorBrandName,
                  scheduled_at: scheduledAt,
                  is_published: isPublished,
                  updated_at: nowIso,
                },
              ],
              { onConflict: "id" }
            );
            if (!error) persistedSupabase = true;
          } catch {
            // Non-blocking
          }
        }

        await respondBridgePush(
          res,
          startedAt,
          persistedTurso,
          persistedSupabase,
          { type: "webinar", id, slug },
          { type: "webinar", id, slug, title }
        );
        return;
      }

      // bridgeType === "lead"
      const rawEmail = readStr(body, "email").toLowerCase();
      if (!EMAIL_REGEX.test(rawEmail)) {
        res.status(400).json({
          success: false,
          data: null,
          error: "lead requires a valid email address",
          meta: {},
        });
        return;
      }

      const rawFullName =
        readStr(body, "full_name", "fullName", "name") || rawEmail.split("@")[0];
      const rawNotes = readStr(body, "notes");
      if (hasComplianceViolation(`${rawFullName} ${rawNotes}`)) {
        res.status(400).json({
          success: false,
          data: null,
          error:
            "Compliance Gate rejected n8n lead payload: forbidden branding or datacenter claim detected.",
          meta: {},
        });
        return;
      }

      const fullName = sanitizeEditorialText(rawFullName, 120) || "Institutional Contact";
      const notes = rawNotes ? sanitizeEditorialText(rawNotes, 600) : null;
      const contactHandle = readOptStr(
        body,
        "contact_handle",
        "contactHandle",
        "telegram_or_phone"
      );
      const leadType =
        sanitizeEditorialText(readStr(body, "lead_type", "leadType") || "external", 40) ||
        "external";
      const segment =
        sanitizeEditorialText(readStr(body, "segment") || "trader", 40) || "trader";
      const stage =
        sanitizeEditorialText(readStr(body, "stage") || "NEW", 32).toUpperCase() ||
        "NEW";
      const leadId = readOptStr(body, "id") || `lead_${crypto.randomUUID().slice(0, 12)}`;
      const sourceChannel = readStr(body, "source_channel", "sourceChannel", "channel") || "n8n_bridge";
      const campaignSlug = readOptStr(body, "campaign_slug", "campaignSlug", "campaign");
      const sponsorSlug = readOptStr(body, "sponsor_slug", "sponsorSlug", "sponsor_id", "sponsor");
      const ref = readOptStr(body, "ref");

      let persistedTurso = false;
      try {
        const offloadDb = getOffloadDb();
        if (offloadDb) {
          await offloadDb.insert(crmLeadsOffload).values({
            id: leadId,
            fullName,
            email: rawEmail,
            contactHandle,
            leadType,
            segment,
            stage,
            intentScore: 55,
            sourceChannel,
            campaignSlug,
            sponsorSlug,
            notes,
            metadataJson: JSON.stringify({
              via: "n8n_bridge",
              ref,
              campaign: campaignSlug,
              channel: sourceChannel,
              sponsor: sponsorSlug,
              receivedAt: nowIso,
            }),
            createdAt: nowIso,
            updatedAt: nowIso,
          });
          persistedTurso = true;
        }
      } catch (tursoErr: unknown) {
        logger.warn({ err: getErrorMessage(tursoErr, "Turso lead write failed") }, "n8nPushBridge lead Turso fallback");
      }

      let persistedSupabase = false;
      try {
        const { error } = await supabaseAdmin.from("leads").insert([
          {
            full_name: fullName,
            email: rawEmail,
            telegram_or_phone: contactHandle,
            lead_type: leadType,
            source_channel: sourceChannel,
            campaign_slug: campaignSlug,
            sponsor_id: sponsorSlug,
            status: stage.toLowerCase(),
            metadata: { notes, ref, campaign: campaignSlug, channel: sourceChannel, sponsor: sponsorSlug },
          },
        ]);
        if (!error) persistedSupabase = true;
      } catch {
        // Non-blocking
      }

      await respondBridgePush(
        res,
        startedAt,
        persistedTurso,
        persistedSupabase,
        { type: "lead", id: leadId },
        { type: "lead", id: leadId, email: rawEmail, full_name: fullName, stage }
      );
    } catch (err: unknown) {
      const errMsg = getErrorMessage(err, "n8n bridge push failed");
      await recordCronRunHealth({
        jobName: "n8n-push-bridge",
        status: "FAIL",
        fetchedCount: 0,
        validatedCount: 0,
        rejectedCount: 1,
        verifiedReadback: false,
        durationMs: Date.now() - startedAt,
        details: { error: errMsg },
      });

      res.status(503).json({
        success: false,
        data: null,
        error: errMsg,
        meta: {},
      });
    }
  }
}
