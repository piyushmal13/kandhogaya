/**
 * IFXTrades CRM v2 — Intake Controller
 *
 * POST /api/v2/intake              public capture into the unverified queue
 * GET  /api/v2/intake              owner / invited seat only
 * PATCH /api/v2/intake/:id         review note or status transition
 * POST /api/v2/intake/:id/promote  creates the CRM contact under the acting seat
 * POST /api/v2/intake/:id/discard  closes the lead without creating a contact
 */

import { Request, Response } from "express";
import { supabaseAdmin } from "../utils/supabase";
import { logger } from "../config";
import { captureLead, normalizeEmail } from "../services/leadIntakeService";
import { CrmService, CrmSegment } from "../../src/services/crmService";
import { CrmAuthedRequest, resolveOwnerUserId } from "../utils/crmAccess";
import { extractRequestContext } from "../utils/requestContext";
import { recordServerTelemetry, stitchVisitorIdentity } from "./TelemetryController";

const VALID_SEGMENTS: readonly CrmSegment[] = ["trader", "ib_partner", "b2b_client"];

function envelopeError(res: Response, status: number, error: string, code?: string): void {
  res.status(status).json({ success: false, data: null, error, meta: code ? { code } : {} });
}

async function forwardToIntegrations(payload: Record<string, unknown>): Promise<void> {
  const n8nWebhookUrl = process.env.N8N_WEBHOOK_URL;
  if (n8nWebhookUrl) {
    try {
      await fetch(n8nWebhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, _ifx_event: "lead.submitted" }),
        signal: AbortSignal.timeout(4000),
      });
    } catch (err: any) {
      logger.warn({ err: err?.message }, "[IntakeController] n8n forward failed");
    }
  }

  const sponsorId = payload.sponsor_id;
  if (typeof sponsorId === "string" && sponsorId) {
    try {
      const { data } = await supabaseAdmin
        .from("webinar_sponsors")
        .select("webhook_forward_url")
        .eq("id", sponsorId)
        .maybeSingle();
      if (data?.webhook_forward_url) {
        await fetch(data.webhook_forward_url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...payload, _ifx_event: "sponsor.lead.attributed" }),
          signal: AbortSignal.timeout(4000),
        });
      }
    } catch {
      // Non-blocking: sponsor relay must never fail the capture.
    }
  }
}

export class IntakeController {
  /** Public. Writes only to the unverified queue — never to an owned pipeline. */
  static async capture(req: Request, res: Response): Promise<void> {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const email = normalizeEmail(body.email);
      if (!email) {
        envelopeError(res, 400, "A valid email address is required.", "INVALID_EMAIL");
        return;
      }

      const ctx = extractRequestContext(req);
      const visitorId =
        typeof body.visitor_id === "string"
          ? body.visitor_id
          : typeof req.headers["x-visitor-id"] === "string"
            ? req.headers["x-visitor-id"]
            : null;
      const result = await captureLead({
        ...(body as any),
        email,
        metadata: {
          ...((body.metadata as Record<string, unknown>) || {}),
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
        // Honest failure: the caller must retry or surface the problem.
        envelopeError(res, 503, result.error || "Lead could not be persisted.", "INTAKE_PERSIST_FAILED");
        return;
      }

      if (visitorId) {
        void stitchVisitorIdentity({ visitorId, email, req });
      }
      void recordServerTelemetry(req, [
        {
          visitor_id: visitorId || undefined,
          email,
          event_type: "intake_submit",
          cta_label: String(body.lead_type || body.leadType || "external"),
        },
      ]);

      void forwardToIntegrations({
        email,
        full_name: body.full_name || body.name || null,
        lead_type: body.lead_type || body.leadType || "external",
        source_channel: body.source_channel || body.channel || "direct",
        campaign_slug: body.campaign_slug || body.campaign || null,
        sponsor_id: body.sponsor_id || null,
        notes: body.notes || null,
        intake_id: result.intake_id,
        intent_score: result.intent.score,
        intent_tier: result.intent.tier,
        company: body.company || null,
        phone_or_telegram: body.telegram_or_phone || body.phone || null,
      });

      res.status(201).json({
        success: true,
        data: {
          intake_id: result.intake_id,
          persisted: true,
          deduped: result.deduped,
          intent: result.intent,
        },
        error: null,
        meta: { queue: "crm_intake" },
      });
    } catch (err: any) {
      logger.error({ err: err?.message }, "[IntakeController.capture] unhandled");
      envelopeError(res, 500, "Internal error processing intake.", "INTAKE_INTERNAL");
    }
  }

  /** Owner / invited seat only. */
  static async list(req: Request, res: Response): Promise<void> {
    try {
      const status = typeof req.query.status === "string" ? req.query.status : "";
      const tier = typeof req.query.tier === "string" ? req.query.tier : "";
      const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
      const limitRaw = Number.parseInt(String(req.query.limit || "100"), 10);
      const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 200) : 100;

      let query = supabaseAdmin
        .from("crm_intake")
        .select(
          "id, email, full_name, phone_or_telegram, lead_type, segment, source_channel, campaign_slug, sponsor_id, intent_score, intent_tier, intent_reasons, status, submission_count, first_seen_at, last_seen_at, promoted_contact_id, owner_note, metadata_json, visitor_id, last_ip, last_country, last_region, last_city, last_user_agent, last_seen_path"
        )
        .order("intent_score", { ascending: false })
        .order("last_seen_at", { ascending: false })
        .limit(limit);

      if (status && ["new", "reviewing", "promoted", "discarded"].includes(status)) {
        query = query.eq("status", status);
      }
      if (tier && ["hot", "warm", "cold"].includes(tier)) {
        query = query.eq("intent_tier", tier);
      }
      if (search) {
        query = query.or(`email.ilike.%${search}%,full_name.ilike.%${search}%`);
      }

      const { data, error } = await query;
      if (error) throw new Error(error.message);

      res.status(200).json({
        success: true,
        data: data || [],
        error: null,
        meta: { count: (data || []).length, queue: "crm_intake" },
      });
    } catch (err: any) {
      logger.error({ err: err?.message }, "[IntakeController.list] failed");
      envelopeError(res, 503, "Intake queue unavailable.", "INTAKE_QUEUE_UNAVAILABLE");
    }
  }

