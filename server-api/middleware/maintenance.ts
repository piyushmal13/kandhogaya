import { Request, Response, NextFunction } from "express";
import { getOffloadClient, isTursoConfigured } from "../../src/lib/db/client";
import { supabaseAdmin, safeQuery, createAuthedClient, isSupabaseCircuitOpen } from "../utils/supabase";
import { logger } from "../config";

let isMaintenanceMode = false;
let lastCheck = 0;
const CACHE_TTL = 30000; // 30 seconds
const MAINTENANCE_QUERY_CAP_MS = 1500;

export function resetMaintenanceCacheForTests(): void {
  isMaintenanceMode = false;
  lastCheck = 0;
}

async function checkMaintenanceStatus(): Promise<boolean> {
  const now = Date.now();
  if (now - lastCheck < CACHE_TTL) return isMaintenanceMode;

  if (process.env.TURSO_PRIMARY === "true" && isTursoConfigured()) {
    try {
      const client = getOffloadClient();
      if (client) {
        const rs = await Promise.race([
          client.execute({
            sql: `SELECT enabled FROM crm_feature_flags WHERE key = 'maintenance_mode' LIMIT 1`,
            args: [],
          }),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), MAINTENANCE_QUERY_CAP_MS)),
        ]);
        if (rs && rs.rows?.[0]) {
          isMaintenanceMode = Number(rs.rows[0].enabled) === 1;
        } else {
          isMaintenanceMode = false;
        }
        lastCheck = Date.now();
        return isMaintenanceMode;
      }
    } catch {
      lastCheck = Date.now();
      return isMaintenanceMode;
    }
  }

  if (isSupabaseCircuitOpen()) {
    lastCheck = now;
    return isMaintenanceMode;
  }

  try {
    const flag = await Promise.race([
      safeQuery<any>(
        () => supabaseAdmin
          .from('feature_flags')
          .select('enabled')
          .eq('key', 'maintenance_mode')
          .maybeSingle(),
        "MaintenanceMiddleware.checkStatus",
        1
      ),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), MAINTENANCE_QUERY_CAP_MS)),
    ]);

    if (flag && typeof flag === "object" && "enabled" in flag) {
      isMaintenanceMode = Boolean(flag.enabled);
    }
  } catch (err: any) {
    logger.warn({ err: err.message }, "Maintenance check skipped (fail-open)");
  } finally {
    // Always advance cooldown timestamp so transient DB outages never hammer every request.
    lastCheck = Date.now();
  }
  
  return isMaintenanceMode;
}

/**
 * Rejects requests if maintenance mode is active, unless the user is an admin or requesting health telemetry.
 * Attempts to resolve user if a token is present but does not fail if it isn't (for public routes).
 */
export const maintenanceGuard = async (req: any, res: Response, next: NextFunction) => {
  const path = String(req.path || req.originalUrl || "");
  if (path === "/health" || path === "/api/health" || path.startsWith("/api/health?")) {
    return next();
  }

  const maintenanceActive = await checkMaintenanceStatus();
  
  if (!maintenanceActive) return next();

  // If maintenance is active, check if user is admin
  const token = req.headers.authorization?.split(" ")[1];
  
  if (token) {
    try {
      // If we already have req.user (from previous authenticate middleware), use it
      if (req.user?.role === "admin") return next();

      // Otherwise, try a quick resolution
      const authClient = createAuthedClient(token);
      const { data: { user } } = await authClient.auth.getUser(token);
      
      if (user) {
        const { data: userData } = await supabaseAdmin.from("users").select("role").eq("id", user.id).maybeSingle();
        if (userData?.role === "admin" || user.app_metadata?.role === "admin") {
          return next();
        }
      }
    } catch (e) {
      // Ignore resolution errors during maintenance, we'll just reject
    }
  }

  return res.status(503).json({
    error: "System Maintenance",
    message: "The IFX Sovereign Node is currently undergoing scheduled maintenance. Please try again shortly.",
    status: "maintenance"
  });
};
