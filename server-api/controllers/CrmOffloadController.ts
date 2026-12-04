/**
 * Dual Kanban CRM & Broker Sponsorship Offload Controller
 * Unifies Turso Free Tier (`crm_leads`, `crm_sponsor_deals`) with Supabase fallback
 * for both Retail Trader Leads and B2B Broker / Prop-Firm Sponsorship Deals.
 */

import { Request, Response } from "express";
import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { logger } from "../config";
import { supabaseAdmin } from "../utils/supabase";
import {
  getOffloadDb,
  ensureOffloadSchema,
  crmLeadsOffload,
  crmSponsorDeals,
} from "../../src/lib/db/client";
import { recordStageAudit, legacyRetailStageToKey, CrmActor } from "../services/crmUnifiedService";
import { CrmAuthedRequest, CrmModulePermission, verifyCrmEndpointAccess } from "../utils/crmAccess";

function actorOf(req: Request): CrmActor {
  const principal = (req as CrmAuthedRequest).crmPrincipal;
  return { userId: principal?.userId ?? null, email: principal?.email ?? null, role: principal?.role ?? "guest", type: "human" };
}

async function enforceKanbanPermission(
  req: Request,
  res: Response,
  permission: CrmModulePermission
): Promise<boolean> {
  const verdict = await verifyCrmEndpointAccess(req, { permission });
  if (!verdict.ok) {
    res.status(verdict.status).json({
      success: false,
      data: null,
      error: verdict.error || "Unauthorized admin clearance",
      meta: {},
    });
    return false;
  }
  return true;
}

