import { describe, expect, it } from "vitest";
import { compareTradebookWithSimulation } from "./tradebookCompare";
import { runBacktest } from "./backtest";

describe("tradebookCompare provenance integrity", () => {
  it("defaults manual summaries to MANUAL_SUMMARY rather than ACTUAL_CUSTOMER_LEDGER", () => {
    const candles = [100, 99, 98, 99, 102, 104, 105].map((c, idx) => ({
      time: 1_700_000_000 + idx * 3600,
      open: c,
      high: c + 0.5,
      low: c - 0.5,
      close: c,
    }));
    const sim = runBacktest(candles, { fastPeriod: 2, slowPeriod: 3, initialCapital: 10000, feeBps: 0, slippageBps: 0 });
    const diffManual = compareTradebookWithSimulation(
      { closedTrades: 2, netReturnPct: 0.5, maxDrawdownPct: 1, winRatePct: 50, profitFactor: 1.2, totalFees: 0 },
      sim
    );
    expect(diffManual.actualLabel).toBe("MANUAL_SUMMARY");

    const diffLedger = compareTradebookWithSimulation(
      {
        sourceClass: "ACTUAL_CUSTOMER_LEDGER",
        closedTrades: 2,
        netReturnPct: 0.5,
        maxDrawdownPct: 1,
        winRatePct: 50,
        profitFactor: 1.2,
        totalFees: 0,
      },
      sim
    );
    expect(diffLedger.actualLabel).toBe("ACTUAL_CUSTOMER_LEDGER");
  });
});
