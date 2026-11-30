/**
 * IFXTrades CRM v2 — Unified operations controller (Phase 1)
 *
 * Every screen reads these routes. Permissions come from the resolved CRM
 * principal (owner, invited seat, or break-glass key), never from the client.
 * Deal value is additionally withheld from seats without the `sponsors` scope,
 * which is the field-level guard the old tab booleans could not express.
 */

import { Request, Response } from "express";
import { logger } from "../config";
import {
  CrmAuthedRequest,
  hasCrmPermission,
  CrmModulePermission,
} from "../utils/crmAccess";
import {
  CrmError,
  getBoard,
  getOverview,
  listPeople,
  getPerson360,
  moveStage,
  listTasks,
  createTask,
  completeTask,
  getForecast,
  recordAttribution as recordAttributionTouch,
  getAttributionSummary,
  listDuplicates,
  resolveDuplicate,
  getDataQuality,
  loadPipelines,
  syncTursoLeads,
  CrmActor,
} from "../services/crmUnifiedService";

function ok(res: Response, data: unknown, meta: Record<string, unknown> = {}): void {
  res.status(200).json({ success: true, data, error: null, meta });
}

function fail(res: Response, error: unknown, fallback = "CRM request failed."): void {
  if (error instanceof CrmError) {
    res.status(error.status).json({ success: false, data: null, error: error.message, meta: { code: error.code } });
    return;
  }
  logger.error({ err: (error as any)?.message }, `[CrmOpsController] ${fallback}`);
  res.status(503).json({ success: false, data: null, error: fallback, meta: { code: "CRM_UNAVAILABLE" } });
}

function actorFrom(req: Request): CrmActor {
  const principal = (req as CrmAuthedRequest).crmPrincipal;
  return {
    userId: principal?.userId ?? null,
    email: principal?.email ?? null,
    role: principal?.role ?? "guest",
    type: "human",
  };
}

function canSeeValue(req: Request): boolean {
  return hasCrmPermission((req as CrmAuthedRequest).crmPrincipal, "sponsors");
}

/** Applies the value guard to any payload that may contain money. */
function guardMoney<T>(req: Request, payload: T): T {
  if (canSeeValue(req)) return payload;
  const strip = (row: any): any => {
    if (!row || typeof row !== "object") return row;
    const copy: Record<string, unknown> = { ...row };
    for (const key of ["value", "currency", "probability", "deal_value", "open_value", "weighted_value", "won_value", "best_case", "commit", "weighted", "amount"]) {
      if (key in copy) copy[key] = null;
    }
    if (Array.isArray(copy.by_pipeline)) copy.by_pipeline = copy.by_pipeline.map(strip);
    return copy;
  };
  return strip(payload) as T;
}

const requirePermission = (req: Request, res: Response, permission: CrmModulePermission): boolean => {
  if (!hasCrmPermission((req as CrmAuthedRequest).crmPrincipal, permission)) {
    res.status(403).json({
      success: false,
      data: null,
      error: `Forbidden: this seat does not have the '${permission}' CRM permission.`,
      meta: { required_permission: permission },
    });
    return false;
  }
  return true;
};

export class CrmOpsController {
  /** One number for "how many leads do we have", plus the day's queue. */
  static async overview(req: Request, res: Response): Promise<void> {
    if (!requirePermission(req, res, "leads")) return;
    try {
      const overview = await getOverview();
      ok(res, guardMoney(req, overview), { value_visible: canSeeValue(req) });
    } catch (err) {
      fail(res, err, "CRM overview unavailable.");
    }
  }

  static async pipelines(req: Request, res: Response): Promise<void> {
    if (!requirePermission(req, res, "leads")) return;
    try {
      const catalog = await loadPipelines();
      ok(res, catalog.pipelines, { source: catalog.source });
    } catch (err) {
      fail(res, err, "Pipeline catalog unavailable.");
    }
  }

  static async board(req: Request, res: Response): Promise<void> {
    if (!requirePermission(req, res, "leads")) return;
    try {
      const result = await getBoard(
        typeof req.query.pipeline === "string" ? req.query.pipeline : undefined,
        {
          limitPerStage: req.query.limit ? Number.parseInt(String(req.query.limit), 10) : undefined,
          search: typeof req.query.q === "string" ? req.query.q : undefined,
          tier: typeof req.query.tier === "string" ? req.query.tier : undefined,
        }
      );
      ok(res, guardMoney(req, result), {
        pipeline: result.pipeline.id,
        stages: result.pipeline.stages.length,
        source: result.source,
        value_visible: canSeeValue(req),
      });
    } catch (err) {
      fail(res, err, "Pipeline board unavailable.");
    }
  }

