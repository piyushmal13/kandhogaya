import { describe, it, expect, vi, beforeEach } from "vitest";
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

describe("Ecosystem Backend Controllers — Community, Webinars, Promotions & CRM Identify", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ── CommunityController ──────────────────────────────────────────────────
  describe("CommunityController", () => {
    it("fails closed without fabricating #general preview messages when storage is unavailable", async () => {
      const { req, res } = createMockReqRes({ query: { room_slug: "general" } });
      await CommunityController.getMessages(req, res);

      expect(res.statusCode).toBe(503);
      expect(res.data.success).toBe(false);
      expect(res.data.data).toEqual([]);
      expect(res.data.error).toContain("No sample messages are substituted");
    });

    it("returns an empty unavailable #xauusd preview rather than synthetic chat content", async () => {
      const { req, res } = createMockReqRes({ query: { room_slug: "xauusd" } });
      await CommunityController.getMessages(req, res);

      expect(res.statusCode).toBe(503);
      expect(res.data.success).toBe(false);
      expect(res.data.data).toEqual([]);
      expect(res.data.error).toContain("No sample messages are substituted");
    });

    it("rejects unauthenticated users trying to post a chat message", async () => {
      const { req, res } = createMockReqRes({
        body: { room_slug: "general", message_text: "Hello Desk" },
        user: null
      });
      await CommunityController.postMessage(req, res);

      expect(res.statusCode).toBe(401);
      expect(res.data.success).toBe(false);
      expect(res.data.error).toContain("Authentication required");
    });

    it("validates room slug and message length on postMessage", async () => {
      const { req: reqInvalidRoom, res: resInvalidRoom } = createMockReqRes({
        body: { room_slug: "unsupported_room", message_text: "Test" },
        user: { id: "user-123" }
      });
      await CommunityController.postMessage(reqInvalidRoom, resInvalidRoom);
      expect(resInvalidRoom.statusCode).toBe(400);
      expect(resInvalidRoom.data.error).toContain("Invalid room_slug");

      const { req: reqEmpty, res: resEmpty } = createMockReqRes({
        body: { room_slug: "general", message_text: "   " },
        user: { id: "user-123" }
      });
      await CommunityController.postMessage(reqEmpty, resEmpty);
      expect(resEmpty.statusCode).toBe(400);
      expect(resEmpty.data.error).toContain("between 1 and 1000 characters");
    });

    it("fails closed for authenticated posts when moderation state cannot be verified", async () => {
      const { req, res } = createMockReqRes({
        body: { room_slug: "macro", message_text: "Checking US10Y yields before London open", display_name: "SpoofedName", badge_role: "desk_lead" },
        user: { id: "user-456", email: "macro@ifxtrades.com", role: "trader" }
      });
      await CommunityController.postMessage(req, res);

      expect(res.statusCode).toBe(503);
      expect(res.data.success).toBe(false);
      expect(res.data.error).toContain("Community safeguards are temporarily unavailable");
      expect(res.data.data).toBeNull();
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
      expect(res.data.data.length).toBeGreaterThan(0);
      expect(res.data.data[0].sponsor_broker_name).toBeDefined();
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

    it("identifies contact with progressive UTM capture", async () => {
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
      await CrmController.identifyContact(req, res);

      expect(res.statusCode).toBe(200);
      expect(res.data.success).toBe(true);
      expect(res.data.data.email).toBe("operator@hedgefund.sg");
      expect(res.data.data.segment).toBe("b2b_client");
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
      const { req: unauthReq, res: unauthRes } = createMockReqRes({
        body: { title: "New Broker Deal", offer_copy: "Free ECN Pass", cta_url: "/partners" },
        headers: {}
      });
      await PromotionsController.createPromotion(unauthReq, unauthRes);
      expect(unauthRes.statusCode).toBe(403);

      const { req: authReq, res: authRes } = createMockReqRes({
        body: { title: "New Broker Deal", offer_copy: "Free ECN Pass", cta_url: "/partners", placement: "top_bar" },
        headers: { "x-admin-key": "ifx-admin-key-2026" }
      });
      await PromotionsController.createPromotion(authReq, authRes);
      expect(authRes.statusCode).toBe(201);
      expect(authRes.data.success).toBe(true);
    });
  });
});
