import React from "react";
import { MemoryRouter } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

import { ResearchStudio } from "./ResearchStudio";
import {
  applyConversationTurn,
  createInitialConversationState,
  STUDIO_HANDOFF_KEY,
  toStudioHandoffPayload,
} from "../../shared/contracts/research/conversationState";

beforeEach(()=>{vi.stubGlobal("fetch",vi.fn(()=>new Promise(()=>{})))});
afterEach(() => {
  vi.unstubAllGlobals();
  window.sessionStorage.removeItem(STUDIO_HANDOFF_KEY);
});

function marketResponse(symbol: string, timeframe: string) {
  const candles = Array.from({ length: 60 }, (_, i) => {
    const close = 10 + Math.sin(i / 4);
    return { time: 1700000000 + i * 3600, open: 10, high: 12, low: 8, close };
  });
  return Response.json({ success: true, data: { symbol, timeframe, source: "Yahoo Finance", candles } });
}

function setHandoff(instrument: string) {
  const prompt = `On ${instrument} hourly, go long when EMA 9 crosses above EMA 21. Use a 1.5% stop. Exit on the opposite cross.`;
  const state = applyConversationTurn(createInitialConversationState(), prompt);
  localStorage.removeItem("ifx_research_studio_prefs_v1");
  sessionStorage.setItem(STUDIO_HANDOFF_KEY, JSON.stringify(toStudioHandoffPayload({ ...state, instrument }, [prompt])));
}