export class CrmOffloadController {
  static async getKanbanBoard(req: Request, res: Response): Promise<void> {
    if (!(await enforceKanbanPermission(req, res, "leads"))) return;

    try {
      await ensureOffloadSchema();
      const db = getOffloadDb();

      let retailLeads: any[] = [];
      let b2bDeals: any[] = [];

      const isSyntheticEmail = (emailVal: unknown) => {
        const e = String(emailVal || "").trim().toLowerCase();
        return (
          e === "alex.vance@fund.com" ||
          e === "marcus.vance@quantfunds.org" ||
          e === "alex.quant@ifxtrades.com" ||
          e.endsWith("@example.invalid") ||
          e.endsWith("@example.com")
        );
      };

      if (db) {
        try {
          const rawTurso = await db
            .select()
            .from(crmLeadsOffload)
            .orderBy(desc(crmLeadsOffload.createdAt))
            .limit(150);

          const badIds = rawTurso.filter((l: any) => isSyntheticEmail(l.email)).map((l: any) => l.id);
          if (badIds.length > 0) {
            for (const badId of badIds) {
              void db.delete(crmLeadsOffload).where(eq(crmLeadsOffload.id, badId)).catch(() => {});
            }
          }
          retailLeads = rawTurso.filter((l: any) => !isSyntheticEmail(l.email));

          b2bDeals = await db
            .select()
            .from(crmSponsorDeals)
            .orderBy(desc(crmSponsorDeals.updatedAt))
            .limit(100);
        } catch (err: any) {
          logger.warn({ err: err?.message }, "Turso Kanban read fallback triggered");
        }
      }

      // Supplement from Supabase `leads` + `webinar_sponsors` so historical records also populate
      if (retailLeads.length === 0) {
        try {
          const { data } = await supabaseAdmin
            .from("leads")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(80);
          if (Array.isArray(data)) {
            retailLeads = data
              .filter((l: any) => !isSyntheticEmail(l.email))
              .map((l: any) => ({
              id: l.id,
              fullName: l.full_name || "Lead Contact",
              email: l.email,
              contactHandle: l.telegram_or_phone || null,
              leadType: l.lead_type || "external",
              segment: l.lead_type?.includes("broker") ? "b2b_broker" : "trader",
              stage: String(l.status || l.stage || "NEW").toUpperCase(),
              intentScore: l.score || (l.tx_hash ? 85 : 40),
              sourceChannel: l.source_channel || "direct",
              notes: l.metadata?.notes || null,
              createdAt: l.created_at,
            }));
          }
        } catch {
          // Graceful resilience
        }
      }

      res.status(200).json({
        success: true,
        data: {
          retail_leads: retailLeads,
          b2b_deals: b2bDeals,
          turso_connected: Boolean(db),
        },
        error: null,
        meta: {
          retail_count: retailLeads.length,
          b2b_count: b2bDeals.length,
        },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Failed loading Kanban CRM", meta: {} });
    }
  }

  static async createSponsorDeal(req: Request, res: Response): Promise<void> {
    if (!(await enforceKanbanPermission(req, res, "sponsors"))) return;

    try {
      const body = req.body || {};
      const companyName = String(body.companyName || body.company_name || "").trim();
      const contactName = String(body.contactName || body.contact_name || "Partner Lead").trim();
      const contactEmail = String(body.contactEmail || body.contact_email || "").trim().toLowerCase();

      if (!companyName || !contactEmail) {
        res.status(400).json({ success: false, data: null, error: "companyName and contactEmail are required", meta: {} });
        return;
      }

      await ensureOffloadSchema();
      const db = getOffloadDb();
      const nowIso = new Date().toISOString();
      const deal = {
        id: `b2b_${crypto.randomUUID()}`,
        companyName,
        contactName,
        contactEmail,
        category: ["broker", "prop_firm", "liquidity"].includes(body.category) ? body.category : "broker",
        stage: String(body.stage || "DISCOVERY").toUpperCase(),
        monthlyValueUsd: Number(body.monthlyValueUsd || body.monthly_value_usd || 0) || 0,
        placementScope: String(body.placementScope || body.placement_scope || "top_liquidity_bar"),
        nextAction: body.nextAction ? String(body.nextAction) : "Verify regulatory license & ad creative",
        dueDate: body.dueDate ? String(body.dueDate) : null,
        notes: body.notes ? String(body.notes) : null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      if (!db) {
        res.status(503).json({
          success: false,
          data: null,
          error: "Configure TURSO_DATABASE_URL (or USE_LOCAL_SQLITE=true) to persist new B2B Sponsor Deals.",
          meta: {},
        });
        return;
      }

      await db.insert(crmSponsorDeals).values(deal);
      res.status(201).json({ success: true, data: deal, error: null, meta: {} });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Failed creating sponsor deal", meta: {} });
    }
  }

  static async updateSponsorDealStage(req: Request, res: Response): Promise<void> {
    if (!(await enforceKanbanPermission(req, res, "sponsors"))) return;

    try {
      const id = req.params.id;
      const stage = String(req.body?.stage || "").toUpperCase();
      if (!id || !stage) {
        res.status(400).json({ success: false, data: null, error: "id and stage are required", meta: {} });
        return;
      }

      await ensureOffloadSchema();
      const db = getOffloadDb();
      if (!db) {
        res.status(503).json({ success: false, data: null, error: "Turso offload not configured", meta: {} });
        return;
      }

      const before = await db.select().from(crmSponsorDeals).where(eq(crmSponsorDeals.id, id)).limit(1);

      await db
        .update(crmSponsorDeals)
        .set({
          stage,
          nextAction: req.body?.nextAction ?? undefined,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(crmSponsorDeals.id, id));

      // A legacy Kanban move still has to leave a trail and an event.
      void recordStageAudit({
        entity: "deal",
        id,
        title: (before?.[0] as any)?.companyName || null,
        fromStage: String((before?.[0] as any)?.stage || "unknown"),
        toStage: stage,
        actor: actorOf(req),
        source: "turso_kanban",
      });

      res.status(200).json({ success: true, data: { id, stage }, error: null, meta: {} });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Update failed", meta: {} });
    }
  }

  static async updateRetailLeadStage(req: Request, res: Response): Promise<void> {
    if (!(await enforceKanbanPermission(req, res, "leads"))) return;

    try {
      const id = req.params.id;
      const stage = String(req.body?.stage || "").toUpperCase();
      if (!id || !stage) {
        res.status(400).json({ success: false, data: null, error: "id and stage are required", meta: {} });
        return;
      }

      await ensureOffloadSchema();
      const db = getOffloadDb();
      let auditId = id;
      let auditTitle: string | null = null;
      let auditEmail: string | null = null;
      let fromStage = "unknown";

      if (db && id.startsWith("lead_")) {
        const before = await db.select().from(crmLeadsOffload).where(eq(crmLeadsOffload.id, id)).limit(1);
        fromStage = String((before?.[0] as any)?.stage || "unknown");
        auditTitle = (before?.[0] as any)?.fullName || null;
        auditEmail = (before?.[0] as any)?.email || null;
        await db
          .update(crmLeadsOffload)
          .set({ stage, updatedAt: new Date().toISOString() })
          .where(eq(crmLeadsOffload.id, id));
      } else {
        const { data: lead } = await supabaseAdmin
          .from("leads")
          .select("id, email, full_name, stage, status")
          .eq("id", id)
          .maybeSingle();
        fromStage = String((lead as any)?.stage || (lead as any)?.status || "unknown");
        auditTitle = (lead as any)?.full_name || null;
        auditEmail = (lead as any)?.email || null;

        // Prefer the canonical contact so the audit lands on the right timeline.
        if (auditEmail) {
          const { data: contact } = await supabaseAdmin
            .from("crm_leads_contacts")
            .select("id")
            .eq("email", auditEmail)
            .maybeSingle();
          if ((contact as any)?.id) auditId = String((contact as any).id);
        }

        await supabaseAdmin
          .from("leads")
          .update({
            stage: legacyRetailStageToKey(stage),
            status: stage.toLowerCase(),
            last_action_at: new Date().toISOString(),
          })
          .eq("id", id);
      }

      void recordStageAudit({
        entity: "contact",
        id: auditId,
        title: auditTitle,
        email: auditEmail,
        fromStage,
        toStage: stage,
        actor: actorOf(req),
        source: "legacy_kanban",
      });

      res.status(200).json({ success: true, data: { id, stage }, error: null, meta: {} });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Failed updating lead stage", meta: {} });
    }
  }
}
