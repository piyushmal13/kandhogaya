/**
 * IFXTrades — CRM Promotions & Broker Sponsorship Controller
 * Location: server-api/controllers/PromotionsController.ts
 * 
 * Manages promotional banners, broker sponsorship slots, and click attribution.
 */

import { Request, Response } from "express";
import { supabaseAdmin } from "../utils/supabase";
import { logger } from "../config";

interface CrmPromotion {
  id: string;
  title: string;
  badge_text: string;
  offer_copy: string;
  cta_label: string;
  cta_url: string;
  target_segment: "all" | "forex" | "crypto" | "ib" | "broker";
  placement: "top_bar" | "dashboard_card" | "modal";
  is_active: boolean;
  click_count: number;
  created_at: string;
}

const DEFAULT_PROMOTIONS: CrmPromotion[] = [
  {
    id: "d1000000-0000-0000-0000-000000000001",
    title: "Institutional Execution Partner Sponsorship",
    badge_text: "BROKER SPONSORSHIP",
    offer_copy: "Trade with Raw 0.0 Pip ECN Spreads, Sub-12ms LD4 Execution, and get a $0 Free Algorithmic Risk Auditor Pass.",
    cta_label: "View Partner Desk",
    cta_url: "/partners",
    target_segment: "all",
    placement: "top_bar",
    is_active: true,
    click_count: 142,
    created_at: new Date(Date.now() - 86400000).toISOString()
  }
];

function isAuthorizedAdmin(req: Request): boolean {
  const adminSecret = (process.env.ADMIN_SECRET_KEY || "").trim();
  const authHeader = (req.headers["x-admin-key"] || req.headers["authorization"] || "").toString().trim();
  if (adminSecret.length >= 8 && (authHeader === adminSecret || authHeader === `Bearer ${adminSecret}`)) {
    return true;
  }
  const user = (req as any).user;
  return Boolean(user && ["admin", "agent", "sales_agent"].includes(user.role));
}

export class PromotionsController {
  static async getActivePromotions(req: Request, res: Response): Promise<void> {
    try {
      const placement = req.query.placement as string | undefined;
      const segment = req.query.segment as string | undefined;

      try {
        let query = supabaseAdmin
          .from("crm_promotions")
          .select("*")
          .eq("is_active", true);

        if (placement) {
          query = query.eq("placement", placement);
        }

        const { data, error } = await query.order("created_at", { ascending: false });

        if (error || !data || data.length === 0) {
          const filtered = DEFAULT_PROMOTIONS.filter(p => 
            p.is_active && 
            (!placement || p.placement === placement) &&
            (!segment || p.target_segment === "all" || p.target_segment === segment)
          );
          res.status(200).json({
            success: true,
            data: filtered,
            error: null,
            meta: { fallback: true, count: filtered.length }
          });
          return;
        }

        const filtered = segment
          ? data.filter(p => p.target_segment === "all" || p.target_segment === segment)
          : data;

        res.status(200).json({
          success: true,
          data: filtered,
          error: null,
          meta: { count: filtered.length }
        });
      } catch (dbErr) {
        logger.warn({ err: dbErr }, "Database unavailable in getActivePromotions; serving default promo");
        res.status(200).json({
          success: true,
          data: DEFAULT_PROMOTIONS,
          error: null,
          meta: { fallback: true, count: DEFAULT_PROMOTIONS.length }
        });
      }
    } catch (err) {
      logger.error({ err }, "Unhandled error in PromotionsController.getActivePromotions");
      res.status(500).json({
        success: false,
        data: null,
        error: "Internal server error fetching promotions",
        meta: {}
      });
    }
  }

