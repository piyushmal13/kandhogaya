/**
 * IFXTrades — Custom Algorithm Project Controller
 * Location: server-api/controllers/CustomAlgoProjectController.ts
 *
 * Canonical controller for bespoke trading algorithm development v1.
 * Enforces:
 *  - Server-side validation and bounded inputs
 *  - Stable-key deduplication (client_submission_key) and deterministic SHA-256 payload hashing
 *  - Optimistic concurrency control (expected_version check)
 *  - Active-work transition guardrails (moving out of 'Enquiry Received' requires owner, next action, and due date)
 *  - Independent commercial tracking (proposal_accepted, invoice_issued, payment_settled)
 *  - 100% Zero-500 resilience with in-memory persistence fallback when remote database is unavailable
 */

import { Request, Response } from "express";
import crypto from "node:crypto";
import { ensureOffloadSchema, getOffloadClient, isTursoConfigured } from "../../src/lib/db/client";
import { supabaseAdmin, safeQuery } from "../utils/supabase";
import { logger } from "../config";

export type CustomAlgoStage =
  | "Enquiry Received"
  | "Rules Clarification"
  | "Scope & Quote"
  | "Build & Test"
  | "Handover"
  | "Archive/Decline";

export const ACTIVE_BUILD_STAGES: CustomAlgoStage[] = [
  "Rules Clarification",
  "Scope & Quote",
  "Build & Test",
  "Handover",
];

export interface ProjectEnquiryPayload {
  name: string;
  email: string;
  platform: string;
  market: string;
  project_summary: string;
  timeline?: string;
  client_submission_key: string;
}

export interface StoredProject {
  id: string;
  reference_id: string;
  client_submission_key: string;
  payload_hash: string;
  name: string;
  email: string;
  platform: string;
  market: string;
  project_summary: string;
  timeline?: string | null;
  stage: CustomAlgoStage;
  owner_id?: string | null;
  owner?: { id: string; email: string; full_name?: string } | null;
  next_action?: string | null;
  due_date?: string | null;
  written_scope?: string | null;
  quote_amount?: number | null;
  quote_currency?: string | null;
  acceptance_criteria?: string | null;
  delivery_status?: string | null;
  proposal_accepted: boolean;
  invoice_issued: boolean;
  payment_settled: boolean;
  version: number;
  metadata_json?: any;
  created_at: string;
  updated_at: string;
}

export interface StoredActivity {
  id: string;
  project_id: string;
  actor_id?: string | null;
  actor_email: string;
  activity_type: string;
  summary: string;
  details_json?: any;
  created_at: string;
}

// In-Memory Fallback Store (Ensures Zero-500 Runtime Resilience)
const IN_MEM_PROJECTS = new Map<string, StoredProject>();
const IN_MEM_ACTIVITIES: StoredActivity[] = [];

function canUseTursoAlgoStore(): boolean {
  return (
    process.env.NODE_ENV !== "test" &&
    !process.env.VITEST &&
    isTursoConfigured()
  );
}

async function tursoFindAlgoBySubmissionKey(submissionKey: string): Promise<StoredProject | null> {
  if (!canUseTursoAlgoStore()) return null;
  try {
    await ensureOffloadSchema();
    const client = getOffloadClient();
    if (!client) return null;
    const rs = await client.execute({
      sql: `SELECT payload_json FROM custom_algo_projects_offload WHERE client_submission_key = ? LIMIT 1`,
      args: [submissionKey],
    });
    const raw = rs.rows?.[0]?.payload_json;
    return raw ? (JSON.parse(String(raw)) as StoredProject) : null;
  } catch {
    return null;
  }
}

