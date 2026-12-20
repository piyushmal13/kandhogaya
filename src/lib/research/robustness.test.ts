import { describe, expect, it } from "vitest";
import { runMonteCarloBootstrap, runWalkForwardValidation } from "./robustness";
import type { Candle } from "./backtest";

function makeSeries(length: number): Candle[] {
  return Array.from({ length }, (_, i) => {
    const c = 100 + Math.sin(i / 2) * 5;
    return { time: 1_700_000_000 + i * 60, open: c, high: c + 1, low: c - 1, close: c, volume: 10 };
  });
}

describe("V6 Robustness Engineering (walk-forward & seeded Monte Carlo)", () => {
  it("runs chronological non-overlapping walk-forward windows with warnings on low trades", () => {
    const candles = makeSeries(40);
    const result = runWalkForwardValidation(
      candles,
      { fastPeriod: 2, slowPeriod: 4, initialCapital: 1000, feeBps: 5, slippageBps: 2 },
      20,
      10,
      0.6
    );

    expect(result.windows.length).toBe(3);
    expect(result.meanOutOfSampleReturnPct).not.toBeNull();
    expect(result.windows[0].trainStartTime).toBe(candles[0].time);
    expect(result.windows[0].testStartTime).toBe(candles[12].time);
    expect(result.overfittingWarnings.length).toBeGreaterThan(0);
  });

  it("produces reproducible Monte Carlo bootstrap percentiles for identical seeds", () => {
    const returns = [4.1, -1.7, 2.3, -3.2, 5.5, -0.9, 1.8, -2.4, 3.7, -1.1, 6.2, -2.8];
    const trades = returns.map((returnPct) => ({ returnPct }));

    const run1 = runMonteCarloBootstrap(trades, 200, 12345);
    const run2 = runMonteCarloBootstrap(trades, 200, 12345);
    const run3 = runMonteCarloBootstrap(trades, 200, 99999);

    expect(run1).toEqual(run2);
    expect(run1.percentiles).not.toEqual(run3.percentiles);
    expect(run1.warnings.some((w) => w.includes("< 20"))).toBe(true);
  });

  it("returns null percentiles and warning when zero closed trades are provided", () => {
    const empty = runMonteCarloBootstrap([], 100, 42);
    expect(empty.percentiles).toEqual({
      p5: null,
      p25: null,
      p50: null,
      p75: null,
      p95: null,
    });
    expect(empty.warnings[0]).toMatch(/no closed trades/i);
  });
});
