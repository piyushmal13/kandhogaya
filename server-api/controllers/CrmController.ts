/**
 * IFXTrades Business OS — CRM Controller
 * Handles authenticated API routes for CRM contacts, deals, activities, and pipeline metrics.
 * Integrates with IntegrationsService for webhook dispatching and enforces strict RLS & standard envelopes.
 */

import { Request, Response } from "express";
import { CrmService, CrmSegment, CrmContactStage, CrmContactStatus, CrmPipelineStage, CrmDealStatus, CrmActivityType, StaleEditConflictError } from "../../src/services/crmService";
import {
  createLeadCreatedEvent,
  createDealStageChangedEvent,
  dispatchWebhookEvent,
} from "../../src/services/integrationsService";
import { logger } from "../config";
import { supabaseAdmin } from "../utils/supabase";
import { resolveCrmPrincipal, resolveOwnerUserId, type CrmAuthedRequest } from "../utils/crmAccess";

async function getAuthenticatedUserId(req: Request): Promise<string | null> {
  const crmReq = req as CrmAuthedRequest;
  const principal = crmReq.crmPrincipal ?? (await resolveCrmPrincipal(req));
  crmReq.crmPrincipal = principal;

  if (principal.authorized) {
    if (principal.authMethod === "admin_key" || principal.authMethod === "email_staff") {
      return (await resolveOwnerUserId()) || principal.userId || null;
    }
    if (principal.userId) return principal.userId;
    return await resolveOwnerUserId();
  }

  const user = (req as any).user;
  return user?.id || user?.sub || null;
}

function getCrmService(req: Request): CrmService {
  const crmReq = req as CrmAuthedRequest;
  const principal = crmReq.crmPrincipal;
  if (principal?.authorized && (principal.authMethod === "admin_key" || principal.authMethod === "email_staff")) {
    return new CrmService(supabaseAdmin);
  }
  const authedClient = (req as any).supabase;
  return new CrmService(authedClient || supabaseAdmin);
}

export class CrmController {
  // ── Contacts ─────────────────────────────────────────────────────────────

  static async getContacts(req: Request, res: Response): Promise<void> {
    try {
      const ownerId = await getAuthenticatedUserId(req);
      if (!ownerId) {
        res.status(401).json({ success: false, data: null, error: "Unauthorized: Missing user identity", meta: {} });
        return;
      }

      const segment = req.query.segment as CrmSegment | undefined;
      const stage = req.query.stage as CrmContactStage | undefined;
      const status = req.query.status as CrmContactStatus | undefined;
      const search = req.query.search as string | undefined;

      const crmService = getCrmService(req);
      const contacts = await crmService.getContacts(ownerId, { segment, stage, status, search });

      res.status(200).json({
        success: true,
        data: contacts,
        error: null,
        meta: { count: contacts.length },
      });
    } catch (err: any) {
      logger.error({ err }, "[CrmController.getContacts] Error");
      res.status(503).json({ success: false, data: null, error: err.message || "Failed to fetch contacts", meta: {} });
    }
  }

