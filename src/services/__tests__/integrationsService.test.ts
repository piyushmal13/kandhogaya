import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  validateLeadCreatedPayload,
  validateDealStageChangedPayload,
  validateJournalMilestonePayload,
  validateIntegrationEvent,
  generateIdempotencyKey,
  createHmacSignature,
  verifyHmacSignature,
  createLeadCreatedEvent,
  createDealStageChangedEvent,
  createJournalMilestoneEvent,
  dispatchWebhookEvent,
  isRetryableWebhookStatus,
} from "../integrationsService";

describe("IntegrationsService  -  Payload Validators", () => {
  it("validates lead.created payload correctly", () => {
    const valid = {
      contact_id: "c-123",
      name: "Marcus Aurelius",
      email: "marcus@rome.ae",
      owner_id: "u-456",
    };
    expect(validateLeadCreatedPayload(valid)).toEqual({ valid: true, errors: [] });

    const invalid = {
      contact_id: "",
      name: "   ",
      email: "not-an-email",
      owner_id: "",
    };
    const res = validateLeadCreatedPayload(invalid);
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(3);
  });

  it("validates deal.stage_changed payload correctly", () => {
    const valid = {
      deal_id: "d-123",
      contact_id: "c-123",
      title: "Dubai Broker Flow",
      previous_stage: "discovery",
      new_stage: "contract_sent",
      deal_value: 25000,
      status: "open",
      owner_id: "u-456",
    };
    expect(validateDealStageChangedPayload(valid)).toEqual({ valid: true, errors: [] });

    const negativeValue = { ...valid, deal_value: -500 };
    expect(validateDealStageChangedPayload(negativeValue).valid).toBe(false);

    const missingStage = { ...valid, new_stage: "" };
    expect(validateDealStageChangedPayload(missingStage).valid).toBe(false);
  });

  it("validates journal.milestone payload correctly", () => {
    const valid = {
      user_id: "u-123",
      milestone_type: "prop_pass",
      milestone_name: "FTMO Phase 1 Verification",
    };
    expect(validateJournalMilestonePayload(valid)).toEqual({ valid: true, errors: [] });

    const invalid = { user_id: "", milestone_type: "", milestone_name: "" };
    expect(validateJournalMilestonePayload(invalid).valid).toBe(false);
  });

  it("validates complete IntegrationEvent envelope", () => {
    const event = createLeadCreatedEvent({
      contact_id: "c-1",
      name: "Helen",
      email: "helen@troy.ae",
      owner_id: "u-1",
    });
    expect(validateIntegrationEvent(event)).toEqual({ valid: true, errors: [] });

    const corrupted = { ...event, timestamp: "invalid-date" };
    expect(validateIntegrationEvent(corrupted).valid).toBe(false);
  });
});

describe("IntegrationsService  -  Event Factories", () => {
  it("creates lead.created event with standard envelope and idempotency key", () => {
    const event = createLeadCreatedEvent({
      contact_id: "c-888",
      name: "Alexander",
      email: "alex@macedon.ae",
      owner_id: "u-999",
    });

    expect(event.type).toBe("lead.created");
    expect(event.source).toBe("ifxtrades.crm");
    expect(event.data.name).toBe("Alexander");
    expect(typeof event.idempotency_key).toBe("string");
    expect(event.idempotency_key.length).toBe(64); // SHA-256 hex
  });

  it("creates deal.stage_changed event with valid payload", () => {
    const event = createDealStageChangedEvent({
      deal_id: "d-1",
      contact_id: "c-1",
      title: "Pilot IB Agreement",
      previous_stage: "evaluation",
      new_stage: "closed_won",
      deal_value: 50000,
      status: "won",
      owner_id: "u-1",
    });

    expect(event.type).toBe("deal.stage_changed");
    expect(event.data.new_stage).toBe("closed_won");
    expect(event.data.deal_value).toBe(50000);
  });

  it("creates journal.milestone event with valid payload", () => {
    const event = createJournalMilestoneEvent({
      user_id: "u-1",
      milestone_type: "first_trade",
      milestone_name: "Executed First Live Trade",
      net_pnl: 150.5,
    });

    expect(event.type).toBe("journal.milestone");
    expect(event.source).toBe("ifxtrades.journal");
    expect(event.data.milestone_type).toBe("first_trade");
  });
});

