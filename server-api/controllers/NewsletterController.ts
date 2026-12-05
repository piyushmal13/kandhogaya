import type { Request, Response } from "express";
import { ensureOffloadSchema, getOffloadClient, isTursoConfigured } from "../../src/lib/db/client";
import { captureLead, normalizeEmail } from "../services/leadIntakeService";
import { supabaseAdmin } from "../utils/supabase";

/**
 * Newsletter & Catalyst Alert Subscription Controller
 * Captures readers from Footer, NewsletterPopup, and Market Intelligence briefings
 * directly into the unified IFXTrades CRM & newsletter subscriber list.
 */
export class NewsletterController {
  static async subscribe(req: Request, res: Response): Promise<void> {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const email = normalizeEmail(body.email);
      if (!email) {
        res.status(400).json({
          success: false,
          data: null,
          error: "Please enter a valid email address.",
          meta: {},
        });
        return;
      }

      const name = typeof body.name === "string" && body.name.trim() ? body.name.trim().slice(0, 120) : undefined;
      const segment =
        typeof body.segment === "string" && body.segment.trim()
          ? body.segment.trim().slice(0, 80)
          : "FX & Gold Desk";
      const sourcePage =
        typeof body.source_page === "string" && body.source_page.trim()
          ? body.source_page.trim().slice(0, 160)
          : "/";
      const attribution =
        body.attribution && typeof body.attribution === "object"
          ? (body.attribution as Record<string, unknown>)
          : {};

      const capture = await captureLead({
        email,
        name,
        lead_type: "newsletter",
        segment,
        source_channel:
          typeof attribution.channel === "string" ? attribution.channel : "organic_newsletter",
        campaign_slug:
          typeof attribution.campaign === "string"
            ? attribution.campaign
            : typeof attribution.campaign_slug === "string"
            ? attribution.campaign_slug
            : undefined,
        notes: `Newsletter & catalyst alert subscription (${segment}) from ${sourcePage}`,
        metadata: {
          segment,
          source_page: sourcePage,
          sponsor_slug: typeof attribution.sponsor === "string" ? attribution.sponsor : undefined,
          ref: typeof attribution.ref === "string" ? attribution.ref : undefined,
          visitor_id: typeof attribution.visitor_id === "string" ? attribution.visitor_id : undefined,
          session_id: typeof attribution.session_id === "string" ? attribution.session_id : undefined,
          landing_path: typeof attribution.landing_path === "string" ? attribution.landing_path : sourcePage,
          frequency: "daily_brief_and_catalyst_alerts",
        },
      });

      const updatedAt = new Date().toISOString();
      if (isTursoConfigured()) {
        try {
          await ensureOffloadSchema();
          const client = getOffloadClient();
          if (client) {
            await client.execute({
              sql: `INSERT INTO newsletter_subscribers_offload (email, name, segment, source_page, status, updated_at)
                    VALUES (?, ?, ?, ?, 'active', ?)
                    ON CONFLICT(email) DO UPDATE SET
                      name = COALESCE(excluded.name, newsletter_subscribers_offload.name),
                      segment = excluded.segment,
                      source_page = excluded.source_page,
                      status = 'active',
                      updated_at = excluded.updated_at`,
              args: [email, name || null, segment, sourcePage, updatedAt],
            });
          }
        } catch {
          // non-fatal; lead already captured in CRM
        }
      }

      if (supabaseAdmin && process.env.TURSO_PRIMARY !== "true") {
        try {
          await supabaseAdmin.from("newsletter_subscribers").upsert(
            {
              email,
              name: name || null,
              segment,
              source_page: sourcePage,
              status: "active",
              updated_at: updatedAt,
            },
            { onConflict: "email" }
          );
        } catch {
          // Non-fatal if newsletter_subscribers table is not yet provisioned; lead is captured in CRM
        }
      }

      res.status(200).json({
        success: true,
        data: {
          subscribed: true,
          email,
          segment,
          intake_id: capture.intake_id,
          persisted: capture.persisted,
        },
        error: null,
        meta: {},
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: err instanceof Error ? err.message : "Failed to subscribe.",
        meta: {},
      });
    }
  }
}