  static async createContact(req: Request, res: Response): Promise<void> {
    try {
      const ownerId = await getAuthenticatedUserId(req);
      if (!ownerId) {
        res.status(401).json({ success: false, data: null, error: "Unauthorized: Missing user identity", meta: {} });
        return;
      }

      const {
        name,
        email,
        phone_or_telegram,
        source,
        segment,
        stage,
        status,
        notes,
        metadata_json,
        ref,
        campaign,
        campaign_slug,
        channel,
        source_channel,
        sponsor,
        sponsor_id,
      } = req.body || {};
      if (!name || typeof name !== "string" || !name.trim()) {
        res.status(400).json({ success: false, data: null, error: "Contact 'name' is required", meta: {} });
        return;
      }
      if (!email || typeof email !== "string" || !email.includes("@")) {
        res.status(400).json({ success: false, data: null, error: "A valid 'email' is required", meta: {} });
        return;
      }

      const attributionMeta: Record<string, unknown> = {};
      if (typeof ref === "string" && ref.trim()) attributionMeta.ref = ref.trim();
      const resolvedCampaign = (typeof campaign_slug === "string" && campaign_slug.trim()) || (typeof campaign === "string" && campaign.trim()) || "";
      if (resolvedCampaign) attributionMeta.campaign = resolvedCampaign;
      const resolvedChannel = (typeof source_channel === "string" && source_channel.trim()) || (typeof channel === "string" && channel.trim()) || "";
      if (resolvedChannel) attributionMeta.channel = resolvedChannel;
      const resolvedSponsor = (typeof sponsor_id === "string" && sponsor_id.trim()) || (typeof sponsor === "string" && sponsor.trim()) || "";
      if (resolvedSponsor) attributionMeta.sponsor = resolvedSponsor;

      const crmService = getCrmService(req);
      const contact = await crmService.createContact(ownerId, {
        name: name.trim(),
        email: email.trim(),
        phone_or_telegram,
        source: source || resolvedChannel || "crm_direct",
        segment: segment || "trader",
        stage: stage || "new",
        status: status || "active",
        notes,
        metadata_json: Object.keys(attributionMeta).length > 0
          ? { ...(metadata_json || {}), ...attributionMeta }
          : metadata_json,
      });

      // Asynchronous event dispatch for outbound integrations (n8n/Slack/Zapier)
      const event = createLeadCreatedEvent({
        contact_id: contact.id,
        name: contact.name,
        email: contact.email,
        segment: contact.segment,
        source: contact.source,
        owner_id: contact.owner_id,
        phone_or_telegram: contact.phone_or_telegram,
        notes: contact.notes,
        metadata: contact.metadata_json,
      });

      dispatchWebhookEvent(event).catch((dispatchErr) => {
        logger.warn(`[CrmController.createContact] Webhook dispatch warning: ${dispatchErr?.message}`);
      });

      res.status(201).json({
        success: true,
        data: contact,
        error: null,
        meta: {},
      });
    } catch (err: any) {
      logger.error({ err }, "[CrmController.createContact] Error");
      res.status(503).json({ success: false, data: null, error: err.message || "Failed to create contact", meta: {} });
    }
  }

  static async getContactById(req: Request, res: Response): Promise<void> {
    try {
      const ownerId = await getAuthenticatedUserId(req);
      if (!ownerId) {
        res.status(401).json({ success: false, data: null, error: "Unauthorized: Missing user identity", meta: {} });
        return;
      }

      const { id } = req.params;
      const crmService = getCrmService(req);
      const contact = await crmService.getContactById(id, ownerId);

      if (!contact) {
        res.status(404).json({ success: false, data: null, error: "Contact not found", meta: {} });
        return;
      }

      res.status(200).json({
        success: true,
        data: contact,
        error: null,
        meta: {},
      });
    } catch (err: any) {
      logger.error({ err }, "[CrmController.getContactById] Error");
      res.status(503).json({ success: false, data: null, error: err.message || "Failed to fetch contact", meta: {} });
    }
  }

  static async updateContact(req: Request, res: Response): Promise<void> {
    try {
      const ownerId = await getAuthenticatedUserId(req);
      if (!ownerId) {
        res.status(401).json({ success: false, data: null, error: "Unauthorized: Missing user identity", meta: {} });
        return;
      }

      const { id } = req.params;
      const crmService = getCrmService(req);
      const updated = await crmService.updateContact(id, ownerId, req.body || {});

      res.status(200).json({
        success: true,
        data: updated,
        error: null,
        meta: {},
      });
    } catch (err: any) {
      logger.error({ err }, "[CrmController.updateContact] Error");
      res.status(503).json({ success: false, data: null, error: err.message || "Failed to update contact", meta: {} });
    }
  }

  static async deleteContact(req: Request, res: Response): Promise<void> {
    try {
      const ownerId = await getAuthenticatedUserId(req);
      if (!ownerId) {
        res.status(401).json({ success: false, data: null, error: "Unauthorized: Missing user identity", meta: {} });
        return;
      }

      const { id } = req.params;
      const crmService = getCrmService(req);
      await crmService.deleteContact(id, ownerId);

      res.status(200).json({
        success: true,
        data: { id, deleted: true },
        error: null,
        meta: {},
      });
    } catch (err: any) {
      logger.error({ err }, "[CrmController.deleteContact] Error");
      res.status(503).json({ success: false, data: null, error: err.message || "Failed to delete contact", meta: {} });
    }
  }

  // ── Deals & Partner Pipelines ────────────────────────────────────────────

