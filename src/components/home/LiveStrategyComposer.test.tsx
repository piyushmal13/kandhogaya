import React from "react";
import { MemoryRouter } from "react-router-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LiveStrategyComposer, STUDIO_HANDOFF_KEY } from "./LiveStrategyComposer";

afterEach(() => {
  window.sessionStorage.clear();
});

describe("LiveStrategyComposer Wave 4 acceptance flow", () => {
  it("parses free-text rule, preserves confirmed fields across single-field edits, supports undo, and hands off via sessionStorage", () => {
    render(
      <MemoryRouter>
        <LiveStrategyComposer />
      </MemoryRouter>
    );

    const input = screen.getByLabelText(/Describe your rule/i);
    const parseBtn = screen.getByRole("button", { name: "Parse Rule" });

    fireEvent.change(input, {
      target: { value: "On EURUSD hourly, go long when 9 EMA crosses above 21 EMA. Use a 1.5% stop." },
    });
    fireEvent.click(parseBtn);
    expect(screen.getByText("EURUSD")).toBeInTheDocument();
    expect(screen.getByText("1.5% price stop")).toBeInTheDocument();

    fireEvent.change(input, {
      target: { value: "Use the London session and stop loss 1%." },
    });
    fireEvent.click(parseBtn);
    expect(screen.getByText("EURUSD")).toBeInTheDocument();
    expect(screen.getByText("LONDON")).toBeInTheDocument();
    expect(screen.getByText("1% price stop")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Undo/i }));
    expect(screen.getByText("1.5% price stop")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Open in Algo Studio/i }));
    const saved = window.sessionStorage.getItem(STUDIO_HANDOFF_KEY);
    expect(saved).toContain("EURUSD");
    expect(saved).toContain('"stopLossPct":1.5');
    expect(saved).toContain('"fastMa":{"kind":"ema","period":9}');
    expect(saved).toContain('"slowMa":{"kind":"ema","period":21}');
  });
});
