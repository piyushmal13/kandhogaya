import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LiveMacroTicker } from "./LiveMacroTicker";

vi.mock("../../lib/supabase", () => ({ supabase: {} }));

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

const quote = (symbol: string, status: string, age: number, price: number) => ({
  symbol, status, price, source: "Test feed", timestamp: new Date(Date.now() - age).toISOString(),
  delay_seconds: 0, change_24h_pct: null,
});

it("shows native market cards before the first network response", () => {
  vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
  const { container } = render(<LiveMacroTicker />);
  expect(screen.getByRole("region", { name: "IFXTrades market quotes" })).toBeVisible();
  expect(screen.getByText("EUR/USD")).toBeVisible();
  expect(container.querySelector("script,iframe")).toBeNull();
});

it("keeps a cached daily rate visible when the network fails", async () => {
  localStorage.setItem("ifx-market-ticker-v1", JSON.stringify([quote("EUR/USD", "reference_rate", 86400000, 1.082)]));
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
  render(<LiveMacroTicker />);
  expect(screen.getByText("1.08200")).toBeVisible();
  expect(screen.getByText("Reference")).toBeVisible();
  await screen.findAllByText("Unavailable");
});

it("uses provider timestamps to distinguish fresh and aged quotes", async () => {
  const data = [
    quote("BTC/USD", "live", 1000, 47600),
    quote("XAU/USD", "live", 180000, 3732),
    quote("GBP/USD", "live", 10 * 86400000, 1.29),
  ];
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => data }));
  render(<LiveMacroTicker />);
  expect(await screen.findByText("47,600.00")).toBeVisible();
  expect(screen.getByText("Live")).toBeVisible();
  expect(screen.getByText("Last quote")).toBeVisible();
  expect(screen.queryByText("1.29000")).toBeNull();
});
