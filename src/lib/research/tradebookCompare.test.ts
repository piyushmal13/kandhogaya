import { describe, expect, it } from "vitest";
import { compareTradebookWithSimulation } from "./tradebookCompare";
import { runBacktest } from "./backtest";

describe("Lane B6 Read-Only Tradebook vs Simulation Comparison", () => {
  it("computes explicit deltas with separated labels and null-safe ratios", () => {
    const candles = [10, 9, 10, 12, 11, 10, 9].map((c, i) => ({
      time: 1_700_000_000 + i * 60,
      open: c,
      high: c,
      low: c,
      close: c,
    }));
    const sim = runBacktest(candles, {
      fastPeriod: 1,
      slowPeriod: 2,
      initialCapital: 1000,
      feeBps: 0,
      slippageBps: 0,
    });

    const diff = compareTradebookWithSimulation(
      {
        closedTrades: 4,
        netReturnPct: 5,
        maxDrawdownPct: 2,
        winRatePct: 50,
        profitFactor: 1.5,
        totalFees: 12,
      },
      sim
    );

    expect(diff.actualLabel).toBe("ACTUAL_CUSTOMER_LEDGER");
    expect(diff.simulatedLabel).toBe("HISTORICAL_SIMULATION");
    expect(diff.tradeCountDelta).toBe(sim.metrics.closedTrades - 4);
    expect(diff.netReturnPctDelta).toBeCloseTo(sim.metrics.netReturnPct - 5, 8);
    expect(diff.totalFeesDelta).toBe(-12);
    expect(diff.profitFactorDelta).toBeCloseTo(-1.5, 8);

    const flatSim = runBacktest(
      [10, 10, 10, 10, 10].map((c, i) => ({
        time: 1_700_000_000 + i * 60,
        open: c,
        high: c,
        low: c,
        close: c,
      })),
      { fastPeriod: 1, slowPeriod: 2, initialCapital: 1000, feeBps: 0, slippageBps: 0 }
    );
    const flatDiff = compareTradebookWithSimulation(
      { closedTrades: 0, netReturnPct: 0, maxDrawdownPct: 0, winRatePct: null, profitFactor: null, totalFees: 0 },
      flatSim
    );
    expect(flatDiff.profitFactorDelta).toBeNull();
    expect(flatDiff.winRatePctDelta).toBeNull();
  });
});