function renderStudio() {
  return render(<HelmetProvider><MemoryRouter><ResearchStudio /></MemoryRouter></HelmetProvider>);
}
describe("Browser-only Studio", () => {
  it("links back to Algorithms and starts with no account orders", () => {
    render(<HelmetProvider><MemoryRouter><ResearchStudio /></MemoryRouter></HelmetProvider>);
    expect(screen.getByRole("link", { name: "Algorithms" })).toHaveAttribute("href", "/algorithms");
    expect(screen.getByLabelText("Fullscreen chart")).toBeDisabled();
    expect(screen.getByText(/Loading verified historical closed candles/i)).toBeInTheDocument();
    expect(screen.getByText(/Historical Simulation Only/i)).toBeInTheDocument();
  });
  it("offers Vela only on opt-in and starts on Lightweight Charts", () => {

      render(<HelmetProvider><MemoryRouter><ResearchStudio /></MemoryRouter></HelmetProvider>);
      const selector = screen.getByLabelText("Chart engine");
      expect(selector).toHaveValue("lwc");
      fireEvent.change(selector, { target: { value: "vela" } });
      expect(selector).toHaveValue("vela");
      fireEvent.click(screen.getByRole("button", { name: "Reset" }));
      expect(selector).toHaveValue("lwc");
  });

  it("runs market history with a blank CSV and ignores edits until CSV import", async () => {
    vi.mocked(fetch).mockResolvedValue(marketResponse("EURUSD", "1d"));
    renderStudio();

    await screen.findByText(/EURUSD · 1d · Yahoo Finance · 60 closed candles/);
    const csv = screen.getByLabelText(/Historical CSV/);
    expect(csv).toHaveValue("");
    const run = screen.getByRole("button", { name: "Run backtest" });
    expect(run).toBeEnabled();

    fireEvent.change(csv, { target: { value: "an unimported draft" } });
    fireEvent.click(run);
    expect(screen.getByText("Held-Out Segment")).toBeInTheDocument();
    expect(screen.getByText("60/60")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("ignores obsolete requests and blocks simulation when the selected feed returns HTML", async () => {
    let resolveInitial!: (response: Response) => void;
    const firstHistory = new Promise<Response>((resolve) => { resolveInitial = resolve; });
    const fetchMock = vi.mocked(fetch)
      .mockReturnValueOnce(firstHistory)
      .mockResolvedValueOnce(marketResponse("GBPUSD", "1d"))
      .mockResolvedValueOnce(new Response("<html>app shell</html>", { headers: { "content-type": "text/html" } }));
    renderStudio();

    fireEvent.change(screen.getByLabelText("Market"), { target: { value: "GBPUSD" } });
    await screen.findByText(/GBPUSD · 1d · Yahoo Finance/);
    expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true);
    await act(async () => resolveInitial(marketResponse("EURUSD", "1d")));
    expect(screen.queryByText(/EURUSD · 1d · Yahoo Finance/)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Interval"), { target: { value: "15m" } });
    await screen.findByText("The history service returned an unexpected response. Retry.");
    expect(screen.getByRole("button", { name: "Run backtest" })).toBeDisabled();
    expect(screen.queryByText(/GBPUSD · 1d · Yahoo Finance/)).not.toBeInTheDocument();
  });

  it("does not request a default market for an unsupported strategy handoff", () => {
    setHandoff("XAUUSD");
    renderStudio();

    expect(fetch).not.toHaveBeenCalled();
    expect(screen.getByText(/History for the requested market or interval is unavailable/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Load synthetic sample" }));
    expect(screen.getByRole("button", { name: "Confirm & run Spec V2 backtest" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Run backtest" })).toBeDisabled();
  });

  it("uses the reviewed strategy with matching market bars and cannot rerun it on the sample", async () => {
    setHandoff("GBPUSD");
    vi.mocked(fetch).mockResolvedValue(marketResponse("GBPUSD", "1h"));
    renderStudio();

    await screen.findByText(/^GBPUSD · 1h · Yahoo Finance/);
    expect(fetch).toHaveBeenCalledWith("/api/intelligence/candles?symbol=GBPUSD&tf=1h&limit=240", expect.anything());
    expect(screen.getByRole("button", { name: "Run backtest" })).toBeDisabled();
    const confirm = screen.getByRole("button", { name: "Confirm & run Spec V2 backtest" });
    expect(confirm).toBeEnabled();
    fireEvent.change(screen.getByLabelText("Holdout %"), { target: { value: "50" } });
    fireEvent.click(confirm);
    expect(screen.getByText(/Held-out simulation/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Load synthetic sample" }));
    expect(confirm).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Run backtest" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/Load market history that matches the strategy/);
    expect(screen.queryByText(/Held-out simulation/)).not.toBeInTheDocument();
  });

  it("runs deterministic holdout backtest, replay controls, strategy switching, and robustness tabs when enabled", async () => {

    render(
      <HelmetProvider>
        <MemoryRouter>
          <ResearchStudio />
        </MemoryRouter>
      </HelmetProvider>
    );

    expect(screen.getByLabelText("Chart engine")).toHaveValue("lwc");
    const csvInput = screen.getByLabelText("Historical CSV · time, open, high, low, close, volume");
    const runBtn = screen.getByRole("button", { name: "Run backtest" });

    // Invalid CSV shows explicit validation error
    fireEvent.change(csvInput, { target: { value: "time,open,high,low,close\n1700000000,=1+1,10,9,10" } });
    fireEvent.click(screen.getByRole("button", { name: "Use pasted CSV" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/invalid open/i);

    // Load clearly-labeled synthetic fixture and run SMA Crossover with holdout
    fireEvent.click(screen.getByRole("button", { name: "Load synthetic sample" }));
    expect(screen.getByText(/Synthetic Test Fixture/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Fast SMA"), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText("Slow SMA"), { target: { value: "5" } });
    fireEvent.change(screen.getByLabelText("Holdout %"), { target: { value: "40" } });
    fireEvent.click(runBtn);

    expect(screen.getByText("In-Sample Segment")).toBeInTheDocument();
    expect(screen.getByText("Held-Out Segment")).toBeInTheDocument();
    expect(screen.getByText("Bar Replay")).toBeInTheDocument();

    // Verify localStorage preferences saved
    expect(window.localStorage.getItem("ifx_research_studio_prefs_v1")).toContain("sma_crossover");

    // Verify chronological replay cursor hides future bars and locks full-history metrics (zero lookahead)
    fireEvent.click(screen.getByRole("button", { name: "Replay step back" }));
    expect(screen.getByText("59/60")).toBeInTheDocument();
    expect(screen.getByText(/Replay Mode Active \(59\/60 bars\)/i)).toBeInTheDocument();
    expect(screen.queryByText("In-Sample Segment")).not.toBeInTheDocument();

    // Restore full bars to unlock full-history tabs
    fireEvent.click(screen.getByRole("button", { name: "Show all bars" }));
    expect(screen.getByText("60/60")).toBeInTheDocument();
    expect(screen.getByText("In-Sample Segment")).toBeInTheDocument();

    // Verify Compare (5) tab renders all 5 deterministic strategies via Worker/async job
    const compareTab = await screen.findByRole("button", { name: "Compare (5)" });
    fireEvent.click(compareTab);
    expect(screen.getByText("EMA Crossover")).toBeInTheDocument();
    expect(screen.getByText("Profit Factor")).toBeInTheDocument();

    // Verify Sensitivity 2D heatmap tab
    fireEvent.click(screen.getByRole("button", { name: /Sensitivity \(/ }));
    expect(screen.getByText("Bounded Parameter Sensitivity Heatmap (SMA Fast × Slow)")).toBeInTheDocument();

    // Verify Workspace layout presets (Multi-TF Sync & Dual Split) and Fullscreen toggle
    fireEvent.change(screen.getByLabelText("Workspace layout"), { target: { value: "multi_tf" } });
    expect(screen.getByText("Primary (1x)")).toBeInTheDocument();
    expect(screen.getByText("Higher Timeframe (4x Aggregated)")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Workspace layout"), { target: { value: "dual_equity" } });
    expect(screen.getByText("Synchronized Equity Curve")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Fullscreen chart" }));
    expect(screen.getByText("IFX Research Terminal · Fullscreen Workspace")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close Fullscreen" }));
    expect(screen.queryByText("IFX Research Terminal · Fullscreen Workspace")).not.toBeInTheDocument();

    // Verify Manual comparison tab (read-only)
    fireEvent.click(screen.getByRole("button", { name: "Manual comparison" }));
    expect(screen.getByText("Actual Tradebook Summary (Read-Only Input)")).toBeInTheDocument();
    expect(screen.getByText("Actual vs Simulation Delta")).toBeInTheDocument();
    expect(screen.getByLabelText("Actual Trades")).toHaveValue(null);
    expect(screen.queryByText("Trades Delta")).not.toBeInTheDocument();
    for (const label of ["Actual Trades", "Actual Return %", "Actual Max DD %", "Actual Win Rate %", "Actual Total Fees"]) {
      fireEvent.change(screen.getByLabelText(label), { target: { value: "0" } });
    }
    expect(screen.getByText("Trades Delta")).toBeInTheDocument();

    // Verify oscillator pane switch (RSI -> ATR)
    fireEvent.change(screen.getByLabelText("Oscillator pane"), { target: { value: "atr" } });
    expect(screen.getByText("ATR (14) · Wilder")).toBeInTheDocument();

    // Verify Robustness & Assumptions tabs
    fireEvent.click(screen.getByRole("button", { name: "Robustness" }));
    expect(screen.getByText("Monte Carlo Bootstrap (Seed 42)")).toBeInTheDocument();
    expect(screen.getByText("Walk-Forward Validation")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Assumptions" }));
    expect(screen.getByText("Transparent Simulation Assumptions")).toBeInTheDocument();

    // Switch strategy to Visual Strategy Builder and rerun
    fireEvent.change(screen.getByLabelText("Strategy"), { target: { value: "visual_builder" } });
    expect(screen.getByLabelText(/Strategy template/i)).toBeInTheDocument();
    fireEvent.click(runBtn);
    expect(screen.getByText("In-Sample Segment")).toBeInTheDocument();

    // Verify Isolated Paper Desk tab (Market, Limit, SL/TP, Cancel)
    fireEvent.click(screen.getByRole("button", { name: "Paper Desk (0)" }));
    expect(screen.getByText(/Classification: PAPER_TRADING/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Paper order type"), { target: { value: "LIMIT" } });
    fireEvent.change(screen.getByLabelText("Paper limit price"), { target: { value: "99.5" } });
    fireEvent.click(screen.getByRole("button", { name: "Place Limit BUY" }));
    expect(screen.getByText(/Pending Limit Orders \(1\)/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByText(/Pending Limit Orders/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Paper order type"), { target: { value: "MARKET" } });
    fireEvent.click(screen.getByRole("button", { name: "Paper BUY" }));
    expect(screen.getByRole("button", { name: "Paper Desk (1)" })).toBeInTheDocument();

    // Switch strategy to Donchian Breakout and rerun
    fireEvent.change(screen.getByLabelText("Strategy"), { target: { value: "donchian_breakout" } });
    fireEvent.click(runBtn);
    expect(screen.getByText("In-Sample Segment")).toBeInTheDocument();

    expect(screen.getByRole("button", { name: "Paper Desk (0)" })).toBeInTheDocument();

    // Reset clears stored preferences and results
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(window.localStorage.getItem("ifx_research_studio_prefs_v1")).toBeNull();
    expect(screen.queryByText("In-Sample Segment")).not.toBeInTheDocument();

    // Reset clears results
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.queryByText("In-Sample Segment")).not.toBeInTheDocument();
  });
});
