import { Request, Response } from 'express';
import { supabase } from '../../src/lib/supabase';

export interface LeadSubmission {
  name: string;
  email: string;
  phone?: string;
  company?: string;
  leadType: 'webinar' | 'manual_purchase' | 'partner_ib' | 'broker_pilot' | 'consultation';
  notes?: string;
  metadata?: Record<string, any>;
}

export class LeadController {
  static async submitLead(req: Request, res: Response): Promise<void> {
    try {
      const { name, email, phone, company, leadType = 'consultation', notes, metadata } = req.body as LeadSubmission;

      if (!email || !email.includes('@')) {
        res.status(400).json({
          success: false,
          error: "A valid email address is required."
        });
        return;
      }

      const leadRecord = {
        name: name || 'Institutional Contact',
        email,
        phone: phone || null,
        company: company || null,
        lead_type: leadType,
        notes: notes || null,
        metadata: {
          ...metadata,
          userAgent: req.headers['user-agent'],
          ip: req.ip,
          submittedAt: new Date().toISOString()
        },
        status: 'new'
      };

      // 1. Attempt Supabase insertion
      let savedToDb = false;
      try {
        const { error } = await supabase
          .from('leads')
          .insert([leadRecord]);

        if (!error) {
          savedToDb = true;
        } else {
          // If 'leads' table doesn't exist, try fallback 'consultations'
          await supabase
            .from('consultations')
            .insert([{
              full_name: name || 'Institutional Contact',
              email,
              account_size: company || leadType,
              message: notes || `Lead type: ${leadType}`,
              status: 'pending',
              metadata: leadRecord.metadata
            }]);
          savedToDb = true;
        }
      } catch (dbErr) {
        // Continue to webhook fallback
      }

      // 2. Trigger n8n webhook if configured
      const n8nWebhookUrl = process.env.N8N_WEBHOOK_URL;
      if (n8nWebhookUrl) {
        try {
          await fetch(n8nWebhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(leadRecord)
          });
        } catch (webhookErr) {
          console.warn("[LeadController] Webhook notification dispatch failed:", webhookErr);
        }
      }

      res.status(200).json({
        success: true,
        message: "Institutional submission processed successfully.",
        leadType,
        referenceId: `IFX-${Math.random().toString(36).substring(2, 9).toUpperCase()}`
      });
    } catch (err: any) {
      console.error("[LeadController] Error processing lead:", err);
      res.status(500).json({
        success: false,
        error: "Failed to process lead inquiry",
        message: err.message
      });
    }
  }
}
