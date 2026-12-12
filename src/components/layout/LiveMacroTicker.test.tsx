import { act, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LiveMacroTicker } from "./LiveMacroTicker";

vi.mock("../../lib/supabase", () => ({ supabase: {} }));

afterEach(() => {
  localStorage.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const quote = (symbol: string, status: string, age: number, price: number) => ({
  symbol, status, price, source: "Test feed", timestamp: new Date(Date.now() - age).toISOString(),
  delay_seconds: 0, change_24h_pct: null,
});

it("renders a continuous quote group without visible provider branding or controls", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
    ok: true,
    json: async () => [quote("BTC/USD", "live", 1000, 47600)],
  }));
  const { container } = render(<LiveMacroTicker />);
  const ticker = screen.getByRole("region", { name: "IFXTrades market quotes" });
  expect(await within(ticker).findAllByText("47,600.00")).toHaveLength(2);
  expect(within(ticker).queryByRole("button")).toBeNull();
  expect(within(ticker).queryByRole("link")).toBeNull();
  expect(container.querySelector(".ifx-ticker-copy")).toHaveAttribute("aria-hidden", "true");
});

it("omits reference rates, delayed prices, and expired live quotes", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
    ok: true,
    json: async () => [
      quote("EUR/USD", "reference_rate", 1000, 1.082),
      quote("GBP/USD", "delayed", 1000, 1.29),
      quote("XAU/USD", "live", 120000, 3732),
      quote("ETH/USD", "live", 1000, 1600),
    ],
  }));
  render(<LiveMacroTicker />);
  expect(await screen.findAllByText("1,600.00")).not.toHaveLength(0);
  for (const text of ["EUR/USD", "GBP/USD", "XAU/USD", "Reference", "Delayed"]) {
    expect(screen.queryByText(text)).toBeNull();
  }
});

it("drops a cached quote when it expires during a feed interruption", async () => {
  vi.useFakeTimers();
  localStorage.setItem("ifx-market-ticker-live-v1", JSON.stringify([quote("BTC/USD", "live", 55_000, 47600)]));
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
  render(<LiveMacroTicker />);
  expect(screen.getAllByText("47,600.00")).not.toHaveLength(0);
  await act(async () => { await vi.advanceTimersByTimeAsync(5_000); });
  expect(screen.queryByText("47,600.00")).toBeNull();
  expect(screen.getByRole("status")).toHaveTextContent("Live quotes unavailable");
});