describe("IntegrationsService  -  Idempotency & HMAC Cryptography", () => {
  const secret = "institutional_secret_key_2026";

  it("generates deterministic idempotency key for identical inputs", () => {
    const key1 = generateIdempotencyKey("deal.stage_changed", "deal-42", "2026-11-23T10:00:00Z");
    const key2 = generateIdempotencyKey("deal.stage_changed", "deal-42", "2026-11-23T10:00:00Z");
    expect(key1).toBe(key2);

    const keyDifferent = generateIdempotencyKey("deal.stage_changed", "deal-99", "2026-11-23T10:00:00Z");
    expect(key1).not.toBe(keyDifferent);
  });

  it("creates and verifies HMAC-SHA256 signatures", () => {
    const payload = { event: "lead.created", id: "123", amount: 1000 };
    const sig = createHmacSignature(payload, secret);

    expect(typeof sig).toBe("string");
    expect(sig.length).toBe(64);

    expect(verifyHmacSignature(payload, sig, secret)).toBe(true);
    expect(verifyHmacSignature(payload, `sha256=${sig}`, secret)).toBe(true);

    // Tampered payload fails
    const tamperedPayload = { ...payload, amount: 9999 };
    expect(verifyHmacSignature(tamperedPayload, sig, secret)).toBe(false);

    // Wrong secret fails
    expect(verifyHmacSignature(payload, sig, "wrong_secret")).toBe(false);

    // Malformed signature fails gracefully
    expect(verifyHmacSignature(payload, "invalid_sig", secret)).toBe(false);
  });
});

