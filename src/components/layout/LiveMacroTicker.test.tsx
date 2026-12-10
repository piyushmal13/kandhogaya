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

    expect(await screen.findByText("Market data temporarily unavailable. No fallback prices are being shown.")).toBeTruthy();
    expect(screen.queryByText("XAU/USD")).toBeNull();
    expect(screen.queryByText("Live Wire")).toBeNull();
    expect(screen.queryByText("Desk Tape")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByText("MARKET DATA UNAVAILABLE")).toBeNull();
    expect(container.querySelector(".animate-ticker-roam")).not.toBeNull();
  });

  it("shows provider status and source freshness for returned quotes", async () => {
    getMarketPairs.mockResolvedValue([
      { symbol: "BTC/USD", rawPrice: 65000, status: "live", change: "+1.20%", up: true, source: "Coinbase spot", timestamp: "2026-12-10T00:00:00.000Z" },
      { symbol: "EUR/USD", rawPrice: 1.0957, status: "reference_rate", change: " - ", up: undefined, source: "ECB reference rate", timestamp: "2026-12-09T00:00:00.000Z" },
      { symbol: "XAU/USD", rawPrice: null, status: "unavailable", change: " - ", up: undefined, source: "provider", timestamp: null },
    ]);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));

    render(<LiveMacroTicker />);

    expect((await screen.findAllByText("BTC/USD")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("EUR/USD").length).toBeGreaterThan(0);
    expect((await screen.findAllByText("REF")).length).toBeGreaterThan(0);
    expect((await screen.findAllByText("LIVE")).length).toBeGreaterThan(0);
    expect(screen.queryByText("UNAVAILABLE")).toBeNull();
    expect(screen.queryByText("XAU/USD")).toBeNull();
  });

  it("shows an unavailable state instead of stale hardcoded reference quotes", async () => {
    getMarketPairs.mockResolvedValue([
      { symbol: "XAU/USD", rawPrice: null, status: "live", change: " - ", up: undefined },
    ]);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));

    render(<LiveMacroTicker />);

    expect(await screen.findByText("Market data temporarily unavailable. No fallback prices are being shown.")).toBeTruthy();
    expect(screen.queryByText("XAU/USD")).toBeNull();
  });
});