  static async getDeals(req: Request, res: Response): Promise<void> {
    try {
      const ownerId = await getAuthenticatedUserId(req);
      if (!ownerId) {
        res.status(401).json({ success: false, data: null, error: "Unauthorized: Missing user identity", meta: {} });
        return;
      }

      const stage = req.query.stage as CrmPipelineStage | undefined;
      const status = req.query.status as CrmDealStatus | undefined;
      const contact_id = req.query.contact_id as string | undefined;

      const crmService = getCrmService(req);
      const deals = await crmService.getDeals(ownerId, { stage, status, contact_id });

      res.status(200).json({
        success: true,
        data: deals,
        error: null,
        meta: { count: deals.length },
      });
    } catch (err: any) {
      logger.error({ err }, "[CrmController.getDeals] Error");
      res.status(503).json({ success: false, data: null, error: err.message || "Failed to fetch deals", meta: {} });
    }
  }

  static async createDeal(req: Request, res: Response): Promise<void> {
    try {
      const ownerId = await getAuthenticatedUserId(req);
      if (!ownerId) {
        res.status(401).json({ success: false, data: null, error: "Unauthorized: Missing user identity", meta: {} });
        return;
      }

      const { contact_id, title, pipeline_stage, deal_value, commission_model, status, notes, metadata_json } = req.body || {};
      if (!contact_id || typeof contact_id !== "string") {
        res.status(400).json({ success: false, data: null, error: "Field 'contact_id' is required", meta: {} });
        return;
      }
      if (!title || typeof title !== "string" || !title.trim()) {
        res.status(400).json({ success: false, data: null, error: "Deal 'title' is required", meta: {} });
        return;
      }

      const crmService = getCrmService(req);
      const deal = await crmService.createDeal(ownerId, {
        contact_id,
        title: title.trim(),
        pipeline_stage: pipeline_stage || "lead",
        deal_value: typeof deal_value === "number" ? deal_value : Number(deal_value) || 0,
        commission_model: commission_model || "cpa",
        status: status || "open",
        notes,
        metadata_json,
      });

      res.status(201).json({
        success: true,
        data: deal,
        error: null,
        meta: {},
      });
    } catch (err: any) {
      logger.error({ err }, "[CrmController.createDeal] Error");
      res.status(503).json({ success: false, data: null, error: err.message || "Failed to create deal", meta: {} });
    }
  }

  static async getDealById(req: Request, res: Response): Promise<void> {
    try {
      const ownerId = await getAuthenticatedUserId(req);
      if (!ownerId) {
        res.status(401).json({ success: false, data: null, error: "Unauthorized: Missing user identity", meta: {} });
        return;
      }

      const { id } = req.params;
      const crmService = getCrmService(req);
      const deal = await crmService.getDealById(id, ownerId);

      if (!deal) {
        res.status(404).json({ success: false, data: null, error: "Deal not found", meta: {} });
        return;
      }

      res.status(200).json({
        success: true,
        data: deal,
        error: null,
        meta: {},
      });
    } catch (err: any) {
      logger.error({ err }, "[CrmController.getDealById] Error");
      res.status(503).json({ success: false, data: null, error: err.message || "Failed to fetch deal", meta: {} });
    }
  }

  static async updateDeal(req: Request, res: Response): Promise<void> {
    try {
      const ownerId = await getAuthenticatedUserId(req);
      if (!ownerId) {
        res.status(401).json({ success: false, data: null, error: "Unauthorized: Missing user identity", meta: {} });
        return;
      }

      const { id } = req.params;
      const crmService = getCrmService(req);

      const existing = await crmService.getDealById(id, ownerId);
      const updated = await crmService.updateDeal(id, ownerId, req.body || {});

      // If pipeline stage transitioned, emit `deal.stage_changed` event
      if (existing && req.body?.pipeline_stage && req.body.pipeline_stage !== existing.pipeline_stage) {
        const event = createDealStageChangedEvent({
          deal_id: updated.id,
          contact_id: updated.contact_id,
          title: updated.title,
          previous_stage: existing.pipeline_stage,
          new_stage: updated.pipeline_stage,
          deal_value: updated.deal_value,
          status: updated.status,
          owner_id: updated.owner_id,
          metadata: updated.metadata_json,
        });

        dispatchWebhookEvent(event).catch((dispatchErr) => {
          logger.warn(`[CrmController.updateDeal] Webhook dispatch warning: ${dispatchErr?.message}`);
        });
      }

      res.status(200).json({
        success: true,
        data: updated,
        error: null,
        meta: {},
      });
    } catch (err: any) {
      logger.error({ err }, "[CrmController.updateDeal] Error");
      res.status(503).json({ success: false, data: null, error: err.message || "Failed to update deal", meta: {} });
    }
  }

