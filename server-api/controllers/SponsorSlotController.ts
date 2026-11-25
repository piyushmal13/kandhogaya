/**
 * Native Broker Sponsorship & Telemetry Controller
 * Supports placements: top_liquidity_bar, journal_sidebar_card, blog_inline_sponsor, verified_brokers_directory
 * Offloads high-volume impression/click telemetry into Turso Free Tier (`ad_telemetry_events`)
 * while preserving Supabase promotion metadata.
 */

import { Request, Response } from "express";
import crypto from "node:crypto";
import { desc } from "drizzle-orm";
import { logger } from "../config";
import { supabaseAdmin } from "../utils/supabase";
import { getOffloadDb, ensureOffloadSchema, adTelemetryEvents } from "../../src/lib/db/client";

export interface BrokerSlotPayload {
  id: string;
  placement: string;
  sponsor_slug: string;
  brand_name: string;
  badge_text: string;
  headline: string;
  offer_copy: string;
  cta_label: string;
  cta_url: string;
  regulator_tag: string;
  spread_benchmark: string;
}

const DEFAULT_BROKER_SLOTS: BrokerSlotPayload[] = [
  {
    id: "slot_top_vantage",
    placement: "top_liquidity_bar",
    sponsor_slug: "vantage-raw-ecn",
    brand_name: "Vantage Markets",
    badge_text: "SPONSORED LIQUIDITY PARTNER",
    headline: "Raw ECN Spreads from 0.0 Pips on Equinix NY4 / LD4",
    offer_copy: "Multi-regulated (ASIC / FCA) raw ECN liquidity bridge compatible with white-box MT4/MT5 algorithms.",
    cta_label: "Inspect Partner Specs",
    cta_url: "/go/vantage-raw-ecn",
    regulator_tag: "ASIC · FCA",
    spread_benchmark: "0.10 pip EURUSD Avg",
  },
  {
    id: "slot_journal_pepperstone",
    placement: "journal_sidebar_card",
    sponsor_slug: "pepperstone-ecn-desk",
    brand_name: "Pepperstone Razor",
    badge_text: "VERIFIED EXECUTION VENUE",
    headline: "Reduce Intraday Slippage on XAUUSD & Major Crosses",
    offer_copy: "No-dealing-desk MT5 & cTrader execution built for high-discipline systematic risk limits.",
    cta_label: "Review Broker Audit",
    cta_url: "/brokers",
    regulator_tag: "ASIC · FCA · DFSA",
    spread_benchmark: "0.09 pip EURUSD Avg",
  },
  {
    id: "slot_blog_icmarkets",
    placement: "blog_inline_sponsor",
    sponsor_slug: "ic-markets-raw-pricing",
    brand_name: "IC Markets Global",
    badge_text: "INSTITUTIONAL INFRASTRUCTURE SPONSOR",
    headline: "Sub-10ms NY4 Matching for Systematic & Macro Desks",
    offer_copy: "Zero minimum stop-distance constraints and transparent raw ECN fee schedules.",
    cta_label: "Compare Raw Costs",
    cta_url: "/brokers",
    regulator_tag: "ASIC · CySEC",
    spread_benchmark: "0.05 pip EURUSD Avg",
  },
  {
    id: "slot_directory_exness",
    placement: "verified_brokers_directory",
    sponsor_slug: "exness-instant-settlement",
    brand_name: "Exness Institutional",
    badge_text: "FEATURED VENUE · DISCLOSURE",
    headline: "Automated 24/7 Stablecoin Settlement & Raw ECN Access",
    offer_copy: "Multi-regulated liquidity counterparty with transparent real-time tick spread history.",
    cta_label: "View Audit Profile",
    cta_url: "/brokers",
    regulator_tag: "FCA · CySEC · FSCA",
    spread_benchmark: "0.10 pip XAUUSD Avg",
  },
];

