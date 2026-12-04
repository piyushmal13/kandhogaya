import { describe, it, expect, vi, beforeEach, afterEach, afterAll } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { CustomAlgoProjectController } from "../../../server-api/controllers/CustomAlgoProjectController";
import { supabaseAdmin } from "../../../server-api/utils/supabase";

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

describe("Custom Algo Development v1 - Controller, Deduplication & Quality Gates", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.ADMIN_SECRET_KEY = "test_admin_secret_key_12345";
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  // =========================================================================
  // 1. Intake Validation & Input Bounding
  // =========================================================================
  describe("Canonical Intake Validation & Input Bounding", () => {
    it("accepts valid enquiry and returns structured IFX-ALG reference", async () => {
      const { req, res } = createMockReqRes({
        body: {
          client_submission_key: "sub-key-test-001",
          name: "Dr. Marcus Vance",
          email: "marcus.vance@quantfunds.org",
          platform: "MetaTrader 5 (MQL5)",
          market: "Gold & Commodities (XAUUSD)",
          project_summary: "Multi-timeframe momentum breakout strategy utilizing 200 EMA and ATR trailing stop.",
          timeline: "Within 2 weeks"
        }
      });

      await CustomAlgoProjectController.submitEnquiry(req, res);

      expect(res.statusCode).toBe(201);
      expect(res.data.success).toBe(true);
      expect(res.data.data.reference_id).toMatch(/^IFX-ALG-2026-[A-Z0-9]{6}$/);
      expect(res.data.data.stage).toBe("Enquiry Received");
    });

    it("rejects enquiry with missing required fields", async () => {
      const { req, res } = createMockReqRes({
        body: {
          client_submission_key: "sub-key-missing-fields",
          name: "",
          email: "invalid-email",
          platform: "MetaTrader 5 (MQL5)"
          // missing market and project_summary
        }
      });

      await CustomAlgoProjectController.submitEnquiry(req, res);

      expect(res.statusCode).toBe(400);
      expect(res.data.success).toBe(false);
      expect(res.data.error).toBeDefined();
    });

    it("rejects enquiry with invalid email format", async () => {
      const { req, res } = createMockReqRes({
        body: {
          client_submission_key: "sub-key-bad-email",
          name: "Trader John",
          email: "trader-john-at-nowhere",
          platform: "TradingView (PineScript)",
          market: "Forex Majors",
          project_summary: "Simple RSI mean-reversion with session filter."
        }
      });

      await CustomAlgoProjectController.submitEnquiry(req, res);

      expect(res.statusCode).toBe(400);
      expect(res.data.success).toBe(false);
      expect(res.data.error).toContain("Valid email address is required");
    });

    it("rejects enquiry with project summary exceeding 8000 character bound", async () => {
      const oversizedSummary = "A".repeat(8500);
      const { req, res } = createMockReqRes({
        body: {
          client_submission_key: "sub-key-oversized",
          name: "Hedge Analyst",
          email: "analyst@hedgefund.com",
          platform: "Python (Async/Websocket)",
          market: "Crypto Assets",
          project_summary: oversizedSummary
        }
      });

      await CustomAlgoProjectController.submitEnquiry(req, res);

      expect(res.statusCode).toBe(400);
      expect(res.data.success).toBe(false);
      expect(res.data.error).toContain("cannot exceed 8000 characters");
    });
  });

  // =========================================================================
  // 2. Stable-Key Deduplication & Replay Idempotency
  // =========================================================================
  describe("Stable-Key Deduplication & Payload Hash Idempotency", () => {
    it("returns existing reference idempotently (HTTP 200) for identical payload replay", async () => {
      const stableKey = "dedup-key-" + Date.now();
      const payload = {
        client_submission_key: stableKey,
        name: "Elena Rostova",
        email: "elena.rostova@geneva-macro.ch",
        platform: "cTrader (cBot / C#)",
        market: "Forex Crosses",
        project_summary: "Asian session range expansion strategy with strict volatility filter."
      };

      // First submission
      const { req: req1, res: res1 } = createMockReqRes({ body: payload });
      await CustomAlgoProjectController.submitEnquiry(req1, res1);

      expect(res1.statusCode).toBe(201);
      const initialReference = res1.data.data.reference_id;

      // Duplicate replay with identical key and identical payload
      const { req: req2, res: res2 } = createMockReqRes({ body: payload });
      await CustomAlgoProjectController.submitEnquiry(req2, res2);

      expect(res2.statusCode).toBe(200);
      expect(res2.data.success).toBe(true);
      expect(res2.data.data.reference_id).toBe(initialReference);
      expect(res2.data.data.is_duplicate).toBe(true);
    });

    it("rejects with HTTP 409 Conflict if same submission key is reused with altered payload", async () => {
      const stableKey = "tampered-key-" + Date.now();
      const initialPayload = {
        client_submission_key: stableKey,
        name: "Klaus Weber",
        email: "klaus.weber@frankfurt-alpha.de",
        platform: "MetaTrader 5 (MQL5)",
        market: "Indices (DAX40, US500)",
        project_summary: "Opening range breakout with ATR profit targets."
      };

      const { req: req1, res: res1 } = createMockReqRes({ body: initialPayload });
      await CustomAlgoProjectController.submitEnquiry(req1, res1);
      expect(res1.statusCode).toBe(201);

      // Altered payload with same key
      const alteredPayload = {
        ...initialPayload,
        platform: "Python (Async/Websocket)", // Changed platform!
        project_summary: "Completely altered strategy instructions."
      };

      const { req: req2, res: res2 } = createMockReqRes({ body: alteredPayload });
      await CustomAlgoProjectController.submitEnquiry(req2, res2);

      expect(res2.statusCode).toBe(409);
      expect(res2.data.success).toBe(false);
      expect(res2.data.error).toContain("Submission key conflict");
    });
  });

  // =========================================================================
  // 3. Client Brief Privacy & Sensitive Data Stripping
  // =========================================================================
  describe("Client Brief Privacy & Credential Stripping", () => {
    it("strips sensitive credentials / passwords if accidentally provided in payload", async () => {
      const { req, res } = createMockReqRes({
        body: {
          client_submission_key: "key-with-secrets-" + Date.now(),
          name: "Anonymous Trader",
          email: "anon@swissmail.net",
          platform: "MetaTrader 4 (MQL4)",
          market: "Forex Majors",
          project_summary: "Dual EMA crossover strategy with breakeven trigger.",
          password: "live_broker_secret_password_123",
          api_key: "sk_live_secret_key_456",
          secret: "super_secret_seed"
        }
      });

      await CustomAlgoProjectController.submitEnquiry(req, res);

      expect(res.statusCode).toBe(201);
      // Project summary stored cleanly, sensitive keys not echoed
      expect(res.data.data.password).toBeUndefined();
      expect(res.data.data.api_key).toBeUndefined();
    });
  });

  // =========================================================================
  // 4. Staff Authorization Gates (Admin/Staff Access)
  // =========================================================================
  describe("Staff Authorization & RLS Role Checks", () => {
    it("rejects unauthenticated requests to CRM project listing", async () => {
      const { req, res } = createMockReqRes({
        headers: {},
        user: null
      });

      await CustomAlgoProjectController.listProjects(req, res);

      expect(res.statusCode).toBe(401);
      expect(res.data.success).toBe(false);
      expect(res.data.error).toContain("Unauthorized");
    });

    it("rejects non-staff user role ('user') accessing project list", async () => {
      const { req, res } = createMockReqRes({
        user: { id: "trader-uuid-1", role: "user", email: "retail@trader.com" }
      });

      await CustomAlgoProjectController.listProjects(req, res);

      expect(res.statusCode).toBe(403);
      expect(res.data.success).toBe(false);
      expect(res.data.error).toContain("Forbidden");
    });

    it("authorizes staff members with 'admin', 'sales_agent', or 'algos' CRM permission while blocking unprivileged 'agent' role", async () => {
      const { req: reqAgent, res: resAgent } = createMockReqRes({
        user: { id: "agent-uuid-1", role: "agent", email: "ops@ifxtrades.com" }
      });
      await CustomAlgoProjectController.listProjects(reqAgent, resAgent);
      expect(resAgent.statusCode).toBe(403);

      const { req: reqSales, res: resSales } = createMockReqRes({
        user: { id: "sales-uuid-1", role: "sales_agent", email: "sales@ifxtrades.com" }
      });
      await CustomAlgoProjectController.listProjects(reqSales, resSales);
      expect(resSales.statusCode).toBe(200);
      expect(resSales.data.success).toBe(true);

      const { req: reqQuant, res: resQuant } = createMockReqRes({
        user: { id: "quant-uuid-1", crmRole: "QUANT_ANALYST", crmPermissions: ["algos"], email: "quant@ifxtrades.com" }
      });
      await CustomAlgoProjectController.listProjects(reqQuant, resQuant);
      expect(resQuant.statusCode).toBe(200);
      expect(resQuant.data.success).toBe(true);

      const { req: reqAdmin, res: resAdmin } = createMockReqRes({
        headers: { "x-admin-key": "test_admin_secret_key_12345" }
      });
      await CustomAlgoProjectController.listProjects(reqAdmin, resAdmin);
      expect(resAdmin.statusCode).toBe(200);
      expect(resAdmin.data.success).toBe(true);
    });
  });

  // =========================================================================
  // 5. Active Work Transition Guardrails
  // =========================================================================
  describe("Active Work Transition Guardrails", () => {
    it("blocks advancing from 'Enquiry Received' to 'Build & Test' without assigned owner", async () => {
      // First create a project
      const key = "guardrail-key-" + Date.now();
      const { req: cReq, res: cRes } = createMockReqRes({
        body: {
          client_submission_key: key,
          name: "Arthur Pendelton",
          email: "arthur@london-capital.co.uk",
          platform: "FIX Protocol",
          market: "Forex Majors",
          project_summary: "FIX 4.4 drop-copy order routing integration."
        }
      });
      await CustomAlgoProjectController.submitEnquiry(cReq, cRes);
      const projectId = cRes.data.data.id;
      const initialVersion = cRes.data.data.version;

      // Try moving to Build & Test without owner
      const { req: uReq, res: uRes } = createMockReqRes({
        headers: { "x-admin-key": "test_admin_secret_key_12345" },
        params: { id: projectId },
        body: {
          stage: "Build & Test",
          owner_id: null,
          next_action: "Compile fix library",
          due_date: "2026-12-15",
          expected_version: initialVersion
        }
      });

      await CustomAlgoProjectController.updateProject(uReq, uRes);

      expect(uRes.statusCode).toBe(400);
      expect(uRes.data.success).toBe(false);
      expect(uRes.data.error).toContain("designated owner must be assigned");
    });

    it("blocks advancing to active stage without next immediate action", async () => {
      const key = "guardrail-noaction-" + Date.now();
      const { req: cReq, res: cRes } = createMockReqRes({
        body: {
          client_submission_key: key,
          name: "Soren Lind",
          email: "soren@nordicquant.se",
          platform: "MetaTrader 5 (MQL5)",
          market: "Forex Majors",
          project_summary: "M15 Mean reversion with order block detection."
        }
      });
      await CustomAlgoProjectController.submitEnquiry(cReq, cRes);
      const projectId = cRes.data.data.id;
      const initialVersion = cRes.data.data.version;

      const { req: uReq, res: uRes } = createMockReqRes({
        headers: { "x-admin-key": "test_admin_secret_key_12345" },
        params: { id: projectId },
        body: {
          stage: "Rules Clarification",
          owner_id: "staff-uuid-1",
          next_action: "", // Empty next action!
          due_date: "2026-12-10",
          expected_version: initialVersion
        }
      });

      await CustomAlgoProjectController.updateProject(uReq, uRes);

      expect(uRes.statusCode).toBe(400);
      expect(uRes.data.success).toBe(false);
      expect(uRes.data.error.toLowerCase()).toContain("next immediate action must be specified");
    });

    it("blocks advancing to active stage without establishing a due date", async () => {
      const key = "guardrail-nodate-" + Date.now();
      const { req: cReq, res: cRes } = createMockReqRes({
        body: {
          client_submission_key: key,
          name: "Liam O'Connor",
          email: "liam@dublinfx.ie",
          platform: "TradingView (PineScript)",
          market: "Crypto Assets",
          project_summary: "Volume profile indicator alert script."
        }
      });
      await CustomAlgoProjectController.submitEnquiry(cReq, cRes);
      const projectId = cRes.data.data.id;
      const initialVersion = cRes.data.data.version;

      const { req: uReq, res: uRes } = createMockReqRes({
        headers: { "x-admin-key": "test_admin_secret_key_12345" },
        params: { id: projectId },
        body: {
          stage: "Scope & Quote",
          owner_id: "staff-uuid-1",
          next_action: "Send written scope document",
          due_date: null, // Missing due date!
          expected_version: initialVersion
        }
      });

      await CustomAlgoProjectController.updateProject(uReq, uRes);

      expect(uRes.statusCode).toBe(400);
      expect(uRes.data.success).toBe(false);
      expect(uRes.data.error).toContain("firm due date must be established");
    });
  });

  // =========================================================================
  // 6. Independent Commercial Tracking
  // =========================================================================
  describe("Independent Commercial Status Tracking", () => {
    it("does NOT automatically mark payment as settled when moving to Build & Test or Handover", async () => {
      const key = "commercial-indep-" + Date.now();
      const { req: cReq, res: cRes } = createMockReqRes({
        body: {
          client_submission_key: key,
          name: "Beatrix Laurent",
          email: "beatrix@luxfunds.lu",
          platform: "MetaTrader 5 (MQL5)",
          market: "Gold & Commodities (XAUUSD)",
          project_summary: "Asian session gold breakout engine."
        }
      });
      await CustomAlgoProjectController.submitEnquiry(cReq, cRes);
      const projectId = cRes.data.data.id;
      const initialVersion = cRes.data.data.version;

      // Update to Handover
      const { req: uReq, res: uRes } = createMockReqRes({
        headers: { "x-admin-key": "test_admin_secret_key_12345" },
        params: { id: projectId },
        body: {
          stage: "Handover",
          owner_id: "staff-lead-1",
          next_action: "Final code package delivered",
          due_date: "2026-12-20",
          proposal_accepted: true,
          invoice_issued: true,
          payment_settled: false, // Explicitly unpaid / unconfirmed
          expected_version: initialVersion
        }
      });

      await CustomAlgoProjectController.updateProject(uReq, uRes);

      expect(uRes.statusCode).toBe(200);
      expect(uRes.data.data.stage).toBe("Handover");
      // Payment remains strictly false (not conflated with build stage)
      expect(uRes.data.data.payment_settled).toBe(false);
    });
  });

  // =========================================================================
  // 7. Optimistic Concurrency Control (Version Conflict Detection)
  // =========================================================================
  describe("Optimistic Concurrency Control", () => {
    it("rejects update with HTTP 409 Conflict if expected_version does not match current version", async () => {
      const key = "version-conflict-" + Date.now();
      const { req: cReq, res: cRes } = createMockReqRes({
        body: {
          client_submission_key: key,
          name: "Tariq Mansoor",
          email: "tariq@emiratesquant.ae",
          platform: "Python (Async/Websocket)",
          market: "Forex Majors",
          project_summary: "Arbitrage engine between Binance and MT5."
        }
      });
      await CustomAlgoProjectController.submitEnquiry(cReq, cRes);
      const projectId = cRes.data.data.id;
      const initialVersion = cRes.data.data.version;

      // Attempt update with stale version
      const staleVersion = initialVersion + 5; // Stale version!
      const { req: uReq, res: uRes } = createMockReqRes({
        headers: { "x-admin-key": "test_admin_secret_key_12345" },
        params: { id: projectId },
        body: {
          stage: "Rules Clarification",
          owner_id: "staff-lead-1",
          next_action: "Follow up with client on API latency limits",
          due_date: "2026-12-05",
          expected_version: staleVersion
        }
      });

      await CustomAlgoProjectController.updateProject(uReq, uRes);

      expect(uRes.statusCode).toBe(409);
      expect(uRes.data.success).toBe(false);
      expect(uRes.data.error).toContain("Stale edit conflict");
      expect(uRes.data.error).toContain("was modified by another team member");
    });

    it("successfully increments version from 1 to 2 when matching expected_version is provided", async () => {
      const key = "version-increment-" + Date.now();
      const { req: cReq, res: cRes } = createMockReqRes({
        body: {
          client_submission_key: key,
          name: "Vikram Malhotra",
          email: "vikram@singapore-fx.sg",
          platform: "MetaTrader 5 (MQL5)",
          market: "Gold & Commodities (XAUUSD)",
          project_summary: "London session breakout with volatility trailing stop."
        }
      });
      await CustomAlgoProjectController.submitEnquiry(cReq, cRes);
      const projectId = cRes.data.data.id;
      const version1 = cRes.data.data.version;

      const { req: uReq, res: uRes } = createMockReqRes({
        headers: { "x-admin-key": "test_admin_secret_key_12345" },
        params: { id: projectId },
        body: {
          stage: "Rules Clarification",
          owner_id: "staff-lead-1",
          next_action: "Review MT5 custom indicator source",
          due_date: "2026-12-08",
          expected_version: version1
        }
      });

      await CustomAlgoProjectController.updateProject(uReq, uRes);

      expect(uRes.statusCode).toBe(200);
      expect(uRes.data.data.version).toBe(version1 + 1);
    });
  });

  // =========================================================================
  // 8. Migration & Rollback Verification
  // =========================================================================
  describe("Staging Migration & Rollback Script Integrity", () => {
    it("verifies the additive SQL migration file exists and contains all required tables, constraints and rollback instructions", () => {
      const migrationPath = path.resolve(
        process.cwd(),
        "supabase/migrations/20261130_custom_algo_development_v1.sql"
      );
      expect(fs.existsSync(migrationPath)).toBe(true);

      const sqlContent = fs.readFileSync(migrationPath, "utf-8");

      // Verify tables
      expect(sqlContent).toContain("CREATE TABLE IF NOT EXISTS public.custom_algo_projects");
      expect(sqlContent).toContain("CREATE TABLE IF NOT EXISTS public.custom_algo_project_activities");

      // Verify required columns
      expect(sqlContent).toContain("reference_id TEXT NOT NULL UNIQUE");
      expect(sqlContent).toContain("client_submission_key TEXT NOT NULL UNIQUE");
      expect(sqlContent).toContain("payload_hash TEXT NOT NULL");
      expect(sqlContent).toContain("stage TEXT NOT NULL DEFAULT 'Enquiry Received'");
      expect(sqlContent).toContain("written_scope TEXT");
      expect(sqlContent).toContain("quote_amount NUMERIC(14,2)");
      expect(sqlContent).toContain("quote_currency TEXT NOT NULL DEFAULT 'USD'");
      expect(sqlContent).toContain("acceptance_criteria TEXT");
      expect(sqlContent).toContain("delivery_status TEXT");
      expect(sqlContent).toContain("proposal_accepted BOOLEAN NOT NULL DEFAULT false");
      expect(sqlContent).toContain("invoice_issued BOOLEAN NOT NULL DEFAULT false");
      expect(sqlContent).toContain("payment_settled BOOLEAN NOT NULL DEFAULT false");
      expect(sqlContent).toContain("version INTEGER NOT NULL DEFAULT 1");

      // Verify Indexes
      expect(sqlContent).toContain("idx_algo_projects_sub_key");
      expect(sqlContent).toContain("idx_algo_projects_stage");
      expect(sqlContent).toContain("idx_algo_projects_owner");

      // Verify Row Level Security
      expect(sqlContent).toContain("ALTER TABLE public.custom_algo_projects ENABLE ROW LEVEL SECURITY;");
      expect(sqlContent).toContain("Staff can read all custom algo projects or owners read assigned");
      expect(sqlContent).toContain("Staff can update custom algo projects");

      // Verify Rollback Instructions in Comments
      expect(sqlContent).toContain("ROLLBACK / DOWN-MIGRATION INSTRUCTIONS");
      expect(sqlContent).toContain("DROP TABLE IF EXISTS public.custom_algo_project_activities CASCADE;");
      expect(sqlContent).toContain("DROP TABLE IF EXISTS public.custom_algo_projects CASCADE;");
    });
  });

  afterAll(async () => {
    if (!supabaseAdmin) return;
    await Promise.allSettled([
      supabaseAdmin.from("custom_algo_projects").delete().eq("email", "marcus.vance@quantfunds.org"),
      supabaseAdmin.from("algo_requests").delete().eq("email", "marcus.vance@quantfunds.org"),
      supabaseAdmin.from("crm_intake").delete().eq("email", "marcus.vance@quantfunds.org"),
      supabaseAdmin.from("crm_persons").delete().eq("email", "marcus.vance@quantfunds.org"),
      supabaseAdmin.from("leads").delete().eq("email", "marcus.vance@quantfunds.org"),
    ]);
  });
});
