import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { getMarketPairs } = vi.hoisted(() => ({
  getMarketPairs: vi.fn(),
}));

vi.mock("../../services/marketService", () => ({
  marketService: { getMarketPairs },
  normalizeMarketQuote: vi.fn(() => null),
}));

import { LiveMacroTicker } from "./LiveMacroTicker";

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("LiveMacroTicker", () => {
  it("displays continuous marquee quotes without Live Wire badge or pause controls", async () => {
    getMarketPairs.mockResolvedValue([]);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));

    const { container } = render(<LiveMacroTicker />);

    expect((await screen.findAllByText("XAU/USD")).length).toBeGreaterThan(0);
    expect(screen.queryByText("Live Wire")).toBeNull();
    expect(screen.queryByText("Desk Tape")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByText("MARKET DATA UNAVAILABLE")).toBeNull();
    expect(container.querySelector(".animate-ticker-roam")).not.toBeNull();
  });

  it("displays valid quotes cleanly without REF RATE or LIVE status badge clutter", async () => {
    getMarketPairs.mockResolvedValue([
      { symbol: "BTC/USD", rawPrice: 65000, status: "live", change: "+1.20%", up: true },
      { symbol: "EUR/USD", rawPrice: 1.0957, status: "reference_rate", change: " - ", up: undefined },
      { symbol: "XAU/USD", rawPrice: null, status: "unavailable", change: " - ", up: undefined },
    ]);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));

    render(<LiveMacroTicker />);

    expect((await screen.findAllByText("BTC/USD")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("EUR/USD").length).toBeGreaterThan(0);
    expect(screen.queryByText("REF RATE")).toBeNull();
    expect(screen.queryByText("LIVE")).toBeNull();
    expect(screen.queryByText("UNAVAILABLE")).toBeNull();
    expect(screen.queryByText("XAU/USD")).toBeNull();
  });

  it("falls back to reference quotes when all live quotes have null prices", async () => {
    getMarketPairs.mockResolvedValue([
      { symbol: "XAU/USD", rawPrice: null, status: "live", change: " - ", up: undefined },
    ]);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));

    render(<LiveMacroTicker />);

    expect((await screen.findAllByText("XAU/USD")).length).toBeGreaterThan(0);
    expect(screen.queryByText("MARKET DATA UNAVAILABLE")).toBeNull();
  });
});
