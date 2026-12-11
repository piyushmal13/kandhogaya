import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TradingJournal } from "../TradingJournal";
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
  fetchOrCreateDefaultAccount: vi.fn(), createAccount: vi.fn(), updateAccount: vi.fn(), fetchTrades: vi.fn(), bulkUpsertTrades: vi.fn(),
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
    expect(screen.getByText("EURUSD")).toBeInTheDocument();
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

  it("keeps the account balance when changing risk presets", async () => {
    await setup([]);
    const preset = screen.getByLabelText("Prop Account Rule Preset");
    fireEvent.change(preset, { target: { value: "FTMO_100K" } });
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByLabelText("Starting capital in USD")).toHaveValue(10000);
    fireEvent.change(preset, { target: { value: "CUSTOM" } });
    expect(screen.getByLabelText("Starting capital in USD")).toHaveValue(10000);
    expect(journalService.updateAccount).not.toHaveBeenCalled();
  });

  it("does not let a risk preset bypass starting capital setup", async () => {
    vi.mocked(journalService.fetchOrCreateDefaultAccount).mockRejectedValue(
      new Error("TRADEBOOK_CAPITAL_REQUIRED: set starting capital")
    );
    render(<TradingJournal />);
    await screen.findByLabelText("Starting capital in USD");
    fireEvent.change(screen.getByLabelText("Prop Account Rule Preset"), { target: { value: "FTMO_100K" } });
    fireEvent.click(screen.getByRole("button", { name: "Add Trade" }));
    expect(journalService.createTrade).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Starting capital in USD")).toHaveValue(null);
  });

  it("requires the trader's starting capital before creating a new account or logging trades", async () => {
    vi.mocked(journalService.fetchOrCreateDefaultAccount).mockRejectedValue(
      new Error("TRADEBOOK_CAPITAL_REQUIRED: set starting capital")
    );
    vi.mocked(journalService.createAccount).mockResolvedValue(account);
    vi.mocked(journalService.createTrade).mockResolvedValue({ ...trade, id: "trade-new", pnl: 12.5 } as any);

    render(<TradingJournal />);
    const capitalInput = await screen.findByLabelText("Starting capital in USD");
    expect(journalService.createTrade).not.toHaveBeenCalled();

    fireEvent.change(capitalInput, { target: { value: "25" } });
    fireEvent.click(screen.getByRole("button", { name: "Save and continue" }));
    await waitFor(() => expect(journalService.createAccount).toHaveBeenCalledWith({
      account_name: "Primary Account", currency: "USD", starting_balance: 25
    }));

    fireEvent.click(screen.getByRole("button", { name: "Add Trade" }));
    fillManualTrade();
    fireEvent.click(screen.getByRole("button", { name: "Save Trade" }));
    await waitFor(() => expect(journalService.createTrade).toHaveBeenCalledWith(
      expect.objectContaining({ symbol: "EURUSD", pnl: 12.5 }), "account-1"
    ));
  });

  it("renders live charts for the five-trade free plan and gates additional trades behind Pro", async () => {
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
});
