import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { getMarketPairs } = vi.hoisted(() => ({
  getMarketPairs: vi.fn()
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
  it("shows an unavailable state instead of fabricated default prices", async () => {
    getMarketPairs.mockResolvedValue([]);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));

    render(<LiveMacroTicker />);

    expect(await screen.findByText("MARKET DATA UNAVAILABLE")).toBeTruthy();
    expect(screen.queryByText("1.09753")).toBeNull();
  });

  it("displays valid quotes cleanly without REF RATE or LIVE status badge clutter", async () => {
    getMarketPairs.mockResolvedValue([
      { symbol: "BTC/USD", rawPrice: 65000, status: "live", change: "+1.20%", up: true },
      { symbol: "EUR/USD", rawPrice: 1.0957, status: "reference_rate", change: " - ", up: undefined },
      { symbol: "XAU/USD", rawPrice: null, status: "unavailable", change: " - ", up: undefined },
    ]);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));

    render(<LiveMacroTicker />);

    await waitFor(() => expect(screen.getAllByText("BTC/USD").length).toBeGreaterThan(0));
    expect(screen.getAllByText("EUR/USD").length).toBeGreaterThan(0);
    expect(screen.queryByText("REF RATE")).toBeNull();
    expect(screen.queryByText("LIVE")).toBeNull();
    expect(screen.queryByText("UNAVAILABLE")).toBeNull();
    expect(screen.queryByText("XAU/USD")).toBeNull();
  });

  it("falls back to unavailable when all quotes have null prices", async () => {
    getMarketPairs.mockResolvedValue([
      { symbol: "XAU/USD", rawPrice: null, status: "live", change: " - ", up: undefined }
    ]);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));

    render(<LiveMacroTicker />);

    expect(await screen.findByText("MARKET DATA UNAVAILABLE")).toBeTruthy();
    expect(screen.queryByText("XAU/USD")).toBeNull();
  });
});
