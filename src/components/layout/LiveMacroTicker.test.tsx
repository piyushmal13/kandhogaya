import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { getMarketPairs } = vi.hoisted(() => ({
  getMarketPairs: vi.fn()
}));

vi.mock("../../services/marketService", () => ({
  marketService: { getMarketPairs }
}));

import { LiveMacroTicker } from "./LiveMacroTicker";

afterEach(() => {
  vi.clearAllMocks();
});

describe("LiveMacroTicker", () => {
  it("shows an unavailable state instead of fabricated default prices", async () => {
    getMarketPairs.mockResolvedValue([]);

    render(<LiveMacroTicker />);

    expect(await screen.findByText("MARKET DATA UNAVAILABLE")).toBeTruthy();
    expect(screen.queryByText("LIVE")).toBeNull();
    expect(screen.queryByText("1.09753")).toBeNull();
  });

  it("shows LIVE only for a quote explicitly marked live with a price", async () => {
    getMarketPairs.mockResolvedValue([
      { symbol: "BTC/USD", rawPrice: 65000, status: "live" },
      { symbol: "EUR/USD", rawPrice: null, status: "unavailable" }
    ]);

    render(<LiveMacroTicker />);

    await waitFor(() => expect(screen.getAllByText("LIVE").length).toBeGreaterThan(0));
    expect(screen.getAllByText("UNAVAILABLE").length).toBeGreaterThan(0);
    expect(screen.queryByText("DELAYED")).toBeNull();
  });

  it("does not label a missing price as live even if the provider status says live", async () => {
    getMarketPairs.mockResolvedValue([
      { symbol: "XAU/USD", rawPrice: null, status: "live" }
    ]);

    render(<LiveMacroTicker />);

    expect(await screen.findAllByText("UNAVAILABLE")).toHaveLength(1);
    expect(screen.queryAllByText("LIVE")).toHaveLength(0);
  });
});
