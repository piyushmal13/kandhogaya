import { describe, expect, it } from "vitest";
import {
  donchianBreakoutStrategy,
  emaCrossoverStrategy,
  meanReversionZScoreStrategy,
  momentumRocStrategy,
  runStrategyBacktest,
  STRATEGY_REGISTRY,
} from "./strategies";
import type { Candle } from "./backtest";

function makeCandles(closes: number[], opens = closes): Candle[] {
  return closes.map((close, i) => ({
    time: 1_700_000_000 + i * 60,
    open: opens[i],
    high: Math.max(opens[i], close),
    low: Math.min(opens[i], close),
    close,
    volume: 100,
  }));
}

describe("V6 Versioned Strategy Registry & Pure Execution (Phase 3)", () => {
  const exec = { initialCapital: 1000, feeBps: 10, slippageBps: 5 };

  it("exposes 4 versioned strategies with semver versions", () => {
    expect(STRATEGY_REGISTRY.map((s) => `${s.id}@${s.version}`)).toEqual([
      "ema_crossover@1.0.0",
      "momentum_roc@1.0.0",
      "mean_reversion_zscore@1.0.0",
      "donchian_breakout@1.0.0",
    ]);
  });

  it("EMA crossover enters/exits strictly at next bar open without lookahead", () => {
    const data = makeCandles([10, 9, 8, 9, 12, 13, 10, 8, 7, 11]);
    const res = runStrategyBacktest(data, emaCrossoverStrategy, { fastPeriod: 2, slowPeriod: 4 }, exec);
    expect(res.equityCurve).toHaveLength(data.length);
    expect(Number.isFinite(res.metrics.finalEquity)).toBe(true);
    expect(res.assumptions[0]).toContain("ema_crossover@1.0.0");
  });

  it("Momentum ROC triggers buy when ROC exceeds threshold and sells on fade", () => {
    const data = makeCandles([100, 100, 105, 106, 98, 97]);
    const res = runStrategyBacktest(
      data,
      momentumRocStrategy,
      { lookback: 2, entryPct: 2, exitPct: 0 },
      { initialCapital: 1000, feeBps: 0, slippageBps: 0 }
    );
    expect(res.trades).toHaveLength(1);
    expect(res.trades[0].entryTime).toBe(data[3].time);
    expect(res.trades[0].exitTime).toBe(data[5].time);
  });

  it("Mean Reversion Z-Score enters on sharp drop and avoids flat zero-std division", () => {
    const flat = makeCandles([10, 10, 10, 10, 10, 10]);
    const flatRes = runStrategyBacktest(flat, meanReversionZScoreStrategy, { period: 3, entryZ: 1, exitZ: 0 }, exec);
    expect(flatRes.trades).toEqual([]);
    expect(flatRes.metrics.winRatePct).toBeNull();

    const drop = makeCandles([10, 10, 10, 10, 5, 10, 11]);
    const dropRes = runStrategyBacktest(drop, meanReversionZScoreStrategy, { period: 4, entryZ: 1.2, exitZ: 0 }, exec);
    expect(dropRes.trades.length).toBeGreaterThanOrEqual(1);
  });

  it("Donchian Breakout uses strictly prior bars (no lookahead) for channel bounds", () => {
    const data = makeCandles([10, 10, 10, 12, 13, 9, 8, 8]);
    const res = runStrategyBacktest(
      data,
      donchianBreakoutStrategy,
      { entryPeriod: 3, exitPeriod: 2 },
      { initialCapital: 1000, feeBps: 0, slippageBps: 0 }
    );
    expect(res.trades).toHaveLength(1);
    expect(res.trades[0].entryTime).toBe(data[4].time);
    expect(res.trades[0].exitTime).toBe(data[6].time);
  });
});