  static async deleteDeal(req: Request, res: Response): Promise<void> {
    try {
      const ownerId = await getAuthenticatedUserId(req);
      if (!ownerId) {
        res.status(401).json({ success: false, data: null, error: "Unauthorized: Missing user identity", meta: {} });
        return;
      }

      const { id } = req.params;
      const crmService = getCrmService(req);
      await crmService.deleteDeal(id, ownerId);

      res.status(200).json({
        success: true,
        data: { id, deleted: true },
        error: null,
        meta: {},
      });
    } catch (err: any) {
      logger.error({ err }, "[CrmController.deleteDeal] Error");
      res.status(503).json({ success: false, data: null, error: err.message || "Failed to delete deal", meta: {} });
    }
  }

  // ── Activities & Audit Trail ─────────────────────────────────────────────

  static async getActivities(req: Request, res: Response): Promise<void> {
    try {
      const ownerId = await getAuthenticatedUserId(req);
      if (!ownerId) {
        res.status(401).json({ success: false, data: null, error: "Unauthorized: Missing user identity", meta: {} });
        return;
      }

      const contact_id = req.query.contact_id as string | undefined;
      const deal_id = req.query.deal_id as string | undefined;
      const activity_type = req.query.activity_type as CrmActivityType | undefined;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : undefined;

      const crmService = getCrmService(req);
      const activities = await crmService.getActivities(ownerId, { contact_id, deal_id, activity_type, limit });

      res.status(200).json({
        success: true,
        data: activities,
        error: null,
        meta: { count: activities.length },
      });
    } catch (err: any) {
      logger.error({ err }, "[CrmController.getActivities] Error");
      res.status(503).json({ success: false, data: null, error: err.message || "Failed to fetch activities", meta: {} });
    }
  }

  static async createActivity(req: Request, res: Response): Promise<void> {
    try {
      const ownerId = await getAuthenticatedUserId(req);
      if (!ownerId) {
        res.status(401).json({ success: false, data: null, error: "Unauthorized: Missing user identity", meta: {} });
        return;
      }

      const { contact_id, deal_id, activity_type, summary, metadata_json } = req.body || {};
      if (!summary || typeof summary !== "string" || !summary.trim()) {
        res.status(400).json({ success: false, data: null, error: "Activity 'summary' is required", meta: {} });
        return;
      }

      const crmService = getCrmService(req);
      const activity = await crmService.logActivity(ownerId, {
        contact_id,
        deal_id,
        activity_type: activity_type || "note",
        summary: summary.trim(),
        metadata_json,
      });

      res.status(201).json({
        success: true,
        data: activity,
        error: null,
        meta: {},
      });
    } catch (err: any) {
      logger.error({ err }, "[CrmController.createActivity] Error");
      res.status(503).json({ success: false, data: null, error: err.message || "Failed to log activity", meta: {} });
    }
  }

  // ── Contact Conversion & Lifecycle ──────────────────────────────────────

  static async convertContactToDeal(req: Request, res: Response): Promise<void> {
    try {
      const ownerId = await getAuthenticatedUserId(req);
      if (!ownerId) {
        res.status(401).json({ success: false, data: null, error: "Unauthorized: Missing user identity", meta: {} });
        return;
      }

      const { id } = req.params;
      const crmService = getCrmService(req);
      const result = await crmService.convertLeadToDeal(id, ownerId, req.body || {});

      // Asynchronous event dispatch for outbound integrations
      const event = createDealStageChangedEvent({
        deal_id: result.deal.id,
        contact_id: result.contact.id,
        title: result.deal.title,
        previous_stage: "lead",
        new_stage: result.deal.pipeline_stage,
        deal_value: result.deal.deal_value,
        status: result.deal.status,
        owner_id: result.deal.owner_id,
        metadata: { converted_from_contact: true, ...result.deal.metadata_json },
      });

      dispatchWebhookEvent(event, {
        ownerId,
        supabase: (req as any).supabase,
      }).catch((dispatchErr) => {
        logger.warn(`[CrmController.convertContactToDeal] Webhook warning: ${dispatchErr?.message}`);
      });

      res.status(201).json({
        success: true,
        data: result,
        error: null,
        meta: {},
      });
    } catch (err: any) {
      logger.error({ err }, "[CrmController.convertContactToDeal] Error");
      res.status(400).json({ success: false, data: null, error: err.message || "Failed to convert contact to deal", meta: {} });
    }
  }

