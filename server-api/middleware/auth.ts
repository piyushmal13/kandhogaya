import { Request, Response, NextFunction } from "express";
import { createAuthedClient, supabaseAdmin, safeQuery } from "../utils/supabase";
import { getOwnerEmail } from "../utils/crmAccess";
import { logger } from "../config";

export interface AuthenticatedRequest extends Request {
  user?: any;
  supabase?: any;
}

const normalizeRole = (role: unknown): string | null => {
  const validRoles = ["user", "admin", "agent", "sales_agent", "support", "analyst"];
  return typeof role === "string" && validRoles.includes(role) ? role : null;
};

const resolveUserRole = async (authUser: any, _authedClient: any): Promise<string> => {
  const email = typeof authUser?.email === "string" ? authUser.email.trim().toLowerCase() : "";
  if (email && email === getOwnerEmail()) {
    return "admin";
  }
  const appMetadataRole = normalizeRole(authUser.app_metadata?.role);
  
  try {
    if (email) {
      const { data: seat } = await supabaseAdmin
        .from("crm_staff_seats")
        .select("role, active")
        .eq("email_normalized", email)
        .eq("active", true)
        .maybeSingle();
      if (seat?.role) {
        const staffRole = String(seat.role).toUpperCase();
        if (staffRole === "OWNER" || staffRole === "ADMIN") return "admin";
        if (staffRole === "QUANT_ANALYST") return "analyst";
        if (staffRole === "SALES" || staffRole === "BDM_BROKER") return "sales_agent";
        if (staffRole === "SUPPORT") return "support";
        return "agent";
      }
    }
    const data = await safeQuery<any>(
      () => supabaseAdmin.from("users").select("role").eq("id", authUser.id).maybeSingle(),
      "resolveUserRole"
    );

    return normalizeRole(data?.role) || appMetadataRole || "user";
  } catch (err) {
    logger.warn({ userId: authUser.id }, "Database role resolution failed, falling back to metadata");
    return appMetadataRole || "user";
  }
};

export const authenticate = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ error: "Unauthorized: No token provided" });

  try {
    const authClient = createAuthedClient(token);
    let authUser: any = null;
    let authError: any = null;
    const adminCheck = await supabaseAdmin.auth.getUser(token).catch(() => null);
    if (adminCheck?.data?.user) {
      authUser = adminCheck.data.user;
    } else {
      const fb = await authClient.auth.getUser(token);
      authUser = fb.data?.user;
      authError = fb.error;
    }
    
    if (authError || !authUser) {
      throw authError || new Error("User not found");
    }
    
    req.supabase = authClient;
    const role = await resolveUserRole(authUser, req.supabase);

    req.user = { ...authUser, role };
    next();
  } catch (e: any) {
    logger.warn({ err: e.message }, "Authentication failed");
    res.status(401).json({ error: "Invalid or expired token" });
  }
};
