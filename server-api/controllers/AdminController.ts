import { Request, Response, NextFunction } from "express";
import { AdminService } from "../services/adminService";
import { logger } from "../config";

async function pingIndexNowUrl(slug?: string): Promise<void> {
  const key = (process.env.INDEXNOW_KEY || "").trim();
  if (!key) return;
  const host = "www.ifxtrades.com";
  const urlList = slug
    ? [`https://${host}/blog/${slug}`, `https://${host}/blog`]
    : [`https://${host}/blog`, `https://${host}/research`];

  try {
    await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ host, key, urlList }),
      signal: AbortSignal.timeout(4000),
    });
    logger.info({ urlList }, "[IndexNow] Notified search engines");
  } catch (err: any) {
    logger.warn({ err: err?.message }, "[IndexNow] Ping warning");
  }
}

export const AdminController = {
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

  createContent: async (req: any, res: Response, next: NextFunction) => {
    try {
      if (req.user?.role !== "admin") return res.status(403).json({ error: "Access Denied" });
      const result = await AdminService.createContent(req.supabase, {
        ...req.body,
        author_id: req.user.id,
      });

      void pingIndexNowUrl((result as any)?.slug || req.body?.slug);
      res.json(result);
    } catch (err: any) {
      logger.error({ err: err.message }, "AdminController.createContent Failure");
      next(err);
    }
  },
};
