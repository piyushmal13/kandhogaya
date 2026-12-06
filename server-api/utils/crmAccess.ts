import { Request, Response, NextFunction } from "express";
import crypto from "node:crypto";
import { ensureOffloadSchema, getOffloadClient } from "../../src/lib/db/client";
import { createAuthedClient, supabaseAdmin } from "./supabase";
import { logger } from "../config";
import { authenticate } from "../middleware/auth";

export const CANONICAL_BOSS_EMAIL = "piyushmal1301@gmail.com";

/**
 * The owner identity is configuration, not source code. Set CRM_OWNER_EMAIL in
 * the deployment environment so it can be rotated without a code change.
 */
export const getOwnerEmail = (): string =>
  (process.env.CRM_OWNER_EMAIL || CANONICAL_BOSS_EMAIL).trim().toLowerCase();

export const isBossEmail = (email: string | null | undefined): boolean => {
  const norm = (email || "").trim().toLowerCase();
  return Boolean(norm && (norm === getOwnerEmail() || norm === CANONICAL_BOSS_EMAIL));
};

/** @deprecated Use getOwnerEmail() so the owner identity can be changed by env. */
export const OWNER_EMAIL = getOwnerEmail();

export type CrmModulePermission =
  | "all"
  | "dashboard"
  | "webinars"
  | "courses"
  | "sponsors"
  | "leads"
  | "coupons"
  | "blogs"
  | "algos"
  | "broadcast"
  | "analytics"
  | "ai_ops";

export interface CrmPrincipal {
  authorized: boolean;
  isOwner: boolean;
  authMethod: "admin_key" | "email_owner" | "email_staff" | "none";
  /** Auth user id of the acting seat, or null for break-glass admin-key access. */
  userId: string | null;
  email: string | null;
  role: string;
  permissions: CrmModulePermission[];
  failureReason?: "missing_token" | "token_expired_or_invalid" | "unauthorized_email" | null;
}