  static async review(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id;
      const status = typeof req.body?.status === "string" ? req.body.status : "";
      const note = typeof req.body?.owner_note === "string" ? req.body.owner_note.slice(0, 2000) : undefined;

      const updates: Record<string, unknown> = {};
      if (["new", "reviewing"].includes(status)) updates.status = status;
      if (note !== undefined) updates.owner_note = note;
      if (Object.keys(updates).length === 0) {
        envelopeError(res, 400, "Nothing to update. Provide status or owner_note.", "INVALID_UPDATE");
        return;
      }

      const { data, error } = await supabaseAdmin
        .from("crm_intake")
        .update(updates)
        .eq("id", id)
        .select("id, status, owner_note")
        .maybeSingle();

      if (error) throw new Error(error.message);
      if (!data) {
        envelopeError(res, 404, "Intake record not found.", "NOT_FOUND");
        return;
      }

      res.status(200).json({ success: true, data, error: null, meta: {} });
    } catch (err: any) {
      logger.error({ err: err?.message }, "[IntakeController.review] failed");
      envelopeError(res, 503, "Intake queue unavailable.", "INTAKE_QUEUE_UNAVAILABLE");
    }
  }

  static async promote(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id;
      const principal = (req as CrmAuthedRequest).crmPrincipal;
      const ownerId = principal?.userId || (await resolveOwnerUserId());
      if (!ownerId) {
        envelopeError(res, 409, "No CRM owner identity is configured for this deployment.", "OWNER_UNRESOLVED");
        return;
      }

      const { data: intake, error: readError } = await supabaseAdmin
        .from("crm_intake")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (readError) throw new Error(readError.message);
      if (!intake) {
        envelopeError(res, 404, "Intake record not found.", "NOT_FOUND");
        return;
      }
      if (intake.status === "promoted" && intake.promoted_contact_id) {
        envelopeError(res, 409, "This lead is already in the CRM pipeline.", "ALREADY_PROMOTED");
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const requestedSegment = typeof body.segment === "string" ? body.segment : intake.segment;
      const segment: CrmSegment = (VALID_SEGMENTS as readonly string[]).includes(requestedSegment)
        ? (requestedSegment as CrmSegment)
        : "trader";

      const crmService = new CrmService(supabaseAdmin);
      const resolvedFullName =
        (typeof body.name === "string" && body.name.trim()) || intake.full_name || intake.email;
      const contact = await crmService.createContact(ownerId, {
        name: resolvedFullName,
        email: intake.email,
        phone_or_telegram: intake.phone_or_telegram || undefined,
        source: `intake:${intake.source_channel || "direct"}`,
        segment,
        stage: "new",
        status: "active",
        notes:
          (typeof body.notes === "string" && body.notes.trim()) ||
          `Promoted from intake queue. Intent ${intake.intent_score}/100 (${intake.intent_tier}).`,
        metadata_json: {
          intake_id: intake.id,
          intent_score: intake.intent_score,
          intent_tier: intake.intent_tier,
          intent_reasons: intake.intent_reasons || [],
          campaign_slug: intake.campaign_slug,
          sponsor_id: intake.sponsor_id,
          promoted_by: principal?.email || null,
          promoted_at: new Date().toISOString(),
          visitor_id: intake.visitor_id || (intake.metadata_json as any)?.visitor_id || null,
          last_ip: intake.last_ip || (intake.metadata_json as any)?.ip || null,
          last_country: intake.last_country || (intake.metadata_json as any)?.country || null,
          last_city: intake.last_city || (intake.metadata_json as any)?.city || null,
        },
      });

      // Mirror / upsert canonical crm_persons row so Person360 & Unified CRM reflect promoted lead immediately
      let promotedPersonId: string | null = null;
      try {
        const cleanEmail = String(intake.email || "").trim().toLowerCase();
        const { data: existingPerson } = await supabaseAdmin
          .from("crm_persons")
          .select("id")
          .eq("email_normalized", cleanEmail)
          .maybeSingle();

        const personPatch = {
          full_name: resolvedFullName,
          phone: intake.phone_or_telegram || null,
          segment,
          source_channel: intake.source_channel || "direct",
          visitor_id: intake.visitor_id || (intake.metadata_json as any)?.visitor_id || null,
          last_ip: intake.last_ip || (intake.metadata_json as any)?.ip || null,
          last_ip_hash: intake.last_ip_hash || (intake.metadata_json as any)?.ip_hash || null,
          last_country: intake.last_country || (intake.metadata_json as any)?.country || null,
          last_region: intake.last_region || (intake.metadata_json as any)?.region || null,
          last_city: intake.last_city || (intake.metadata_json as any)?.city || null,
          last_user_agent: intake.last_user_agent || (intake.metadata_json as any)?.user_agent || null,
        };

        if (existingPerson?.id) {
          promotedPersonId = String(existingPerson.id);
          await supabaseAdmin.from("crm_persons").update(personPatch).eq("id", promotedPersonId);
        } else {
          const { data: insertedPerson } = await supabaseAdmin
            .from("crm_persons")
            .insert([
              {
                email: cleanEmail,
                ...personPatch,
                owner_email: principal?.email || null,
              },
            ])
            .select("id")
            .maybeSingle();
          if (insertedPerson?.id) promotedPersonId = String(insertedPerson.id);
        }

        if (promotedPersonId && (intake.visitor_id || (intake.metadata_json as any)?.visitor_id)) {
          await stitchVisitorIdentity({
            visitorId: String(intake.visitor_id || (intake.metadata_json as any)?.visitor_id),
            email: cleanEmail,
            personId: promotedPersonId,
          });
        }
      } catch (personErr: any) {
        logger.warn({ err: personErr?.message }, "[IntakeController.promote] crm_persons sync skipped");
      }

      const { error: updateError } = await supabaseAdmin
        .from("crm_intake")
        .update({
          status: "promoted",
          promoted_contact_id: contact.id,
          last_seen_at: new Date().toISOString(),
        })
        .eq("id", id);
      if (updateError) {
        logger.warn({ err: updateError.message }, "[IntakeController.promote] intake status update failed");
      }

      try {
        await crmService.createActivity(ownerId, {
          activity_type: "system",
          contact_id: contact.id,
          summary: `Lead promoted from intake queue (${intake.intent_tier}, ${intake.intent_score}/100).`,
          metadata_json: {
            intake_id: intake.id,
            actor_email: principal?.email || null,
            actor_role: principal?.role || null,
            reasons: intake.intent_reasons || [],
          },
        });
      } catch (err: any) {
        logger.warn({ err: err?.message }, "[IntakeController.promote] activity log skipped");
      }

      try {
        await supabaseAdmin.from("crm_intake_events").insert([
          {
            intake_id: intake.id,
            event_type: "promoted",
            payload: { contact_id: contact.id, actor: principal?.email || null },
          },
        ]);
      } catch {
        // audit append is best effort
      }

      res.status(201).json({
        success: true,
        data: { intake_id: intake.id, contact },
        error: null,
        meta: { promoted: true },
      });
    } catch (err: any) {
      logger.error({ err: err?.message }, "[IntakeController.promote] failed");
      envelopeError(res, 500, err?.message || "Failed to promote intake record.", "PROMOTE_FAILED");
    }
  }

  static async discard(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id;
      const principal = (req as CrmAuthedRequest).crmPrincipal;
      const reason = typeof req.body?.reason === "string" ? req.body.reason.slice(0, 2000) : null;

      const { data, error } = await supabaseAdmin
        .from("crm_intake")
        .update({ status: "discarded", owner_note: reason })
        .eq("id", id)
        .eq("status", "new")
        .select("id, status")
        .maybeSingle();

      if (error) throw new Error(error.message);
      if (!data) {
        envelopeError(res, 409, "Only un-promoted, new intake records can be discarded.", "NOT_DISCARDABLE");
        return;
      }

      try {
        await supabaseAdmin.from("crm_intake_events").insert([
          {
            intake_id: id,
            event_type: "discarded",
            payload: { reason, actor: principal?.email || null },
          },
        ]);
      } catch {
        // audit append is best effort
      }

      res.status(200).json({ success: true, data, error: null, meta: {} });
    } catch (err: any) {
      logger.error({ err: err?.message }, "[IntakeController.discard] failed");
      envelopeError(res, 503, "Intake queue unavailable.", "INTAKE_QUEUE_UNAVAILABLE");
    }
  }
}
