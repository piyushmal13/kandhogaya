import { Request, Response, NextFunction } from "express";
import { AdminService } from "../services/adminService";
import { logger } from "../config";
import { exec } from "node:child_process";
import path from "node:path";

export const AdminController = {
  /**
   * Fetches high-level CRM and platform statistics for admin command.
   */
  getDashboardStats: async (req: any, res: Response, next: NextFunction) => {
    try {
      if (req.user?.role !== "admin") return res.status(403).json({ error: "Access Denied: Insufficient Clearance" });
      const stats = await AdminService.getStats(req.supabase);
      res.json(stats);
    } catch (err: any) {
      logger.error({ err: err.message }, "AdminController.getDashboardStats Failure");
      next(err);
    }
  },

  /**
   * Fetches all registered agents.
   */
  getAgents: async (req: any, res: Response, next: NextFunction) => {
    try {
      if (req.user?.role !== "admin") return res.status(403).json({ error: "Access Denied" });
      const agents = await AdminService.getAgents(req.supabase);
      res.json(agents);
    } catch (err: any) {
      logger.error({ err: err.message }, "AdminController.getAgents Failure");
      next(err);
    }
  },

  /**
   * Manually creates a new bot license.
   */
  createLicense: async (req: any, res: Response, next: NextFunction) => {
    try {
      if (req.user?.role !== "admin") return res.status(403).json({ error: "Access Denied" });
      const license = await AdminService.createLicense(req.supabase, req.body);
      res.json(license);
    } catch (err: any) {
      logger.error({ err: err.message }, "AdminController.createLicense Failure");
      next(err);
    }
  },

  /**
   * Creates a new content post.
   */
  createContent: async (req: any, res: Response, next: NextFunction) => {
    try {
      if (req.user?.role !== "admin") return res.status(403).json({ error: "Access Denied" });
      const result = await AdminService.createContent(req.supabase, {
        ...req.body,
        author_id: req.user.id
      });
      
      // Phase 3 SEO Hook: Auto-ping IndexNow after content is published
      exec("node scripts/indexnow.js", { cwd: path.resolve(__dirname, "../../") }, (error, stdout) => {
        if (error) {
          logger.error(`[IndexNow Hook Error]: ${error.message}`);
          return;
        }
        logger.info(`[IndexNow Auto-Hook Triggered]: Search engines notified. ${stdout}`);
      });

      res.json(result);
    } catch (err: any) {
      logger.error({ err: err.message }, "AdminController.createContent Failure");
      next(err);
    }
  }
};
