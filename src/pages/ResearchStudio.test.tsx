import React from "react";
import { MemoryRouter } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const mockFlagsState = vi.hoisted(() => ({
  research_studio: false,
}));

vi.mock("../hooks/useFlags", () => ({
  useFlags: () => ({
    flags: { research_studio: mockFlagsState.research_studio },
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

  it("runs deterministic holdout backtest, replay controls, strategy switching, and robustness tabs when enabled", () => {
    mockFlagsState.research_studio = true;
    render(
      <HelmetProvider>
        <MemoryRouter>
          <ResearchStudio />
        </MemoryRouter>
      </HelmetProvider>
    );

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

    // Verify chronological replay cursor hides future bars
    fireEvent.click(screen.getByRole("button", { name: "Replay step back" }));
    expect(screen.getByText("59/60")).toBeInTheDocument();

    // Verify Compare (5) tab renders all 5 deterministic strategies
    fireEvent.click(screen.getByRole("button", { name: "Compare (5)" }));
    expect(screen.getByText("EMA Crossover")).toBeInTheDocument();
    expect(screen.getByText("Profit Factor")).toBeInTheDocument();

    // Verify oscillator pane switch (RSI -> ATR)
    fireEvent.change(screen.getByLabelText("Oscillator pane"), { target: { value: "atr" } });
    expect(screen.getByText("ATR (14) · Wilder")).toBeInTheDocument();

    // Verify Robustness & Assumptions tabs
    fireEvent.click(screen.getByRole("button", { name: "Robustness" }));
    expect(screen.getByText("Monte Carlo Bootstrap (Seed 42)")).toBeInTheDocument();
    expect(screen.getByText("Walk-Forward Validation")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Assumptions" }));
    expect(screen.getByText("Transparent Simulation Assumptions")).toBeInTheDocument();

    // Switch strategy to Donchian Breakout and rerun
    fireEvent.change(screen.getByLabelText("Strategy"), { target: { value: "donchian_breakout" } });
    fireEvent.click(runBtn);
    expect(screen.getByText("In-Sample Segment")).toBeInTheDocument();

    // Reset clears results
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.queryByText("In-Sample Segment")).not.toBeInTheDocument();
  });
});