  // ── Outbound Webhook Test & Manual Dispatch ──────────────────────────────

  static async dispatchManualEvent(req: Request, res: Response): Promise<void> {
    try {
      const ownerId = await getAuthenticatedUserId(req);
      if (!ownerId) {
        res.status(401).json({ success: false, data: null, error: "Unauthorized: Missing user identity", meta: {} });
        return;
      }

      const { eventType = "lead.created", payload = {}, webhookUrl } = req.body || {};

      let event: any;
      if (eventType === "deal.stage_changed") {
        event = createDealStageChangedEvent({
          deal_id: payload.deal_id || `manual-${Date.now()}`,
          contact_id: payload.contact_id || `manual-c-${Date.now()}`,
          title: payload.title || "Manual Test Deal",
          previous_stage: payload.previous_stage || "lead",
          new_stage: payload.new_stage || "discovery",
          deal_value: Number(payload.deal_value) || 10000,
          status: payload.status || "open",
          owner_id: ownerId,
          metadata: payload.metadata || {},
        });
      } else {
        event = createLeadCreatedEvent({
          contact_id: payload.contact_id || `manual-${Date.now()}`,
          name: payload.name || "Test Trader Contact",
          email: payload.email || "test.trader@ifxtrades.com",
          segment: payload.segment || "trader",
          source: payload.source || "manual_test",
          owner_id: ownerId,
          notes: payload.notes || "Manual webhook test dispatch",
          metadata: payload.metadata || {},
        });
      }

      const dispatchResult = await dispatchWebhookEvent(event, {
        webhookUrl,
        ownerId,
        supabase: (req as any).supabase,
      });

      res.status(200).json({
        success: true,
        data: dispatchResult,
        error: null,
        meta: {
          idempotency_key: dispatchResult.idempotency_key,
          is_retryable: dispatchResult.isRetryable,
        },
      });
    } catch (err: any) {
      logger.error({ err }, "[CrmController.dispatchManualEvent] Error");
      res.status(503).json({ success: false, data: null, error: err.message || "Manual webhook dispatch failed", meta: {} });
    }
  }

  // ── Pipeline Summary Metrics ─────────────────────────────────────────────

  static async getMetrics(req: Request, res: Response): Promise<void> {
    try {
      const ownerId = await getAuthenticatedUserId(req);
      if (!ownerId) {
        res.status(401).json({ success: false, data: null, error: "Unauthorized: Missing user identity", meta: {} });
        return;
      }

      const crmService = getCrmService(req);
      const metrics = await crmService.getPipelineMetrics(ownerId);

      res.status(200).json({
        success: true,
        data: metrics,
        error: null,
        meta: {},
      });
    } catch (err: any) {
      logger.error({ err }, "[CrmController.getMetrics] Error");
      res.status(503).json({ success: false, data: null, error: err.message || "Failed to compute CRM metrics", meta: {} });
    }
  }

  // ── Public Progressive Session & UTM Identity Capture ───────────────────

