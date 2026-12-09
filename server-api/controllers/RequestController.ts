import { Request, Response, NextFunction } from "express";
import { RequestService } from "../services/requestService";
import { config, logger } from "../config";

export const RequestController = {
  /**
   * Handles custom engineering requests from the Deep Coding Terminal.
   */
  submitDeepCoding: async (req: any, res: Response, next: NextFunction) => {
    try {
      const payload = {
        ...req.body,
        user_id: req.user?.id
      };
      const result = await RequestService.submitDeepCodingRequest(payload);
      
      // Phase 5: Trigger n8n Zero-Touch CRM Onboarding Workflow
      try {
        const N8N_WEBHOOK_URL = (config.n8nWebhookUrl || "").trim();
        if (N8N_WEBHOOK_URL) {
          fetch(N8N_WEBHOOK_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
          }).catch(e => logger.warn(`[N8N Async Webhook Failed]: ${e.message}`));
          logger.info(`[Zero-Touch CRM]: Consultation payload securely pushed to n8n pipeline for ${payload.email || 'client'}`);
        }
      } catch (e) {}
      res.json(result);
    } catch (err: any) {
      logger.error({ err: err.message, body: req.body }, "RequestController.submitDeepCoding Failure");
      next(err);
    }
  },

  /**
   * Handles AI CEO & SEO advisor chat sessions.
   */
  askAiAdvisor: async (req: any, res: Response, next: NextFunction) => {
    try {
      const { message, history } = req.body;
      const result = await RequestService.askAiAdvisor(message, history);
      res.json(result);
    } catch (err: any) {
      logger.error({ err: err.message, body: req.body }, "RequestController.askAiAdvisor Failure");
      next(err);
    }
  }
};

