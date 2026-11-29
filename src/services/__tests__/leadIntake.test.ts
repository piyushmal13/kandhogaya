import { describe, it, expect, vi, beforeEach } from "vitest";
import { LeadController } from "../../../server-api/controllers/LeadController";
import { scoreLeadIntent } from "../../../server-api/services/leadIntakeService";

/**
 * Regression tests for the Phase 0 intake fix.
 *
 * The old handler wrote columns that existed in no migration, swallowed the
 * Supabase error and answered 200 — every public lead could be thrown away.
 * These tests pin the new contract: persist or fail loudly, one row per person.
 */

const h = vi.hoisted(() => ({
  lookup: { data: null as Record<string, unknown> | null, error: null as { message: string } | null },
  insertError: null as { message: string } | null,
  updates: [] as Record<string, unknown>[],
  legacyInserts: [] as Record<string, unknown>[],
  queueInserts: [] as Record<string, unknown>[],
}));

vi.mock("../../../server-api/utils/supabase", () => {
  const makeQuery = (table: string) => {
    const query: any = {
      op: "select",
      table,
      select: () => query,
      eq: () => query,
      order: () => query,
      limit: () => query,
      insert: (rows: Record<string, unknown>[]) => {
        query.op = "insert";
        if (table === "crm_intake") h.queueInserts.push(...rows);
        if (table === "leads") h.legacyInserts.push(...rows);
        return query;
      },
      update: (patch: Record<string, unknown>) => {
        query.op = "update";
        h.updates.push(patch);
        return query;
      },
      maybeSingle: async () => ({
        data: query.op === "select" ? h.lookup.data : null,
        error: query.op === "select" ? h.lookup.error : null,
      }),
      single: async () => ({
        data: h.insertError ? null : { id: "11111111-1111-1111-1111-111111111111" },
        error: h.insertError,
      }),
      then: (resolve: (value: unknown) => unknown) =>
        Promise.resolve({ data: null, error: null }).then(resolve),
    };
    return query;
  };

  return {
    supabaseAdmin: { from: (table: string) => makeQuery(table) },
    createAuthedClient: vi.fn(),
    safeQuery: vi.fn(),
  };
});

function createMockReqRes(body: Record<string, unknown>) {
  const req: any = { body, headers: { "user-agent": "vitest" }, params: {}, query: {} };
  const res: any = {
    statusCode: 200,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json: vi.fn(function (this: any, data: any) {
      this.data = data;
      return this;
    }),
  };
  return { req, res };
}

describe("lead intake integrity", () => {
  beforeEach(() => {
    h.lookup.data = null;
    h.lookup.error = null;
    h.insertError = null;
    h.updates.length = 0;
    h.legacyInserts.length = 0;
    h.queueInserts.length = 0;
  });

  it("scores broker pilots with payment proof as hot intent, deterministically", () => {
    const first = scoreLeadIntent({
      lead_type: "broker_business_inquiry",
      has_contact_handle: true,
      has_company: true,
      has_brief: true,
      has_payment_proof: true,
      has_campaign: true,
      prior_submissions: 0,
    });
    const second = scoreLeadIntent({
      lead_type: "broker_business_inquiry",
      has_contact_handle: true,
      has_company: true,
      has_brief: true,
      has_payment_proof: true,
      has_campaign: true,
      prior_submissions: 0,
    });

    expect(first).toEqual(second);
    expect(first.score).toBe(100);
    expect(first.tier).toBe("hot");
    expect(first.reasons.length).toBeGreaterThan(3);
  });

  it("persists a new lead to the intake queue and never to an owned contact table", async () => {
    const { req, res } = createMockReqRes({
      email: "Desk.Lead@Example.com",
      full_name: "Desk Lead",
      lead_type: "broker_pilot",
      company: "Example Brokerage Ltd",
      notes: "We run a 4,000-lot monthly IB book across two regulated entities and need pilot terms.",
      tx_hash: "0xabc123",
      sponsor_id: "sponsor-1",
    });

    await LeadController.submitLead(req, res);

    expect(res.statusCode).toBe(201);
    expect(res.data.success).toBe(true);
    expect(res.data.persisted).toBe(true);
    expect(res.data.data.intent.tier).toBe("hot");
    expect(h.queueInserts).toHaveLength(1);
    expect(h.queueInserts[0].email).toBe("desk.lead@example.com");
    expect(h.legacyInserts).toHaveLength(1);
  });

  it("deduplicates a repeat visitor into one intake row and records the new submission", async () => {
    h.lookup.data = {
      id: "22222222-2222-2222-2222-222222222222",
      submission_count: 2,
      status: "new",
    };

    const { req, res } = createMockReqRes({
      email: "repeat@example.com",
      lead_type: "custom_algo",
      notes: "Following up on the drawdown filter specification I sent last week.",
    });

    await LeadController.submitLead(req, res);

    expect(res.statusCode).toBe(201);
    expect(res.data.data.deduped).toBe(true);
    expect(h.queueInserts).toHaveLength(0);
    expect(h.updates).toHaveLength(1);
    expect(h.updates[0].submission_count).toBe(3);
  });

  it("answers 503 instead of a fake success when the intake queue cannot be written", async () => {
    h.insertError = { message: "relation crm_intake does not exist" };

    const { req, res } = createMockReqRes({
      email: "lost@example.com",
      lead_type: "webinar",
    });

    await LeadController.submitLead(req, res);

    expect(res.statusCode).toBe(503);
    expect(res.data.success).toBe(false);
    expect(res.data.persisted).toBe(false);
    expect(res.data.meta.code).toBe("INTAKE_PERSIST_FAILED");
  });

  it("rejects an invalid email without touching storage", async () => {
    const { req, res } = createMockReqRes({ email: "not-an-email" });

    await LeadController.submitLead(req, res);

    expect(res.statusCode).toBe(503);
    expect(res.data.success).toBe(false);
    expect(h.queueInserts).toHaveLength(0);
  });
});
