import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { TradingJournal } from "../TradingJournal";
import { CalculatorsHub } from "../CalculatorsHub";
import { Mt5QuickTicket, RECENT_TRADE_SYMBOLS_KEY, estimateAssetPnl } from "../../components/journal/Mt5QuickTicket";
import { PositionSizerBar } from "../../components/journal/PositionSizerBar";
import { getSymbolPipMult } from "../../utils/journalAnalytics";
import { evaluateTradeRisks } from "../../utils/tradeRiskGuard";
import { marketService } from "../../services/marketService";
import * as journalService from "../../services/journalService";

const authState: { user: { id: string } | null; userProfile: { isPro?: boolean } | null } = {
  user: { id: "user-1" },
  userProfile: { isPro: false },
};
vi.mock("../../contexts/AuthContext", () => ({ useAuth: () => authState }));
vi.mock("../../components/journal/EquityDrawdownCharts", () => ({
  EquityDrawdownCharts: () => <div data-testid="equity-drawdown-chart" />
}));
vi.mock("../../services/journalService", () => ({
  fetchOrCreateDefaultAccount: vi.fn(), updateAccount: vi.fn(), fetchTrades: vi.fn(), bulkUpsertTrades: vi.fn(),
  createTrade: vi.fn(), updateTrade: vi.fn(), deleteTrade: vi.fn(),
  fetchLogbookEntries: vi.fn(), upsertLogbookEntry: vi.fn(), deleteLogbookEntry: vi.fn()
}));

const account = { id: "account-1", user_id: "user-1", account_name: "Primary Account", currency: "USD", starting_balance: 10000, created_at: "2026-01-01T00:00:00.000Z" };
const trade = {
  id: "trade-1", user_id: "user-1", account_id: "account-1", ticket: "1001", ticket_number: "1001",
  symbol: "EURUSD", direction: "BUY" as const, lots: 0.1,
  openTime: "2026-11-20T10:00:00.000Z", closeTime: "2026-11-20T11:00:00.000Z",
  open_time: "2026-11-20T10:00:00.000Z", close_time: "2026-11-20T11:00:00.000Z",
  openPrice: 1.1, closePrice: 1.11, open_price: 1.1, close_price: 1.11,
  pnl: 10, commission: 0, swap: 0, account_currency: "USD", notes: "test setup"
};

const setup = async (trades = [] as typeof trade[]) => {
  vi.mocked(journalService.fetchOrCreateDefaultAccount).mockResolvedValue(account);
  vi.mocked(journalService.fetchTrades).mockResolvedValue(trades as any);
  vi.mocked(journalService.bulkUpsertTrades).mockResolvedValue({ inserted: 0, skipped: 0, total: 0 });
  vi.mocked(journalService.fetchLogbookEntries).mockResolvedValue([]);
  render(<TradingJournal />);
  await waitFor(() => expect(journalService.fetchTrades).toHaveBeenCalled());
};

const fillManualTrade = () => {
  fireEvent.change(screen.getByLabelText("Symbol"), { target: { value: "EURUSD" } });
  fireEvent.change(screen.getByLabelText("Lots"), { target: { value: "0.1" } });
  fireEvent.change(screen.getByLabelText("Open Time"), { target: { value: "2026-11-20T10:00" } });
  fireEvent.change(screen.getByLabelText("Close Time"), { target: { value: "2026-11-20T11:00" } });
  fireEvent.change(screen.getByLabelText("Open Price"), { target: { value: "1.1" } });
  fireEvent.change(screen.getByLabelText("Close Price"), { target: { value: "1.11" } });
  fireEvent.change(screen.getByLabelText("Realized P&L"), { target: { value: "12.5" } });
};

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  authState.user = { id: "user-1" };
  authState.userProfile = { isPro: false };
});

