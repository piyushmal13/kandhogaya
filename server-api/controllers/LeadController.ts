import { Request, Response } from "express";
import { logger } from "../config";
import { captureLead } from "../services/leadIntakeService";
import { extractRequestContext } from "../utils/requestContext";
import { recordServerTelemetry, stitchVisitorIdentity } from "./TelemetryController";

/**
 * Legacy universal lead endpoint (`POST /api/leads`).
 *
 * Every public form still posts here. The handler now delegates to the single
 * intake service, which writes the unverified `crm_intake` queue and returns an
 * honest failure when nothing durable was stored — the previous version always
 * answered 200, even when the Supabase insert failed because the columns it
 * wrote did not exist in any migration.
 */
export interface LeadSubmission {
  full_name?: string;
  name?: string;
  email: string;
  telegram_or_phone?: string;
  phone?: string;
  lead_type:
    | "webinar"
    | "manual_10_pass"
    | "auditor"
    | "partner_ib"
    | "broker_pilot"
    | "external"
    | "consultation"
    | "custom_algo"
    | "broker_business_inquiry";
  source_channel?: string;
  campaign_slug?: string;
  sponsor_id?: string;
  tx_hash?: string;
  metadata?: Record<string, unknown>;
  company?: string;
  notes?: string;
  leadType?: string;
}

export class LeadController {
  static async submitLead(req: Request, res: Response): Promise<void> {
    try {
      const body = (req.body || {}) as LeadSubmission;
      const ctx = extractRequestContext(req);
      const visitorId =
        typeof (body as any).visitor_id === "string"
          ? (body as any).visitor_id
          : typeof req.headers["x-visitor-id"] === "string"
            ? req.headers["x-visitor-id"]
            : null;
      const result = await captureLead({
        ...body,
        metadata: {
          ...(body.metadata || {}),
          visitor_id: visitorId,
          ip: ctx.ip,
          ip_hash: ctx.ipHash,
          country: ctx.country,
          region: ctx.region,
          city: ctx.city,
          device_type: ctx.deviceType,
          browser: ctx.browser,
          os: ctx.os,
          user_agent: ctx.userAgent,
        },
      });

      if (!result.ok) {
        logger.warn({ err: result.error }, "[LeadController] intake not persisted");
        res.status(503).json({
          success: false,
          persisted: false,
          data: null,
          error: result.error || "Lead could not be persisted. Please retry.",
          meta: { code: "INTAKE_PERSIST_FAILED" },
        });
        return;
      }

      if (visitorId) {
        void stitchVisitorIdentity({ visitorId, email: body.email, req });
      }
      void recordServerTelemetry(req, [
        {
          visitor_id: visitorId || undefined,
          email: body.email,
          event_type: "lead_submit",
          cta_label: String(body.lead_type || body.leadType || "external"),
          path: typeof (body.metadata as any)?.path === "string" ? (body.metadata as any).path : undefined,
        },
      ]);

      res.status(201).json({
        success: true,
        persisted: true,
        data: {
          intake_id: result.intake_id,
          intent: result.intent,
          deduped: result.deduped,
        },
        error: null,
        meta: { queue: "crm_intake" },
      });
    } catch (err: any) {
      logger.error(`[LeadController] Unhandled error: ${err?.message}`);
      res.status(500).json({ success: false, persisted: false, error: "Server error processing request." });
    }
  }
}
