import { Request, Response } from "express";
import { supabase } from "../../src/lib/supabase";
import { logger } from "../config";

// ── Institutional-grade fallback data ──────────────────────────────────────────
const FALLBACK_SPONSOR = null; // No active sponsor by default

const FALLBACK_PARTNERS: unknown[] = [];

const FALLBACK_CAMPAIGNS: unknown[] = [];

export const PublicConfigController = {
  /**
   * GET /api/config/public
   * Returns active sponsor, execution partners, and campaigns.
   * Fully resilient — returns fallback data when Supabase is unavailable.
   */
  getPublicConfig: async (_req: Request, res: Response): Promise<void> => {
    try {
      let sponsor = FALLBACK_SPONSOR;
      let partners = FALLBACK_PARTNERS;
      let campaigns = FALLBACK_CAMPAIGNS;

      const isSupabaseConfigured =
        process.env.VITE_SUPABASE_URL &&
        !process.env.VITE_SUPABASE_URL.includes("placeholder");

      if (isSupabaseConfigured) {
        // Active sponsor
        const { data: sponsorData } = await supabase
          .from("webinar_sponsors")
          .select("*")
          .eq("is_active", true)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        // Active execution partners
        const { data: partnerData } = await supabase
          .from("execution_partners")
          .select("*")
          .eq("is_active", true)
          .order("display_order", { ascending: true });

        // Active campaign links
        const { data: campaignData } = await supabase
          .from("campaigns")
          .select("*")
          .eq("is_active", true)
          .order("created_at", { ascending: false })
          .limit(50);

        if (sponsorData) sponsor = sponsorData;
        if (partnerData && partnerData.length > 0) partners = partnerData;
        if (campaignData) campaigns = campaignData;
      }

      res.json({
        success: true,
        sponsor,
        partners,
        campaigns,
        meta: {
          source: isSupabaseConfigured ? "supabase" : "fallback",
          timestamp: new Date().toISOString(),
        },
      });
    } catch (err: any) {
      logger.error(`[PublicConfigController] Error: ${err.message}`);
      // Always return 200 with fallback — never crash the frontend
      res.status(200).json({
        success: true,
        sponsor: FALLBACK_SPONSOR,
        partners: FALLBACK_PARTNERS,
        campaigns: FALLBACK_CAMPAIGNS,
        meta: { source: "fallback_error", timestamp: new Date().toISOString() },
      });
    }
  },
};
