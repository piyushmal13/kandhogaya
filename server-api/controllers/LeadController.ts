import { Request, Response } from "express";
import { supabase } from "../../src/lib/supabase";
import { logger } from "../config";

export interface LeadSubmission {
  full_name?: string;
  name?: string;
  email: string;
  telegram_or_phone?: string;
  phone?: string;
  lead_type: "webinar" | "manual_10_pass" | "auditor" | "partner_ib" | "broker_pilot" | "external" | "consultation";
  source_channel?: string;
  campaign_slug?: string;
  sponsor_id?: string;
  tx_hash?: string;
  metadata?: Record<string, unknown>;
  // Legacy compat
  company?: string;
  notes?: string;
  leadType?: string;
}

export class LeadController {
  static async submitLead(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body as LeadSubmission;
      const email = body.email?.trim();

      if (!email || !email.includes("@")) {
        res.status(400).json({ success: false, error: "A valid email address is required." });
        return;
      }

      // Normalize field names (support both old & new API shapes)
      const lead_type = (body.lead_type || body.leadType || "external") as string;
      const full_name = body.full_name || body.name || "Institutional Contact";
      const source_channel = body.source_channel || "direct";
      const campaign_slug = body.campaign_slug || null;
      const sponsor_id = body.sponsor_id || null;
      const tx_hash = body.tx_hash || null;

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
          ip: req.ip,
          submittedAt: new Date().toISOString(),
        },
        status: "new",
      };

      // 1. Supabase upsert into new leads table
      let savedToDb = false;
      try {
        const { error } = await supabase.from("leads").insert([leadRecord]);
        if (!error) {
          savedToDb = true;
        } else {
          logger.warn(`[LeadController] Supabase insert error: ${error.message} — attempting legacy table`);
          // Graceful fallback to legacy consultations table
          await supabase.from("consultations").insert([{
            full_name,
            email,
            account_size: body.company || lead_type,
            message: body.notes || `Lead type: ${lead_type}`,
            status: "pending",
            metadata: leadRecord.metadata,
          }]);
          savedToDb = true;
        }
      } catch (dbErr: any) {
        logger.warn(`[LeadController] DB save failed: ${dbErr.message}`);
      }

      // 2. Fire primary n8n webhook
      const n8nWebhookUrl = process.env.N8N_WEBHOOK_URL;
      if (n8nWebhookUrl) {
        try {
          await fetch(n8nWebhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...leadRecord, _ifx_event: "lead.submitted" }),
          });
        } catch (webhookErr: any) {
          logger.warn(`[LeadController] n8n webhook failed: ${webhookErr.message}`);
        }
      }

      // 3. If sponsor has a webhook_forward_url, forward attribution there too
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
            });
          }
        } catch (sponsorErr: any) {
          logger.warn(`[LeadController] Sponsor webhook failed: ${sponsorErr.message}`);
        }
      }

      const refId = `IFX-${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
      res.status(200).json({
        success: true,
        message: "Institutional submission processed successfully.",
        lead_type,
        savedToDb,
        referenceId: refId,
      });
    } catch (err: any) {
      logger.error(`[LeadController] Unhandled error: ${err.message}`);
      res.status(500).json({ success: false, error: "Failed to process lead inquiry", message: err.message });
    }
  }
}