describe("IntegrationsService  -  Webhook Dispatcher", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.N8N_WEBHOOK_URL;
    delete process.env.CRM_WEBHOOK_URL;
    delete process.env.VITE_N8N_WEBHOOK_URL;
    process.env.IFX_WEBHOOK_SECRET = "test_only_webhook_secret";
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("returns safe unconfigured status when no webhook URL is defined", async () => {
    const event = createLeadCreatedEvent({
      contact_id: "c-1",
      name: "Unconfigured Test",
      email: "test@example.com",
      owner_id: "u-1",
    });

    const result = await dispatchWebhookEvent(event);
    expect(result.success).toBe(true);
    expect(result.status).toBe("unconfigured");
    expect(result.isRetryable).toBe(false);
    expect(result.eventType).toBe("lead.created");
    expect(result.error).toBeNull();
  });

  it("does not dispatch when a webhook URL exists but the signing secret is missing", async () => {
    delete process.env.IFX_WEBHOOK_SECRET;
    const event = createLeadCreatedEvent({
      contact_id: "c-missing-secret",
      name: "Missing Secret Test",
      email: "missing-secret@example.com",
      owner_id: "u-1",
    });
    const mockFetch = vi.fn();

    const result = await dispatchWebhookEvent(event, {
      webhookUrl: "https://n8n.internal.ifxtrades.com/webhook/missing-secret",
      fetchFn: mockFetch as any,
    });

    expect(result.success).toBe(true);
    expect(result.status).toBe("unconfigured");
    expect(result.isRetryable).toBe(false);
    expect(result.error).toBe("Webhook signing secret is not configured");
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("dispatches webhook with X-IFX-Signature-256 and X-Idempotency-Key headers", async () => {
    const event = createLeadCreatedEvent({
      contact_id: "c-2",
      name: "Dispatched Test",
      email: "dispatched@example.com",
      owner_id: "u-1",
    });

    let capturedUrl = "";
    let capturedHeaders: Record<string, string> = {};
    let capturedBody = "";

    const mockFetch = vi.fn().mockImplementation(async (url: string, init: any) => {
      capturedUrl = url;
      capturedHeaders = init.headers;
      capturedBody = init.body;
      return {
        ok: true,
        status: 200,
        statusText: "OK",
      };
    });

    const result = await dispatchWebhookEvent(event, {
      webhookUrl: "https://n8n.internal.ifxtrades.com/webhook/crm-events",
      secret: "test_secret_123",
      fetchFn: mockFetch as any,
    });

    expect(result.success).toBe(true);
    expect(result.status).toBe("delivered");
    expect(result.statusCode).toBe(200);
    expect(result.isRetryable).toBe(false);
    expect(capturedUrl).toBe("https://n8n.internal.ifxtrades.com/webhook/crm-events");

    // Check enterprise and legacy headers
    expect(capturedHeaders["X-IFX-Event"]).toBe("lead.created");
    expect(capturedHeaders["X-Idempotency-Key"]).toBe(event.idempotency_key);
    expect(capturedHeaders["X-IFX-Signature-256"]).toMatch(/^sha256=[a-f0-9]{64}$/);
    expect(capturedHeaders["x-ifx-signature"]).toMatch(/^sha256=[a-f0-9]{64}$/);
    expect(JSON.parse(capturedBody)).toEqual(event);
  });

  it("categorizes HTTP 5xx and 429 as failed_retryable", async () => {
    const event = createLeadCreatedEvent({
      contact_id: "c-3",
      name: "Server Error Test",
      email: "err@example.com",
      owner_id: "u-1",
    });

    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      statusText: "Service Unavailable",
    });

    const result = await dispatchWebhookEvent(event, {
      webhookUrl: "https://n8n.internal.ifxtrades.com/webhook/fail",
      fetchFn: mockFetch as any,
    });

    expect(result.success).toBe(false);
    expect(result.status).toBe("failed_retryable");
    expect(result.isRetryable).toBe(true);
    expect(result.statusCode).toBe(503);
    expect(isRetryableWebhookStatus(result.status)).toBe(true);
  });

  it("categorizes HTTP 4xx (client errors) as failed_client", async () => {
    const event = createLeadCreatedEvent({
      contact_id: "c-client-err",
      name: "Bad Request Test",
      email: "client@example.com",
      owner_id: "u-1",
    });

    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      statusText: "Bad Request",
    });

    const result = await dispatchWebhookEvent(event, {
      webhookUrl: "https://n8n.internal.ifxtrades.com/webhook/bad-req",
      fetchFn: mockFetch as any,
    });

    expect(result.success).toBe(false);
    expect(result.status).toBe("failed_client");
    expect(result.isRetryable).toBe(false);
    expect(result.statusCode).toBe(400);
    expect(isRetryableWebhookStatus(result.status)).toBe(false);
  });

  it("catches network exceptions and marks them failed_retryable", async () => {
    const event = createLeadCreatedEvent({
      contact_id: "c-4",
      name: "Network Exception Test",
      email: "net@example.com",
      owner_id: "u-1",
    });

    const mockFetch = vi.fn().mockRejectedValue(new Error("ECONNREFUSED"));

    const result = await dispatchWebhookEvent(event, {
      webhookUrl: "https://n8n.internal.ifxtrades.com/webhook/net-down",
      fetchFn: mockFetch as any,
    });

    expect(result.success).toBe(false);
    expect(result.status).toBe("failed_retryable");
    expect(result.isRetryable).toBe(true);
    expect(result.error).toContain("ECONNREFUSED");
  });

  it("logs delivery status into crm_activities when supabase client is provided", async () => {
    const event = createLeadCreatedEvent({
      contact_id: "c-audit",
      name: "Audit Contact",
      email: "audit@desk.ae",
      owner_id: "u-desk",
    });

    const mockInsert = vi.fn().mockResolvedValue({ data: null, error: null });
    const mockSupabase = {
      from: vi.fn(() => ({
        insert: mockInsert,
      })),
    };

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: "OK",
    });

    const result = await dispatchWebhookEvent(event, {
      webhookUrl: "https://n8n.internal.ifxtrades.com/webhook/audit",
      ownerId: "u-desk",
      supabase: mockSupabase as any,
      fetchFn: mockFetch as any,
    });

    expect(result.success).toBe(true);
    expect(mockSupabase.from).toHaveBeenCalledWith("crm_activities");
    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        owner_id: "u-desk",
        activity_type: "system",
      })
    );
  });
});
