import { Request, Response } from "express";
import { ensureOffloadSchema, getOffloadClient, isTursoConfigured } from "../../src/lib/db/client";
import { supabaseAdmin } from "../utils/supabase";
import { logger } from "../config";

// ── Institutional-grade fallback data ──────────────────────────────────────────
const FALLBACK_SPONSOR = null;

const FALLBACK_PARTNERS: unknown[] = [];

const FALLBACK_CAMPAIGNS: unknown[] = [];

export const PublicConfigController = {
  /**
   * GET /api/config/public
   * Returns active sponsor, execution partners, and campaigns.
   * Turso-primary with non-blocking fallback so 10k+ readers never touch Supabase Postgres.
   */
  getPublicConfig: async (_req: Request, res: Response): Promise<void> => {
    if (typeof res.setHeader === "function") {
      res.setHeader("Cache-Control", "public, max-age=30, s-maxage=180, stale-while-revalidate=600");
    }
    try {
      let sponsor: unknown = FALLBACK_SPONSOR;
      let partners: unknown[] = FALLBACK_PARTNERS;
      let campaigns: unknown[] = FALLBACK_CAMPAIGNS;
      let source = "fallback";

      if (isTursoConfigured() && process.env.NODE_ENV !== "test" && !process.env.VITEST) {
        await ensureOffloadSchema();
        const client = getOffloadClient();
        if (client) {
          const [partnersRs, campaignsRs, sponsorRs] = await Promise.all([
            client.execute(`SELECT payload_json FROM crm_execution_partners_offload WHERE is_active = 1 ORDER BY display_order ASC LIMIT 50`).catch(() => null),
            client.execute(`SELECT payload_json FROM crm_campaigns_offload WHERE is_active = 1 ORDER BY created_at DESC LIMIT 50`).catch(() => null),
            client.execute(`SELECT id, brand_name, headline, offer_copy, cta_label, cta_url, regulator_tag, spread_benchmark, logo_url FROM crm_sponsor_deals WHERE status = 'active' ORDER BY priority_weight DESC LIMIT 1`).catch(() => null),
          ]);

          if (sponsorRs?.rows?.[0]) {
            sponsor = sponsorRs.rows[0];
            source = "turso";
          }
          if (partnersRs?.rows?.length) {
            partners = partnersRs.rows.map((r) => {
              try {
                return JSON.parse(String(r.payload_json || "{}"));
              } catch {
                return null;
              }
            }).filter(Boolean);
            source = "turso";
          }
          if (campaignsRs?.rows?.length) {
            campaigns = campaignsRs.rows.map((r) => {
              try {
                return JSON.parse(String(r.payload_json || "{}"));
              } catch {
                return null;
              }
            }).filter(Boolean);
            source = "turso";
          }
        }
      }

      const isSupabaseConfigured =
        process.env.TURSO_PRIMARY !== "true" &&
        source === "fallback" &&
        process.env.VITE_SUPABASE_URL &&
        !process.env.VITE_SUPABASE_URL.includes("placeholder");

      if (isSupabaseConfigured) {
        const [{ data: sponsorData }, { data: partnerData }, { data: campaignData }] = await Promise.all([
          supabaseAdmin.from("webinar_sponsors").select("*").eq("is_active", true).order("created_at", { ascending: false }).limit(1).maybeSingle(),
          supabaseAdmin.from("execution_partners").select("*").eq("is_active", true).order("display_order", { ascending: true }),
          supabaseAdmin.from("campaigns").select("*").eq("is_active", true).order("created_at", { ascending: false }).limit(50),
        ]);

        if (sponsorData) sponsor = sponsorData;
        if (partnerData && partnerData.length > 0) partners = partnerData;
        if (campaignData) campaigns = campaignData;
        source = "supabase";
      }

      res.json({
        success: true,
        sponsor,
        partners,
        campaigns,
        meta: {
          source,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (err: any) {
      logger.error(`[PublicConfigController] Error: ${err.message}`);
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
