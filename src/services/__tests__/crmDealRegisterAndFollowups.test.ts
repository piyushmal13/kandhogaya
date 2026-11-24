import { describe, expect, it, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  CrmService,
  StaleEditConflictError,
  type CrmDeal,
  type CrmContact,
  type CrmDealFollowUp,
  type NewFollowUpPayload,
  type UpdateFollowUpPayload,
} from "../crmService";

describe("CRM Deal Register, Owner-Only Follow-Ups & Concurrency Suite", () => {
  const stagingOwnerAlpha = "usr_crm_alpha_001";
  const stagingOwnerBeta = "usr_crm_beta_002";

  let mockClient: any;
  let service: CrmService;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("1. Deal Register Aggregation & Querying", () => {
    it("aggregates deals, associated contacts, and pending follow-up counts into a unified register", async () => {
      const mockDeals: CrmDeal[] = [
        {
          id: "deal_1",
          owner_id: stagingOwnerAlpha,
          contact_id: "contact_1",
          title: "Tier-1 ECN Broker Integration",
          pipeline_stage: "evaluation",
          deal_value: 25000,
          commission_model: "rev_share",
          status: "open",
          created_at: "2026-02-01T10:00:00Z",
          updated_at: "2026-02-01T10:00:00Z",
        },
        {
          id: "deal_2",
          owner_id: stagingOwnerAlpha,
          contact_id: "contact_2",
          title: "Regional IB Rebate Syndicate",
          pipeline_stage: "contract_sent",
          deal_value: 12000,
          commission_model: "cpa",
          status: "open",
          created_at: "2026-02-02T10:00:00Z",
          updated_at: "2026-02-02T10:00:00Z",
        },
      ];

      const mockContacts: CrmContact[] = [
        {
          id: "contact_1",
          owner_id: stagingOwnerAlpha,
          name: "Marcus Sterling",
          email: "marcus@sterlingfx.com",
          source: "direct",
          segment: "b2b_client",
          stage: "negotiation",
          status: "active",
          created_at: "2026-02-01T09:00:00Z",
          updated_at: "2026-02-01T09:00:00Z",
        },
        {
          id: "contact_2",
          owner_id: stagingOwnerAlpha,
          name: "Elena Rostova",
          email: "elena@rostova-ib.com",
          source: "portal",
          segment: "ib_partner",
          stage: "proposal",
          status: "active",
          created_at: "2026-02-02T09:00:00Z",
          updated_at: "2026-02-02T09:00:00Z",
        },
      ];

      const mockFollowups: CrmDealFollowUp[] = [
        {
          id: "f1",
          deal_id: "deal_1",
          owner_id: stagingOwnerAlpha,
          title: "Send FIX API technical docs",
          status: "pending",
          priority: "high",
          version: 1,
          created_at: "2026-02-01T12:00:00Z",
          updated_at: "2026-02-01T12:00:00Z",
        },
        {
          id: "f2",
          deal_id: "deal_1",
          owner_id: stagingOwnerAlpha,
          title: "Initial call with compliance",
          status: "completed",
          priority: "medium",
          version: 2,
          created_at: "2026-02-01T11:00:00Z",
          updated_at: "2026-02-01T13:00:00Z",
        },
        {
          id: "f3",
          deal_id: "deal_2",
          owner_id: stagingOwnerAlpha,
          title: "Review tier-2 rebate schedule",
          status: "pending",
          priority: "urgent",
          version: 1,
          created_at: "2026-02-02T12:00:00Z",
          updated_at: "2026-02-02T12:00:00Z",
        },
      ];

      mockClient = {
        from: vi.fn((table: string) => {
          if (table === "crm_deals_partners") {
            return {
              select: vi.fn().mockReturnThis(),
              eq: vi.fn().mockReturnThis(),
              order: vi.fn().mockResolvedValue({ data: mockDeals, error: null }),
            };
          }
          if (table === "crm_leads_contacts") {
            return {
              select: vi.fn().mockReturnThis(),
              eq: vi.fn().mockReturnThis(),
              order: vi.fn().mockResolvedValue({ data: mockContacts, error: null }),
            };
          }
          if (table === "crm_deal_followups") {
            return {
              select: vi.fn().mockReturnThis(),
              eq: vi.fn().mockReturnThis(),
              order: vi.fn().mockResolvedValue({ data: mockFollowups, error: null }),
            };
          }
          return {};
        }),
      };

      service = new CrmService(mockClient);
      const register = await service.listDealsRegister(stagingOwnerAlpha);

      expect(register).toHaveLength(2);

      // Verify deal 1 has contact and pending follow-ups count correctly aggregated
      const item1 = register.find((d) => d.id === "deal_1");
      expect(item1).toBeDefined();
      expect(item1?.contact?.name).toBe("Marcus Sterling");
      expect(item1?.contact?.email).toBe("marcus@sterlingfx.com");
      expect(item1?.pending_followups_count).toBe(1); // 1 pending, 1 completed
      expect(item1?.followups).toHaveLength(2);

      // Verify deal 2
      const item2 = register.find((d) => d.id === "deal_2");
      expect(item2).toBeDefined();
      expect(item2?.contact?.name).toBe("Elena Rostova");
      expect(item2?.pending_followups_count).toBe(1);
    });

    it("filters deal register by search term matching contact or deal title", async () => {
      service = new CrmService(mockClient);
      const filtered = await service.listDealsRegister(stagingOwnerAlpha, { search: "Marcus" });
      expect(filtered).toHaveLength(1);
      expect(filtered[0].title).toBe("Tier-1 ECN Broker Integration");
    });
  });

  describe("2. Owner-Only Follow-Up Saves & Isolation", () => {
    it("allows authenticated owner to save a new follow-up and auto-assigns version 1", async () => {
      const payload: NewFollowUpPayload = {
        deal_id: "deal_101",
        title: "Review SLA contract",
        priority: "high",
        due_date: "2026-03-01T15:00:00Z",
      };

      const savedFollowUp: CrmDealFollowUp = {
        id: "followup_999",
        deal_id: payload.deal_id,
        owner_id: stagingOwnerAlpha,
        title: payload.title,
        notes: null,
        due_date: payload.due_date,
        status: "pending",
        priority: "high",
        version: 1,
        created_at: "2026-02-15T10:00:00Z",
        updated_at: "2026-02-15T10:00:00Z",
      };

      const insertFollowupMock = vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({ data: savedFollowUp, error: null }),
        }),
      });

      const insertActivityMock = vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({
            data: { id: "act_1", activity_type: "milestone", summary: "Scheduled follow-up" },
            error: null,
          }),
        }),
      });

      mockClient = {
        from: vi.fn((table: string) => {
          if (table === "crm_deal_followups") {
            return { insert: insertFollowupMock };
          }
          if (table === "crm_activities") {
            return { insert: insertActivityMock };
          }
          return {};
        }),
      };

      service = new CrmService(mockClient);
      const result = await service.createDealFollowUp(stagingOwnerAlpha, payload);

      expect(result.id).toBe("followup_999");
      expect(result.owner_id).toBe(stagingOwnerAlpha);
      expect(result.version).toBe(1);

      // Verify that owner_id was strictly passed in the database insert payload
      expect(insertFollowupMock).toHaveBeenCalledWith(
        expect.objectContaining({
          deal_id: "deal_101",
          owner_id: stagingOwnerAlpha,
          title: "Review SLA contract",
          version: 1,
        })
      );
    });

    it("prevents User Beta from accessing or mutating User Alpha's follow-up", async () => {
      // Simulating Supabase RLS / filter behavior where querying with Beta's ID returns null
      mockClient = {
        from: vi.fn((table: string) => ({
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
        })),
      };

      service = new CrmService(mockClient);

      // User Beta attempts to update User Alpha's follow-up
      await expect(
        service.updateDealFollowUp("followup_alpha_1", stagingOwnerBeta, { title: "Hacked Title" }, 1)
      ).rejects.toThrow(/not found or unauthorized/);
    });
  });

  describe("3. Activity Log Auto-Recording", () => {
    it("automatically logs scheduled follow-up activity to crm_activities", async () => {
      let loggedActivityRecord: any = null;

      mockClient = {
        from: vi.fn((table: string) => {
          if (table === "crm_deal_followups") {
            return {
              insert: vi.fn().mockReturnValue({
                select: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({
                    data: { id: "f_1", deal_id: "d_1", owner_id: stagingOwnerAlpha },
                    error: null,
                  }),
                }),
              }),
            };
          }
          if (table === "crm_activities") {
            return {
              insert: vi.fn((record) => {
                loggedActivityRecord = record;
                return {
                  select: vi.fn().mockReturnValue({
                    single: vi.fn().mockResolvedValue({ data: { id: "act_100", ...record }, error: null }),
                  }),
                };
              }),
            };
          }
          return {};
        }),
      };

      service = new CrmService(mockClient);
      await service.createDealFollowUp(stagingOwnerAlpha, {
        deal_id: "d_1",
        title: "Send Revised Fee Proposal",
      });

      expect(loggedActivityRecord).toBeDefined();
      expect(loggedActivityRecord.owner_id).toBe(stagingOwnerAlpha);
      expect(loggedActivityRecord.deal_id).toBe("d_1");
      expect(loggedActivityRecord.activity_type).toBe("milestone");
      expect(loggedActivityRecord.summary).toContain("Scheduled follow-up: Send Revised Fee Proposal");
    });

    it("automatically logs milestone activity when follow-up is marked completed", async () => {
      let loggedActivityRecord: any = null;

      const existingFollowUp: CrmDealFollowUp = {
        id: "f_done",
        deal_id: "deal_500",
        owner_id: stagingOwnerAlpha,
        title: "Execute liquidity bilateral contract",
        status: "pending",
        priority: "urgent",
        version: 1,
        created_at: "2026-02-01T10:00:00Z",
        updated_at: "2026-02-01T10:00:00Z",
      };

      mockClient = {
        from: vi.fn((table: string) => {
          if (table === "crm_deal_followups") {
            return {
              select: vi.fn().mockReturnThis(),
              eq: vi.fn().mockReturnThis(),
              maybeSingle: vi.fn().mockResolvedValue({ data: existingFollowUp, error: null }),
              update: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnThis(),
                select: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({
                    data: { ...existingFollowUp, status: "completed", version: 2 },
                    error: null,
                  }),
                }),
              }),
            };
          }
          if (table === "crm_activities") {
            return {
              insert: vi.fn((record) => {
                loggedActivityRecord = record;
                return {
                  select: vi.fn().mockReturnValue({
                    single: vi.fn().mockResolvedValue({ data: { id: "act_comp", ...record }, error: null }),
                  }),
                };
              }),
            };
          }
          return {};
        }),
      };

      service = new CrmService(mockClient);
      await service.updateDealFollowUp(
        "f_done",
        stagingOwnerAlpha,
        { status: "completed" },
        1 // expectedVersion = 1
      );

      expect(loggedActivityRecord).toBeDefined();
      expect(loggedActivityRecord.summary).toContain("Completed follow-up: Execute liquidity bilateral contract");
    });
  });

  describe("4. Optimistic Concurrency Control (Stale-Edit Protection)", () => {
    it("increments version number on successful edit with valid expectedVersion", async () => {
      const existing: CrmDealFollowUp = {
        id: "f_ver",
        deal_id: "deal_1",
        owner_id: stagingOwnerAlpha,
        title: "Initial Draft",
        status: "pending",
        priority: "medium",
        version: 3,
        created_at: "2026-02-01T10:00:00Z",
        updated_at: "2026-02-01T10:00:00Z",
      };

      let capturedPatch: any = null;

      mockClient = {
        from: vi.fn((table: string) => {
          if (table === "crm_deal_followups") {
            return {
              select: vi.fn().mockReturnThis(),
              eq: vi.fn().mockReturnThis(),
              maybeSingle: vi.fn().mockResolvedValue({ data: existing, error: null }),
              update: vi.fn((patch) => {
                capturedPatch = patch;
                return {
                  eq: vi.fn().mockReturnThis(),
                  select: vi.fn().mockReturnValue({
                    single: vi.fn().mockResolvedValue({
                      data: { ...existing, ...patch, version: 4 },
                      error: null,
                    }),
                  }),
                };
              }),
            };
          }
          return { insert: vi.fn().mockReturnValue({ select: vi.fn().mockReturnValue({ single: vi.fn().mockResolvedValue({ data: {}, error: null }) }) }) };
        }),
      };

      service = new CrmService(mockClient);
      const updated = await service.updateDealFollowUp(
        "f_ver",
        stagingOwnerAlpha,
        { title: "Updated Title" },
        3 // expectedVersion matches current version
      );

      expect(capturedPatch.version).toBe(4);
      expect(updated.version).toBe(4);
    });

    it("throws StaleEditConflictError when expectedVersion does not match current database version", async () => {
      const concurrentFollowUp: CrmDealFollowUp = {
        id: "f_stale",
        deal_id: "deal_1",
        owner_id: stagingOwnerAlpha,
        title: "Title Modified By Colleague",
        status: "pending",
        priority: "medium",
        version: 2, // Database is already at version 2!
        created_at: "2026-02-01T10:00:00Z",
        updated_at: "2026-02-01T11:00:00Z",
      };

      mockClient = {
        from: vi.fn(() => ({
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: concurrentFollowUp, error: null }),
        })),
      };

      service = new CrmService(mockClient);

      // Caller attempts to save edit assuming version was 1
      await expect(
        service.updateDealFollowUp(
          "f_stale",
          stagingOwnerAlpha,
          { title: "Stale Edit Attempt" },
          1 // Expected version 1, but database has 2!
        )
      ).rejects.toThrowError(StaleEditConflictError);
    });
  });

  describe("5. Retry Mechanism on Transient Network Errors", () => {
    it("retries on transient network errors and successfully recovers", async () => {
      let callCount = 0;
      const unstableOperation = vi.fn(async () => {
        callCount++;
        if (callCount < 3) {
          throw new Error("fetch failed: ECONNRESET connection reset by peer");
        }
        return "operation_success";
      });

      const result = await CrmService.withRetry(unstableOperation, 3, 10);
      expect(result).toBe("operation_success");
      expect(callCount).toBe(3);
    });

    it("does not retry on fatal non-transient validation errors", async () => {
      let callCount = 0;
      const fatalOperation = vi.fn(async () => {
        callCount++;
        throw new Error("Validation failed: Invalid deal ID");
      });

      await expect(CrmService.withRetry(fatalOperation, 3, 10)).rejects.toThrow("Validation failed: Invalid deal ID");
      expect(callCount).toBe(1); // Fails immediately on first attempt
    });
  });

  describe("6. Staging Migration & Rollback SQL Integrity", () => {
    it("verifies staging migration defines schema, constraints, RLS, and rollback instructions", () => {
      const migrationPath = resolve(process.cwd(), "supabase/migrations/20261125_crm_deal_register_followups.sql");
      const sql = readFileSync(migrationPath, "utf-8");

      // Verify table creation
      expect(sql).toContain("CREATE TABLE IF NOT EXISTS public.crm_deal_followups");
      expect(sql).toContain("version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1)");
      expect(sql).toContain("status TEXT NOT NULL DEFAULT 'pending'");
      expect(sql).toContain("priority TEXT NOT NULL DEFAULT 'medium'");

      // Verify RLS security policies
      expect(sql).toContain("ALTER TABLE public.crm_deal_followups ENABLE ROW LEVEL SECURITY;");
      expect(sql).toContain("CREATE POLICY \"Users can read own deal followups or admins read all\"");
      expect(sql).toContain("CREATE POLICY \"Users can insert own deal followups\"");
      expect(sql).toContain("CREATE POLICY \"Users can update own deal followups or admins update all\"");
      expect(sql).toContain("CREATE POLICY \"Users can delete own deal followups or admins delete all\"");

      // Verify documented rollback steps
      expect(sql).toContain("DOCUMENTED ROLLBACK / DOWN-MIGRATION INSTRUCTIONS");
      expect(sql).toContain("DROP TABLE IF EXISTS public.crm_deal_followups CASCADE;");
      expect(sql).toContain("DROP POLICY IF EXISTS \"Users can read own deal followups or admins read all\"");
    });
  });
});