export const ROLE_DEFAULT_PERMISSIONS: Record<string, CrmModulePermission[]> = {
  OWNER: ["all"],
  ADMIN: ["all"],
  COO: ["dashboard", "leads", "sponsors", "analytics", "ai_ops", "broadcast", "webinars", "courses", "coupons"],
  OPERATIONS: ["dashboard", "leads", "sponsors", "webinars", "courses", "coupons", "analytics"],
  BUSINESS_HEAD: ["dashboard", "sponsors", "leads", "algos", "analytics", "coupons"],
  GROWTH_MANAGER: ["dashboard", "leads", "sponsors", "broadcast", "blogs", "courses", "analytics", "webinars"],
  COURSE_MANAGER: ["dashboard", "courses", "webinars", "blogs", "analytics"],
  SALES: ["dashboard", "leads", "algos"],
  MARKETING: ["dashboard", "sponsors", "leads", "webinars", "broadcast"],
  DESIGNER: ["dashboard", "sponsors", "webinars", "blogs"],
  BDM_BROKER: ["dashboard", "sponsors", "leads"],
  SPONSOR_MANAGER: ["dashboard", "sponsors", "leads"],
  WEBINAR_MANAGER: ["dashboard", "webinars", "leads"],
  ACCOUNT_MANAGER: ["dashboard", "leads", "coupons", "webinars"],
  CONTENT_EDITOR: ["dashboard", "blogs", "courses", "broadcast", "webinars"],
  QUANT_ANALYST: ["dashboard", "algos", "blogs", "courses"],
  SUPPORT: ["dashboard", "leads", "coupons", "analytics"],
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

function verifySupabaseJwtOfflineFallback(
  token: string
): { id: string; email: string } | null {
  const secret = (process.env.SUPABASE_JWT_SECRET || "").trim();
  if (!secret || !token) return null;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8"));
    if (header?.alg !== "HS256") return null;
    const expectedSig = crypto
      .createHmac("sha256", secret)
      .update(`${headerB64}.${payloadB64}`)
      .digest();
    const providedSig = Buffer.from(sigB64, "base64url");
    if (
      expectedSig.length !== providedSig.length ||
      !crypto.timingSafeEqual(expectedSig, providedSig)
    ) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof payload.exp === "number" && payload.exp < nowSec - 15) return null;
    if (!payload.sub || typeof payload.email !== "string" || !payload.email.includes("@")) {
      return null;
    }
    return { id: String(payload.sub), email: String(payload.email) };
  } catch {
    return null;
  }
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
      userId: null,
      email: getOwnerEmail(),
      role: "OWNER",
      permissions: ["all"],
      failureReason: null,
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
      userId: null,
      email: null,
      role: "guest",
      permissions: [],
      failureReason: "missing_token",
    };
  }

  try {
    // Verify JWT with supabaseAdmin first, then fallback to authed anon client,
    // and finally to cryptographic HS256 SUPABASE_JWT_SECRET check if Auth API stalls.
    const authClient = createAuthedClient(token);
    let authUser: any = null;
    let error: any = null;
    const adminCheck = await supabaseAdmin.auth.getUser(token).catch(() => null);
    if (adminCheck?.data?.user) {
      authUser = adminCheck.data.user;
    } else {
      const fallbackCheck = await authClient.auth.getUser(token).catch(() => null);
      if (fallbackCheck?.data?.user) {
        authUser = fallbackCheck.data.user;
      } else {
        error = fallbackCheck?.error || new Error("supabase_getUser_failed");
        const offlineUser = verifySupabaseJwtOfflineFallback(token);
        if (offlineUser) {
          authUser = offlineUser;
          error = null;
        }
      }
    }
    if (error || !authUser || !authUser.email) {
      return {
        authorized: false,
        isOwner: false,
        authMethod: "none",
        userId: null,
        email: null,
        role: "guest",
        permissions: [],
        failureReason: "token_expired_or_invalid",
      };
    }

    const email = authUser.email.trim().toLowerCase();
    const crmReq = req as CrmAuthedRequest;
    crmReq.supabase = authClient;

    if (isBossEmail(email)) {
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
        userId: authUser.id,
        email,
        role: "OWNER",
        permissions: ["all"],
        failureReason: null,
      };
    }

    // Canonical seat record (Postgres) so an invited employee keeps access even
    // when Turso is unavailable. Turso remains the low-latency mirror below.
    try {
      const { data: pgSeat } = await supabaseAdmin
        .from("crm_staff_seats")
        .select("full_name, role, permissions_json, active")
        .eq("email_normalized", email)
        .eq("active", true)
        .maybeSingle();
      if (pgSeat) {
        const staffRole = String(pgSeat.role || "ACCOUNT_MANAGER").toUpperCase();
        const permissions = parsePermissions(pgSeat.permissions_json, staffRole);
        crmReq.user = {
          ...authUser,
          email,
          role: staffRole === "OWNER" || staffRole === "ADMIN" ? "admin" : staffRole.toLowerCase(),
          crmRole: staffRole,
          crmPermissions: permissions,
        };
        return {
          authorized: true,
          isOwner: staffRole === "OWNER",
          authMethod: "email_staff",
          userId: authUser.id,
          email,
          role: staffRole,
          permissions,
        };
      }
    } catch (seatErr) {
      logger.warn({ err: seatErr }, "CRM staff seat lookup (postgres) skipped");
    }

    // Invited CRM team member seat by lowercase email (Turso mirror)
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
            role: staffRole === "OWNER" || staffRole === "ADMIN" ? "admin" : staffRole.toLowerCase(),
            crmRole: staffRole,
            crmPermissions: permissions,
          };
          return {
            authorized: true,
            isOwner: staffRole === "OWNER",
            authMethod: "email_staff",
            userId: authUser.id,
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
      userId: authUser.id,
      email,
      role: "user",
      permissions: [],
      failureReason: "unauthorized_email",
    };
  } catch {
    return {
      authorized: false,
      isOwner: false,
      authMethod: "none",
      userId: null,
      email: null,
      role: "guest",
      permissions: [],
      failureReason: "token_expired_or_invalid",
    };
  }
}

/** Resolves the CRM owner's auth user id (used only for break-glass key writes). */
export async function resolveOwnerUserId(): Promise<string | null> {
  try {
    const { data } = await supabaseAdmin
      .from("users")
      .select("id")
      .eq("email", getOwnerEmail())
      .maybeSingle();
    if (data?.id) return String(data.id);

    const { data: fallbackAdmin } = await supabaseAdmin
      .from("users")
      .select("id")
      .eq("role", "admin")
      .limit(1)
      .maybeSingle();
    return fallbackAdmin?.id ? String(fallbackAdmin.id) : null;
  } catch (err) {
    logger.warn({ err }, "CRM owner identity lookup failed");
    return null;
  }
}

export function hasCrmPermission(
  principal: CrmPrincipal | undefined,
  permission: CrmModulePermission
): boolean {
  if (!principal?.authorized) return false;
  if (principal.permissions.includes("all")) return true;
  return principal.permissions.includes(permission);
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
      error: "Unauthorized: sign in with the owner account or an invited team seat.",
      meta: {},
    });
    return;
  }

  next();
};

/**
 * Module-scoped authorization. An approved seat only reaches the CRM surfaces
 * the owner granted it; break-glass admin-key access keeps full scope.
 */
