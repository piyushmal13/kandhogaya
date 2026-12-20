import { describe, expect, it } from "vitest";
import { compareAllStrategies, computeExtendedMetrics } from "./metrics";
import type { Candle } from "./backtest";

function makeSeries(len: number): Candle[] {
  return Array.from({ length: len }, (_, i) => {
    const close = 100 + Math.sin(i / 3) * 4;
    return {
      time: 1_700_000_000 + i * 3600,
      open: close,
      high: close + 0.8,
      low: close - 0.8,
      close,
      volume: 100,
    };
  });
}

describe("Extended Research Metrics & 5-Strategy Comparison", () => {
  it("returns null for undefined ratios (empty trades or zero loss)", () => {
    const empty = computeExtendedMetrics([]);
    expect(empty.profitFactor).toBeNull();
    expect(empty.expectancy).toBeNull();
    expect(empty.payoffRatio).toBeNull();

    const winsOnly = computeExtendedMetrics([{ pnl: 50 }, { pnl: 30 }]);
    expect(winsOnly.grossProfit).toBe(80);
    expect(winsOnly.grossLoss).toBe(0);
    expect(winsOnly.profitFactor).toBeNull();
    expect(winsOnly.payoffRatio).toBeNull();
    expect(winsOnly.expectancy).toBe(40);
    expect(winsOnly.maxConsecutiveWins).toBe(2);
  });

  it("computes profitFactor, expectancy, payoffRatio, and streaks accurately", () => {
    const m = computeExtendedMetrics([
      { pnl: 100 },
      { pnl: 50 },
      { pnl: -50 },
      { pnl: -25 },
      { pnl: 25 },
    ]);
    expect(m.grossProfit).toBe(175);
    expect(m.grossLoss).toBe(75);
    expect(m.profitFactor).toBeCloseTo(175 / 75, 8);
    expect(m.expectancy).toBeCloseTo(20, 8);
    expect(m.avgWin).toBeCloseTo(175 / 3, 8);
    expect(m.avgLoss).toBeCloseTo(37.5, 8);
    expect(m.maxConsecutiveWins).toBe(2);
    expect(m.maxConsecutiveLosses).toBe(2);
  });

  it("compares all 5 strategies deterministically on the identical dataset", () => {
    const rows = compareAllStrategies(makeSeries(40), 2, 5, {
      initialCapital: 10_000,
      feeBps: 5,
      slippageBps: 2,
    });
    expect(rows).toHaveLength(5);
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i - 1].result.metrics.netReturnPct).toBeGreaterThanOrEqual(
        rows[i].result.metrics.netReturnPct
      );
    }
  });
});
