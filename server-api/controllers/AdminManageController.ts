import { Request, Response } from "express";
import { supabaseAdmin as supabase } from "../utils/supabase";
import { logger } from "../config";
import { verifyCrmEndpointAccess, type CrmModulePermission } from "../utils/crmAccess";

/** Validates owner/staff CRM session with granular permission OR x-admin-key header */
async function authorizeAdmin(
  req: Request,
  res: Response,
  permission: CrmModulePermission = "dashboard"
): Promise<boolean> {
  const verdict = await verifyCrmEndpointAccess(req, { permission });
  if (!verdict.ok) {
    res.status(verdict.status).json({
      success: false,
      error: verdict.error || "Unauthorized — owner email or admin key required.",
    });
    return false;
  }
  return true;
}

// ── Generic CRUD helpers ───────────────────────────────────────────────────────
async function fetchAll(table: string, filters?: Record<string, unknown>) {
  let q = supabase.from(table).select("*").order("created_at", { ascending: false });
  if (filters) {
    for (const [key, value] of Object.entries(filters)) {
      q = q.eq(key, value);
    }
  }
  return q;
}

async function insertRow(table: string, data: Record<string, unknown>) {
  return supabase.from(table).insert([data]).select().single();
}

async function updateRow(table: string, id: string, data: Record<string, unknown>) {
  return supabase.from(table).update(data).eq("id", id).select().single();
}

async function deleteRow(table: string, id: string) {
  return supabase.from(table).delete().eq("id", id);
}

// ─────────────────────────────────────────────────────────────────────────────


const CRM_LEAD_STAGES = ["NEW", "INTERESTED", "HIGH_INTENT", "PAYMENT_PENDING", "CONVERTED"] as const;
const CRM_LEAD_TYPES = ["external", "webinar", "manual_10_pass", "auditor", "partner_ib", "broker_pilot", "consultation", "tradebook", "custom_algo"] as const;

function crmObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

