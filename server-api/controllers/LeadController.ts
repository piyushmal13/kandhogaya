import { Request, Response } from "express";
import crypto from "node:crypto";
import { supabaseAdmin as supabase } from "../utils/supabase";
import { logger } from "../config";
import { getOffloadDb, ensureOffloadSchema, crmLeadsOffload } from "../../src/lib/db/client";

export interface LeadSubmission {
  full_name?: string;
  name?: string;
  email: string;
  telegram_or_phone?: string;
  phone?: string;
  lead_type: "webinar" | "manual_10_pass" | "auditor" | "partner_ib" | "broker_pilot" | "external" | "consultation" | "custom_algo" | "broker_business_inquiry";
  source_channel?: string;
  campaign_slug?: string;
  sponsor_id?: string;
  tx_hash?: string;
  metadata?: Record<string, unknown>;
  company?: string;
  notes?: string;
  leadType?: string;
}

function scoreLeadIntent(leadType: string, hasTx: boolean, hasCompany: boolean): number {
  let score = 20;
  if (leadType === "broker_pilot" || leadType === "broker_business_inquiry" || leadType === "partner_ib") score += 45;
  if (leadType === "custom_algo") score += 40;
  if (leadType === "manual_10_pass") score += 35;
  if (leadType === "webinar" || leadType === "auditor") score += 20;
  if (hasTx) score += 25;
  if (hasCompany) score += 15;
  return Math.min(100, score);
}

export class LeadController {
  static async submitLead(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body as LeadSubmission;
      const email = body.email?.trim().toLowerCase();

      if (!email || !email.includes("@")) {
        res.status(400).json({ success: false, error: "A valid email address is required." });
        return;
      }

      const lead_type = (body.lead_type || body.leadType || "external") as string;
      const full_name = body.full_name || body.name || "Institutional Contact";
      const source_channel = body.source_channel || "direct";
      const campaign_slug = body.campaign_slug || null;
      const sponsor_id = body.sponsor_id || null;
      const tx_hash = body.tx_hash || null;
      const segment =
        lead_type.includes("broker") || lead_type === "partner_ib"
          ? "b2b_broker"
          : "trader";

      const leadRecord = {
        full_name,
        email,
        telegram_or_phone: body.telegram_or_phone || body.phone || null,
        lead_type,
        source_channel,
        campaign_slug,
        sponsor_id,
        tx_hash,
        metadata: {
          ...(body.metadata || {}),
          company: body.company || null,
          notes: body.notes || null,
          userAgent: req.headers["user-agent"],
          submittedAt: new Date().toISOString(),
        },
        status: "new",
      };

      // 1. Write to Turso/LibSQL high-volume CRM offload when configured
      let savedToOffload = false;
      try {
        await ensureOffloadSchema();
        const db = getOffloadDb();
        if (db) {
          const nowIso = new Date().toISOString();
          await db.insert(crmLeadsOffload).values({
            id: `lead_${crypto.randomUUID()}`,
            fullName: full_name,
            email,
            contactHandle: leadRecord.telegram_or_phone,
            leadType: lead_type,
            segment,
            stage: tx_hash ? "PAYMENT_PENDING" : "NEW",
            intentScore: scoreLeadIntent(lead_type, Boolean(tx_hash), Boolean(body.company)),
            sourceChannel: source_channel,
            campaignSlug: campaign_slug,
            sponsorSlug: sponsor_id,
            notes: body.notes || null,
            metadataJson: JSON.stringify(leadRecord.metadata),
            createdAt: nowIso,
            updatedAt: nowIso,
          });
          savedToOffload = true;
        }
      } catch (tursoErr: any) {
        logger.warn({ err: tursoErr?.message }, "[LeadController] Turso offload warning");
      }

      // 2. Mirror into Supabase leads table (optional resilience backup)
      let savedToSupabase = false;
      try {
        const { error } = await supabase.from("leads").insert([leadRecord]);
        if (!error) {
          savedToSupabase = true;
        } else {
          logger.warn(`[LeadController] Supabase insert error: ${error.message}`);
        }
      } catch (dbErr: any) {
        logger.warn(`[LeadController] Supabase save failed: ${dbErr.message}`);
      }

      // 3. Fire optional n8n webhook if explicitly configured
      const n8nWebhookUrl = process.env.N8N_WEBHOOK_URL;
      if (n8nWebhookUrl) {
        try {
          await fetch(n8nWebhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...leadRecord, _ifx_event: "lead.submitted" }),
            signal: AbortSignal.timeout(4000),
          });
        } catch (webhookErr: any) {
          logger.warn(`[LeadController] n8n webhook failed: ${webhookErr.message}`);
        }
      }

      if (sponsor_id) {
        try {
          const { data: sponsorRow } = await supabase
            .from("webinar_sponsors")
            .select("webhook_forward_url")
            .eq("id", sponsor_id)
            .maybeSingle();

          if (sponsorRow?.webhook_forward_url) {
            await fetch(sponsorRow.webhook_forward_url, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                email,
                full_name,
                lead_type,
                source_channel,
                sponsor_id,
                _ifx_event: "sponsor.lead.attributed",
              }),
              signal: AbortSignal.timeout(4000),
            });
          }
        } catch {
          // Non-blocking
        }
      }

      res.status(200).json({
        success: true,
        persisted: savedToOffload || savedToSupabase,
        message: "Thank you. Request logged to IFXTrades CRM.",
      });
    } catch (err: any) {
      logger.error(`[LeadController] Unhandled error: ${err.message}`);
      res.status(500).json({ success: false, error: "Server error processing request." });
    }
  }
}