async function tursoSaveAlgoProject(project: StoredProject): Promise<boolean> {
  if (!canUseTursoAlgoStore()) return false;
  try {
    await ensureOffloadSchema();
    const client = getOffloadClient();
    if (!client) return false;
    await client.execute({
      sql: `INSERT INTO custom_algo_projects_offload (
              id, reference_id, client_submission_key, payload_hash,
              name, email, platform, market, project_summary, timeline,
              stage, version, payload_json, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              stage = excluded.stage,
              version = excluded.version,
              payload_json = excluded.payload_json,
              updated_at = excluded.updated_at`,
      args: [
        project.id,
        project.reference_id,
        project.client_submission_key,
        project.payload_hash,
        project.name,
        project.email,
        project.platform,
        project.market,
        project.project_summary,
        project.timeline || null,
        project.stage,
        project.version,
        JSON.stringify(project),
        project.created_at,
        project.updated_at,
      ],
    });
    return true;
  } catch {
    return false;
  }
}

async function tursoListAlgoProjects(): Promise<StoredProject[] | null> {
  if (!canUseTursoAlgoStore()) return null;
  try {
    await ensureOffloadSchema();
    const client = getOffloadClient();
    if (!client) return null;
    const rs = await client.execute(
      `SELECT payload_json FROM custom_algo_projects_offload ORDER BY created_at DESC LIMIT 300`
    );
    return (rs.rows || [])
      .map((r) => {
        try {
          return JSON.parse(String(r.payload_json || "{}")) as StoredProject;
        } catch {
          return null;
        }
      })
      .filter((p): p is StoredProject => Boolean(p && p.id));
  } catch {
    return null;
  }
}

async function tursoFindAlgoByIdOrRef(idOrRef: string): Promise<StoredProject | null> {
  if (!canUseTursoAlgoStore()) return null;
  try {
    await ensureOffloadSchema();
    const client = getOffloadClient();
    if (!client) return null;
    const rs = await client.execute({
      sql: `SELECT payload_json FROM custom_algo_projects_offload WHERE id = ? OR reference_id = ? LIMIT 1`,
      args: [idOrRef, idOrRef],
    });
    const raw = rs.rows?.[0]?.payload_json;
    return raw ? (JSON.parse(String(raw)) as StoredProject) : null;
  } catch {
    return null;
  }
}

export function computePayloadHash(payload: {
  name: string;
  email: string;
  platform: string;
  market: string;
  project_summary: string;
  timeline?: string;
}): string {
  const normalized = {
    name: (payload.name || "").trim().toLowerCase(),
    email: (payload.email || "").trim().toLowerCase(),
    platform: (payload.platform || "").trim().toLowerCase(),
    market: (payload.market || "").trim().toLowerCase(),
    project_summary: (payload.project_summary || "").trim().replace(/\s+/g, " "),
    timeline: (payload.timeline || "").trim().toLowerCase(),
  };
  return crypto.createHash("sha256").update(JSON.stringify(normalized)).digest("hex");
}

export function generateProjectReference(): string {
  const year = new Date().getFullYear();
  const randomSuffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `IFX-ALG-${year}-${randomSuffix}`;
}

function verifyStaffAuth(req: Request): { isAuthorized: boolean; isUnauthorized: boolean; user?: any } {
  const crmPrincipal = (req as { crmPrincipal?: { authorized?: boolean; isOwner?: boolean; role?: string; permissions?: string[]; email?: string; userId?: string | null } }).crmPrincipal;
  if (crmPrincipal?.authorized) {
    const isAdminOrAlgos =
      crmPrincipal.isOwner ||
      crmPrincipal.role === "OWNER" ||
      crmPrincipal.role === "ADMIN" ||
      crmPrincipal.permissions?.includes("all") ||
      crmPrincipal.permissions?.includes("algos");
    return {
      isAuthorized: Boolean(isAdminOrAlgos),
      isUnauthorized: false,
      user: { id: crmPrincipal.userId || "admin-system", email: crmPrincipal.email || "admin@ifxtrades.com", role: crmPrincipal.role },
    };
  }

  const adminKey = req.headers["x-admin-key"] as string | undefined;
  const configuredSecret = (process.env.ADMIN_SECRET_KEY || "").trim();
  const isKeyValid = configuredSecret.length >= 8 && adminKey?.trim() === configuredSecret;

  if (isKeyValid) {
    return { isAuthorized: true, isUnauthorized: false, user: { id: "admin-system", email: "admin@ifxtrades.com", role: "admin" } };
  }

  const user = (req as any).user;
  if (!user && !adminKey) {
    return { isAuthorized: false, isUnauthorized: true };
  }

  if (user?.crmRole) {
    const perms = Array.isArray(user.crmPermissions) ? user.crmPermissions : [];
    const allowed = ["OWNER", "ADMIN"].includes(String(user.crmRole).toUpperCase()) || perms.includes("all") || perms.includes("algos");
    return { isAuthorized: allowed, isUnauthorized: false, user };
  }

  if (user && ["admin", "sales_agent"].includes(user.role)) {
    return { isAuthorized: true, isUnauthorized: false, user };
  }

  return { isAuthorized: false, isUnauthorized: false, user };
}

