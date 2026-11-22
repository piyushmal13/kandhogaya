/**
 * IFXTrades Business OS — Integrations & Automation Event Engine
 * Defines event emission contracts, payload validation, idempotency key generation,
 * HMAC-SHA256 signatures, and server-side webhook dispatch for n8n / external automations.
 */

import crypto from "crypto";

export type CrmSegment = "trader" | "ib_partner" | "b2b_client";
export type CrmPipelineStage =
  | "lead"
  | "discovery"
  | "evaluation"
  | "contract_sent"
  | "closed_won"
  | "closed_lost";
export type CrmDealStatus = "open" | "won" | "lost" | "abandoned";

export interface LeadCreatedPayload {
  contact_id: string;
  name: string;
  email: string;
  segment?: CrmSegment | string;
  source?: string;
  owner_id: string;
  phone_or_telegram?: string | null;
  notes?: string | null;
  metadata?: Record<string, unknown>;
}

export interface DealStageChangedPayload {
  deal_id: string;
  contact_id: string;
  title: string;
  previous_stage: CrmPipelineStage | string;
  new_stage: CrmPipelineStage | string;
  deal_value: number;
  status: CrmDealStatus | string;
  owner_id: string;
  metadata?: Record<string, unknown>;
}

export interface JournalMilestonePayload {
  user_id: string;
  milestone_type:
    | "first_trade"
    | "10_trades"
    | "100_trades"
    | "profit_target"
    | "prop_pass"
    | "drawdown_alert"
    | string;
  milestone_name: string;
  trade_count?: number;
  win_rate_pct?: number;
  profit_factor?: number;
  net_pnl?: number;
  metadata?: Record<string, unknown>;
}

export type IntegrationEventPayloadMap = {
  "lead.created": LeadCreatedPayload;
  "deal.stage_changed": DealStageChangedPayload;
  "journal.milestone": JournalMilestonePayload;
};

export type IntegrationEventType = keyof IntegrationEventPayloadMap;

