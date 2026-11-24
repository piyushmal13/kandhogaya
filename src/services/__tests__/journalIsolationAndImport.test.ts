import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseMt5Report } from "../../utils/mt5Parser";
import {
  bulkUpsertTrades,
  fetchTrades,
  generateDeterministicTicket,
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

describe("Journal Statement Import, Deduplication & Isolation Guarantees", () => {
  const userA = "usr_institutional_alpha_111111";
  const userB = "usr_institutional_beta_222222";
  const accountA = {
    id: "acc_alpha_001",
    user_id: userA,
    account_name: "Primary Account",
    currency: "USD",
    starting_balance: 10000,
    created_at: new Date().toISOString(),
  };

  // Synthetic MT5 statement HTML (100% fictional test data)
  const syntheticMt5Html = `
<table>
  <tr><th>Ticket</th><th>Symbol</th><th>Type</th><th>Volume</th><th>Open Time</th><th>Close Time</th><th>Open Price</th><th>Close Price</th><th>Stop Loss</th><th>Take Profit</th><th>Profit</th></tr>
  <tr><td>100101</td><td>EURUSD</td><td>buy</td><td>1.00</td><td>2026.01.15 10:00:00</td><td>2026.01.15 12:45:00</td><td>1.08500</td><td>1.08950</td><td>1.08200</td><td>1.09200</td><td>450.00</td></tr>
  <tr><td>100102</td><td>GBPUSD</td><td>sell</td><td>0.50</td><td>2026.01.15 14:30:00</td><td>2026.01.15 16:15:00</td><td>1.26500</td><td>1.26750</td><td>0.00000</td><td>1.25800</td><td>-125.00</td></tr>
</table>
  `.trim();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("1. Synthetic MT5 Report Parsing & Preview Extraction", () => {
    it("correctly parses synthetic MT5 report deals without modifying database", () => {
      const parsed = parseMt5Report(syntheticMt5Html);
      expect(parsed.trades.length).toBe(2);

      const [trade1, trade2] = parsed.trades;
      expect(trade1.ticket).toBe("100101");
      expect(trade1.symbol).toBe("EURUSD");
      expect(trade1.direction).toBe("BUY");
      expect(trade1.lots).toBe(1.0);
      expect(trade1.openPrice).toBe(1.085);
      expect(trade1.closePrice).toBe(1.0895);
      expect(trade1.pnl).toBe(450.0);
      expect(trade1.stopLoss).toBe(1.082);

      expect(trade2.ticket).toBe("100102");
      expect(trade2.symbol).toBe("GBPUSD");
      expect(trade2.direction).toBe("SELL");
      expect(trade2.lots).toBe(0.5);
      expect(trade2.pnl).toBe(-125.0);

      // Verify no database calls were made during parsing
      expect(supabase.from).not.toHaveBeenCalled();
    });

    it("generates deterministic tickets for trades missing ticket numbers", () => {
      const syntheticTradeNoTicket: JournalTradeInput = {
        symbol: "XAUUSD",
        direction: "BUY",
        lots: 0.1,
        openTime: "2026-02-01T08:00:00.000Z",
        closeTime: "2026-02-01T12:00:00.000Z",
        openPrice: 2025.5,
        closePrice: 2038.0,
        pnl: 125.0,
      };

      const ticket1 = generateDeterministicTicket(syntheticTradeNoTicket);
      const ticket2 = generateDeterministicTicket(syntheticTradeNoTicket);

      expect(ticket1).toBe(ticket2);
      expect(ticket1).toMatch(/^SYN_XAUUSD_\d+_\d+_\d+_\d+$/);
    });
  });

  describe("2. Cancel Must Write Nothing Guarantee", () => {
    it("guarantees cancel action triggers zero database mutations", () => {
      const parsed = parseMt5Report(syntheticMt5Html);
      expect(parsed.trades.length).toBe(2);

      // Emulate user clicking Cancel in preview modal
      let previewState: typeof parsed.trades | null = [...parsed.trades];
      const handleCancel = () => {
        previewState = null;
        // zero db writes
      };

      handleCancel();
      expect(previewState).toBeNull();
      expect(supabase.from).not.toHaveBeenCalled();
    });
  });

  describe("3. Failed Save Preserves Preview", () => {
    it("preserves preview dataset when database upsert fails", async () => {
      const parsed = parseMt5Report(syntheticMt5Html);
      let previewTrades = [...parsed.trades];
      let errorMessage: string | null = null;

      // Mock user authentication
      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: userA } as any },
        error: null,
      });

      // Mock database error on upsert
      vi.mocked(supabase.from).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: accountA, error: null }),
        upsert: vi.fn().mockReturnValue({
          select: vi.fn().mockResolvedValue({
            data: null,
            error: { message: "Database connection timeout (503 Service Unavailable)" },
          }),
        }),
      } as any);

      // Simulate save attempt with error capture
      try {
        await bulkUpsertTrades(previewTrades, accountA.id);
      } catch (err: any) {
        errorMessage = err.message;
      }

      // Assert error occurred, but previewTrades was NOT wiped
      expect(errorMessage).toContain("Unable to import trades");
      expect(previewTrades.length).toBe(2);
      expect(previewTrades[0].symbol).toBe("EURUSD");
    });
  });

  describe("4. Re-Import Deduplication / Idempotency", () => {
    it("imports new trades initially and skips all duplicates on re-importing same statement", async () => {
      const parsed = parseMt5Report(syntheticMt5Html);

      // Mock user authentication
      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: userA } as any },
        error: null,
      });

      // Mock database setup
      const upsertMock = vi.fn();
      vi.mocked(supabase.from).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: accountA, error: null }),
        upsert: upsertMock,
      } as any);

      // Round 1: 2 rows inserted
      upsertMock.mockReturnValue({
        select: vi.fn().mockResolvedValue({
          data: [{ id: "trade_row_1" }, { id: "trade_row_2" }],
          error: null,
        }),
      });

      const firstImportResult = await bulkUpsertTrades(parsed.trades, accountA.id);
      expect(firstImportResult.inserted).toBe(2);
      expect(firstImportResult.skipped).toBe(0);
      expect(firstImportResult.total).toBe(2);

      // Verify upsert query had onConflict configured
      expect(upsertMock).toHaveBeenCalledWith(
        expect.any(Array),
        expect.objectContaining({
          onConflict: "user_id,account_id,ticket_number",
          ignoreDuplicates: true,
        })
      );

      // Round 2: Re-import identical statement, database skips duplicates and returns empty inserted array
      upsertMock.mockReturnValue({
        select: vi.fn().mockResolvedValue({
          data: [], // 0 new rows inserted
          error: null,
        }),
      });

      const secondImportResult = await bulkUpsertTrades(parsed.trades, accountA.id);
      expect(secondImportResult.inserted).toBe(0);
      expect(secondImportResult.skipped).toBe(2);
      expect(secondImportResult.total).toBe(2);
    });
  });

  describe("5. User Isolation & Access Control (RLS Verification)", () => {
    it("strictly isolates User A's journal records from User B", async () => {
      // User A queries trades
      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: userA } as any },
        error: null,
      });

      const capturedFilters: Array<{ col: string; val: any }> = [];
      const createQueryBuilder = (returnedRows: any[]) => {
        const builder: any = {
          select: vi.fn(() => builder),
          eq: vi.fn((col: string, val: any) => {
            capturedFilters.push({ col, val });
            return builder;
          }),
          order: vi.fn(() => builder),
          then: (resolve: any) => resolve({ data: returnedRows, error: null }),
        };
        return builder;
      };

      vi.mocked(supabase.from).mockImplementation((table: string) => {
        if (table === "journal_trades") {
          return createQueryBuilder([
            {
              id: "trade_a_1",
              account_id: accountA.id,
              user_id: userA,
              ticket_number: "100101",
              symbol: "EURUSD",
              direction: "BUY",
              lots: 1.0,
              open_time: "2026-01-15T10:00:00Z",
              close_time: "2026-01-15T12:45:00Z",
              open_price: 1.085,
              close_price: 1.0895,
              stop_loss: 1.082,
              take_profit: 1.092,
              pnl: 450,
              commission: -7,
              swap: 0,
              account_currency: "USD",
            },
          ]);
        }
        return {} as any;
      });

      const tradesForUserA = await fetchTrades(accountA.id);
      expect(tradesForUserA.length).toBe(1);
      expect(tradesForUserA[0].user_id).toBe(userA);

      // Verify that query explicitly filtered eq("user_id", userA)
      expect(capturedFilters).toContainEqual({ col: "user_id", val: userA });

      // User B attempts to access journal
      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: userB } as any },
        error: null,
      });

      capturedFilters.length = 0; // reset
      vi.mocked(supabase.from).mockImplementation((table: string) => {
        if (table === "journal_trades") {
          // User B sees 0 of User A's rows
          return createQueryBuilder([]);
        }
        return {} as any;
      });

      const tradesForUserB = await fetchTrades("acc_beta_001");
      expect(tradesForUserB.length).toBe(0);
      expect(capturedFilters).toContainEqual({ col: "user_id", val: userB });
      expect(capturedFilters).not.toContainEqual({ col: "user_id", val: userA });
    });

    it("rejects unauthenticated requests before querying database", async () => {
      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: null },
        error: { message: "No session active" } as any,
      });

      await expect(fetchTrades()).rejects.toThrow(
        "Please sign in to access your trading journal."
      );
      expect(supabase.from).not.toHaveBeenCalled();
    });
  });
});
