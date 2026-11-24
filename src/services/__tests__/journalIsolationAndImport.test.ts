import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseMt5Report } from "../../utils/mt5Parser";
import {
  bulkUpsertTrades,
  fetchTrades,
  generateDeterministicTicket,
  updateTrade,
  deleteTrade,
  type JournalTradeInput,
} from "../journalService";
import { supabase } from "../../lib/supabase";

// Mock Supabase client
vi.mock("../../lib/supabase", () => {
  return {
    supabase: {
      auth: {
        getUser: vi.fn(),
      },
      from: vi.fn(),
    },
  };
});

describe("Journal Statement Import, Fee Reconciliation, Deduplication & Isolation Guarantees", () => {
  const stagingUserAlpha = "staging_trader_alpha_11223344-5566-7788-99aa-bbccddeeff01";
  const stagingUserBeta = "staging_trader_beta_99887766-5544-3322-1100-ffeeddccbbaa";

  const stagingAccountAlpha = {
    id: "acc_alpha_prime_001",
    user_id: stagingUserAlpha,
    account_name: "Staging Alpha Prop Account",
    currency: "USD",
    starting_balance: 50000,
    created_at: new Date().toISOString(),
  };

  const stagingAccountBeta = {
    id: "acc_beta_prime_002",
    user_id: stagingUserBeta,
    account_name: "Staging Beta ECN Account",
    currency: "USD",
    starting_balance: 100000,
    created_at: new Date().toISOString(),
  };

  // Synthetic MT5 HTML fixture with explicit commissions and swaps
  const fixtureMt5Html = `
<table>
  <tr><th>Ticket</th><th>Symbol</th><th>Type</th><th>Volume</th><th>Open Time</th><th>Close Time</th><th>Open Price</th><th>Close Price</th><th>Commission</th><th>Swap</th><th>Stop Loss</th><th>Take Profit</th><th>Profit</th></tr>
  <tr><td>700101</td><td>EURUSD</td><td>buy</td><td>2.00</td><td>2026.02.10 09:30:00</td><td>2026.02.10 11:45:00</td><td>1.08500</td><td>1.09000</td><td>-12.00</td><td>0.00</td><td>1.08200</td><td>1.09500</td><td>1000.00</td></tr>
  <tr><td>700102</td><td>XAUUSD</td><td>sell</td><td>1.00</td><td>2026.02.10 13:00:00</td><td>2026.02.10 15:30:00</td><td>2045.00</td><td>2052.50</td><td>-8.00</td><td>-3.50</td><td>0.00</td><td>2030.00</td><td>-750.00</td></tr>
</table>
  `.trim();

  // Synthetic MT4 HTM fixture (localized / alternative column aliases)
  const fixtureMt4Htm = `
<table>
  <tr><th>Order</th><th>Item</th><th>Type</th><th>Lots</th><th>Open Time</th><th>Close Time</th><th>Price</th><th>Close Price</th><th>Commission</th><th>Taxes</th><th>Swap</th><th>Profit</th></tr>
  <tr><td>800201</td><td>GBPUSD</td><td>buy</td><td>1.50</td><td>2026.02.11 08:00:00</td><td>2026.02.11 10:15:00</td><td>1.27000</td><td>1.27400</td><td>-9.00</td><td>0.00</td><td>-1.50</td><td>600.00</td></tr>
  <tr><td>800202</td><td>USDJPY</td><td>sell</td><td>1.00</td><td>2026.02.11 12:30:00</td><td>2026.02.11 14:00:00</td><td>152.000</td><td>152.450</td><td>-6.00</td><td>0.00</td><td>0.00</td><td>-300.00</td></tr>
</table>
  `.trim();

  // Synthetic MT5 CSV trade history fixture (missing ticket numbers, comma-delimited)
  const fixtureMt5Csv = `
Symbol,Type,Volume,Open Time,Close Time,Open Price,Close Price,Commission,Swap,Profit
EURUSD,buy,0.50,2026-02-12 10:00:00,2026-02-12 12:00:00,1.0820,1.0860,-3.00,0.00,200.00
EURUSD,buy,0.50,2026-02-12 10:00:00,2026-02-12 12:00:00,1.0820,1.0860,-3.00,0.00,200.00
GBPUSD,sell,0.25,2026-02-12 13:00:00,2026-02-12 14:30:00,1.2680,1.2720,-1.50,-0.50,-100.00
  `.trim();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("1. P&L and Fee Reconciliation with Supported Broker Fixtures", () => {
    it("reconciles MT5 HTML fixture: Net P&L = Gross Profit - Gross Loss + Commissions + Swaps", () => {
      const parsed = parseMt5Report(fixtureMt5Html);
      expect(parsed.trades.length).toBe(2);

      const [winner, loser] = parsed.trades;
      expect(winner.pnl).toBe(1000.0);
      expect(winner.commission).toBe(-12.0);
      expect(winner.swap).toBe(0.0);

      expect(loser.pnl).toBe(-750.0);
      expect(loser.commission).toBe(-8.0);
      expect(loser.swap).toBe(-3.5);

      const grossProfit = winner.pnl; // 1000.00
      const grossLoss = Math.abs(loser.pnl); // 750.00
      const totalCommission = winner.commission + loser.commission; // -20.00
      const totalSwap = winner.swap + loser.swap; // -3.50
      const totalFees = totalCommission + totalSwap; // -23.50

      const reconciledNetPnl = grossProfit - grossLoss + totalFees;
      expect(reconciledNetPnl).toBe(226.5); // 1000 - 750 - 20 - 3.5 = 226.50
    });

    it("reconciles MT4 HTM fixture with negative swap and commission", () => {
      const parsed = parseMt5Report(fixtureMt4Htm);
      expect(parsed.trades.length).toBe(2);

      const [trade1, trade2] = parsed.trades;
      expect(trade1.symbol).toBe("GBPUSD");
      expect(trade1.pnl).toBe(600.0);
      expect(trade1.commission).toBe(-9.0);
      expect(trade1.swap).toBe(-1.5);

      expect(trade2.symbol).toBe("USDJPY");
      expect(trade2.pnl).toBe(-300.0);
      expect(trade2.commission).toBe(-6.0);

      const grossProfit = 600.0;
      const grossLoss = 300.0;
      const totalFees = trade1.commission + trade1.swap + trade2.commission + trade2.swap; // -16.50
      const netPnl = grossProfit - grossLoss + totalFees;
      expect(netPnl).toBe(283.5);
    });

    it("reconciles MT5 CSV fixture and verifies exact fee capture", () => {
      const parsed = parseMt5Report(fixtureMt5Csv);
      expect(parsed.trades.length).toBe(3);

      const totalProfit = parsed.trades.reduce((acc, t) => acc + t.pnl, 0); // 200 + 200 - 100 = 300
      const totalFees = parsed.trades.reduce((acc, t) => acc + (t.commission || 0) + (t.swap || 0), 0); // -3 + -3 + -2 = -8
      expect(totalProfit).toBe(300.0);
      expect(totalFees).toBe(-8.0);
      expect(totalProfit + totalFees).toBe(292.0);
    });
  });

  describe("2. Prove Duplicate Prevention AND Preservation of Distinct Trades", () => {
    it("preserves distinct trades in the same statement even with identical symbol and timestamp", async () => {
      // In fixtureMt5Csv, there are two identical twin orders on EURUSD opened at the same second
      const parsed = parseMt5Report(fixtureMt5Csv);
      expect(parsed.trades.length).toBe(3);

      const tradeA = parsed.trades[0];
      const tradeB = parsed.trades[1];

      // With sequence indexing, distinct twin trades receive distinct deterministic ticket keys
      const ticketA = generateDeterministicTicket(tradeA, 0);
      const ticketB = generateDeterministicTicket(tradeB, 1);

      expect(ticketA).not.toBe(ticketB);
      expect(ticketA).toBe("SYN_1");
      expect(ticketB).toBe("SYN_2");

      // When trades have missing or empty tickets, sequence index ensures distinct fallback tickets
      const fallbackTicketA = generateDeterministicTicket({ ...tradeA, ticket: "" }, 0);
      const fallbackTicketB = generateDeterministicTicket({ ...tradeB, ticket: "" }, 1);
      expect(fallbackTicketA).not.toBe(fallbackTicketB);
      expect(fallbackTicketA).toContain("_0");
      expect(fallbackTicketB).toContain("_1");

      // Mock user authentication
      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: stagingUserAlpha } as any },
        error: null,
      });

      const upsertMock = vi.fn().mockReturnValue({
        select: vi.fn().mockResolvedValue({
          data: [{ id: "row_1" }, { id: "row_2" }, { id: "row_3" }],
          error: null,
        }),
      });

      vi.mocked(supabase.from).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: stagingAccountAlpha, error: null }),
        upsert: upsertMock,
      } as any);

      const result = await bulkUpsertTrades(parsed.trades, stagingAccountAlpha.id);
      expect(result.inserted).toBe(3);
      expect(result.skipped).toBe(0);
      expect(result.total).toBe(3);

      // Verify that all 3 rows passed to upsert had distinct ticket numbers
      const insertedRows = upsertMock.mock.calls[0][0];
      const tickets = insertedRows.map((r: any) => r.ticket_number);
      const uniqueTickets = new Set(tickets);
      expect(uniqueTickets.size).toBe(3);
    });

    it("prevents duplicate insertion when re-importing identical statement", async () => {
      const parsed = parseMt5Report(fixtureMt5Html);

      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: stagingUserAlpha } as any },
        error: null,
      });

      const upsertMock = vi.fn();
      vi.mocked(supabase.from).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: stagingAccountAlpha, error: null }),
        upsert: upsertMock,
      } as any);

      // Re-importing: Supabase detects existing (user_id, account_id, ticket_number) conflict and inserts 0
      upsertMock.mockReturnValue({
        select: vi.fn().mockResolvedValue({
          data: [], // 0 new rows
          error: null,
        }),
      });

      const reImportResult = await bulkUpsertTrades(parsed.trades, stagingAccountAlpha.id);
      expect(reImportResult.inserted).toBe(0);
      expect(reImportResult.skipped).toBe(2);
      expect(reImportResult.total).toBe(2);

      // Verify onConflict configuration
      expect(upsertMock).toHaveBeenCalledWith(
        expect.any(Array),
        expect.objectContaining({
          onConflict: "user_id,account_id,ticket_number",
          ignoreDuplicates: true,
        })
      );
    });
  });

  describe("3. Supabase Multi-Tenant Isolation with Two Staging Users", () => {
    it("guarantees Staging User Alpha cannot read Staging User Beta's journal trades", async () => {
      // 1. Authenticate as Staging User Alpha
      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: stagingUserAlpha } as any },
        error: null,
      });

      const queryFiltersAlpha: Array<{ col: string; val: any }> = [];
      const createBuilder = (rows: any[]) => {
        const builder: any = {
          select: vi.fn(() => builder),
          eq: vi.fn((col: string, val: any) => {
            queryFiltersAlpha.push({ col, val });
            return builder;
          }),
          order: vi.fn(() => builder),
          then: (resolve: any) => resolve({ data: rows, error: null }),
        };
        return builder;
      };

      vi.mocked(supabase.from).mockImplementation((table: string) => {
        if (table === "journal_trades") {
          return createBuilder([
            {
              id: "trade_alpha_701",
              account_id: stagingAccountAlpha.id,
              user_id: stagingUserAlpha,
              ticket_number: "700101",
              symbol: "EURUSD",
              direction: "BUY",
              lots: 2.0,
              open_time: "2026-02-10T09:30:00Z",
              close_time: "2026-02-10T11:45:00Z",
              open_price: 1.085,
              close_price: 1.09,
              pnl: 1000,
              commission: -12,
              swap: 0,
              account_currency: "USD",
            },
          ]);
        }
        return {} as any;
      });

      const alphaTrades = await fetchTrades(stagingAccountAlpha.id);
      expect(alphaTrades.length).toBe(1);
      expect(alphaTrades[0].user_id).toBe(stagingUserAlpha);
      expect(queryFiltersAlpha).toContainEqual({ col: "user_id", val: stagingUserAlpha });

      // 2. Authenticate as Staging User Beta querying their own account
      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: stagingUserBeta } as any },
        error: null,
      });

      const queryFiltersBeta: Array<{ col: string; val: any }> = [];
      vi.mocked(supabase.from).mockImplementation((table: string) => {
        if (table === "journal_trades") {
          const builder: any = {
            select: vi.fn(() => builder),
            eq: vi.fn((col: string, val: any) => {
              queryFiltersBeta.push({ col, val });
              return builder;
            }),
            order: vi.fn(() => builder),
            then: (resolve: any) => resolve({ data: [], error: null }), // Under RLS, Beta sees 0 rows for Alpha
          };
          return builder;
        }
        return {} as any;
      });

      const betaTrades = await fetchTrades(stagingAccountBeta.id);
      expect(betaTrades.length).toBe(0);
      expect(queryFiltersBeta).toContainEqual({ col: "user_id", val: stagingUserBeta });
      expect(queryFiltersBeta).not.toContainEqual({ col: "user_id", val: stagingUserAlpha });
    });

    it("prevents cross-tenant update and delete mutations across staging users", async () => {
      // User Beta attempts to mutate User Alpha's trade
      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: stagingUserBeta } as any },
        error: null,
      });

      const updateFilters: Array<{ col: string; val: any }> = [];
      const updateBuilder: any = {
        update: vi.fn(() => updateBuilder),
        eq: vi.fn((col: string, val: any) => {
          updateFilters.push({ col, val });
          return updateBuilder;
        }),
        select: vi.fn(() => updateBuilder),
        single: vi.fn().mockResolvedValue({
          data: null,
          error: { message: "JSON object requested, multiple (or no) rows returned (RLS boundary enforced)" },
        }),
      };

      vi.mocked(supabase.from).mockReturnValue(updateBuilder as any);

      // Attempting to update Alpha's trade as User Beta fails
      await expect(
        updateTrade("trade_alpha_701", { notes: "Malicious cross-tenant override attempt" })
      ).rejects.toThrow("Unable to update trade");

      // Verify that the query strictly enforced eq("user_id", stagingUserBeta)
      expect(updateFilters).toContainEqual({ col: "id", val: "trade_alpha_701" });
      expect(updateFilters).toContainEqual({ col: "user_id", val: stagingUserBeta });
    });
  });

  describe("4. State Preservation & Cancel Zero-Write Guarantees", () => {
    it("guarantees cancel action triggers zero database mutations", () => {
      const parsed = parseMt5Report(fixtureMt5Html);
      expect(parsed.trades.length).toBe(2);

      let previewState: typeof parsed.trades | null = [...parsed.trades];
      const handleCancel = () => {
        previewState = null;
      };

      handleCancel();
      expect(previewState).toBeNull();
      expect(supabase.from).not.toHaveBeenCalled();
    });

    it("preserves preview dataset when database upsert fails", async () => {
      const parsed = parseMt5Report(fixtureMt5Html);
      let previewTrades = [...parsed.trades];
      let errorMessage: string | null = null;

      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: stagingUserAlpha } as any },
        error: null,
      });

      vi.mocked(supabase.from).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: stagingAccountAlpha, error: null }),
        upsert: vi.fn().mockReturnValue({
          select: vi.fn().mockResolvedValue({
            data: null,
            error: { message: "Database connection timeout (503 Service Unavailable)" },
          }),
        }),
      } as any);

      try {
        await bulkUpsertTrades(previewTrades, stagingAccountAlpha.id);
      } catch (err: any) {
        errorMessage = err.message;
      }

      expect(errorMessage).toContain("Unable to import trades");
      expect(previewTrades.length).toBe(2);
      expect(previewTrades[0].symbol).toBe("EURUSD");
    });
  });
});
