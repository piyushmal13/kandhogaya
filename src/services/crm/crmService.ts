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
}

interface CrmApiResponse {
  success?: boolean;
  data?: unknown;
  error?: string;
  message?: string;
}

async function requestRecord(path: string, method: "POST" | "PATCH", body: unknown): Promise<CrmRecord> {
  let adminKey = "";
  try {
    adminKey = typeof window !== "undefined"
      ? window.sessionStorage.getItem("ifx_admin_key") || ""
      : "";
  } catch {
    throw new Error("Admin session storage is unavailable. Sign in again before changing CRM records.");
  }

  if (!adminKey) {
    throw new Error("Your admin session is unavailable. Sign in again before changing CRM records.");
  }

  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers: {
        "Content-Type": "application/json",
        "x-admin-key": adminKey
      },
      body: JSON.stringify(body)
    });
  } catch {
    throw new Error("CRM service is unreachable. Your change was not saved.");
  }

  const payload = await response.json().catch(() => null) as CrmApiResponse | null;
  if (!response.ok || payload?.success !== true) {
    const message = payload?.error || payload?.message;
    if (response.status === 401 || response.status === 403) {
      throw new Error("CRM access was denied. Sign in again and retry.");
    }
    if (response.status === 404) {
      throw new Error("The CRM endpoint is not available on this server. Your change was not saved.");
    }
    throw new Error(message || "The CRM server could not confirm this change. Nothing was marked as saved.");
  }

  if (!payload.data || typeof payload.data !== "object" || Array.isArray(payload.data)) {
    throw new Error("The CRM server returned no persisted record. The change was not marked as saved.");
  }

  return payload.data as CrmRecord;
}

export const crmService: CrmService = {
  createLead: input => requestRecord("/api/crm/leads", "POST", input),
  createPartner: input => requestRecord("/api/crm/partners", "POST", input),
  updateLeadStage: (id, stage) => requestRecord(
    "/api/crm/leads/" + encodeURIComponent(id) + "/stage",
    "PATCH",
    { stage }
  ),
  addLeadActivity: (id, note) => requestRecord(
    "/api/crm/leads/" + encodeURIComponent(id) + "/activities",
    "POST",
    { note }
  )
};