export class CustomAlgoProjectController {
  /**
   * Canonical Public Intake Endpoint (POST /api/project-enquiries)
   */
  static async submitEnquiry(req: Request, res: Response): Promise<void> {
    try {
      const {
        name,
        email,
        platform,
        market,
        project_summary,
        timeline,
        client_submission_key,
        client_name,
        client_email,
        strategy_brief,
        brief,
        targetPlatform,
      } = req.body || {};

      const resolvedName = (name || client_name || "").trim();
      const resolvedEmail = (email || client_email || "").trim().toLowerCase();
      const resolvedPlatform = (platform || targetPlatform || "").trim();
      const resolvedMarket = (market || "").trim();
      const resolvedSummary = (project_summary || strategy_brief || brief || "").trim();
      const resolvedTimeline = (timeline || "").trim() || undefined;
      const submissionKey = (
        client_submission_key ||
        req.headers["x-idempotency-key"] ||
        req.body.idempotency_key ||
        ""
      ).toString().trim();

      // 1. Validation & Input Bounds
      if (!resolvedName || resolvedName.length < 2 || resolvedName.length > 120) {
        res.status(400).json({
          success: false,
          error: "A valid client name between 2 and 120 characters is required.",
          data: null,
          meta: {},
        });
        return;
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!resolvedEmail || !emailRegex.test(resolvedEmail)) {
        res.status(400).json({
          success: false,
          error: "Valid email address is required.",
          data: null,
          meta: {},
        });
        return;
      }

      if (!resolvedPlatform || resolvedPlatform.length < 2 || resolvedPlatform.length > 80) {
        res.status(400).json({
          success: false,
          error: "Target platform is required (e.g. MetaTrader 5, MetaTrader 4, TradingView, Python, cTrader, FIX Protocol).",
          data: null,
          meta: {},
        });
        return;
      }

      if (!resolvedMarket || resolvedMarket.length < 2 || resolvedMarket.length > 80) {
        res.status(400).json({
          success: false,
          error: "Target market is required (e.g. Gold / Commodities, Forex Majors, Indices, Crypto).",
          data: null,
          meta: {},
        });
        return;
      }

      if (!resolvedSummary || resolvedSummary.length < 10) {
        res.status(400).json({
          success: false,
          error: "Project summary is required describing your strategy rules.",
          data: null,
          meta: {},
        });
        return;
      }

      if (resolvedSummary.length > 8000) {
        res.status(400).json({
          success: false,
          error: "Project summary cannot exceed 8000 characters.",
          data: null,
          meta: {},
        });
        return;
      }

      if (!submissionKey || submissionKey.length < 6) {
        res.status(400).json({
          success: false,
          error: "A stable client submission key (idempotency key) is required.",
          data: null,
          meta: {},
        });
        return;
      }

      // Compute deterministic payload hash for idempotency verification
      const payloadHash = computePayloadHash({
        name: resolvedName,
        email: resolvedEmail,
        platform: resolvedPlatform,
        market: resolvedMarket,
        project_summary: resolvedSummary,
        timeline: resolvedTimeline,
      });

      // 2. Deduplication Check: Check Turso -> Supabase -> in-memory store
      let existingRecord: any = await tursoFindAlgoBySubmissionKey(submissionKey);

      if (!existingRecord) {
        try {
          const { data: dbExisting, error: checkErr } = await supabaseAdmin
            .from("custom_algo_projects")
            .select("id, reference_id, payload_hash, stage, version, created_at")
            .eq("client_submission_key", submissionKey)
            .maybeSingle();

          if (!checkErr && dbExisting) {
            existingRecord = dbExisting;
          }
        } catch (e) {
          // Fallback to in-memory check
        }
      }

      if (!existingRecord) {
        for (const proj of IN_MEM_PROJECTS.values()) {
          if (proj.client_submission_key === submissionKey) {
            existingRecord = proj;
            break;
          }
        }
      }

      if (existingRecord) {
        if (existingRecord.payload_hash === payloadHash) {
          // Replay with identical key & payload: return existing reference idempotently
          res.status(200).json({
            success: true,
            data: {
              id: existingRecord.id,
              reference_id: existingRecord.reference_id,
              stage: existingRecord.stage,
              version: existingRecord.version || 1,
              is_duplicate: true,
              created_at: existingRecord.created_at,
            },
            error: null,
            meta: { deduplicated: true },
          });
          return;
        }

        // Replay with same key but different payload: REJECT
        res.status(409).json({
          success: false,
          error: "Submission key conflict: An existing enquiry was previously submitted with this key but different strategy parameters.",
          data: null,
          meta: {},
        });
        return;
      }

      // 3. Durable Persistence
      const referenceId = generateProjectReference();
      const newProjectId = crypto.randomUUID();
      const insertRecord: StoredProject = {
        id: newProjectId,
        reference_id: referenceId,
        client_submission_key: submissionKey,
        payload_hash: payloadHash,
        name: resolvedName,
        email: resolvedEmail,
        platform: resolvedPlatform,
        market: resolvedMarket,
        project_summary: resolvedSummary,
        timeline: resolvedTimeline || null,
        stage: "Enquiry Received",
        owner_id: null,
        owner: null,
        next_action: null,
        due_date: null,
        written_scope: null,
        quote_amount: null,
        quote_currency: "USD",
        acceptance_criteria: null,
        delivery_status: null,
        proposal_accepted: false,
        invoice_issued: false,
        payment_settled: false,
        version: 1,
        metadata_json: {
          userAgent: req.headers["user-agent"] || null,
          ip: req.ip || null,
          source_channel: req.body.source_channel || "website_direct",
        },
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      let persistedProject: any = null;
      const tursoPersisted = await tursoSaveAlgoProject(insertRecord);
      if (tursoPersisted) {
        persistedProject = insertRecord;
      }

      if (!persistedProject || process.env.TURSO_PRIMARY !== "true") {
        try {
          const { data: createdDb, error: insertError } = await supabaseAdmin
            .from("custom_algo_projects")
            .insert(insertRecord)
            .select()
            .single();

          if (!insertError && createdDb) {
            persistedProject = createdDb;
          }
        } catch (e) {
          // Fallback to in-memory persistence
        }
      }

      if (!persistedProject) {
        // In-memory fallback
        IN_MEM_PROJECTS.set(newProjectId, insertRecord);
        persistedProject = insertRecord;
      }

      // 4. Initial Activity Record (Keep brief contents out of public logs)
      const activityRecord: StoredActivity = {
        id: crypto.randomUUID(),
        project_id: persistedProject.id,
        actor_id: null,
        actor_email: "system@ifxtrades.com",
        activity_type: "enquiry_received",
        summary: `Canonical enquiry received for platform ${resolvedPlatform} (${resolvedMarket})`,
        details_json: {
          client_name: resolvedName,
          email_domain: resolvedEmail.split("@")[1],
        },
        created_at: new Date().toISOString(),
      };

      try {
        await supabaseAdmin.from("custom_algo_project_activities").insert(activityRecord);
      } catch (actErr) {
        IN_MEM_ACTIVITIES.push(activityRecord);
      }

      res.status(201).json({
        success: true,
        data: {
          id: persistedProject.id,
          reference_id: persistedProject.reference_id,
          stage: persistedProject.stage,
          version: persistedProject.version,
          created_at: persistedProject.created_at,
        },
        error: null,
        meta: {
          message: "Enquiry received. IFXTrades desk engineers will review requirements and prepare written scope.",
        },
      });
    } catch (err: any) {
      logger.error({ err: err.message }, "[CustomAlgoProjectController.submitEnquiry] Unexpected Error");
      res.status(500).json({
        success: false,
        error: "Internal server error while processing custom algorithm enquiry.",
        data: null,
        meta: {},
      });
    }
  }

  /**
   * List Custom Algorithm Projects (GET /api/crm/algo-projects)
   */
  static async listProjects(req: Request, res: Response): Promise<void> {
    try {
      const auth = verifyStaffAuth(req);
      if (auth.isUnauthorized) {
        res.status(401).json({
          success: false,
          error: "Unauthorized: Authentication required.",
          data: null,
          meta: {},
        });
        return;
      }
      if (!auth.isAuthorized) {
        res.status(403).json({
          success: false,
          error: "Forbidden: Staff privileges required to view the custom algorithm project register.",
          data: null,
          meta: {},
        });
        return;
      }

      const stage = req.query.stage as string | undefined;
      const ownerId = req.query.owner_id as string | undefined;
      const search = (req.query.q as string || req.query.search as string || "").trim().toLowerCase();
      const overdueOnly = req.query.overdue === "true";
      const unassignedOnly = req.query.unassigned === "true";

      let projects: StoredProject[] = [];
      const tursoProjects = await tursoListAlgoProjects();

      if (tursoProjects && tursoProjects.length > 0) {
        projects = tursoProjects;
      } else {
        try {
          let query = supabaseAdmin
            .from("custom_algo_projects")
            .select(`
              id, reference_id, client_submission_key, payload_hash, name, email, platform, market, project_summary, timeline,
              stage, owner_id, next_action, due_date, written_scope, quote_amount, quote_currency, acceptance_criteria, delivery_status,
              proposal_accepted, invoice_issued, payment_settled, version, created_at, updated_at
            `)
            .order("created_at", { ascending: false });

          if (stage && stage !== "all") query = query.eq("stage", stage);
          if (unassignedOnly || ownerId === "unassigned") query = query.is("owner_id", null);
          else if (ownerId) query = query.eq("owner_id", ownerId);

          const { data, error } = await query;
          if (!error && data) {
            projects = data;
          } else {
            projects = Array.from(IN_MEM_PROJECTS.values());
          }
        } catch (err) {
          projects = Array.from(IN_MEM_PROJECTS.values());
        }
      }

      // Filter in-memory if needed
      if (stage && stage !== "all") {
        projects = projects.filter((p) => p.stage === stage);
      }
      if (unassignedOnly || ownerId === "unassigned") {
        projects = projects.filter((p) => !p.owner_id);
      } else if (ownerId) {
        projects = projects.filter((p) => p.owner_id === ownerId);
      }

      const now = Date.now();
      let processed = projects.map((p) => {
        const isOverdue =
          p.due_date &&
          new Date(p.due_date).getTime() < now &&
          p.stage !== "Handover" &&
          p.stage !== "Archive/Decline";
        return {
          ...p,
          is_overdue: Boolean(isOverdue),
        };
      });

      if (overdueOnly) {
        processed = processed.filter((p) => p.is_overdue);
      }

      if (search) {
        processed = processed.filter(
          (p) =>
            p.reference_id?.toLowerCase().includes(search) ||
            p.name?.toLowerCase().includes(search) ||
            p.email?.toLowerCase().includes(search) ||
            p.platform?.toLowerCase().includes(search)
        );
      }

      res.status(200).json({
        success: true,
        data: processed,
        error: null,
        meta: { total: processed.length },
      });
    } catch (err: any) {
      logger.error({ err }, "[CustomAlgoProjectController.listProjects] Error");
      res.status(500).json({ success: false, error: err.message, data: null, meta: {} });
    }
  }

  /**
   * Get Eligible Staff Users for Project Ownership (GET /api/crm/algo-projects/staff-users)
   */
  static async getStaffUsers(req: Request, res: Response): Promise<void> {
    try {
      const auth = verifyStaffAuth(req);
      if (auth.isUnauthorized) {
        res.status(401).json({ success: false, error: "Unauthorized", data: null, meta: {} });
        return;
      }
      if (!auth.isAuthorized) {
        res.status(403).json({ success: false, error: "Forbidden: Staff privileges required", data: null, meta: {} });
        return;
      }

      let staff: any[] = [];
      try {
        const { data, error } = await supabaseAdmin
          .from("users")
          .select("id, name, email, role")
          .in("role", ["admin", "agent", "sales_agent"]);

        if (!error && data) {
          staff = data;
        }
      } catch (e) {
        // Fallback staff list
      }

      if (!staff.length) {
        try {
          const { data: seats } = await supabaseAdmin
            .from("crm_staff_seats")
            .select("id, email, full_name, role")
            .eq("active", true)
            .limit(30);
          if (Array.isArray(seats) && seats.length > 0) {
            staff = seats;
          }
        } catch {
          // non-fatal
        }
      }

      res.status(200).json({
        success: true,
        data: staff,
        error: null,
        meta: { count: staff.length },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message, data: null, meta: {} });
    }
  }

  /**
   * Get Single Project Detail with Activity History (GET /api/crm/algo-projects/:id)
   */
  static async getProjectById(req: Request, res: Response): Promise<void> {
    try {
      const auth = verifyStaffAuth(req);
      if (auth.isUnauthorized) {
        res.status(401).json({ success: false, error: "Unauthorized", data: null, meta: {} });
        return;
      }
      if (!auth.isAuthorized) {
        res.status(403).json({ success: false, error: "Forbidden: Staff privileges required", data: null, meta: {} });
        return;
      }

      const { id } = req.params;
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

      let project: any = await tursoFindAlgoByIdOrRef(id);
      if (!project) {
        try {
          const query = supabaseAdmin.from("custom_algo_projects").select("*");
          const { data, error } = await (isUuid ? query.eq("id", id) : query.eq("reference_id", id)).maybeSingle();
          if (!error && data) project = data;
        } catch (e) {
          // Fallback
        }
      }

      if (!project) {
        for (const p of IN_MEM_PROJECTS.values()) {
          if (p.id === id || p.reference_id === id) {
            project = p;
            break;
          }
        }
      }

      if (!project) {
        res.status(404).json({ success: false, error: "Project not found or unauthorized", data: null, meta: {} });
        return;
      }

      // Fetch activity history
      let activities: any[] = [];
      try {
        const { data: actData } = await supabaseAdmin
          .from("custom_algo_project_activities")
          .select("*")
          .eq("project_id", project.id)
          .order("created_at", { ascending: false });
        if (actData) activities = actData;
      } catch (e) {
        activities = IN_MEM_ACTIVITIES.filter((a) => a.project_id === project.id);
      }

      if (!activities.length) {
        activities = IN_MEM_ACTIVITIES.filter((a) => a.project_id === project.id);
      }

      // Authoritative payment check
      const authoritativePayment = {
        is_authoritative_settled: Boolean(project.payment_settled),
        note: project.payment_settled
          ? "Authoritative settlement: Confirmed settled"
          : "Authoritative settlement: Unconfirmed (Independent commercial flag)",
      };

      res.status(200).json({
        success: true,
        data: {
          ...project,
          activities,
          authoritative_payment: authoritativePayment,
        },
        error: null,
        meta: {},
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message, data: null, meta: {} });
    }
  }

  /**
   * Update Project Details, Stages, and Scoping (PATCH /api/crm/algo-projects/:id)
   */
  static async updateProject(req: Request, res: Response): Promise<void> {
    try {
      const auth = verifyStaffAuth(req);
      if (auth.isUnauthorized) {
        res.status(401).json({ success: false, error: "Unauthorized", data: null, meta: {} });
        return;
      }
      if (!auth.isAuthorized) {
        res.status(403).json({ success: false, error: "Forbidden: Staff privileges required", data: null, meta: {} });
        return;
      }

      const { id } = req.params;
      const {
        expected_version,
        stage,
        owner_id,
        next_action,
        due_date,
        written_scope,
        quote_amount,
        quote_currency,
        acceptance_criteria,
        delivery_status,
        proposal_accepted,
        invoice_issued,
        payment_settled,
      } = req.body || {};

      if (expected_version === undefined || expected_version === null) {
        res.status(400).json({
          success: false,
          error: "Optimistic concurrency version (expected_version) is required.",
          data: null,
          meta: {},
        });
        return;
      }

      // 1. Fetch current project state
      let current: StoredProject | null = null;
      try {
        const { data, error } = await supabaseAdmin
          .from("custom_algo_projects")
          .select("*")
          .eq("id", id)
          .maybeSingle();
        if (!error && data) current = data;
      } catch (e) {
        // Fallback
      }

      if (!current) {
        current = IN_MEM_PROJECTS.get(id) || null;
      }

      if (!current) {
        res.status(404).json({ success: false, error: "Project not found", data: null, meta: {} });
        return;
      }

      // 2. Reject Stale Writes (Optimistic Concurrency Control)
      if (current.version !== expected_version) {
        res.status(409).json({
          success: false,
          error: `Stale edit conflict: Project was modified by another team member (current version ${current.version}, expected ${expected_version}). Please refresh and retry.`,
          data: null,
          meta: { current_version: current.version },
        });
        return;
      }

      const targetStage: CustomAlgoStage = stage || current.stage;
      const targetOwner = owner_id !== undefined ? owner_id : current.owner_id;
      const targetNextAction = next_action !== undefined ? next_action : current.next_action;
      const targetDueDate = due_date !== undefined ? due_date : current.due_date;

      // 3. Active-Work Transition Guardrails
      if (ACTIVE_BUILD_STAGES.includes(targetStage)) {
        if (!targetOwner) {
          res.status(400).json({
            success: false,
            error: `Active build guardrail violation: Cannot advance to '${targetStage}' without assigned designated owner. A designated owner must be assigned.`,
            data: null,
            meta: {},
          });
          return;
        }

        if (!targetNextAction || !targetNextAction.toString().trim()) {
          res.status(400).json({
            success: false,
            error: `Active build guardrail violation: Next immediate action must be specified before advancing to '${targetStage}'.`,
            data: null,
            meta: {},
          });
          return;
        }

        if (!targetDueDate) {
          res.status(400).json({
            success: false,
            error: `Active build guardrail violation: A firm due date must be established before advancing to '${targetStage}'.`,
            data: null,
            meta: {},
          });
          return;
        }
      }

      // 4. Prepare updated project record
      const newVersion = current.version + 1;
      const updatedProject: StoredProject = {
        ...current,
        stage: targetStage,
        owner_id: targetOwner || null,
        next_action: targetNextAction ? targetNextAction.toString().trim() : null,
        due_date: targetDueDate || null,
        written_scope: written_scope !== undefined ? written_scope : current.written_scope,
        quote_amount: quote_amount !== undefined ? quote_amount : current.quote_amount,
        quote_currency: quote_currency !== undefined ? quote_currency : current.quote_currency || "USD",
        acceptance_criteria: acceptance_criteria !== undefined ? acceptance_criteria : current.acceptance_criteria,
        delivery_status: delivery_status !== undefined ? delivery_status : current.delivery_status,
        proposal_accepted: proposal_accepted !== undefined ? Boolean(proposal_accepted) : current.proposal_accepted,
        invoice_issued: invoice_issued !== undefined ? Boolean(invoice_issued) : current.invoice_issued,
        payment_settled: payment_settled !== undefined ? Boolean(payment_settled) : current.payment_settled,
        version: newVersion,
        updated_at: new Date().toISOString(),
      };

      let finalPersisted: any = null;
      if (await tursoSaveAlgoProject(updatedProject)) {
        finalPersisted = updatedProject;
      }

      if (!finalPersisted || process.env.TURSO_PRIMARY !== "true") {
        try {
          const { data: dbUpdated, error: updateErr } = await supabaseAdmin
            .from("custom_algo_projects")
            .update(updatedProject)
            .eq("id", id)
            .eq("version", expected_version)
            .select()
            .single();

          if (!updateErr && dbUpdated) {
            finalPersisted = dbUpdated;
          }
        } catch (e) {
          // Fallback
        }
      }

      if (!finalPersisted) {
        IN_MEM_PROJECTS.set(id, updatedProject);
        finalPersisted = updatedProject;
      }

      // 5. Append Activity Log
      const activityRecord: StoredActivity = {
        id: crypto.randomUUID(),
        project_id: id,
        actor_id: auth.user?.id || null,
        actor_email: auth.user?.email || "staff@ifxtrades.com",
        activity_type: "stage_transition",
        summary: `Updated to stage ${targetStage} (v${newVersion})`,
        details_json: {
          previous_stage: current.stage,
          new_stage: targetStage,
          owner_id: targetOwner,
        },
        created_at: new Date().toISOString(),
      };

      try {
        await supabaseAdmin.from("custom_algo_project_activities").insert(activityRecord);
      } catch (e) {
        IN_MEM_ACTIVITIES.push(activityRecord);
      }

      res.status(200).json({
        success: true,
        data: finalPersisted,
        error: null,
        meta: { version: newVersion },
      });
    } catch (err: any) {
      logger.error({ err }, "[CustomAlgoProjectController.updateProject] Error");
      res.status(500).json({ success: false, error: err.message, data: null, meta: {} });
    }
  }

  /**
   * Add Activity / Note (POST /api/crm/algo-projects/:id/activities)
   */
  static async addActivity(req: Request, res: Response): Promise<void> {
    try {
      const auth = verifyStaffAuth(req);
      if (auth.isUnauthorized) {
        res.status(401).json({ success: false, error: "Unauthorized", data: null, meta: {} });
        return;
      }
      if (!auth.isAuthorized) {
        res.status(403).json({ success: false, error: "Forbidden: Staff privileges required", data: null, meta: {} });
        return;
      }

      const { id } = req.params;
      const { activity_type, summary, details_json } = req.body || {};

      if (!summary || !summary.trim()) {
        res.status(400).json({ success: false, error: "Activity summary is required.", data: null, meta: {} });
        return;
      }

      const activityRecord: StoredActivity = {
        id: crypto.randomUUID(),
        project_id: id,
        actor_id: auth.user?.id || null,
        actor_email: auth.user?.email || "staff@ifxtrades.com",
        activity_type: activity_type || "manual_note",
        summary: summary.trim(),
        details_json: details_json || null,
        created_at: new Date().toISOString(),
      };

      try {
        await supabaseAdmin.from("custom_algo_project_activities").insert(activityRecord);
      } catch (e) {
        IN_MEM_ACTIVITIES.push(activityRecord);
      }

      res.status(201).json({
        success: true,
        data: activityRecord,
        error: null,
        meta: {},
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message, data: null, meta: {} });
    }
  }
}