describe("TradingJournal manual trade workflows", () => {
  it("renders the persisted-trades empty state", async () => {
    await setup([]);
    fireEvent.click(screen.getByRole("button", { name: /Trade Log/i }));
    expect(screen.getByText("No executions recorded")).toBeInTheDocument();
  });

  it("creates a manual trade and updates the journal from the persisted result", async () => {
    vi.mocked(journalService.createTrade).mockResolvedValue({ ...trade, id: "trade-new", pnl: 12.5 } as any);
    await setup([]);
    fireEvent.click(screen.getByRole("button", { name: "Add Trade" }));
    fillManualTrade();
    fireEvent.click(screen.getByRole("button", { name: "Save Trade" }));
    await waitFor(() => expect(journalService.createTrade).toHaveBeenCalledWith(expect.objectContaining({ symbol: "EURUSD", pnl: 12.5 }), "account-1"));
    expect(await screen.findByText("Trade saved successfully.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Trade Log/i }));
    expect(screen.getAllByText("EURUSD").length).toBeGreaterThan(0);
  });

  it("updates an existing trade and recalculates the displayed metrics", async () => {
    vi.mocked(journalService.updateTrade).mockResolvedValue({ ...trade, pnl: 22 } as any);
    await setup([trade]);
    fireEvent.click(screen.getByRole("button", { name: /Trade Log/i }));
    fireEvent.click(screen.getByRole("button", { name: "Edit trade EURUSD" }));
    fireEvent.change(screen.getByLabelText("Realized P&L"), { target: { value: "22" } });
    fireEvent.click(screen.getByRole("button", { name: "Update Trade" }));
    await waitFor(() => expect(journalService.updateTrade).toHaveBeenCalledWith("trade-1", expect.objectContaining({ pnl: 22 })));
    expect(await screen.findByText("Trade updated successfully.")).toBeInTheDocument();
  });

  it("deletes a trade and returns to the empty state", async () => {
    vi.mocked(journalService.deleteTrade).mockResolvedValue(undefined);
    await setup([trade]);
    fireEvent.click(screen.getByRole("button", { name: /Trade Log/i }));
    fireEvent.click(screen.getByRole("button", { name: "Delete trade EURUSD" }));
    await waitFor(() => expect(journalService.deleteTrade).toHaveBeenCalledWith("trade-1"));
    expect(await screen.findByText("No executions recorded")).toBeInTheDocument();
  });


  it("persists session notes, psychological tags and market reviews for Pro pass holders", async () => {
    authState.userProfile = { isPro: true };
    vi.mocked(journalService.upsertLogbookEntry).mockResolvedValue({
      id: "log-1", user_id: "user-1", entry_date: "2026-11-20", session_name: "London",
      session_notes: "Waited for confirmation", psychological_tags: ["patient", "disciplined"],
      pre_market_review: "Observe USD strength", post_market_review: "Followed the plan",
      created_at: "2026-11-20T08:00:00.000Z", updated_at: "2026-11-20T08:00:00.000Z"
    });
    await setup([]);
    fireEvent.click(screen.getByRole("button", { name: /Risk & Prop Guard/i }));
    fireEvent.change(screen.getByLabelText("Entry Date"), { target: { value: "2026-11-20" } });
    fireEvent.change(screen.getByLabelText("Session"), { target: { value: "London" } });
    fireEvent.change(screen.getByLabelText("Psychological Tags (comma separated)"), { target: { value: "patient, disciplined" } });
    fireEvent.change(screen.getByLabelText("Session Notes"), { target: { value: "Waited for confirmation" } });
    fireEvent.change(screen.getByLabelText("Pre-Market Review"), { target: { value: "Observe USD strength" } });
    fireEvent.change(screen.getByLabelText("Post-Market Review"), { target: { value: "Followed the plan" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Logbook Entry" }));
    await waitFor(() => expect(journalService.upsertLogbookEntry).toHaveBeenCalledWith(expect.objectContaining({
      entry_date: "2026-11-20", session_name: "London",
      session_notes: "Waited for confirmation", psychological_tags: ["patient", "disciplined"],
      pre_market_review: "Observe USD strength", post_market_review: "Followed the plan"
    })));
    expect(await screen.findByText("Logbook entry saved.")).toBeInTheDocument();
    expect(screen.getAllByText("Waited for confirmation").length).toBeGreaterThan(0);
  });

  it("mounts the equity and drawdown charts on Overview Cockpit for Pro pass holders", async () => {
    authState.userProfile = { isPro: true };
    await setup([trade]);
    expect(screen.getAllByTestId("equity-drawdown-chart")).toHaveLength(1);
  });

  it("renders live charts for the 5-trade free starter sandbox and gates additional trades behind Pro", async () => {
    authState.userProfile = { isPro: false };
    const fiveTrades = Array.from({ length: 5 }, (_, idx) => ({
      ...trade,
      id: `trade-${idx + 1}`,
      ticket: `100${idx + 1}`,
    }));
    await setup(fiveTrades);
    expect(screen.getAllByTestId("equity-drawdown-chart")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Add Trade" }));
    expect(journalService.createTrade).not.toHaveBeenCalled();
  });

  it("preserves existing starting capital when switching prop risk presets", async () => {
    await setup([]);
    const preset = screen.getByLabelText("Prop Account Rule Preset");
    fireEvent.change(preset, { target: { value: "FTMO_100K" } });
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByLabelText("Starting Capital USD")).toHaveValue(10000);
    fireEvent.change(preset, { target: { value: "CUSTOM" } });
    expect(screen.getByLabelText("Starting Capital USD")).toHaveValue(10000);
    expect(journalService.updateAccount).not.toHaveBeenCalled();
  });

  it("accepts positive micro-account starting balances like $25", async () => {
    vi.mocked(journalService.updateAccount).mockResolvedValue({ ...account, starting_balance: 25 });
    await setup([]);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText("Starting Capital USD"), { target: { value: "25" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Capital" }));
    await waitFor(() => expect(journalService.updateAccount).toHaveBeenCalledWith("account-1", { starting_balance: 25 }));
  });

  it("gates trade recording for signed-out visitors while keeping showcase and calculator visible", async () => {
    authState.user = null;
    const authEvents: Array<{ mode?: string }> = [];
    const listener = (ev: Event) => {
      authEvents.push((ev as CustomEvent<{ mode?: string }>).detail || {});
    };
    globalThis.addEventListener("ifx:open-auth", listener);

    try {
      render(<TradingJournal />);
      expect(await screen.findByText("Sign in free to log & sync your 5 starter trades")).toBeInTheDocument();
      expect(screen.getByLabelText("IFX Tradebook Pro Overview and Plan Comparison")).toBeInTheDocument();
      expect(screen.getByText(/Size before entry:/i)).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Add Trade" }));
      fireEvent.click(screen.getByRole("button", { name: "SELL" }));
      fireEvent.click(screen.getByRole("button", { name: "BUY" }));
      fireEvent.click(screen.getByRole("button", { name: "Load Ticket" }));

      expect(authEvents.length).toBe(4);
      expect(authEvents.every((d) => d.mode === "signin")).toBe(true);
      expect(journalService.createTrade).not.toHaveBeenCalled();
    } finally {
      globalThis.removeEventListener("ifx:open-auth", listener);
    }
  });

  it("renders Quick Risk and Execution Recorder outside desktop-only wrappers with one Add Trade trigger", async () => {
    await setup([]);
    const quickRecorder = screen.getByLabelText("Quick Risk and Execution Recorder");
    expect(quickRecorder).toBeInTheDocument();
    expect(quickRecorder.closest(".hidden")).toBeNull();
    expect(screen.getAllByRole("button", { name: "Add Trade" })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Log" })).not.toBeInTheDocument();
  });

  it("formats fractional net P&L accurately across KPI strip and Trade Log", async () => {
    const netTrade = {
      ...trade,
      id: "trade-net-1",
      pnl: 15.0,
      commission: -2.5,
      swap: 0,
    };
    await setup([netTrade]);
    expect(screen.getAllByText("+$12.50").length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole("button", { name: /Trade Log/i }));
    expect(screen.getAllByText("+$12.50").length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText("+$13")).not.toBeInTheDocument();
  });
});

describe("Tradebook Calculations, Risk Guard & Quick Ticket Precision", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it("computes accurate pip multipliers across Silver, Energy, Indices, Crypto, Equities, JPY, Gold and FX", () => {
    expect(getSymbolPipMult("XAGUSD")).toBe(100);
    expect(getSymbolPipMult("USOIL")).toBe(100);
    expect(getSymbolPipMult("UKOIL")).toBe(100);
    expect(getSymbolPipMult("XTIUSD")).toBe(100);
    expect(getSymbolPipMult("XBRUSD")).toBe(100);
    expect(getSymbolPipMult("NATGAS")).toBe(100);

    expect(getSymbolPipMult("US30")).toBe(1);
    expect(getSymbolPipMult("NAS100")).toBe(1);
    expect(getSymbolPipMult("SPX500")).toBe(1);
    expect(getSymbolPipMult("NDX")).toBe(1);
    expect(getSymbolPipMult("GER40")).toBe(1);
    expect(getSymbolPipMult("UK100")).toBe(1);
    expect(getSymbolPipMult("NIFTY50")).toBe(1);
    expect(getSymbolPipMult("BANKNIFTY")).toBe(1);
    expect(getSymbolPipMult("JP225")).toBe(1);
    expect(getSymbolPipMult("US500")).toBe(1);
    expect(getSymbolPipMult("USTEC")).toBe(1);
    expect(getSymbolPipMult("DE40")).toBe(1);

    expect(getSymbolPipMult("BTCUSDT")).toBe(1);
    expect(getSymbolPipMult("ETHUSD")).toBe(1);
    expect(getSymbolPipMult("DOGEUSDT")).toBe(1);
    expect(getSymbolPipMult("AVAXUSDT")).toBe(1);
    expect(getSymbolPipMult("ADAUSDT")).toBe(1);

    expect(getSymbolPipMult("NVDA")).toBe(1);
    expect(getSymbolPipMult("AAPL")).toBe(1);
    expect(getSymbolPipMult("RELIANCE.NS")).toBe(1);
    expect(getSymbolPipMult("TCS.BO")).toBe(1);
    expect(getSymbolPipMult("ASML.AS")).toBe(1);
    expect(getSymbolPipMult("SAP.DE")).toBe(1);
    expect(getSymbolPipMult("HSBA.L")).toBe(1);

    expect(getSymbolPipMult("USDJPY")).toBe(100);
    expect(getSymbolPipMult("XAUUSD")).toBe(10);
    expect(getSymbolPipMult("EURUSD")).toBe(10000);
    expect(getSymbolPipMult("CADAUD")).toBe(10000);
  });

  it("evaluates drawdown % and loss streaks using unified Net P&L (pnl + commission + swap)", () => {
    const commissionLossTrades = [
      {
        symbol: "EURUSD",
        direction: "BUY" as const,
        lots: 1,
        openTime: "2026-11-20T09:00:00Z",
        closeTime: "2026-11-20T10:00:00Z",
        openPrice: 1.085,
        closePrice: 1.0852,
        stopLoss: 1.08,
        pnl: 2,
        commission: -5,
        swap: 0,
      },
      {
        symbol: "EURUSD",
        direction: "BUY" as const,
        lots: 1,
        openTime: "2026-11-20T11:00:00Z",
        closeTime: "2026-11-20T12:00:00Z",
        openPrice: 1.085,
        closePrice: 1.0851,
        stopLoss: 1.08,
        pnl: 1,
        commission: -5,
        swap: 0,
      },
      {
        symbol: "EURUSD",
        direction: "BUY" as const,
        lots: 1,
        openTime: "2026-11-20T13:00:00Z",
        closeTime: "2026-11-20T14:00:00Z",
        openPrice: 1.085,
        closePrice: 1.0802,
        stopLoss: 1.08,
        pnl: -480,
        commission: -25,
        swap: -5,
      },
    ];

    const res = evaluateTradeRisks(commissionLossTrades, 10000);
    expect(res.consecutiveLosses).toBe(3);
    expect(res.hasTiltAlert).toBe(true);
    const excessive = res.alerts.find((a) => a.type === "EXCESSIVE_RISK");
    expect(excessive).toBeDefined();
    expect(excessive?.message).toContain("5.1% account drawdown");
  });

  it("persists recent symbols in localStorage (max 8) and computes JPY/breakeven/SELL PnL accurately in Mt5QuickTicket", async () => {
    window.localStorage.setItem(
      RECENT_TRADE_SYMBOLS_KEY,
      JSON.stringify(["EURUSD", "BTCUSDT", "NVDA", "US30", "GBPUSD", "AUDUSD", "SOLUSDT", "ETHUSDT"])
    );
    const onQuickLog = vi.fn().mockResolvedValue(undefined);
    render(<Mt5QuickTicket onQuickLog={onQuickLog} />);

    const searchInput = screen.getByLabelText("Instrument pair");
    fireEvent.focus(searchInput);
    expect(screen.getByText("Recent")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^BTCUSDT\s*Select/i }));
    expect(searchInput).toHaveValue("BTCUSDT");

    const storedAfterPick = JSON.parse(window.localStorage.getItem(RECENT_TRADE_SYMBOLS_KEY) || "[]");
    expect(storedAfterPick).toHaveLength(8);
    expect(storedAfterPick[0]).toBe("BTCUSDT");

    // Recompute PnL when lots changes, and never substitute 50 on breakeven
    fireEvent.change(searchInput, { target: { value: "XAUUSD" } });
    fireEvent.change(screen.getByLabelText("Lot size"), { target: { value: "0.20" } });
    fireEvent.change(screen.getByLabelText("Entry"), { target: { value: "2650" } });
    fireEvent.change(screen.getByLabelText("Exit"), { target: { value: "2655" } });
    expect(screen.getByLabelText("Realized P&L ($)")).toHaveValue(100);

    // SELL with exit above entry logs negative signed PnL without jumping closePrice
    fireEvent.click(screen.getByRole("button", { name: "SELL" }));
    await waitFor(() =>
      expect(onQuickLog).toHaveBeenCalledWith(
        expect.objectContaining({
          symbol: "XAUUSD",
          direction: "SELL",
          openPrice: 2650,
          closePrice: 2655,
          pnl: -100,
        })
      )
    );

    // Breakeven (close === open) logs $0.00
    fireEvent.change(screen.getByLabelText("Exit"), { target: { value: "2650" } });
    expect(screen.getByLabelText("Realized P&L ($)")).toHaveValue(0);
    fireEvent.click(screen.getByRole("button", { name: "BUY" }));
    await waitFor(() =>
      expect(onQuickLog).toHaveBeenLastCalledWith(
        expect.objectContaining({
          symbol: "XAUUSD",
          direction: "BUY",
          pnl: 0,
        })
      )
    );

    // JPY cross division by close price
    expect(estimateAssetPnl("USDJPY", 1, 1.5, 150)).toBeCloseTo(1000, 2);
  });

  it("validates directional stop placement in PositionSizerBar without clamping invalid 0-pip stops", () => {
    const onApply = vi.fn();
    render(<PositionSizerBar accountBalance={10000} onApplyToTicket={onApply} />);
    fireEvent.click(screen.getByRole("button", { name: "Adjust entry / stop" }));

    fireEvent.change(screen.getByLabelText("Entry Price"), { target: { value: "2650" } });
    fireEvent.change(screen.getByLabelText("Hard Stop-Loss"), { target: { value: "2650" } });

    expect(screen.getByRole("alert")).toHaveTextContent("Stop Loss cannot equal Entry Price");
    expect(screen.getByRole("button", { name: "Load Ticket" })).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Hard Stop-Loss"), { target: { value: "2660" } });
    expect(screen.getByRole("alert")).toHaveTextContent("For a BUY setup, Stop Loss must be below Entry Price");
    expect(screen.getByRole("button", { name: "Load Ticket" })).toBeDisabled();
  });

  it("sizes USDJPY from the quote, blocks an unaffordable lot, and shows '--' for zero risk distance", async () => {
    const spy = vi.spyOn(marketService, "getMarketPairs").mockResolvedValue([
      {
        id: "USD/JPY",
        symbol: "USD/JPY",
        price: 150,
        change: "+0.10%",
        change_percent: 0.1,
        volume: 0,
        last_updated: "",
        high_24h: 150,
        low_24h: 150,
        rawPrice: 150,
        bid: 150,
        ask: 150,
        changePct: 0.1,
        status: "live",
        timestamp: "",
        source: "test",
      },
    ]);

    try {
      render(
        <HelmetProvider>
          <MemoryRouter initialEntries={["/calculators/lot/usdjpy"]}>
            <Routes>
              <Route path="/calculators/:tool/:pair" element={<CalculatorsHub />} />
              <Route path="/calculators/:tool" element={<CalculatorsHub />} />
            </Routes>
          </MemoryRouter>
        </HelmetProvider>
      );

      // 1000 / 150 = $6.67/pip -> at $100 risk (1% of $10k) and 20p stop -> 100/(20*6.67) = 0.74 lots
      await waitFor(() => {
        expect(screen.getByText("0.74", { exact: true })).toBeInTheDocument();
      });
      for (const link of screen.getAllByRole("link", { name: "Open Tradebook" })) {
        expect(link).toHaveAttribute("href", "/journal");
      }

      // The $0.50 risk budget cannot cover the 0.01-lot minimum.
      fireEvent.change(screen.getByLabelText("Account Balance (USD)"), { target: { value: "100" } });
      fireEvent.change(screen.getByLabelText("Risk Percentage (%)"), { target: { value: "0.5" } });
      expect(screen.getByText(/broker minimum would risk an estimated \$1\.33, above the \$0\.50 budget/i)).toBeInTheDocument();

      // Switch to Risk / Reward tab and verify rrRatio <= 0 shows "--"
      fireEvent.click(screen.getByRole("tab", { name: "Risk / Reward" }));
      fireEvent.change(screen.getByLabelText("Entry Price"), { target: { value: "1.1" } });
      fireEvent.change(screen.getByLabelText("Stop Loss Price"), { target: { value: "1.1" } });
      expect(screen.getByText("--")).toBeInTheDocument();
    } finally {
      spy.mockRestore();
    }
  });
});
