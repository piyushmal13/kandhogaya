import { supabase } from "../../lib/supabase";

export type CrmRecord = Record<string, unknown>;

export type CrmLeadStage =
  | "NEW"
  | "INTERESTED"
  | "HIGH_INTENT"
  | "PAYMENT_PENDING"
  | "CONVERTED";

export interface CreateLeadInput {
  full_name: string;
  email: string;
  phone?: string;
  lead_type: string;
  source_channel: string;
  stage: CrmLeadStage;
  notes?: string;
}

export interface CreatePartnerInput {
  broker_name: string;
  regulation_tier: string;
  ib_tracking_url: string;
  min_spread?: string;
  avg_latency?: string;
  rebate_per_lot?: number;
  prop_compatible?: boolean;
}

export interface CrmService {
  createLead(input: CreateLeadInput): Promise<CrmRecord>;
  createPartner(input: CreatePartnerInput): Promise<CrmRecord>;
  updateLeadStage(id: string, stage: CrmLeadStage): Promise<CrmRecord>;
  addLeadActivity(id: string, note: string): Promise<CrmRecord>;
  // Live authenticated CRM endpoints
  getContacts?(filter?: Record<string, string>): Promise<CrmRecord[]>;
  getDeals?(filter?: Record<string, string>): Promise<CrmRecord[]>;
  getActivities?(filter?: Record<string, string>): Promise<CrmRecord[]>;
  getMetrics?(): Promise<CrmRecord>;
  convertContactToDeal?(id: string, payload?: Record<string, unknown>): Promise<CrmRecord>;
}

interface CrmApiResponse {
  success?: boolean;
  data?: unknown;
  error?: string;
  message?: string;
  meta?: Record<string, unknown>;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  // 1. Session token from Supabase client if available
  try {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  } catch {
    // Ignore and proceed to admin key fallback
  }

  // 2. Admin key fallback from sessionStorage
  try {
    const adminKey = typeof window !== "undefined"
      ? window.sessionStorage.getItem("ifx_admin_key") || ""
      : "";
    if (adminKey) {
      headers["x-admin-key"] = adminKey;
    }
  } catch {
    // Ignore
  }

  return headers;
}

async function requestRecord(
  path: string,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  body?: unknown
): Promise<CrmRecord> {
  const headers = await getAuthHeaders();

  // If no auth headers exist at all, throw informative auth error
  if (!headers["Authorization"] && !headers["x-admin-key"]) {
    throw new Error("Your session is unauthenticated. Sign in before changing or accessing CRM records.");
  }

  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("CRM service is unreachable. Your change was not saved.");
  }

  const payload = (await response.json().catch(() => null)) as CrmApiResponse | null;
  if (!response.ok || payload?.success !== true) {
    const message = payload?.error || payload?.message;
    if (response.status === 401 || response.status === 403) {
      throw new Error("CRM access was denied. Sign in with valid credentials and retry.");
    }
    if (response.status === 404) {
      throw new Error("The CRM endpoint is not available on this server.");
    }
    throw new Error(message || "The CRM server could not confirm this change.");
  }

  if (!payload.data || typeof payload.data !== "object") {
    throw new Error("The CRM server returned no persisted record.");
  }

  return payload.data as CrmRecord;
}

async function requestList(path: string, filter?: Record<string, string>): Promise<CrmRecord[]> {
  const headers = await getAuthHeaders();
  if (!headers["Authorization"] && !headers["x-admin-key"]) {
    return [];
  }

  const url = new URL(path, typeof window !== "undefined" ? window.location.origin : "http://localhost");
  if (filter) {
    Object.entries(filter).forEach(([k, v]) => {
      if (v) url.searchParams.set(k, v);
    });
  }

  try {
    const response = await fetch(url.toString(), {
      method: "GET",
      headers,
    });
    if (!response.ok) return [];
    const payload = (await response.json().catch(() => null)) as CrmApiResponse | null;
    if (payload?.success && Array.isArray(payload.data)) {
      return payload.data as CrmRecord[];
    }
    return [];
  } catch {
    return [];
  }
}

export const crmService: CrmService = {
  createLead: input => requestRecord("/api/crm/leads", "POST", input),
  createPartner: input => requestRecord("/api/crm/partners", "POST", input),
  updateLeadStage: (id, stage) =>
    requestRecord(
      "/api/crm/leads/" + encodeURIComponent(id) + "/stage",
      "PATCH",
      { stage }
    ),
  addLeadActivity: (id, note) =>
    requestRecord(
      "/api/crm/leads/" + encodeURIComponent(id) + "/activities",
      "POST",
      { note }
    ),

  // Live authenticated CRM endpoints
  getContacts: filter => requestList("/api/crm/contacts", filter),
  getDeals: filter => requestList("/api/crm/deals", filter),
  getActivities: filter => requestList("/api/crm/activities", filter),
  getMetrics: () => requestRecord("/api/crm/metrics", "GET"),
  convertContactToDeal: (id, payload) =>
    requestRecord("/api/crm/contacts/" + encodeURIComponent(id) + "/convert", "POST", payload || {}),
};
