import React from "react";
import { MemoryRouter } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ResearchStudio } from "./ResearchStudio";
import {
  applyConversationTurn,
  createInitialConversationState,
  STUDIO_HANDOFF_KEY,
  toStudioHandoffPayload,
} from "../../shared/contracts/research/conversationState";

function buildHourlyBars(symbol: string, count = 40) {
  const baseTime = 1_730_000_000;
  const candles = [];
  for (let i = 0; i < count; i += 1) {
    const base = 1.26 + Math.sin(i * 0.45) * 0.015 + i * 0.0004;
    candles.push({
      time: baseTime + i * 3600,
      open: Number(base.toFixed(5)),
      high: Number((base + 0.004).toFixed(5)),
      low: Number((base - 0.004).toFixed(5)),
      close: Number((base + (i % 2 === 0 ? 0.002 : -0.001)).toFixed(5)),
      volume: 1000 + i * 25,
    });
  }
  return {
    success: true,
    data: { symbol, timeframe: "1h", source: "Yahoo Finance", candles },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
});

describe("ResearchStudio canonical GBPUSD hourly handoff (Wave 4.1)", () => {
  it("loads GBPUSD 1h immediately, shows Spec V2 without clarification error, runs backtest, and revises fast EMA cleanly", async () => {
    const prompt =
      "On GBPUSD hourly, go long when EMA 9 crosses above EMA 21. Use a 1.5% stop. Exit on the opposite cross.";
    const conv = applyConversationTurn(createInitialConversationState(), prompt);
    window.sessionStorage.setItem(
      STUDIO_HANDOFF_KEY,
      JSON.stringify(toStudioHandoffPayload(conv, [prompt]))
    );

    const fetchMock = vi.fn(async (url: string) =>
      Response.json(buildHourlyBars(url.includes("EURUSD") ? "EURUSD" : "GBPUSD", 80))
    );
    vi.stubGlobal("fetch", fetchMock);

    render(
      <HelmetProvider>
        <MemoryRouter>
          <ResearchStudio />
        </MemoryRouter>
      </HelmetProvider>
    );

    // Must request GBPUSD 1h as the very first fetch — NEVER EURUSD 1d!
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain("symbol=GBPUSD&tf=1h");

    expect(screen.getByLabelText("Market")).toHaveValue("GBPUSD");
    expect(screen.getByLabelText("Interval")).toHaveValue("1h");
    const readyBanner = screen.getByText(/Spec V2 Ready:/i).closest("p");
    expect(readyBanner).toHaveTextContent("EMA 9 / EMA 21 Cross");
    expect(readyBanner).toHaveTextContent("SL 1.5%");

    const runBtn = await screen.findByRole("button", { name: /Confirm & run Spec V2 backtest/i });
    await waitFor(() => expect(runBtn).not.toBeDisabled());
    fireEvent.click(runBtn);

    expect(await screen.findByText(/Exits — Signal:/i)).toBeInTheDocument();

    // Single-field revision changes ONLY fast EMA to 12 while keeping GBPUSD, 1h, EMA 21, SL 1.5%
    fireEvent.change(screen.getByLabelText("Single-field revision"), {
      target: { value: "Change only the fast EMA to 12" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply revision" }));
    const revisedBanner = screen.getByText(/Spec V2 Ready:/i).closest("p");
    expect(revisedBanner).toHaveTextContent("EMA 12 / EMA 21 Cross");
    expect(revisedBanner).toHaveTextContent("SL 1.5%");
    expect(screen.getByRole("button", { name: "Run backtest" })).toBeDisabled();
    expect(runBtn).toBeEnabled();
    expect(screen.getByLabelText("Market")).toHaveValue("GBPUSD");
    expect(screen.getByLabelText("Interval")).toHaveValue("1h");
  });
});
