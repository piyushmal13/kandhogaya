// The owner identity is resolved server-side from CRM_OWNER_EMAIL. It is never
// bundled into client code: this file ships to every visitor's browser.

export type CrmPermission = | "all" | "dashboard" | "webinars" | "courses" | "sponsors" | "leads" | "coupons" | "blogs" | "algos" | "broadcast" | "analytics" | "ai_ops";

export const CRM_PERMISSION_OPTIONS: { id: Exclude<CrmPermission, "all">; label: string }[] = [
  { id: "dashboard", label: "Dashboard Overview" },
  { id: "courses", label: "Courses & Curriculum CMS" },
  { id: "webinars", label: "Webinars & Registrants" },
  { id: "sponsors", label: "Sponsor Deals & Slots" },
  { id: "leads", label: "Leads & Dual Kanban CRM" },
  { id: "coupons", label: "Coupons & 30-Day Pro Passes" },
  { id: "blogs", label: "Research & Editorial CMS" },
  { id: "algos", label: "Custom Algo Projects" },
  { id: "broadcast", label: "Desk Broadcaster" },
  { id: "analytics", label: "Academy & Visitor Analytics" },
  { id: "ai_ops", label: "Team, RSS & AI Waterfall" },
];

export function getAdminAuthHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...extra,
  };
  if (typeof window === "undefined") return headers;
  try {
    const adminKey =
      window.sessionStorage.getItem("ifx_admin_key") ||
      window.localStorage.getItem("ifx_admin_key") ||
      "";
    const jwt = window.sessionStorage.getItem("ifx_admin_jwt") || "";
    if (adminKey.trim()) headers["x-admin-key"] = adminKey.trim();
    if (jwt.trim()) headers["Authorization"] = `Bearer ${jwt.trim()}`;
  } catch {
    // ignore storage failures
  }
  return headers;
}

export function hasCrmPermission(
  permissions: readonly string[] | undefined,
  required: CrmPermission
): boolean {
  if (!permissions || permissions.length === 0) return false;
  if (permissions.includes("all") || permissions.includes("OWNER") || permissions.includes("ADMIN")) {
    return true;
  }
  return permissions.includes(required);
}
