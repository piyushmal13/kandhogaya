import { Request, Response } from "express";
import { supabase } from "../../src/lib/supabase";
import { logger } from "../config";

export interface LeadSubmission {
  full_name?: string;
  name?: string;
  email: string;
  telegram_or_phone?: string;
  phone?: string;
  lead_type: "webinar" | "manual_10_pass" | "auditor" | "partner_ib" | "broker_pilot" | "broker_partnership" | "business_solutions" | "partner_program" | "external" | "consultation";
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

      if (!email || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) {
        res.status(400).json({ success: false, error: "A valid email address is required." });
        return;
      }

      // Normalize field names (support both old & new API shapes)
      const lead_type = (body.lead_type || body.leadType || "external") as string;\n      const requiresPrivacyConsent = ["broker_partnership", "business_solutions", "partner_program"].includes(lead_type);\n      if (requiresPrivacyConsent && body.metadata?.privacy_notice_accepted !== true) {\n        res.status(400).json({ success: false, error: "Please confirm the privacy notice before submitting this business enquiry." });\n        return;\n      }
      const full_name = body.full_name || body.name || "Institutional Contact";
      const source_channel = body.source_channel || "direct";
      const campaign_slug = body.campaign_slug || null;
      const sponsor_id = body.sponsor_id || null;
      const tx_hash = body.tx_hash || null;

      const refId = `IFX-${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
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
          ...(body.metadata || {}),\n          ...(requiresPrivacyConsent ? { privacy_notice_accepted: true, privacy_notice_accepted_at: new Date().toISOString() } : {}),
          company: body.company || null,
          notes: body.notes || null,
          userAgent: req.headers["user-agent"],
          ip: req.ip,
          submittedAt: new Date().toISOString(),
          referenceId: refId,
        },
        status: "new",
      };

      // Persist the enquiry or deliver it to an explicitly configured webhook before acknowledging receipt.
      let savedToDb = false;
      let deliveredToWebhook = false;
      try {
        const { error } = await supabase.from("leads").insert([leadRecord]);
        if (!error) {
          savedToDb = true;
        } else {
          logger.warn(`[LeadController] Lead insert failed: ${error.message} — attempting legacy consultations table`);
          const { error: legacyError } = await supabase.from("consultations").insert([{
            full_name,
            email,
            account_size: body.company || lead_type,
            message: body.notes || `Lead type: ${lead_type}`,
            status: "pending",
            metadata: leadRecord.metadata,
          }]);
          if (!legacyError) savedToDb = true;
          else logger.warn(`[LeadController] Legacy lead insert failed: ${legacyError.message}`);
        }
      } catch (dbErr: any) {
        logger.warn(`[LeadController] DB save failed: ${dbErr.message}`);
      }

      const n8nWebhookUrl = process.env.N8N_WEBHOOK_URL;
      if (n8nWebhookUrl) {
        try {
          const webhookResponse = await fetch(n8nWebhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...leadRecord, _ifx_event: "lead.submitted" }),
          });
          deliveredToWebhook = webhookResponse.ok;
        } catch (webhookErr: any) {
          logger.warn(`[LeadController] n8n webhook failed: ${webhookErr.message}`);
        }
      }

      if (!savedToDb && !deliveredToWebhook) {
        res.status(503).json({
          success: false,
          error: "The enquiry could not be stored or delivered. Please try again later."
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: "Lead received.",
        lead_type,
        savedToDb,
        deliveredToWebhook,
        referenceId: refId,
      });
    } catch (err: any) {
      logger.error(`[LeadController] Unhandled error: ${err.message}`);
      res.status(500).json({ success: false, error: "Failed to process lead inquiry", message: err.message });
    }
  }
}
