import { describe, expect, it, vi } from "vitest";
import {
  calculatePipelineMetrics,
  CrmService,
  type CrmContact,
  type CrmDeal,
} from "../crmService";

describe("calculatePipelineMetrics", () => {
  it("returns zero metrics for empty lists", () => {
    const metrics = calculatePipelineMetrics([], []);
    expect(metrics.total_contacts).toBe(0);
    expect(metrics.total_deals).toBe(0);
    expect(metrics.total_pipeline_value).toBe(0);
    expect(metrics.won_deal_value).toBe(0);
    expect(metrics.average_deal_value).toBe(0);
    expect(metrics.win_rate_pct).toBe(0);
    expect(metrics.contacts_by_segment).toEqual({
      trader: 0,
      ib_partner: 0,
      b2b_client: 0,
    });
  });

  it("accurately categorizes contacts across segments and stages", () => {
    const contacts: CrmContact[] = [
      {
        id: "c1",
        owner_id: "u1",
        name: "Trader One",
        email: "t1@example.com",
        source: "website",
        segment: "trader",
        stage: "new",
        status: "active",
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
      {
        id: "c2",
        owner_id: "u1",
        name: "IB Partner One",
        email: "ib1@partner.com",
        source: "portal",
        segment: "ib_partner",
        stage: "qualified",
        status: "active",
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
      {
        id: "c3",
        owner_id: "u1",
        name: "B2B Broker",
        email: "b2b@broker.com",
        source: "direct",
        segment: "b2b_client",
        stage: "won",
        status: "active",
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
    ];

    const metrics = calculatePipelineMetrics(contacts, []);
    expect(metrics.total_contacts).toBe(3);
    expect(metrics.contacts_by_segment.trader).toBe(1);
    expect(metrics.contacts_by_segment.ib_partner).toBe(1);
    expect(metrics.contacts_by_segment.b2b_client).toBe(1);
    expect(metrics.contacts_by_stage.new).toBe(1);
    expect(metrics.contacts_by_stage.qualified).toBe(1);
    expect(metrics.contacts_by_stage.won).toBe(1);
    expect(metrics.contacts_by_stage.negotiation).toBe(0);
  });

  it("calculates pipeline value, won value, average deal value, and win rates", () => {
    const deals: CrmDeal[] = [
      {
        id: "d1",
        owner_id: "u1",
        contact_id: "c1",
        title: "Standard Account Integration",
        pipeline_stage: "closed_won",
        deal_value: 20000,
        commission_model: "cpa",
        status: "won",
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
      {
        id: "d2",
        owner_id: "u1",
        contact_id: "c2",
        title: "Master IB Volume Share",
        pipeline_stage: "closed_won",
        deal_value: 50000,
        commission_model: "rev_share",
        status: "won",
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
      {
        id: "d3",
        owner_id: "u1",
        contact_id: "c3",
        title: "Unresponsive Lead",
        pipeline_stage: "closed_lost",
        deal_value: 30000,
        commission_model: "hybrid",
        status: "lost",
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
      {
        id: "d4",
        owner_id: "u1",
        contact_id: "c1",
        title: "In Flight Contract",
        pipeline_stage: "contract_sent",
        deal_value: 10000,
        commission_model: "custom",
        status: "open",
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
    ];

    const metrics = calculatePipelineMetrics([], deals);
    expect(metrics.total_deals).toBe(4);
    expect(metrics.total_pipeline_value).toBe(110000);
    expect(metrics.won_deal_value).toBe(70000);
    expect(metrics.average_deal_value).toBe(27500); // 110000 / 4
    // 2 won out of 3 closed (2 won, 1 lost) = 66.67%
    expect(metrics.win_rate_pct).toBe(66.67);
    expect(metrics.deals_by_stage.closed_won).toBe(2);
    expect(metrics.deals_by_stage.closed_lost).toBe(1);
    expect(metrics.deals_by_stage.contract_sent).toBe(1);
  });
});

describe("CrmService class (mocked client)", () => {
  function createMockSupabase(mockResult: any = { data: [], error: null }) {
    const chain: any = {
      select: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      or: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue(mockResult),
      maybeSingle: vi.fn().mockResolvedValue(mockResult),
      then: (resolve: any) => Promise.resolve(resolve(mockResult)),
    };

    return {
      from: vi.fn(() => chain),
      _chain: chain,
    };
  }

  it("fetches contacts scoped to owner_id", async () => {
    const mockContact: CrmContact = {
      id: "c1",
      owner_id: "u1",
      name: "Marcus Aurelius",
      email: "marcus@rome.ae",
      source: "website",
      segment: "trader",
      stage: "new",
      status: "active",
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    };

    const mockClient = createMockSupabase({ data: [mockContact], error: null });
    const service = new CrmService(mockClient as any);

    const contacts = await service.getContacts("u1", { segment: "trader" });
    expect(mockClient.from).toHaveBeenCalledWith("crm_leads_contacts");
    expect(mockClient._chain.eq).toHaveBeenCalledWith("owner_id", "u1");
    expect(mockClient._chain.eq).toHaveBeenCalledWith("segment", "trader");
    expect(contacts).toHaveLength(1);
    expect(contacts[0].name).toBe("Marcus Aurelius");
  });

  it("creates a contact with correct default values", async () => {
    const insertedContact: CrmContact = {
      id: "c2",
      owner_id: "u1",
      name: "Helen Troy",
      email: "helen@troy.ae",
      source: "crm_direct",
      segment: "ib_partner",
      stage: "new",
      status: "active",
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    };

    const mockClient = createMockSupabase({ data: insertedContact, error: null });
    const service = new CrmService(mockClient as any);

    const result = await service.createContact("u1", {
      name: "Helen Troy",
      email: "helen@troy.ae",
      segment: "ib_partner",
    });

    expect(mockClient.from).toHaveBeenCalledWith("crm_leads_contacts");
    expect(mockClient._chain.insert).toHaveBeenCalled();
    expect(result.id).toBe("c2");
    expect(result.segment).toBe("ib_partner");
  });

  it("fetches deals with pipeline stage filters", async () => {
    const mockDeal: CrmDeal = {
      id: "d1",
      owner_id: "u1",
      contact_id: "c1",
      title: "Dubai Desk Liquidity",
      pipeline_stage: "discovery",
      deal_value: 45000,
      commission_model: "cpa",
      status: "open",
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    };

    const mockClient = createMockSupabase({ data: [mockDeal], error: null });
    const service = new CrmService(mockClient as any);

    const deals = await service.getDeals("u1", { stage: "discovery" });
    expect(mockClient.from).toHaveBeenCalledWith("crm_deals_partners");
    expect(mockClient._chain.eq).toHaveBeenCalledWith("owner_id", "u1");
    expect(mockClient._chain.eq).toHaveBeenCalledWith("pipeline_stage", "discovery");
    expect(deals).toHaveLength(1);
    expect(deals[0].deal_value).toBe(45000);
  });

  it("logs an activity record", async () => {
    const mockActivity = {
      id: "a1",
      owner_id: "u1",
      contact_id: "c1",
      activity_type: "call",
      summary: "Discussed prop firm risk parameters",
      created_at: "2026-01-01T00:00:00Z",
    };

    const mockClient = createMockSupabase({ data: mockActivity, error: null });
    const service = new CrmService(mockClient as any);

    const activity = await service.logActivity("u1", {
      contact_id: "c1",
      activity_type: "call",
      summary: "Discussed prop firm risk parameters",
    });

    expect(mockClient.from).toHaveBeenCalledWith("crm_activities");
    expect(mockClient._chain.insert).toHaveBeenCalled();
    expect(activity.summary).toBe("Discussed prop firm risk parameters");
  });
});
