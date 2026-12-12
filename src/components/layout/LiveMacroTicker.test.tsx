import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LiveMacroTicker } from "./LiveMacroTicker";

afterEach(() => { vi.useRealTimers(); });

describe("LiveMacroTicker", () => {
  it("keeps provider attribution and uses actual USD pairs", () => {
    const { container, unmount } = render(<LiveMacroTicker />);
    const script = container.querySelector("script")!;
    const settings = JSON.parse(script.textContent!);
    expect(settings.symbols).toContainEqual({ proName: "FX_IDC:EURUSD", title: "EUR/USD" });
    expect(settings.symbols).toContainEqual({ proName: "BITSTAMP:BTCUSD", title: "BTC/USD" });
    expect(screen.getByRole("link", { name: "Track all markets on TradingView" })).toHaveAttribute("href", "https://www.tradingview.com/markets/currencies/");
    expect(screen.getByRole("status")).toHaveTextContent("Loading market quotes");
    unmount();
    expect(container.querySelector("script")).toBeNull();
  });

  it("shows an honest failure and lets the visitor retry a blocked script", () => {
    const { container } = render(<LiveMacroTicker />);
    fireEvent.error(container.querySelector("script")!);
    expect(screen.getByRole("status")).toHaveTextContent("Market quotes unavailable");
    expect(screen.queryByText("2664.5")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(screen.getByRole("status")).toHaveTextContent("Loading market quotes");
    expect(container.querySelectorAll("script")).toHaveLength(1);
  });

  it("times out a stalled widget without inventing prices", () => {
    vi.useFakeTimers();
    render(<LiveMacroTicker />);
    act(() => { vi.advanceTimersByTime(15000); });
    expect(screen.getByRole("status")).toHaveTextContent("Market quotes unavailable");
  });
});
