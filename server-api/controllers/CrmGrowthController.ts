/**
 * IFXTrades CRM v2 — Phase 2 controller.
 *
 * Same contract as `CrmOpsController`: the resolved CRM principal decides what
 * a caller sees, money is field-guarded, and erasure is owner-only because it
 * destroys identifying data.
 */

import { Request, Response } from "express";
import { logger } from "../config";
import { CrmAuthedRequest, hasCrmPermission, CrmModulePermission } from "../utils/crmAccess";
import { CrmActor, CrmError } from "../services/crmUnifiedService";
import {
  getEscalationQueue,
  runEscalation,
  getSponsorRoi,
  listConsents,
  setConsent,
  erasePerson,
} from "../services/crmGrowthService";

function ok(res: Response, data: unknown, meta: Record<string, unknown> = {}): void {
  res.status(200).json({ success: true, data, error: null, meta });
}

function fail(res: Response, error: unknown, fallback = "CRM growth request failed."): void {
  if (error instanceof CrmError) {
    res.status(error.status).json({ success: false, data: null, error: error.message, meta: { code: error.code } });
    return;
  }
  logger.error({ err: (error as any)?.message }, `[CrmGrowthController] ${fallback}`);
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

const MONEY_KEYS = new Set([
  "won_value",
  "monthly_retainer",
  "cost_per_lead",
  "return_on_retainer",
  "unattributed_won_value",
  "deal_value",
]);

/** Removes money from a payload for seats without the `sponsors` scope. */
function guardMoney<T>(req: Request, payload: T): T {
  if (hasCrmPermission((req as CrmAuthedRequest).crmPrincipal, "sponsors")) return payload;
  const strip = (value: any): any => {
    if (Array.isArray(value)) return value.map(strip);
    if (!value || typeof value !== "object") return value;
    const copy: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value)) {
      copy[key] = MONEY_KEYS.has(key) ? null : strip(inner);
    }
    return copy;
  };
  return strip(payload) as T;
}

const canSeeValue = (req: Request): boolean =>
  hasCrmPermission((req as CrmAuthedRequest).crmPrincipal, "sponsors");

export class CrmGrowthController {
  /** Read-only: what is breaching right now. */
  static async escalations(req: Request, res: Response): Promise<void> {
    if (!requirePermission(req, res, "leads")) return;
    try {
      const queue = await getEscalationQueue();
      ok(res, guardMoney(req, queue), { value_visible: canSeeValue(req) });
    } catch (err) {
      fail(res, err, "Escalation queue unavailable.");
    }
  }

  /** Applies the SLA policy: escalate breached follow-ups, rush untouched hot leads. */
  static async runEscalations(req: Request, res: Response): Promise<void> {
    if (!requirePermission(req, res, "leads")) return;
    try {
      const body = req.body || {};
      const result = await runEscalation(actorFrom(req), {
        hotIntakeMinutes: body.hot_intake_minutes ? Number.parseInt(String(body.hot_intake_minutes), 10) : undefined,
        maxTasks: body.max_tasks ? Number.parseInt(String(body.max_tasks), 10) : undefined,
      });
      ok(res, result);
    } catch (err) {
      fail(res, err, "Escalation run failed.");
    }
  }

  /** Per-placement spend vs leads vs won value. Requires `sponsors` for money. */
  static async sponsorRoi(req: Request, res: Response): Promise<void> {
    if (!requirePermission(req, res, "leads")) return;
    try {
      const report = await getSponsorRoi({
        from: typeof req.query.from === "string" ? req.query.from : undefined,
        to: typeof req.query.to === "string" ? req.query.to : undefined,
      });
      ok(res, guardMoney(req, report), { value_visible: canSeeValue(req) });
    } catch (err) {
      fail(res, err, "Sponsor ROI unavailable.");
    }
  }

  static async consents(req: Request, res: Response): Promise<void> {
    if (!requirePermission(req, res, "leads")) return;
    try {
      const rows = await listConsents(req.params.id);
      ok(res, rows, { count: rows.length });
    } catch (err) {
      fail(res, err, "Consent ledger unavailable.");
    }
  }

  static async setConsent(req: Request, res: Response): Promise<void> {
    if (!requirePermission(req, res, "leads")) return;
    try {
      const body = req.body || {};
      const status = body.status === "revoked" ? "revoked" : "granted";
      if (!body.purpose || typeof body.purpose !== "string") {
        res.status(400).json({ success: false, data: null, error: "Field 'purpose' is required.", meta: { code: "INVALID_CONSENT" } });
        return;
      }
      const row = await setConsent({
        personId: req.params.id,
        purpose: String(body.purpose).slice(0, 120),
        status,
        lawfulBasis: typeof body.lawful_basis === "string" ? body.lawful_basis.slice(0, 60) : undefined,
        source: typeof body.source === "string" ? body.source.slice(0, 120) : null,
        policyVersion: typeof body.policy_version === "string" ? body.policy_version.slice(0, 60) : null,
        actor: actorFrom(req),
      });
      res.status(201).json({ success: true, data: row, error: null, meta: {} });
    } catch (err) {
      fail(res, err, "Consent could not be recorded.");
    }
  }

  /** Owner only: anonymise a person on a data-subject request. */
  static async erasePerson(req: Request, res: Response): Promise<void> {
    const principal = (req as CrmAuthedRequest).crmPrincipal;
    if (!principal?.authorized || !principal.isOwner) {
      res.status(403).json({ success: false, data: null, error: "Owner only.", meta: { code: "OWNER_ONLY" } });
      return;
    }
    try {
      const result = await erasePerson({
        personId: req.params.id,
        actor: actorFrom(req),
        reason: typeof req.body?.reason === "string" ? req.body.reason.slice(0, 300) : null,
      });
      ok(res, result);
    } catch (err) {
      fail(res, err, "Erasure failed.");
    }
  }
}
