import React from "react";
import { MemoryRouter } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const mockFlagsState = vi.hoisted(() => ({
  research_studio: false,
  research_vela_chart: false,
}));

vi.mock("../hooks/useFlags", () => ({
  useFlags: () => ({
    flags: { ...mockFlagsState },
    loading: false,
  }),
}));

import { ResearchStudio } from "./ResearchStudio";

describe("IFX Research Studio (default-disabled & interactive terminal)", () => {
  it("renders unavailable state by default when research_studio flag is false", () => {
    mockFlagsState.research_studio = false;
    render(
      <HelmetProvider>
        <MemoryRouter>
          <ResearchStudio />
        </MemoryRouter>
      </HelmetProvider>
    );

    expect(screen.getByText("IFX Research Studio is Disabled")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Run Deterministic Backtest" })).not.toBeInTheDocument();
  });

  it("offers Vela only on opt-in and starts on Lightweight Charts", () => {
    mockFlagsState.research_studio = true;
    mockFlagsState.research_vela_chart = true;
    try {
      render(<HelmetProvider><MemoryRouter><ResearchStudio /></MemoryRouter></HelmetProvider>);
      const selector = screen.getByLabelText("Chart engine");
      expect(selector).toHaveValue("lwc");
      fireEvent.change(selector, { target: { value: "vela" } });
      expect(selector).toHaveValue("vela");
      fireEvent.click(screen.getByRole("button", { name: "Reset" }));
      expect(selector).toHaveValue("lwc");
    } finally {
      mockFlagsState.research_vela_chart = false;
    }
  });

  it("runs deterministic holdout backtest, replay controls, strategy switching, and robustness tabs when enabled", async () => {
    mockFlagsState.research_studio = true;
    render(
      <HelmetProvider>
        <MemoryRouter>
          <ResearchStudio />
        </MemoryRouter>
      </HelmetProvider>
    );

    expect(screen.queryByLabelText("Chart engine")).not.toBeInTheDocument();
    const csvInput = screen.getByLabelText("Or paste CSV rows");
    const runBtn = screen.getByRole("button", { name: "Run Deterministic Backtest" });

    // Invalid CSV shows explicit validation error
    fireEvent.change(csvInput, { target: { value: "time,open,high,low,close\n1700000000,=1+1,10,9,10" } });
    fireEvent.click(runBtn);
    expect(screen.getByRole("alert")).toHaveTextContent(/invalid open/i);

    // Load clearly-labeled synthetic fixture and run SMA Crossover with holdout
    fireEvent.click(screen.getByRole("button", { name: "Load Synthetic Demo Fixture" }));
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

    // Verify Tradebook Diff tab (read-only)
    fireEvent.click(screen.getByRole("button", { name: "Tradebook Diff" }));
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

    // Switch strategy to Visual Strategy Builder (AST) and rerun
    fireEvent.change(screen.getByLabelText("Strategy"), { target: { value: "visual_builder" } });
    expect(screen.getByLabelText(/Builder Template/i)).toBeInTheDocument();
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