  static async identifyContact(req: Request, res: Response): Promise<void> {
    try {
      const {
        email,
        name,
        phone_or_telegram,
        segment,
        source,
        notes,
        utm_source,
        utm_campaign,
        utm_medium,
        ref,
        campaign,
        campaign_slug,
        channel,
        source_channel,
        sponsor,
        sponsor_id,
        first_ref,
        first_campaign,
        landing_path,
        visitor_id,
        session_id,
      } = req.body || {};
      if (!email || typeof email !== "string" || !email.includes("@")) {
        res.status(400).json({ success: false, data: null, error: "A valid email is required for identification", meta: {} });
        return;
      }

      const cleanEmail = email.trim().toLowerCase();
      const cleanName = typeof name === "string" && name.trim() ? name.trim() : cleanEmail.split("@")[0];
      const validSegments = ["trader", "ib_partner", "b2b_client"];
      const targetSegment = validSegments.includes(segment) ? segment : "trader";

      const resolvedRef = ref || utm_source || null;
      const resolvedCampaign = campaign_slug || campaign || utm_campaign || null;
      const resolvedChannel = source_channel || channel || utm_medium || null;
      const resolvedSponsor = sponsor_id || sponsor || null;

      const metadata = {
        identified_at: new Date().toISOString(),
        utm_source: utm_source || resolvedRef,
        utm_campaign: utm_campaign || resolvedCampaign,
        utm_medium: utm_medium || resolvedChannel,
        ref: resolvedRef,
        campaign: resolvedCampaign,
        channel: resolvedChannel,
        sponsor: resolvedSponsor,
        first_ref: first_ref || null,
        first_campaign: first_campaign || null,
        landing_path: landing_path || null,
        visitor_id: visitor_id || null,
        session_id: session_id || null,
      };

      try {
        const principal = (req as any).crmPrincipal;
        const ownerId: string | null =
          principal?.userId || (await resolveOwnerUserId());
        if (!ownerId) {
          res.status(409).json({
            success: false,
            data: null,
            error: "No CRM owner identity is configured for this deployment.",
            meta: { code: "OWNER_UNRESOLVED" },
          });
          return;
        }

        const existing = await supabaseAdmin
          .from("crm_leads_contacts")
          .select("id, metadata_json")
          .eq("email", cleanEmail)
          .maybeSingle();

        if (existing.data?.id) {
          const merged = { ...(existing.data.metadata_json || {}), ...metadata };
          const { error: updateErr } = await supabaseAdmin
            .from("crm_leads_contacts")
            .update({
              name: cleanName || undefined,
              phone_or_telegram: phone_or_telegram || undefined,
              segment: targetSegment,
              metadata_json: merged,
              updated_at: new Date().toISOString(),
            })
            .eq("id", existing.data.id);

          if (updateErr) {
            logger.error({ err: updateErr.message }, "[CrmController.identifyContact] update failed");
            res.status(503).json({
              success: false,
              data: null,
              error: "Identity capture update could not be persisted.",
              meta: { code: "IDENTIFY_PERSIST_FAILED" },
            });
            return;
          }

          res.status(200).json({
            success: true,
            data: { id: existing.data.id, email: cleanEmail, status: "updated", segment: targetSegment },
            error: null,
            meta: { identified: true },
          });
          return;
        }

        const inserted = await supabaseAdmin
          .from("crm_leads_contacts")
          .insert([{
            owner_id: ownerId,
            name: cleanName,
            email: cleanEmail,
            phone_or_telegram: phone_or_telegram || null,
            source: source || resolvedChannel || "website_identify",
            segment: targetSegment,
            stage: "new",
            status: "active",
            notes: notes || "Identified via progressive website capture",
            metadata_json: metadata,
          }])
          .select("id")
          .single();

        if (inserted.error || !inserted.data?.id) {
          // Never fabricate an id: a fake success hides a lost lead.
          logger.error({ err: inserted.error?.message }, "[CrmController.identifyContact] insert failed");
          res.status(503).json({
            success: false,
            data: null,
            error: "Identity capture could not be persisted.",
            meta: { code: "IDENTIFY_PERSIST_FAILED" },
          });
          return;
        }

        res.status(200).json({
          success: true,
          data: { id: inserted.data.id, email: cleanEmail, status: "created", segment: targetSegment },
          error: null,
          meta: { identified: true },
        });
      } catch (dbErr: any) {
        logger.error({ err: dbErr?.message }, "[CrmController.identifyContact] storage error");
        res.status(503).json({
          success: false,
          data: null,
          error: "Identity capture could not be persisted.",
          meta: { code: "IDENTIFY_PERSIST_FAILED" },
        });
      }
    } catch (err: any) {
      logger.error({ err }, "[CrmController.identifyContact] Unhandled error");
      res.status(503).json({ success: false, data: null, error: "Internal error processing identity", meta: {} });
    }
  }

  // ── Deal Register & Optimistic Concurrency Follow-Ups ───────────────────

  static async getDealsRegister(req: Request, res: Response): Promise<void> {
    try {
      const ownerId = await getAuthenticatedUserId(req);
      if (!ownerId) {
        res.status(401).json({ success: false, data: null, error: "Unauthorized: Missing user identity", meta: {} });
        return;
      }

      const status = req.query.status as CrmDealStatus | undefined;
      const pipeline_stage = req.query.pipeline_stage as CrmPipelineStage | undefined;
      const search = req.query.search as string | undefined;

      const items = await getCrmService(req).listDealsRegister(ownerId, {
        status,
        pipeline_stage,
        search,
      });

      res.status(200).json({ success: true, data: items, error: null, meta: { count: items.length } });
    } catch (err: any) {
      logger.error({ err }, "[CrmController.getDealsRegister] Error");
      res.status(503).json({ success: false, data: null, error: err.message || "Failed to load deal register", meta: {} });
    }
  }