export const requireCrmPermission = (permission: CrmModulePermission) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const crmReq = req as CrmAuthedRequest;
    const principal = crmReq.crmPrincipal ?? (await resolveCrmPrincipal(req));
    crmReq.crmPrincipal = principal;

    if (!principal.authorized) {
      res.status(401).json({
        success: false,
        data: null,
        error: "Unauthorized: sign in with the owner account or an invited team seat.",
        meta: {},
      });
      return;
    }

    if (!hasCrmPermission(principal, permission)) {
      res.status(403).json({
        success: false,
        data: null,
        error: `Forbidden: this seat does not have the '${permission}' CRM permission.`,
        meta: { required_permission: permission, role: principal.role },
      });
      return;
    }

    next();
  };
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
      failureReason: principal.failureReason ?? null,
    },
    error: null,
    meta: {},
  });
};

export interface VerifyCrmAccessOptions {
  permission?: CrmModulePermission | CrmModulePermission[];
  requireFullAdmin?: boolean;
  requireOwner?: boolean;
  allowLegacySalesAgent?: boolean;
}

/**
 * Granular authorization guard for Admin/Ops/CRM endpoints.
 * Enforces owner/ADMIN status for privileged mutations and per-module permissions
 * for invited staff seats instead of mapping non-admin seats to generic "agent".
 */
export async function verifyCrmEndpointAccess(
  req: Request,
  options: VerifyCrmAccessOptions = {}
): Promise<{ ok: boolean; status: 200 | 401 | 403; error?: string; principal?: CrmPrincipal }> {
  const crmReq = req as CrmAuthedRequest;
  const principal = crmReq.crmPrincipal ?? (await resolveCrmPrincipal(req));
  crmReq.crmPrincipal = principal;

  const requiredPerms = Array.isArray(options.permission)
    ? options.permission
    : options.permission
      ? [options.permission]
      : [];

  if (principal.authorized) {
    if (options.requireOwner && !principal.isOwner) {
      return {
        ok: false,
        status: 403,
        error: `Forbidden: Primary Boss (${CANONICAL_BOSS_EMAIL}) authorization required.`,
        principal,
      };
    }

    const isFullAdmin =
      principal.isOwner ||
      principal.role === "OWNER" ||
      principal.role === "ADMIN" ||
      principal.permissions.includes("all");

    if (options.requireFullAdmin && !isFullAdmin) {
      return {
        ok: false,
        status: 403,
        error: "Forbidden: admin or owner privileges required.",
        principal,
      };
    }

    if (requiredPerms.length > 0 && !isFullAdmin) {
      const hasAny = requiredPerms.some((p) => hasCrmPermission(principal, p));
      if (!hasAny) {
        return {
          ok: false,
          status: 403,
          error: `Forbidden: requires ${requiredPerms.join(" or ")} permission.`,
          principal,
        };
      }
    }

    return { ok: true, status: 200, principal };
  }

  // Fallback for direct controller unit tests that populate req.user without JWT header
  const user = crmReq.user as
    | { role?: string; crmRole?: string; crmPermissions?: CrmModulePermission[] }
    | undefined;
  if (user) {
    if (user.crmRole) {
      const upper = user.crmRole.toUpperCase();
      const perms = Array.isArray(user.crmPermissions) ? user.crmPermissions : [];
      const isFull = upper === "OWNER" || upper === "ADMIN" || perms.includes("all");
      if (options.requireFullAdmin && !isFull) {
        return { ok: false, status: 403, error: "Forbidden: admin or owner privileges required." };
      }
      if (requiredPerms.length > 0 && !isFull) {
        const hasAny = requiredPerms.some((p) => perms.includes(p));
        if (!hasAny) {
          return { ok: false, status: 403, error: `Forbidden: requires ${requiredPerms.join(" or ")} permission.` };
        }
      }
      return { ok: true, status: 200 };
    }

    const legacyRole = String(user.role || "").toLowerCase();
    if (legacyRole === "admin") {
      return { ok: true, status: 200 };
    }
    if (options.allowLegacySalesAgent && legacyRole === "sales_agent" && !options.requireFullAdmin) {
      return { ok: true, status: 200 };
    }
    return { ok: false, status: 403, error: "Forbidden: insufficient role privileges." };
  }

  return { ok: false, status: 401, error: "Unauthorized" };
}

export const allowAdminOrAuth = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const crmReq = req as CrmAuthedRequest;
  const principal = crmReq.crmPrincipal ?? (await resolveCrmPrincipal(req));
  crmReq.crmPrincipal = principal;
  if (principal.authorized) {
    next();
    return;
  }
  await authenticate(req, res, next);
};