export interface IntegrationEvent<T = Record<string, unknown>> {
  id: string;
  type: IntegrationEventType;
  timestamp: string;
  idempotency_key: string;
  source: string;
  data: T;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export interface WebhookDispatchOptions {
  webhookUrl?: string;
  secret?: string;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
}

export interface WebhookDispatchResult {
  success: boolean;
  status: "delivered" | "unconfigured" | "failed";
  statusCode?: number;
  idempotency_key: string;
  eventType: string;
  error?: string | null;
  deliveredAt?: string;
}

/**
 * Validates payload for `lead.created` event.
 */
export function validateLeadCreatedPayload(data: unknown): ValidationResult {
  const errors: string[] = [];
  if (!data || typeof data !== "object") {
    return { valid: false, errors: ["Payload must be a non-null object"] };
  }

  const payload = data as Partial<LeadCreatedPayload>;
  if (!payload.contact_id || typeof payload.contact_id !== "string") {
    errors.push("Missing or invalid 'contact_id'");
  }
  if (!payload.name || typeof payload.name !== "string" || !payload.name.trim()) {
    errors.push("Missing or invalid 'name'");
  }
  if (!payload.email || typeof payload.email !== "string" || !payload.email.includes("@")) {
    errors.push("Missing or invalid 'email' (must include '@')");
  }
  if (!payload.owner_id || typeof payload.owner_id !== "string") {
    errors.push("Missing or invalid 'owner_id'");
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates payload for `deal.stage_changed` event.
 */
export function validateDealStageChangedPayload(data: unknown): ValidationResult {
  const errors: string[] = [];
  if (!data || typeof data !== "object") {
    return { valid: false, errors: ["Payload must be a non-null object"] };
  }

  const payload = data as Partial<DealStageChangedPayload>;
  if (!payload.deal_id || typeof payload.deal_id !== "string") {
    errors.push("Missing or invalid 'deal_id'");
  }
  if (!payload.contact_id || typeof payload.contact_id !== "string") {
    errors.push("Missing or invalid 'contact_id'");
  }
  if (!payload.new_stage || typeof payload.new_stage !== "string") {
    errors.push("Missing or invalid 'new_stage'");
  }
  if (payload.deal_value === undefined || typeof payload.deal_value !== "number" || payload.deal_value < 0) {
    errors.push("Missing or invalid 'deal_value' (must be a number >= 0)");
  }
  if (!payload.owner_id || typeof payload.owner_id !== "string") {
    errors.push("Missing or invalid 'owner_id'");
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates payload for `journal.milestone` event.
 */
export function validateJournalMilestonePayload(data: unknown): ValidationResult {
  const errors: string[] = [];
  if (!data || typeof data !== "object") {
    return { valid: false, errors: ["Payload must be a non-null object"] };
  }

  const payload = data as Partial<JournalMilestonePayload>;
  if (!payload.user_id || typeof payload.user_id !== "string") {
    errors.push("Missing or invalid 'user_id'");
  }
  if (!payload.milestone_type || typeof payload.milestone_type !== "string") {
    errors.push("Missing or invalid 'milestone_type'");
  }
  if (!payload.milestone_name || typeof payload.milestone_name !== "string" || !payload.milestone_name.trim()) {
    errors.push("Missing or invalid 'milestone_name'");
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Generic validator for IntegrationEvent envelope and payload.
 */
export function validateIntegrationEvent(event: unknown): ValidationResult {
  const errors: string[] = [];
  if (!event || typeof event !== "object") {
    return { valid: false, errors: ["Event must be a non-null object"] };
  }

  const ev = event as Partial<IntegrationEvent>;
  if (!ev.id || typeof ev.id !== "string") errors.push("Missing or invalid event 'id'");
  if (!ev.type || typeof ev.type !== "string") errors.push("Missing or invalid event 'type'");
  if (!ev.timestamp || typeof ev.timestamp !== "string" || Number.isNaN(Date.parse(ev.timestamp))) {
    errors.push("Missing or invalid event 'timestamp' (must be ISO-8601 string)");
  }
  if (!ev.idempotency_key || typeof ev.idempotency_key !== "string") {
    errors.push("Missing or invalid event 'idempotency_key'");
  }
  if (!ev.source || typeof ev.source !== "string") {
    errors.push("Missing or invalid event 'source'");
  }

  if (ev.type === "lead.created") {
    const payloadRes = validateLeadCreatedPayload(ev.data);
    if (!payloadRes.valid) errors.push(...payloadRes.errors);
  } else if (ev.type === "deal.stage_changed") {
    const payloadRes = validateDealStageChangedPayload(ev.data);
    if (!payloadRes.valid) errors.push(...payloadRes.errors);
  } else if (ev.type === "journal.milestone") {
    const payloadRes = validateJournalMilestonePayload(ev.data);
    if (!payloadRes.valid) errors.push(...payloadRes.errors);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Deterministic or cryptographic idempotency key generation.
 */
export function generateIdempotencyKey(
  eventType: string,
  entityId: string,
  saltOrTimestamp?: string | number
): string {
  const raw = `${eventType}:${entityId}:${saltOrTimestamp || Date.now()}`;
  return crypto.createHash("sha256").update(raw).digest("hex");
}

/**
 * Computes HMAC-SHA256 signature for a payload.
 */
export function createHmacSignature(payload: string | object, secret: string): string {
  const serialized = typeof payload === "string" ? payload : JSON.stringify(payload);
  return crypto.createHmac("sha256", secret).update(serialized).digest("hex");
}

/**
 * Verifies HMAC-SHA256 signature using constant-time comparison to prevent timing attacks.
 */
export function verifyHmacSignature(
  payload: string | object,
  signature: string,
  secret: string
): boolean {
  if (!signature || !secret) return false;
  try {
    const cleanSignature = signature.startsWith("sha256=") ? signature.slice(7) : signature;
    const expected = createHmacSignature(payload, secret);

    const sigBuf = Buffer.from(cleanSignature, "hex");
    const expBuf = Buffer.from(expected, "hex");

    if (sigBuf.length !== expBuf.length) return false;
    return crypto.timingSafeEqual(sigBuf, expBuf);
  } catch {
    return false;
  }
}

/**
 * Event Factory: `lead.created`
 */
export function createLeadCreatedEvent(
  data: LeadCreatedPayload,
  options?: { id?: string; idempotency_key?: string; timestamp?: string }
): IntegrationEvent<LeadCreatedPayload> {
  const timestamp = options?.timestamp || new Date().toISOString();
  return {
    id: options?.id || crypto.randomUUID(),
    type: "lead.created",
    timestamp,
    idempotency_key:
      options?.idempotency_key || generateIdempotencyKey("lead.created", data.contact_id, timestamp),
    source: "ifxtrades.crm",
    data,
  };
}

/**
 * Event Factory: `deal.stage_changed`
 */
export function createDealStageChangedEvent(
  data: DealStageChangedPayload,
  options?: { id?: string; idempotency_key?: string; timestamp?: string }
): IntegrationEvent<DealStageChangedPayload> {
  const timestamp = options?.timestamp || new Date().toISOString();
  return {
    id: options?.id || crypto.randomUUID(),
    type: "deal.stage_changed",
    timestamp,
    idempotency_key:
      options?.idempotency_key ||
      generateIdempotencyKey("deal.stage_changed", `${data.deal_id}:${data.new_stage}`, timestamp),
    source: "ifxtrades.crm",
    data,
  };
}

/**
 * Event Factory: `journal.milestone`
 */
export function createJournalMilestoneEvent(
  data: JournalMilestonePayload,
  options?: { id?: string; idempotency_key?: string; timestamp?: string }
): IntegrationEvent<JournalMilestonePayload> {
  const timestamp = options?.timestamp || new Date().toISOString();
  return {
    id: options?.id || crypto.randomUUID(),
    type: "journal.milestone",
    timestamp,
    idempotency_key:
      options?.idempotency_key ||
      generateIdempotencyKey("journal.milestone", `${data.user_id}:${data.milestone_type}`, timestamp),
    source: "ifxtrades.journal",
    data,
  };
}

/**
 * Dispatches an event to the configured n8n / external automation webhook.
 * Safe no-op when webhook URLs are unconfigured, and catches network errors
 * without throwing unhandled exceptions.
 */
export async function dispatchWebhookEvent<T>(
  event: IntegrationEvent<T>,
  options?: WebhookDispatchOptions
): Promise<WebhookDispatchResult> {
  const targetUrl =
    options?.webhookUrl ||
    process.env.N8N_WEBHOOK_URL ||
    process.env.CRM_WEBHOOK_URL ||
    process.env.VITE_N8N_WEBHOOK_URL;

  // Safe unconfigured state — return clean success without failing caller
  if (!targetUrl || !targetUrl.trim()) {
    return {
      success: true,
      status: "unconfigured",
      idempotency_key: event.idempotency_key,
      eventType: event.type,
      error: null,
    };
  }

  const secret = options?.secret || process.env.IFX_WEBHOOK_SECRET || "ifx_default_crm_secret";
  const timeoutMs = options?.timeoutMs || 5000;
  const fetchClient = options?.fetchFn || globalThis.fetch;

  const serializedBody = JSON.stringify(event);
  const signature = createHmacSignature(serializedBody, secret);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetchClient(targetUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-ifx-event": event.type,
        "x-ifx-idempotency-key": event.idempotency_key,
        "x-ifx-timestamp": event.timestamp,
        "x-ifx-signature": `sha256=${signature}`,
      },
      body: serializedBody,
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (res.ok) {
      return {
        success: true,
        status: "delivered",
        statusCode: res.status,
        idempotency_key: event.idempotency_key,
        eventType: event.type,
        deliveredAt: new Date().toISOString(),
        error: null,
      };
    }

    return {
      success: false,
      status: "failed",
      statusCode: res.status,
      idempotency_key: event.idempotency_key,
      eventType: event.type,
      error: `Webhook HTTP error ${res.status}: ${res.statusText}`,
    };
  } catch (err: any) {
    clearTimeout(timer);
    return {
      success: false,
      status: "failed",
      idempotency_key: event.idempotency_key,
      eventType: event.type,
      error: err?.message || "Webhook delivery failed",
    };
  }
}
