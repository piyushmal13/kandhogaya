import { describe, expect, it } from "vitest";
import {
  MAX_SWEEP_COMBINATIONS,
  runComparisonJob,
  runParameterSensitivity,
} from "./workerClient";
import type { Candle } from "./backtest";

function makeSeries(len: number): Candle[] {
  return Array.from({ length: len }, (_, i) => {
    const c = 100 + Math.sin(i / 2) * 3;
    return {
      time: 1_700_000_000 + i * 3600,
      open: c,
      high: c + 0.5,
      low: c - 0.5,
      close: c,
      volume: 100,
    };
  });
}

describe("Lane B2 Bounded Parameter Sensitivity & Worker Client", () => {
  it("evaluates bounded parameter grid sorted by netReturnPct and enforces max cap", () => {
    const candles = makeSeries(30);
    const grid = runParameterSensitivity(candles, [1, 2], [4, 6], {
      initialCapital: 10_000,
      feeBps: 5,
      slippageBps: 2,
    });
    expect(grid).toHaveLength(4);
    expect(grid[0].netReturnPct).toBeGreaterThanOrEqual(grid[1].netReturnPct);

    const tooManyFast = [1, 2, 3, 4, 5, 6, 7];
    const tooManySlow = [10, 11, 12, 13, 14, 15];
    expect(() =>
      runParameterSensitivity(candles, tooManyFast, tooManySlow, {
        initialCapital: 10_000,
        feeBps: 5,
        slippageBps: 2,
      })
    ).toThrow(new RegExp(String(MAX_SWEEP_COMBINATIONS)));
  });

  it("runs comparison job and supports deterministic cancellation", async () => {
    const candles = makeSeries(30);
    const exec = { initialCapital: 10_000, feeBps: 5, slippageBps: 2 };

    const job = runComparisonJob(candles, 2, 5, exec);
    const rows = await job.promise;
    expect(rows).toHaveLength(5);

    const cancelledJob = runComparisonJob(candles, 2, 5, exec);
    cancelledJob.cancel();
    await expect(cancelledJob.promise).rejects.toThrow(/cancelled/i);
  });
});
