import { Request, Response } from "express";
import { supabase } from "../../src/lib/supabase";
import { logger } from "../config";

/** Validates the x-admin-key header against ADMIN_SECRET_KEY env var */
function authorizeAdmin(req: Request, res: Response): boolean {
  const adminKey = process.env.ADMIN_SECRET_KEY;
  if (!adminKey) {
    res.status(503).json({ error: "Admin facility not configured on this node." });
    return false;
  }
  const provided = req.headers["x-admin-key"] as string | undefined;
  if (!provided || provided !== adminKey) {
    res.status(401).json({ error: "Unauthorized — invalid admin key." });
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

export const AdminManageController = {

  // ── WEBINAR SPONSORS ──────────────────────────────────────────────────────
  getSponsors: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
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
    if (!authorizeAdmin(req, res)) return;
    try {
      const { data, error } = await insertRow("webinar_sponsors", req.body);
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  updateSponsor: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const { data, error } = await updateRow("webinar_sponsors", req.params.id, req.body);
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  deleteSponsor: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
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
    if (!authorizeAdmin(req, res)) return;
    try {
      const { data, error } = await fetchAll("execution_partners");
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  createPartner: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const { data, error } = await insertRow("execution_partners", req.body);
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  updatePartner: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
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
    if (!authorizeAdmin(req, res)) return;
    try {
      const { data, error } = await fetchAll("campaigns");
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  createCampaign: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const { data, error } = await insertRow("campaigns", req.body);
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  updateCampaign: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const { data, error } = await updateRow("campaigns", req.params.id, req.body);
      if (error) throw error;
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  // ── LEADS FEED ────────────────────────────────────────────────────────────
  getLeads: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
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

  // ── DASHBOARD STATS ───────────────────────────────────────────────────────
  getDashboard: async (req: Request, res: Response) => {
    if (!authorizeAdmin(req, res)) return;
    try {
      const [{ count: leadCount }, { count: partnerCount }, { count: campaignCount }, { count: sponsorCount }] =
        await Promise.all([
          supabase.from("leads").select("*", { count: "exact", head: true }),
          supabase.from("execution_partners").select("*", { count: "exact", head: true }).eq("is_active", true),
          supabase.from("campaigns").select("*", { count: "exact", head: true }).eq("is_active", true),
          supabase.from("webinar_sponsors").select("*", { count: "exact", head: true }).eq("is_active", true),
        ]);

      res.json({
        success: true,
        stats: {
          totalLeads: leadCount ?? 0,
          activePartners: partnerCount ?? 0,
          activeCampaigns: campaignCount ?? 0,
          activeSponsor: sponsorCount ?? 0,
        },
      });
    } catch (err: any) {
      logger.error(`[AdminManage] getDashboard: ${err.message}`);
      res.status(500).json({ error: err.message });
    }
  },
};
