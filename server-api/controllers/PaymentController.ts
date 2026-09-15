import { Request, Response, NextFunction } from "express";
import { config, logger } from "../config";
import { AdminService } from "../services/adminService";
import { createClient } from "@supabase/supabase-js";
import Stripe from "stripe";

// Initialize Stripe (Fail gracefully if key missing in dev)
const stripe = config.stripeSecretKey ? new Stripe(config.stripeSecretKey, { apiVersion: "2026-02-25.clover" }) : null;

// Temporary Service Role Supabase Client for backend license generation
const supabaseAdmin = config.supabaseUrl && config.supabaseServiceKey 
  ? createClient(config.supabaseUrl, config.supabaseServiceKey) 
  : null;

export const PaymentController = {
  /**
   * Unified Webhook Processor for Stripe and Razorpay
   * Triggers "Zero-Touch" License Key generation.
   */
  handleWebhook: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const provider = req.query.provider as string; // ?provider=stripe or ?provider=razorpay
      
      let eventType = "";
      let paymentData: any = {};

      if (provider === "stripe") {
        if (!stripe) return res.status(500).json({ error: "Stripe is not configured on the Sovereign Node" });
        
        // NOTE: In strict production, verify Stripe signature using raw body buffers
        const event = req.body; 
        eventType = event.type;
        paymentData = event.data.object;
      } else if (provider === "razorpay") {
        // Implement Razorpay cryptographic webhook validation here
        eventType = req.body.event;
        paymentData = req.body.payload?.payment?.entity;
      } else {
        return res.status(400).json({ error: "Invalid payment provider payload" });
      }

      // Zero-Touch Fulfillment: Generate Institutional License upon successful payment
      if (eventType === "checkout.session.completed" || eventType === "payment.captured") {
        
        // Extract metadata passed during checkout creation
        const userId = paymentData.metadata?.user_id || paymentData.client_reference_id;
        const algoId = paymentData.metadata?.algo_id || "IFX-ALGO-PRO";
        
        if (userId && supabaseAdmin) {
          // Trigger automatic license generation instantly
          const license = await AdminService.createLicense(supabaseAdmin, {
            user_id: userId,
            algo_id: algoId,
            duration_days: 30 // Example standard 30 day institutional license
          }) as any;
          
          logger.info(`[FINANCIAL SETTLEMENT SUCCESS]: Auto-Generated License [${license?.license_key}] for User [${userId}]`);
        } else {
          logger.warn(`[FINANCIAL SETTLEMENT]: Payment captured but missing userId or Supabase Admin privileges. Fallback required.`);
        }
      }

      res.status(200).json({ received: true });
    } catch (err: any) {
      logger.error({ err: err.message }, "PaymentController.handleWebhook Failure");
      res.status(400).send(`Webhook Extraction Error: ${err.message}`);
    }
  }
};