  static async people(req: Request, res: Response): Promise<void> {
    if (!requirePermission(req, res, "leads")) return;
    try {
      const page = await listPeople({
        q: typeof req.query.q === "string" ? req.query.q : undefined,
        page: req.query.page ? Number.parseInt(String(req.query.page), 10) : undefined,
        limit: req.query.limit ? Number.parseInt(String(req.query.limit), 10) : undefined,
        tier: typeof req.query.tier === "string" ? req.query.tier : undefined,
        segment: typeof req.query.segment === "string" ? req.query.segment : undefined,
      });
      ok(res, page, {
        page: page.page,
        limit: page.limit,
        total: page.total,
        has_more: page.has_more,
        source: page.source,
      });
    } catch (err) {
      fail(res, err, "People directory unavailable.");
    }
  }

  static async person(req: Request, res: Response): Promise<void> {
    if (!requirePermission(req, res, "leads")) return;
    try {
      const payload = await getPerson360(req.params.id);
      ok(res, guardMoney(req, payload));
    } catch (err) {
      fail(res, err, "Person record unavailable.");
    }
  }

  /** Validated stage move with actor audit, event and SLA task. */
  static async stage(req: Request, res: Response): Promise<void> {
    if (!requirePermission(req, res, "leads")) return;
    try {
      const body = req.body || {};
      const entity = body.entity === "deal" ? "deal" : body.entity === "contact" ? "contact" : null;
      if (!entity) {
        res.status(400).json({ success: false, data: null, error: "Field 'entity' must be 'contact' or 'deal'.", meta: { code: "INVALID_ENTITY" } });
        return;
      }
      if (!body.id || !body.to_stage) {
        res.status(400).json({ success: false, data: null, error: "Fields 'id' and 'to_stage' are required.", meta: { code: "INVALID_MOVE" } });
        return;
      }
      if (entity === "deal" && !canSeeValue(req)) {
        res.status(403).json({ success: false, data: null, error: "Forbidden: moving deals requires the 'sponsors' permission.", meta: { required_permission: "sponsors" } });
        return;
      }

      const result = await moveStage({
        entity,
        id: String(body.id),
        toStage: String(body.to_stage),
        pipelineId: typeof body.pipeline_id === "string" ? body.pipeline_id : undefined,
        actor: actorFrom(req),
        note: typeof body.note === "string" ? body.note.slice(0, 2000) : undefined,
        reopen: Boolean(body.reopen),
        lostReason: typeof body.lost_reason === "string" ? body.lost_reason.slice(0, 500) : undefined,
      });
      ok(res, result);
    } catch (err) {
      fail(res, err, "Stage move failed.");
    }
  }

  static async tasks(req: Request, res: Response): Promise<void> {
    if (!requirePermission(req, res, "leads")) return;
    try {
      const rows = await listTasks({
        state: typeof req.query.state === "string" ? req.query.state : undefined,
        overdueOnly: req.query.overdue === "true",
        limit: req.query.limit ? Number.parseInt(String(req.query.limit), 10) : undefined,
      });
      ok(res, rows, { count: rows.length });
    } catch (err) {
      fail(res, err, "Task queue unavailable.");
    }
  }

  static async createTask(req: Request, res: Response): Promise<void> {
    if (!requirePermission(req, res, "leads")) return;
    try {
      const body = req.body || {};
      if (!body.title || typeof body.title !== "string" || !body.title.trim()) {
        res.status(400).json({ success: false, data: null, error: "Field 'title' is required.", meta: { code: "INVALID_TASK" } });
        return;
      }
      const task = await createTask({
        title: body.title.trim().slice(0, 300),
        detail: typeof body.detail === "string" ? body.detail.slice(0, 2000) : undefined,
        personId: typeof body.person_id === "string" ? body.person_id : undefined,
        dealId: typeof body.deal_id === "string" ? body.deal_id : undefined,
        dueAt: typeof body.due_at === "string" ? body.due_at : undefined,
        priority: ["low", "normal", "high", "urgent"].includes(body.priority) ? body.priority : undefined,
        assigneeEmail: typeof body.assignee_email === "string" ? body.assignee_email : undefined,
        actor: actorFrom(req),
      });
      res.status(201).json({ success: true, data: task, error: null, meta: {} });
    } catch (err) {
      fail(res, err, "Task could not be created.");
    }
  }