  static async getFollowUps(req: Request, res: Response): Promise<void> {
    try {
      const ownerId = await getAuthenticatedUserId(req);
      if (!ownerId) {
        res.status(401).json({ success: false, data: null, error: "Unauthorized: Missing user identity", meta: {} });
        return;
      }

      const dealId = typeof req.query.deal_id === "string" ? req.query.deal_id : undefined;
      const crm = getCrmService(req);
      const rows = dealId
        ? await crm.getDealFollowUps(dealId, ownerId)
        : await crm.getAllFollowUps(ownerId);

      res.status(200).json({ success: true, data: rows, error: null, meta: { count: rows.length } });
    } catch (err: any) {
      logger.error({ err }, "[CrmController.getFollowUps] Error");
      res.status(503).json({ success: false, data: null, error: err.message || "Failed to load follow-ups", meta: {} });
    }
  }

  static async createFollowUp(req: Request, res: Response): Promise<void> {
    try {
      const ownerId = await getAuthenticatedUserId(req);
      if (!ownerId) {
        res.status(401).json({ success: false, data: null, error: "Unauthorized: Missing user identity", meta: {} });
        return;
      }

      const { deal_id, title, notes, due_date, status, priority } = req.body || {};
      if (!deal_id || typeof deal_id !== "string") {
        res.status(400).json({ success: false, data: null, error: "Field 'deal_id' is required", meta: {} });
        return;
      }
      if (!title || typeof title !== "string" || !title.trim()) {
        res.status(400).json({ success: false, data: null, error: "Field 'title' is required", meta: {} });
        return;
      }

      const created = await getCrmService(req).createDealFollowUp(ownerId, {
        deal_id,
        title: title.trim(),
        notes,
        due_date,
        status,
        priority,
      });

      res.status(201).json({ success: true, data: created, error: null, meta: {} });
    } catch (err: any) {
      logger.error({ err }, "[CrmController.createFollowUp] Error");
      res.status(400).json({ success: false, data: null, error: err.message || "Failed to create follow-up", meta: {} });
    }
  }

  static async updateFollowUp(req: Request, res: Response): Promise<void> {
    try {
      const ownerId = await getAuthenticatedUserId(req);
      if (!ownerId) {
        res.status(401).json({ success: false, data: null, error: "Unauthorized: Missing user identity", meta: {} });
        return;
      }

      const expectedVersion = Number(req.body?.expected_version);
      if (!Number.isFinite(expectedVersion)) {
        res.status(400).json({ success: false, data: null, error: "Field 'expected_version' is required", meta: {} });
        return;
      }

      const { title, notes, due_date, status, priority } = req.body || {};
      const updated = await getCrmService(req).updateDealFollowUp(
        req.params.id,
        ownerId,
        { title, notes, due_date, status, priority },
        expectedVersion
      );

      res.status(200).json({ success: true, data: updated, error: null, meta: {} });
    } catch (err: any) {
      if (err instanceof StaleEditConflictError) {
        res.status(409).json({ success: false, data: null, error: err.message, meta: { code: "STALE_EDIT_CONFLICT" } });
        return;
      }
      logger.error({ err }, "[CrmController.updateFollowUp] Error");
      res.status(400).json({ success: false, data: null, error: err.message || "Failed to update follow-up", meta: {} });
    }
  }

  static async deleteFollowUp(req: Request, res: Response): Promise<void> {
    try {
      const ownerId = await getAuthenticatedUserId(req);
      if (!ownerId) {
        res.status(401).json({ success: false, data: null, error: "Unauthorized: Missing user identity", meta: {} });
        return;
      }

      await getCrmService(req).deleteDealFollowUp(req.params.id, ownerId);
      res.status(200).json({ success: true, data: { id: req.params.id, deleted: true }, error: null, meta: {} });
    } catch (err: any) {
      logger.error({ err }, "[CrmController.deleteFollowUp] Error");
      res.status(503).json({ success: false, data: null, error: err.message || "Failed to delete follow-up", meta: {} });
    }
  }
}
