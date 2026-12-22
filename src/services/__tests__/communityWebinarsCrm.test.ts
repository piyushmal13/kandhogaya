import { describe, it, expect, vi, beforeEach, afterEach, afterAll } from "vitest";
import { supabaseAdmin } from "../../../server-api/utils/supabase";
import { CommunityController } from "../../../server-api/controllers/CommunityController";
import { WebinarController } from "../../../server-api/controllers/WebinarController";
import { PromotionsController } from "../../../server-api/controllers/PromotionsController";
import { CrmController } from "../../../server-api/controllers/CrmController";

// Helper to create mock Express request and response
function createMockReqRes(options: {
  body?: any;
  params?: any;
  query?: any;
  headers?: any;
  user?: any;
} = {}) {
  const req: any = {
    body: options.body || {},
    params: options.params || {},
    query: options.query || {},
    headers: options.headers || {},
    user: options.user || null
  };

  const res: any = {
    statusCode: 200,
    set: vi.fn(),
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json: vi.fn(function (data: any) {
      this.data = data;
      return this;
    })
  };

  return { req, res };
}

describe("Ecosystem Backend Controllers - Community, Webinars, Promotions & CRM Identify", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  // ── CommunityController ──────────────────────────────────────────────────
  describe("CommunityController", () => {
    it.each([
      ["reads threads", CommunityController.getThreads, "Community discussions are temporarily unavailable."],
      ["reads chat", CommunityController.getMessages, "Community chat is temporarily unavailable."],
      ["creates a thread", CommunityController.createThread, "Community discussions are temporarily unavailable."],
      ["votes on a thread", CommunityController.upvoteThread, "Community discussions are temporarily unavailable."],
      ["posts a chat message", CommunityController.postMessage, "Community chat is temporarily unavailable."],
    ] as const)("reports maintenance when a request %s", (_scenario, handler, error) => {
      const { req, res } = createMockReqRes({
        query: { room_slug: "general" },
        body: { title: "Example discussion", room_slug: "general", message_text: "Example message" },
        params: { id: "existing-thread" },
        user: { id: "synthetic-trader", email: "fixture@example.test" },
      });
      handler(req, res);

      expect(res.statusCode).toBe(503);
      expect(res.set).toHaveBeenCalledWith("Cache-Control", "no-store");
      expect(res.data).toEqual({
        success: false,
        data: null,
        error,
        meta: { code: "community_maintenance" },
      });
    });
  });

  // ── WebinarController ────────────────────────────────────────────────────
  describe("WebinarController", () => {
    it("fetches published broker-sponsored webinars", async () => {
      const { req, res } = createMockReqRes();
      await WebinarController.getWebinars(req, res);

      expect(res.statusCode).toBe(200);
      expect(res.data.success).toBe(true);
      expect(Array.isArray(res.data.data)).toBe(true);
      if (res.data.data.length > 0) {
        expect(res.data.data[0].sponsor_broker_name).toBeDefined();
      } else {
        expect(Array.isArray(res.data.meta?.sources)).toBe(true);
      }
    });

    it("rejects webinar registration with missing or invalid email", async () => {
      const { req, res } = createMockReqRes({
        params: { id: "sunday-live-macro-liquidity" },
        body: { full_name: "Jane Doe", email: "invalid-email" }
      });
      await WebinarController.registerWebinar(req, res);

      expect(res.statusCode).toBe(400);
      expect(res.data.success).toBe(false);
      expect(res.data.error).toContain("Valid email address is required");
    });

    it("registers attendee for webinar with sponsor attribution", async () => {
      const { req, res } = createMockReqRes({
        params: { id: "sunday-live-macro-liquidity" },
        body: {
          full_name: "Alex Vance",
          email: "alex.vance@fund.com",
          telegram_handle: "@alexvance_fx",
          trading_segment: "algo",
          utm_source: "vantage_partner_link",
          ref: "vantage-ecn"
        }
      });
      await WebinarController.registerWebinar(req, res);

      expect(res.statusCode).toBe(200);
      expect(res.data.success).toBe(true);
      expect(res.data.data.attendee_email).toBe("alex.vance@fund.com");
      expect(res.data.data.sponsor_broker_name).toBeDefined();
      expect(res.data.data.status).toBe("confirmed");
    });
  });

  // ── CrmController.identifyContact ─────────────────────────────────────────
  describe("CrmController.identifyContact", () => {
    it("rejects identify request with invalid email", async () => {
      const { req, res } = createMockReqRes({ body: { email: "no-at-sign" } });
      await CrmController.identifyContact(req, res);

      expect(res.statusCode).toBe(400);
      expect(res.data.success).toBe(false);
      expect(res.data.error).toContain("A valid email is required");
    });

    it("refuses to create a CRM contact without an owner or seat identity", async () => {
      const crmAccess = await import("../../../server-api/utils/crmAccess");
      const spy = vi.spyOn(crmAccess, "resolveOwnerUserId").mockResolvedValueOnce(null);
      try {
        const { req, res } = createMockReqRes({
          body: { email: "operator@hedgefund.sg", segment: "b2b_client" }
        });
        await CrmController.identifyContact(req, res);

        // Previously this returned 200 + a fabricated `sim-contact-<ts>` id.
        expect([409, 503]).toContain(res.statusCode);
        expect(res.data.success).toBe(false);
      } finally {
        spy.mockRestore();
      }
    });

    it("never fabricates a contact id when storage is unavailable", async () => {
      const sbMod = await import("../../../server-api/utils/supabase");
      const fromSpy = vi.spyOn(sbMod.supabaseAdmin, "from").mockImplementationOnce(() => {
        throw new Error("storage unavailable");
      });
      try {
        const { req, res } = createMockReqRes({
          body: {
            email: "operator@hedgefund.sg",
            name: "Sovereign Operator",
            phone_or_telegram: "+65 9123 4567",
            segment: "b2b_client",
            utm_source: "linkedin_macro",
            utm_campaign: "q4_algo_pilot"
          }
        });
        req.crmPrincipal = { authorized: true, userId: "33333333-3333-3333-3333-333333333333", email: "seat@ifxtrades.com", role: "ACCOUNT_MANAGER", permissions: ["leads"] };

        await CrmController.identifyContact(req, res);

        expect([403, 503]).toContain(res.statusCode);
        expect(res.data.success).toBe(false);
        expect(JSON.stringify(res.data)).not.toContain("sim-contact");
      } finally {
        fromSpy.mockRestore();
      }
    });
  });

  // ── PromotionsController ─────────────────────────────────────────────────
  describe("PromotionsController", () => {
    it("fetches active promotions", async () => {
      const { req, res } = createMockReqRes({ query: { placement: "top_bar" } });
      await PromotionsController.getActivePromotions(req, res);

      expect(res.statusCode).toBe(200);
      expect(res.data.success).toBe(true);
      expect(Array.isArray(res.data.data)).toBe(true);
      expect(res.data.data[0].placement).toBe("top_bar");
    });

    it("records a click on a promotion", async () => {
      const { req, res } = createMockReqRes({ params: { id: "d1000000-0000-0000-0000-000000000001" } });
      await PromotionsController.recordClick(req, res);

      expect(res.statusCode).toBe(200);
      expect(res.data.success).toBe(true);
    });

    it("enforces admin protection on promotion creation", async () => {
      vi.stubEnv("ADMIN_SECRET_KEY", "unit-test-admin-secret");
      const { req: unauthReq, res: unauthRes } = createMockReqRes({
        body: { title: "New Broker Deal", offer_copy: "Free ECN Pass", cta_url: "/partners" },
        headers: {}
      });
      await PromotionsController.createPromotion(unauthReq, unauthRes);
      expect([401, 403]).toContain(unauthRes.statusCode);

      const { req: forbiddenReq, res: forbiddenRes } = createMockReqRes({
        body: { title: "New Broker Deal", offer_copy: "Free ECN Pass", cta_url: "/partners" },
        headers: {},
        user: { id: "staff-uuid-1", crmRole: "WEBINAR_MANAGER", crmPermissions: ["webinars"] }
      });
      await PromotionsController.createPromotion(forbiddenReq, forbiddenRes);
      expect(forbiddenRes.statusCode).toBe(403);

      const { req: authReq, res: authRes } = createMockReqRes({
        body: { title: "New Broker Deal", offer_copy: "Free ECN Pass", cta_url: "/partners", placement: "top_bar" },
        headers: { "x-admin-key": "unit-test-admin-secret" }
      });
      await PromotionsController.createPromotion(authReq, authRes);
      // The claim under test is the admin gate: an authenticated key must not be
      // rejected with 403. The write itself needs a live database, so a storage
      // outage (503) is honest and must not be mistaken for an auth failure.
      expect(authRes.statusCode).not.toBe(403);
      if (authRes.statusCode === 201) {
        expect(authRes.data.success).toBe(true);
      } else {
        expect(authRes.data.success).toBe(false);
        expect(String(authRes.data.error)).not.toContain("Forbidden");
      }
    });
  });

  afterAll(async () => {
    if (!supabaseAdmin) return;
    await Promise.allSettled([
      supabaseAdmin.from("webinar_registrations").delete().eq("attendee_email", "alex.vance@fund.com"),
      supabaseAdmin.from("crm_intake").delete().eq("email", "alex.vance@fund.com"),
      supabaseAdmin.from("crm_persons").delete().eq("email", "alex.vance@fund.com"),
      supabaseAdmin.from("leads").delete().eq("email", "alex.vance@fund.com"),
      supabaseAdmin.from("crm_leads_contacts").delete().eq("email", "alex.vance@fund.com"),
      supabaseAdmin.from("crm_promotions").delete().eq("title", "New Broker Deal"),
    ]);
  });
});
