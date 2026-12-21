import { describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";

vi.mock("../utils/supabase", () => ({
  supabaseAdmin: {
    from: () => ({
      select: () => ({
        order: async () => ({ data: [], error: null }),
        ilike: () => ({
          maybeSingle: async () => ({ data: null, error: null }),
          eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
        }),
      }),
      upsert: async () => ({ error: null }),
      update: () => ({ eq: async () => ({ error: null }), ilike: async () => ({ error: null }) }),
      insert: async () => ({ error: null }),
      delete: () => ({ ilike: async () => ({ error: null }) }),
    }),
    rpc: async () => ({ data: null, error: { message: "rpc unavailable" } }),
    auth: { getUser: async () => ({ data: { user: null }, error: null }) },
  },
}));

vi.mock("../utils/crmAccess", () => ({
  getOwnerEmail: () => "owner@ifxtrades.com",
  verifyCrmEndpointAccess: async () => ({ ok: true, actor: "owner@ifxtrades.com" }),
}));

vi.mock("../../src/lib/db/client", () => ({
  isTursoConfigured: () => false,
  ensureOffloadSchema: async () => {},
  getOffloadDb: () => null,
  getOffloadClient: () => null,
  crmCouponsOffload: { code: "code" },
}));

vi.mock("../services/leadIntakeService", () => ({
  captureLead: async () => {},
}));

vi.mock("./TelemetryController", () => ({
  recordServerTelemetry: async () => {},
}));

import { SubscriptionController } from "./SubscriptionController";

function mockRes() {
  const state: { status: number; body: any } = { status: 200, body: null };
  const res = {
    status(code: number) {
      state.status = code;
      return res;
    },
    json(payload: any) {
      state.body = payload;
      return res;
    },
  } as unknown as Response;
  return { res, state };
}

describe("SubscriptionController coupon validate & redeem contract", () => {
  it("returns both finalAmountUsd and discountedPriceUsd calculated against requested amount", async () => {
    const { res, state } = mockRes();
    await SubscriptionController.validateCoupon(
      { query: {}, body: { code: "LAUNCH20", amount: 99 } } as unknown as Request,
      res,
    );
    expect(state.status).toBe(200);
    expect(state.body.success).toBe(true);
    expect(state.body.data.finalAmountUsd).toBe(79.2);
    expect(state.body.data.discountedPriceUsd).toBe(79.2);
    expect(state.body.data.baseAmountUsd).toBe(99);
  });

  it("creates, validates, redeems a 100% single-use coupon, and blocks reuse", async () => {
    const create = mockRes();
    await SubscriptionController.upsertCoupon(
      {
        body: { code: "ONCE100", discountPct: 100, maxUses: 1, active: true },
        headers: {},
      } as unknown as Request,
      create.res,
    );
    expect(create.state.status).toBe(200);
    expect(create.state.body.data.code).toBe("ONCE100");

    const val = mockRes();
    await SubscriptionController.validateCoupon(
      { query: {}, body: { code: "ONCE100", amount: 10 } } as unknown as Request,
      val.res,
    );
    expect(val.state.status).toBe(200);
    expect(val.state.body.data.finalAmountUsd).toBe(0);
    expect(val.state.body.data.freeUnlock).toBe(true);

    const redeem1 = mockRes();
    await SubscriptionController.redeemCoupon(
      {
        body: { code: "ONCE100", email: "user1@example.com", product_id: "tradebook_10_pass" },
        headers: {},
      } as unknown as Request,
      redeem1.res,
    );
    expect(redeem1.state.status).toBe(200);
    expect(redeem1.state.body.data.unlocked).toBe(true);

    const redeem2 = mockRes();
    await SubscriptionController.redeemCoupon(
      {
        body: { code: "ONCE100", email: "user2@example.com", product_id: "tradebook_10_pass" },
        headers: {},
      } as unknown as Request,
      redeem2.res,
    );
    expect(redeem2.state.status).toBe(404);
  });
});