  static async recordClick(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id;
      if (!id) {
        res.status(400).json({ success: false, data: null, error: "Missing promotion id", meta: {} });
        return;
      }

      try {
        const { data } = await supabaseAdmin
          .from("crm_promotions")
          .select("id, click_count")
          .eq("id", id)
          .maybeSingle();

        if (data) {
          const nextCount = (data.click_count || 0) + 1;
          await supabaseAdmin
            .from("crm_promotions")
            .update({ click_count: nextCount, updated_at: new Date().toISOString() })
            .eq("id", id);
          res.status(200).json({
            success: true,
            data: { id, click_count: nextCount },
            error: null,
            meta: {}
          });
          return;
        }
      } catch (dbErr) {
        logger.warn({ err: dbErr }, "Failed to update promotion click in DB");
      }

      res.status(200).json({
        success: true,
        data: { id, recorded: true },
        error: null,
        meta: { simulated: true }
      });
    } catch (err) {
      logger.error({ err }, "Unhandled error in PromotionsController.recordClick");
      res.status(500).json({
        success: false,
        data: null,
        error: "Internal server error recording promotion click",
        meta: {}
      });
    }
  }

  static async createPromotion(req: Request, res: Response): Promise<void> {
    try {
      if (!isAuthorizedAdmin(req)) {
        res.status(403).json({ success: false, data: null, error: "Forbidden: Admin clearance required", meta: {} });
        return;
      }

      const { title, badge_text, offer_copy, cta_label, cta_url, target_segment, placement, is_active } = req.body || {};
      if (!title || !offer_copy || !cta_url) {
        res.status(400).json({ success: false, data: null, error: "title, offer_copy, and cta_url are required", meta: {} });
        return;
      }

      const record = {
        title: String(title).trim(),
        badge_text: String(badge_text || "PROMOTION").trim(),
        offer_copy: String(offer_copy).trim(),
        cta_label: String(cta_label || "Learn More").trim(),
        cta_url: String(cta_url).trim(),
        target_segment: target_segment || "all",
        placement: placement || "top_bar",
        is_active: is_active !== false,
        click_count: 0,
        created_at: new Date().toISOString()
      };

      try {
        const { data, error } = await supabaseAdmin
          .from("crm_promotions")
          .insert([record])
          .select()
          .single();

        if (error) {
          logger.error({ err: error }, "Database insert error in PromotionsController.createPromotion");
          res.status(502).json({
            success: false,
            data: null,
            error: error.message || "Failed to persist promotion record",
            meta: {}
          });
          return;
        }

        res.status(201).json({ success: true, data, error: null, meta: {} });
      } catch (dbErr: any) {
        logger.error({ err: dbErr?.message }, "PromotionsController.createPromotion exception");
        res.status(503).json({
          success: false,
          data: null,
          error: "Promotion service storage unavailable",
          meta: {}
        });
      }
    } catch (err) {
      logger.error({ err }, "Unhandled error in PromotionsController.createPromotion");
      res.status(500).json({ success: false, data: null, error: "Internal server error creating promotion", meta: {} });
    }
  }

  static async updatePromotion(req: Request, res: Response): Promise<void> {
    try {
      if (!isAuthorizedAdmin(req)) {
        res.status(403).json({ success: false, data: null, error: "Forbidden: Admin clearance required", meta: {} });
        return;
      }

      const id = req.params.id;
      if (!id) {
        res.status(400).json({ success: false, data: null, error: "Missing promotion id", meta: {} });
        return;
      }

      const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
      const allowedFields = ["title", "badge_text", "offer_copy", "cta_label", "cta_url", "target_segment", "placement", "is_active"];
      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          updates[field] = req.body[field];
        }
      }

      try {
        const { data, error } = await supabaseAdmin
          .from("crm_promotions")
          .update(updates)
          .eq("id", id)
          .select()
          .maybeSingle();

        if (error || !data) {
          res.status(error ? 502 : 404).json({
            success: false,
            data: null,
            error: error?.message || "Promotion record not found",
            meta: {}
          });
          return;
        }

        res.status(200).json({ success: true, data, error: null, meta: {} });
      } catch (dbErr: any) {
        logger.error({ err: dbErr?.message }, "PromotionsController.updatePromotion exception");
        res.status(503).json({
          success: false,
          data: null,
          error: "Promotion service storage unavailable",
          meta: {}
        });
      }
    } catch (err) {
      logger.error({ err }, "Unhandled error in PromotionsController.updatePromotion");
      res.status(500).json({ success: false, data: null, error: "Internal server error updating promotion", meta: {} });
    }
  }

  static async deletePromotion(req: Request, res: Response): Promise<void> {
    try {
      if (!isAuthorizedAdmin(req)) {
        res.status(403).json({ success: false, data: null, error: "Forbidden: Admin clearance required", meta: {} });
        return;
      }

      const id = req.params.id;
      if (!id) {
        res.status(400).json({ success: false, data: null, error: "Missing promotion id", meta: {} });
        return;
      }

      try {
        await supabaseAdmin.from("crm_promotions").delete().eq("id", id);
      } catch (dbErr) {
        logger.warn({ err: dbErr }, "Database error during promotion delete");
      }

      res.status(200).json({
        success: true,
        data: { id, deleted: true },
        error: null,
        meta: {}
      });
    } catch (err) {
      logger.error({ err }, "Unhandled error in PromotionsController.deletePromotion");
      res.status(500).json({ success: false, data: null, error: "Internal server error deleting promotion", meta: {} });
    }
  }
}