  static async completeTask(req: Request, res: Response): Promise<void> {
    if (!requirePermission(req, res, "leads")) return;
    try {
      const task = await completeTask(req.params.id, actorFrom(req), typeof req.body?.note === "string" ? req.body.note : undefined);
      ok(res, task);
    } catch (err) {
      fail(res, err, "Task could not be completed.");
    }
  }

  static async forecast(req: Request, res: Response): Promise<void> {
    if (!requirePermission(req, res, "leads")) return;
    try {
      const summary = await getForecast();
      ok(res, guardMoney(req, summary), { value_visible: canSeeValue(req) });
    } catch (err) {
      fail(res, err, "Forecast unavailable.");
    }
  }

  static async attribution(req: Request, res: Response): Promise<void> {
    if (!requirePermission(req, res, "leads")) return;
    try {
      const summary = await getAttributionSummary();
      ok(res, guardMoney(req, summary), { value_visible: canSeeValue(req) });
    } catch (err) {
      fail(res, err, "Attribution ledger unavailable.");
    }
  }

  static async recordAttribution(req: Request, res: Response): Promise<void> {
    if (!requirePermission(req, res, "sponsors")) return;
    try {
      const body = req.body || {};
      const row = await recordAttributionTouch({
        personId: typeof body.person_id === "string" ? body.person_id : null,
        dealId: typeof body.deal_id === "string" ? body.deal_id : null,
        sourceChannel: typeof body.source_channel === "string" ? body.source_channel : null,
        campaign: typeof body.campaign === "string" ? body.campaign : null,
        sponsorId: typeof body.sponsor_id === "string" ? body.sponsor_id : null,
        placement: typeof body.placement === "string" ? body.placement : null,
        touchType: ["first", "last", "linear"].includes(body.touch_type) ? body.touch_type : "last",
        weight: Number.isFinite(Number(body.weight)) ? Number(body.weight) : 1,
      });
      res.status(201).json({ success: true, data: row, error: null, meta: {} });
    } catch (err) {
      fail(res, err, "Attribution touch could not be recorded.");
    }
  }

  static async duplicates(req: Request, res: Response): Promise<void> {
    if (!requirePermission(req, res, "leads")) return;
    try {
      const rows = await listDuplicates(req.query.limit ? Number.parseInt(String(req.query.limit), 10) : undefined);
      ok(res, rows, { count: rows.length });
    } catch (err) {
      fail(res, err, "Duplicate queue unavailable.");
    }
  }

  static async resolveDuplicate(req: Request, res: Response): Promise<void> {
    if (!requirePermission(req, res, "leads")) return;
    try {
      const decision = req.body?.decision === "reject" ? "reject" : "merge";
      const result = await resolveDuplicate({
        id: req.params.id,
        decision,
        keepId: typeof req.body?.keep_id === "string" ? req.body.keep_id : undefined,
        actor: actorFrom(req),
      });
      ok(res, result);
    } catch (err) {
      fail(res, err, "Duplicate could not be resolved.");
    }
  }

  static async dataQuality(req: Request, res: Response): Promise<void> {
    if (!requirePermission(req, res, "leads")) return;
    try {
      ok(res, await getDataQuality());
    } catch (err) {
      fail(res, err, "Data quality report unavailable.");
    }
  }

  /** Owner only: pull Turso's legacy retail leads into crm_persons. */
  static async backfill(req: Request, res: Response): Promise<void> {
    const principal = (req as CrmAuthedRequest).crmPrincipal;
    if (!principal?.authorized || !principal.isOwner) {
      res.status(403).json({ success: false, data: null, error: "Owner only.", meta: { code: "OWNER_ONLY" } });
      return;
    }
    try {
      const limit = req.body?.limit ? Number.parseInt(String(req.body.limit), 10) : 500;
      const result = await syncTursoLeads(Number.isFinite(limit) ? limit : 500);
      ok(res, result);
    } catch (err) {
      fail(res, err, "Backfill failed.");
    }
  }
}