export class SponsorSlotController {
  static async getSlots(req: Request, res: Response): Promise<void> {
    try {
      const placement = typeof req.query.placement === "string" ? req.query.placement.trim() : "";

      let dbSlots: BrokerSlotPayload[] = [];
      try {
        const { data } = await supabaseAdmin
          .from("crm_promotions")
          .select("*")
          .eq("is_active", true)
          .order("created_at", { ascending: false });

        if (Array.isArray(data) && data.length > 0) {
          dbSlots = data.map((row: any) => ({
            id: String(row.id),
            placement: String(row.placement || "top_liquidity_bar"),
            sponsor_slug: String(row.id),
            brand_name: String(row.title || "Featured Execution Partner"),
            badge_text: String(row.badge_text || "SPONSORED PARTNER"),
            headline: String(row.title || ""),
            offer_copy: String(row.offer_copy || ""),
            cta_label: String(row.cta_label || "Review Partner"),
            cta_url: String(row.cta_url || "/brokers"),
            regulator_tag: String(row.target_segment || "Regulated Venue").toUpperCase(),
            spread_benchmark: "Verified Schedule",
          }));
        }
      } catch {
        // Non-blocking fallback
      }

      const merged = [...dbSlots, ...DEFAULT_BROKER_SLOTS];
      const filtered = placement ? merged.filter((s) => s.placement === placement) : merged;

      res.status(200).json({
        success: true,
        data: filtered,
        error: null,
        meta: { count: filtered.length },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Failed to fetch slots", meta: {} });
    }
  }

  static async recordTelemetry(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body || {};
      const placement = String(body.placement || "unknown").slice(0, 64);
      const sponsorSlug = String(body.sponsor_slug || body.sponsorSlug || "default").slice(0, 80);
      const eventType = ["impression", "click", "conversion"].includes(body.event_type)
        ? body.event_type
        : "impression";

      await ensureOffloadSchema();
      const db = getOffloadDb();
      if (db) {
        try {
          await db.insert(adTelemetryEvents).values({
            id: `evt_${crypto.randomUUID()}`,
            placement,
            sponsorSlug,
            eventType,
            sessionId: typeof body.session_id === "string" ? body.session_id.slice(0, 64) : null,
            referrer: typeof req.headers.referer === "string" ? req.headers.referer.slice(0, 200) : null,
            userAgent: typeof req.headers["user-agent"] === "string" ? req.headers["user-agent"].slice(0, 180) : null,
            utmSource: typeof body.utm_source === "string" ? body.utm_source.slice(0, 64) : null,
            utmCampaign: typeof body.utm_campaign === "string" ? body.utm_campaign.slice(0, 64) : null,
            createdAt: new Date().toISOString(),
          });
        } catch (tursoErr: any) {
          logger.warn({ err: tursoErr?.message }, "Turso ad telemetry write warning");
        }
      }

      res.status(200).json({
        success: true,
        data: { placement, sponsor_slug: sponsorSlug, event_type: eventType },
        error: null,
        meta: {},
      });
    } catch {
      res.status(200).json({ success: true, data: null, error: null, meta: { degraded: true } });
    }
  }

  static async getTelemetrySummary(req: Request, res: Response): Promise<void> {
    try {
      const adminSecret = (process.env.ADMIN_SECRET_KEY || "").trim();
      const provided = (req.headers["x-admin-key"] as string | undefined)?.trim();
      const user = (req as any).user;
      const authorized =
        (adminSecret.length >= 8 && provided === adminSecret) ||
        (user && ["admin", "agent", "sales_agent"].includes(user.role));

      if (!authorized) {
        res.status(401).json({ success: false, data: null, error: "Unauthorized", meta: {} });
        return;
      }

      await ensureOffloadSchema();
      const db = getOffloadDb();
      if (!db) {
        res.status(200).json({
          success: true,
          data: { events: [], totals: { impressions: 0, clicks: 0, conversions: 0 }, offload_active: false },
          error: null,
          meta: {},
        });
        return;
      }

      const recent = await db
        .select()
        .from(adTelemetryEvents)
        .orderBy(desc(adTelemetryEvents.createdAt))
        .limit(500);

      let impressions = 0;
      let clicks = 0;
      let conversions = 0;
      const bySponsor: Record<string, { sponsor_slug: string; placement: string; impressions: number; clicks: number; conversions: number; ctr_pct: number }> = {};

      for (const row of recent) {
        if (row.eventType === "impression") impressions++;
        else if (row.eventType === "click") clicks++;
        else if (row.eventType === "conversion") conversions++;

        const bKey = `${row.sponsorSlug}::${row.placement}`;
        if (!bySponsor[bKey]) {
          bySponsor[bKey] = {
            sponsor_slug: row.sponsorSlug,
            placement: row.placement,
            impressions: 0,
            clicks: 0,
            conversions: 0,
            ctr_pct: 0,
          };
        }
        if (row.eventType === "impression") bySponsor[bKey].impressions++;
        else if (row.eventType === "click") bySponsor[bKey].clicks++;
        else if (row.eventType === "conversion") bySponsor[bKey].conversions++;
      }

      const campaignBreakdown = Object.values(bySponsor).map((b) => ({
        ...b,
        ctr_pct: b.impressions > 0 ? Number(((b.clicks / b.impressions) * 100).toFixed(2)) : 0,
      }));

      res.status(200).json({
        success: true,
        data: {
          events: recent.slice(0, 100),
          campaigns: campaignBreakdown,
          totals: {
            impressions,
            clicks,
            conversions,
            ctr_pct: impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0,
          },
          offload_active: true,
        },
        error: null,
        meta: {},
      });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Failed loading telemetry", meta: {} });
    }
  }
}