export const AdminManageController = {

  // ── WEBINAR SPONSORS ──────────────────────────────────────────────────────
  getSponsors: async (req: Request, res: Response) => {
    if (!(await authorizeAdmin(req, res, "sponsors"))) return;
    try {
      const { data, error } = await fetchAll("webinar_sponsors");
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      logger.error(`[AdminManage] getSponsors: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  },

  createSponsor: async (req: Request, res: Response) => {
    if (!(await authorizeAdmin(req, res, "sponsors"))) return;
    try {
      const { data, error } = await insertRow("webinar_sponsors", req.body);
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  updateSponsor: async (req: Request, res: Response) => {
    if (!(await authorizeAdmin(req, res, "sponsors"))) return;
    try {
      const { data, error } = await updateRow("webinar_sponsors", req.params.id, req.body);
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  deleteSponsor: async (req: Request, res: Response) => {
    if (!(await authorizeAdmin(req, res, "sponsors"))) return;
    try {
      const { error } = await deleteRow("webinar_sponsors", req.params.id);
      if (error) throw error;
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // ── EXECUTION PARTNERS ────────────────────────────────────────────────────
  getPartners: async (req: Request, res: Response) => {
    if (!(await authorizeAdmin(req, res, "sponsors"))) return;
    try {
      const { data, error } = await fetchAll("execution_partners");
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  createPartner: async (req: Request, res: Response) => {
    if (!(await authorizeAdmin(req, res, "sponsors"))) return;
    try {
      const { data, error } = await insertRow("execution_partners", req.body);
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  updatePartner: async (req: Request, res: Response) => {
    if (!(await authorizeAdmin(req, res, "sponsors"))) return;
    try {
      const { data, error } = await updateRow("execution_partners", req.params.id, req.body);
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // ── CAMPAIGNS ─────────────────────────────────────────────────────────────
  getCampaigns: async (req: Request, res: Response) => {
    if (!(await authorizeAdmin(req, res, "sponsors"))) return;
    try {
      const { data, error } = await fetchAll("campaigns");
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  createCampaign: async (req: Request, res: Response) => {
    if (!(await authorizeAdmin(req, res, "sponsors"))) return;
    try {
      const { data, error } = await insertRow("campaigns", req.body);
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  updateCampaign: async (req: Request, res: Response) => {
    if (!(await authorizeAdmin(req, res, "sponsors"))) return;
    try {
      const { data, error } = await updateRow("campaigns", req.params.id, req.body);
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  deleteCampaign: async (req: Request, res: Response) => {
    if (!(await authorizeAdmin(req, res, "sponsors"))) return;
    try {
      const { error } = await deleteRow("campaigns", req.params.id);
      if (error) throw error;
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // ── LEADS FEED ────────────────────────────────────────────────────────────
  getLeads: async (req: Request, res: Response) => {
    if (!(await authorizeAdmin(req, res, "leads"))) return;
    try {
      let q = supabase
        .from("leads")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);

      const { lead_type, source_channel } = req.query;
      if (lead_type) q = q.eq("lead_type", lead_type as string);
      if (source_channel) q = q.eq("source_channel", source_channel as string);

      const { data, error } = await q;
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },


  // ── CRM MUTATIONS (admin-key protected; return only confirmed database rows) ──
  createLead: async (req: Request, res: Response) => {
    if (!(await authorizeAdmin(req, res, "leads"))) return;
    try {
      const body = crmObject(req.body);
      const fullName = typeof body.full_name === "string" ? body.full_name.trim() : "";
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const leadType = typeof body.lead_type === "string" ? body.lead_type : "external";
      const stage = typeof body.stage === "string" ? body.stage : "NEW";
      const phone = typeof body.phone === "string" ? body.phone.trim() : "";
      const notes = typeof body.notes === "string" ? body.notes.trim() : "";

      if (!fullName) return res.status(400).json({ success: false, error: "Contact name is required." });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ success: false, error: "A valid email address is required." });
      }
      if (!(CRM_LEAD_TYPES as readonly string[]).includes(leadType)) {
        return res.status(400).json({ success: false, error: "Unsupported lead type." });
      }
      if (!(CRM_LEAD_STAGES as readonly string[]).includes(stage)) {
        return res.status(400).json({ success: false, error: "Unsupported lead stage." });
      }

      const now = new Date().toISOString();
      const activityLog = notes
        ? [{ id: "activity-" + Date.now(), title: "Initial note", detail: notes, created_at: now }]
        : [];
      const record = {
        full_name: fullName,
        email,
        telegram_or_phone: phone || null,
        lead_type: leadType,
        source_channel: typeof body.source_channel === "string" && body.source_channel.trim()
          ? body.source_channel.trim()
          : "manual_admin",
        stage,
        status: "new",
        metadata: { manual_entry: true },
        crm_metadata: { activity_log: activityLog }
      };

      const { data, error } = await supabase.from("leads").insert([record]).select("*").single();
      if (error) {
        logger.error("[AdminManage] createLead: " + error.message);
        return res.status(400).json({ success: false, error: error.message });
      }
      if (!data || !data.id) {
        return res.status(502).json({ success: false, error: "Database did not return a persisted lead." });
      }
      return res.status(201).json({ success: true, data });
    } catch (err: any) {
      logger.error("[AdminManage] createLead: " + err.message);
      return res.status(500).json({ success: false, error: "Unable to create lead." });
    }
  },

  updateLeadStage: async (req: Request, res: Response) => {
    if (!(await authorizeAdmin(req, res, "leads"))) return;
    try {
      const stage = typeof req.body?.stage === "string" ? req.body.stage : "";
      if (!(CRM_LEAD_STAGES as readonly string[]).includes(stage)) {
        return res.status(400).json({ success: false, error: "Unsupported lead stage." });
      }

      const { data: current, error: readError } = await supabase
        .from("leads").select("id,stage,crm_metadata").eq("id", req.params.id).maybeSingle();
      if (readError) return res.status(400).json({ success: false, error: readError.message });
      if (!current) return res.status(404).json({ success: false, error: "Lead not found." });

      const now = new Date().toISOString();
      const metadata = crmObject(current.crm_metadata);
      const activityLog = Array.isArray(metadata.activity_log) ? metadata.activity_log : [];
      const previousStage = typeof current.stage === "string" ? current.stage : "UNKNOWN";
      const activity = {
        id: "activity-" + Date.now(),
        title: "Pipeline stage updated",
        detail: previousStage + " → " + stage,
        event: "stage_change",
        created_at: now
      };
      const { data, error } = await supabase.from("leads").update({
        stage,
        status: stage.toLowerCase(),
        last_action_at: now,
        crm_metadata: { ...metadata, activity_log: [...activityLog, activity] }
      }).eq("id", req.params.id).select("*").single();

      if (error) return res.status(400).json({ success: false, error: error.message });
      if (!data || !data.id) return res.status(502).json({ success: false, error: "Database did not confirm the stage update." });
      return res.json({ success: true, data });
    } catch (err: any) {
      logger.error("[AdminManage] updateLeadStage: " + err.message);
      return res.status(500).json({ success: false, error: "Unable to update lead stage." });
    }
  },

  addLeadActivity: async (req: Request, res: Response) => {
    if (!(await authorizeAdmin(req, res, "leads"))) return;
    try {
      const note = typeof req.body?.note === "string" ? req.body.note.trim() : "";
      if (!note || note.length > 2000) {
        return res.status(400).json({ success: false, error: "Activity note must contain 1–2000 characters." });
      }

      const { data: current, error: readError } = await supabase
        .from("leads").select("id,crm_metadata").eq("id", req.params.id).maybeSingle();
      if (readError) return res.status(400).json({ success: false, error: readError.message });
      if (!current) return res.status(404).json({ success: false, error: "Lead not found." });

      const now = new Date().toISOString();
      const metadata = crmObject(current.crm_metadata);
      const activityLog = Array.isArray(metadata.activity_log) ? metadata.activity_log : [];
      const activity = {
        id: "activity-" + Date.now(),
        title: "Note added",
        detail: note,
        event: "note",
        created_at: now
      };
      const { data, error } = await supabase.from("leads").update({
        last_action_at: now,
        crm_metadata: { ...metadata, activity_log: [...activityLog, activity] }
      }).eq("id", req.params.id).select("*").single();

      if (error) return res.status(400).json({ success: false, error: error.message });
      if (!data || !data.id) return res.status(502).json({ success: false, error: "Database did not confirm the activity note." });
      return res.json({ success: true, data });
    } catch (err: any) {
      logger.error("[AdminManage] addLeadActivity: " + err.message);
      return res.status(500).json({ success: false, error: "Unable to save activity note." });
    }
  },

  createCrmPartner: async (req: Request, res: Response) => {
    if (!(await authorizeAdmin(req, res, "sponsors"))) return;
    try {
      const body = crmObject(req.body);
      const brokerName = typeof body.broker_name === "string" ? body.broker_name.trim() : "";
      const regulationTier = typeof body.regulation_tier === "string" ? body.regulation_tier.trim() : "";
      const trackingUrl = typeof body.ib_tracking_url === "string" ? body.ib_tracking_url.trim() : "";

      if (!brokerName || !regulationTier || !trackingUrl) {
        return res.status(400).json({ success: false, error: "Broker, regulation tier, and IB tracking URL are required." });
      }
      let parsedUrl: URL;
      try { parsedUrl = new URL(trackingUrl); } catch {
        return res.status(400).json({ success: false, error: "Enter a valid IB tracking URL." });
      }
      if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
        return res.status(400).json({ success: false, error: "IB tracking URL must use HTTP or HTTPS." });
      }

      const rebate = body.rebate_per_lot === undefined || body.rebate_per_lot === ""
        ? 6.5
        : Number(body.rebate_per_lot);
      if (!Number.isFinite(rebate) || rebate < 0) {
        return res.status(400).json({ success: false, error: "Rebate per lot must be a non-negative number." });
      }
      const record = {
        broker_name: brokerName,
        regulation_tier: regulationTier,
        ib_tracking_url: trackingUrl,
        min_spread: typeof body.min_spread === "string" && body.min_spread.trim() ? body.min_spread.trim() : "Not specified",
        avg_latency: typeof body.avg_latency === "string" && body.avg_latency.trim() ? body.avg_latency.trim() : "Not specified",
        rebate_per_lot: rebate,
        prop_compatible: body.prop_compatible !== false,
        display_order: 1,
        is_active: true
      };
      const { data, error } = await supabase.from("execution_partners").insert([record]).select("*").single();
      if (error) {
        logger.error("[AdminManage] createCrmPartner: " + error.message);
        return res.status(400).json({ success: false, error: error.message });
      }
      if (!data || !data.id) return res.status(502).json({ success: false, error: "Database did not return a persisted partner." });
      return res.status(201).json({ success: true, data });
    } catch (err: any) {
      logger.error("[AdminManage] createCrmPartner: " + err.message);
      return res.status(500).json({ success: false, error: "Unable to create partner." });
    }
  },

  // ── DASHBOARD STATS ───────────────────────────────────────────────────────
  getDashboard: async (req: Request, res: Response) => {
    if (!(await authorizeAdmin(req, res, "dashboard"))) return;
    try {
      const now = new Date().toISOString();
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

      const [
        leadResult,
        partnerResult,
        campaignResult,
        sponsorResult,
        // Revenue data
        journalSubResult,
        activeSponsorDealsResult,
        algoProjectsResult,
        newLeadsResult,
        topCampaignResult,
        expiringDealsResult,
      ] = await Promise.all([
        supabase.from("leads").select("*", { count: "exact", head: true }),
        supabase.from("execution_partners").select("*", { count: "exact", head: true }).eq("is_active", true),
        supabase.from("campaigns").select("*", { count: "exact", head: true }).eq("is_active", true),
        supabase.from("webinar_sponsors").select("*", { count: "exact", head: true }).eq("is_active", true),
        // Active Tradebook Pro passes × $10
        supabase.from("journal_subscriptions").select("*", { count: "exact", head: true }).eq("status", "active"),
        // Active B2B sponsor contracts
        supabase
          .from("sponsor_deals")
          .select("id,company_name,monthly_value,contract_end_date")
          .eq("status", "active")
          .order("monthly_value", { ascending: false })
          .limit(5),
        // Open algo pipeline
        supabase
          .from("crm_algo_projects")
          .select("id,company,project_value,stage")
          .neq("stage", "delivered")
          .neq("stage", "cancelled")
          .limit(5),
        // New leads in last 30 days
        supabase
          .from("leads")
          .select("*", { count: "exact", head: true })
          .gte("created_at", thirtyDaysAgo),
        // Top 5 performing campaigns by click
        supabase
          .from("campaigns")
          .select("slug,name,click_count,conversion_count")
          .eq("is_active", true)
          .order("click_count", { ascending: false })
          .limit(5),
        // Deals expiring within 30 days
        supabase
          .from("sponsor_deals")
          .select("id,company_name,contract_end_date")
          .eq("status", "active")
          .lte("contract_end_date", new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString())
          .gt("contract_end_date", now)
          .limit(5),
      ]);

      const activeProPasses = journalSubResult.count ?? 0;
      const activeSponsorDeals = activeSponsorDealsResult.data ?? [];
      const algoProjects = algoProjectsResult.data ?? [];
      const topCampaigns = topCampaignResult.data ?? [];
      const expiringDeals = expiringDealsResult.data ?? [];

      const monthlyRecurringRevenue =
        activeProPasses * 10 +
        activeSponsorDeals.reduce((sum: number, d: Record<string, unknown>) => sum + (Number(d.monthly_value) || 0), 0);

      const algoPipelineValue = algoProjects.reduce(
        (sum: number, p: Record<string, unknown>) => sum + (Number(p.project_value) || 0),
        0
      );

      res.json({
        success: true,
        stats: {
          totalLeads: leadResult.count ?? 0,
          newLeads30d: newLeadsResult.count ?? 0,
          activePartners: partnerResult.count ?? 0,
          activeCampaigns: campaignResult.count ?? 0,
          activeSponsor: sponsorResult.count ?? 0,
          // Revenue metrics
          activeProPasses,
          proPassMrr: activeProPasses * 10,
          activeSponsorDeals,
          sponsorMrr: activeSponsorDeals.reduce(
            (sum: number, d: Record<string, unknown>) => sum + (Number(d.monthly_value) || 0),
            0
          ),
          monthlyRecurringRevenue,
          algoPipelineValue,
          algoProjects,
          topCampaigns,
          expiringDeals,
          // Action queue
          actionQueue: {
            expiringDealsCount: expiringDeals.length,
            expiringDeals,
            pendingAlgoStages: algoProjects.filter(
              (p: Record<string, unknown>) => p.stage === "proposal_sent" || p.stage === "awaiting_deposit"
            ).length,
          },
        },
      });
    } catch (err: any) {
      logger.error(`[AdminManage] getDashboard: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  },
};
