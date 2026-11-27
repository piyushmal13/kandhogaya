import { Request, Response, NextFunction } from "express";
import { ensureOffloadSchema, getOffloadClient } from "../../src/lib/db/client";
import { createAuthedClient } from "./supabase";
import { logger } from "../config";

export const OWNER_EMAIL = "piyushmal1301@gmail.com";

export type CrmModulePermission =
  | "all"
  | "dashboard"
  | "webinars"
  | "sponsors"
  | "leads"
  | "coupons"
  | "blogs"
  | "algos"
  | "broadcast"
  | "ai_ops";

export interface CrmPrincipal {
  authorized: boolean;
  isOwner: boolean;
  authMethod: "admin_key" | "email_owner" | "email_staff" | "none";
  email: string | null;
  role: string;
  permissions: CrmModulePermission[];
}

export const ROLE_DEFAULT_PERMISSIONS: Record<string, CrmModulePermission[]> = {
  OWNER: ["all"],
  ADMIN: ["all"],
  BDM_BROKER: ["dashboard", "sponsors", "leads"],
  SPONSOR_MANAGER: ["dashboard", "sponsors", "leads"],
  WEBINAR_MANAGER: ["dashboard", "webinars", "leads"],
  ACCOUNT_MANAGER: ["dashboard", "leads", "coupons", "webinars"],
  CONTENT_EDITOR: ["dashboard", "blogs", "broadcast", "webinars"],
  QUANT_ANALYST: ["dashboard", "algos", "blogs"],
};

function parsePermissions(raw: unknown, role: string): CrmModulePermission[] {
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.filter((p): p is CrmModulePermission => typeof p === "string");
      }
    } catch {
      // fall back to role defaults
    }
  } else if (Array.isArray(raw) && raw.length > 0) {
    return raw.filter((p): p is CrmModulePermission => typeof p === "string");
  }
  return ROLE_DEFAULT_PERMISSIONS[role] ?? ["dashboard", "leads"];
}

export interface CrmAuthedRequest extends Request {
  user?: Record<string, unknown>;
  supabase?: unknown;
  crmPrincipal?: CrmPrincipal;
}

export async function resolveCrmPrincipal(req: Request): Promise<CrmPrincipal> {
  const adminSecret = (process.env.ADMIN_SECRET_KEY || "").trim();
  const providedKey =
    typeof req.headers["x-admin-key"] === "string" ? req.headers["x-admin-key"].trim() : "";

  if (adminSecret.length >= 8 && providedKey === adminSecret) {
    return {
      authorized: true,
      isOwner: true,
      authMethod: "admin_key",
      email: OWNER_EMAIL,
      role: "OWNER",
      permissions: ["all"],
    };
  }

  const authHeader = req.headers.authorization;
  const token =
    typeof authHeader === "string" && authHeader.toLowerCase().startsWith("bearer ")
      ? authHeader.slice(7).trim()
      : "";

  if (!token) {
    return {
      authorized: false,
      isOwner: false,
      authMethod: "none",
      email: null,
      role: "guest",
      permissions: [],
    };
  }

  try {
    const authClient = createAuthedClient(token);
    const { data, error } = await authClient.auth.getUser(token);
    const authUser = data?.user;
    if (error || !authUser || !authUser.email) {
      return {
        authorized: false,
        isOwner: false,
        authMethod: "none",
        email: null,
        role: "guest",
        permissions: [],
      };
    }

    const email = authUser.email.trim().toLowerCase();
    const crmReq = req as CrmAuthedRequest;
    crmReq.supabase = authClient;

    if (email === OWNER_EMAIL) {
      crmReq.user = {
        ...authUser,
        email,
        role: "admin",
        crmRole: "OWNER",
        crmPermissions: ["all"],
      };
      return {
        authorized: true,
        isOwner: true,
        authMethod: "email_owner",
        email,
        role: "OWNER",
        permissions: ["all"],
      };
    }

    // Check invited CRM team member seat by lowercase email
    try {
      await ensureOffloadSchema();
      const client = getOffloadClient();
      if (client) {
        try {
          await client.execute(
            `ALTER TABLE crm_staff_seats ADD COLUMN permissions_json TEXT NOT NULL DEFAULT '[]'`
          );
        } catch {
          // Column already exists or table not yet created
        }
        const seatRes = await client.execute({
          sql: `SELECT id, full_name, email, role, permissions_json, active FROM crm_staff_seats WHERE lower(email) = ? AND active = 1 LIMIT 1`,
          args: [email],
        });
        const row = seatRes.rows?.[0] as Record<string, unknown> | undefined;
        if (row) {
          const staffRole = String(row.role || "ACCOUNT_MANAGER").toUpperCase();
          const permissions = parsePermissions(row.permissions_json, staffRole);
          crmReq.user = {
            ...authUser,
            email,
            role: staffRole === "OWNER" || staffRole === "ADMIN" ? "admin" : "agent",
            crmRole: staffRole,
            crmPermissions: permissions,
          };
          return {
            authorized: true,
            isOwner: staffRole === "OWNER",
            authMethod: "email_staff",
            email,
            role: staffRole,
            permissions,
          };
        }
      }
    } catch (seatErr) {
      logger.warn({ err: seatErr }, "CRM staff seat lookup skipped");
    }

    return {
      authorized: false,
      isOwner: false,
      authMethod: "none",
      email,
      role: "user",
      permissions: [],
    };
  } catch {
    return {
      authorized: false,
      isOwner: false,
      authMethod: "none",
      email: null,
      role: "guest",
      permissions: [],
    };
  }
}

export const attachCrmPrincipal = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  const crmReq = req as CrmAuthedRequest;
  if (!crmReq.crmPrincipal) {
    crmReq.crmPrincipal = await resolveCrmPrincipal(req);
  }
  next();
};

export const requireCrmAccess = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const crmReq = req as CrmAuthedRequest;
  const principal = crmReq.crmPrincipal ?? (await resolveCrmPrincipal(req));
  crmReq.crmPrincipal = principal;

  if (!principal.authorized) {
    res.status(401).json({
      success: false,
      data: null,
      error: `Unauthorized: Sign in with ${OWNER_EMAIL}, an invited team email, or provide ADMIN_SECRET_KEY.`,
      meta: {},
    });
    return;
  }

  next();
};

export const getCrmSession = async (req: Request, res: Response): Promise<void> => {
  const crmReq = req as CrmAuthedRequest;
  const principal = crmReq.crmPrincipal ?? (await resolveCrmPrincipal(req));
  res.status(200).json({
    success: true,
    data: {
      authorized: principal.authorized,
      isOwner: principal.isOwner,
      authMethod: principal.authMethod,
      email: principal.email,
      role: principal.role,
      permissions: principal.permissions,
      ownerEmail: OWNER_EMAIL,
    },
    error: null,
    meta: {},
  });
};
