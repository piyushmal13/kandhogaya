import { describe, expect, it } from "vitest";
import { runStrategySpecV2, type StrategySpecV2 } from "./strategySpecV2";
import type { Candle } from "./backtest";

describe("StrategySpecV2 deterministic execution & risk guards", () => {
  it("resolves simultaneous intrabar SL and TP touches conservatively (stop-loss first)", () => {
    const closes = [100, 99, 98, 97, 98, 102, 102, 102, 102];
    const candles: Candle[] = closes.map((c, idx) => ({
      time: 1_700_000_000 + idx * 3600,
      open: c,
      high: idx === 7 ? 120 : c + 0.5,
      low: idx === 7 ? 80 : c - 0.5,
      close: c,
    }));

    const result = runStrategySpecV2(candles, {
      version: "2.0.0",
      name: "SL Priority Test",
      fastMa: { kind: "sma", period: 2 },
      slowMa: { kind: "sma", period: 3 },
      stopLossPct: 2,
      takeProfitPct: 2,
      feeBps: 0,
      slippageBps: 0,
    });

    expect(result.trades.length).toBeGreaterThanOrEqual(1);
    expect(result.exitBreakdown.stop_loss).toBeGreaterThanOrEqual(1);
    expect(result.exitBreakdown.take_profit).toBe(0);
    expect(result.classification).toBe("HISTORICAL_SIMULATION");
  });

  it("blocks entries outside configured UTC session window", () => {
    // 1_700_000_000 = 2023-11-14T22:13:20Z -> all bars stay inside 22:xx UTC if 10s apart
    const closes = [100, 99, 98, 97, 98, 102, 103, 104];
    const candles: Candle[] = closes.map((c, idx) => ({
      time: 1_700_000_000 + idx * 60,
      open: c,
      high: c + 0.5,
      low: c - 0.5,
      close: c,
    }));
    const result = runStrategySpecV2(candles, {
      version: "2.0.0",
      name: "London Only",
      fastMa: { kind: "sma", period: 2 },
      slowMa: { kind: "sma", period: 3 },
      sessionFilterUtc: { startHour: 7, endHour: 12 },
    });
    expect(result.trades.length).toBe(0);
  });
});

const chronologySpec: StrategySpecV2 = {
  version: "2.0.0",
  name: "Crossover timing fixture",
  fastMa: { kind: "sma", period: 1 },
  slowMa: { kind: "sma", period: 2 },
  feeBps: 0,
  slippageBps: 0,
};

// On the second completed bar, SMA 1 is 99 and SMA 2 is 99.5.
// On the third completed bar, SMA 1 is 101 and SMA 2 is 100.
function crossoverBars(...afterSignal: Array<[open: number, high: number, low: number, close: number]>): Candle[] {
  const start = Date.parse("2026-12-22T04:00:00Z") / 1000;
  const rows = [[100, 100, 100, 100], [99, 99, 99, 99], [101, 101, 101, 101], ...afterSignal];
  return rows.map(([open, high, low, close], i) => ({ time: start + i * 3600, open, high, low, close }));
}

describe("StrategySpecV2 next-open chronology", () => {
  it("protects the entry bar and chooses the stop when both intrabar levels are touched", () => {
    const bars = crossoverBars([100, 104, 98, 100]);
    const result = runStrategySpecV2(bars, { ...chronologySpec, stopLossPct: 1.5, takeProfitPct: 2 });
    expect(result.trades).toEqual([expect.objectContaining({
      entryTime: bars[3].time,
      entryPrice: 100,
      exitTime: bars[3].time,
      exitPrice: 98.50,
      pnlUsd: -150,
      exitReason: "stop_loss",
    })]);
  });

  it("fills a gap through a prior stop at the worse open", () => {
    const bars = crossoverBars([100, 101, 99, 101], [98, 102, 97, 100]);
    const result = runStrategySpecV2(bars, { ...chronologySpec, stopLossPct: 1.5 });
    expect(result.trades).toEqual([expect.objectContaining({
      exitTime: bars[4].time, exitPrice: 98, pnlUsd: -200, exitReason: "stop_loss",
    })]);
  });

  it("executes a prior sell at the open before a later stop touch", () => {
    const bars = crossoverBars([100, 101, 99, 100], [101, 102, 97, 99]);
    // At the entry candle's close, SMA 1 falls to 100 and SMA 2 is 100.5.
    const result = runStrategySpecV2(bars, { ...chronologySpec, stopLossPct: 1.5 });
    expect(result.trades).toEqual([expect.objectContaining({
      exitTime: bars[4].time, exitPrice: 101, pnlUsd: 100, exitReason: "signal",
    })]);
  });

  it("honors a reviewed ruleset that uses a price stop without an opposite-cross exit", () => {
    const bars = crossoverBars([100, 101, 99, 100], [101, 102, 97, 99]);
    const result = runStrategySpecV2(bars, { ...chronologySpec, exitOnOppositeCross: false, stopLossPct: 1.5 });
    expect(result.trades).toEqual([expect.objectContaining({
      exitTime: bars[4].time, exitPrice: 98.5, pnlUsd: -150, exitReason: "stop_loss",
    })]);
  });

  it("fills a gap above the profit target before a later stop touch", () => {
    const bars = crossoverBars([100, 101.5, 99, 101], [103, 104, 95, 99]);
    const result = runStrategySpecV2(bars, { ...chronologySpec, stopLossPct: 1.5, takeProfitPct: 2 });
    expect(result.trades).toEqual([expect.objectContaining({
      exitTime: bars[4].time, exitPrice: 103, pnlUsd: 300, exitReason: "take_profit",
    })]);
  });

  it("raises the trailing stop only after completing the candle with the high", () => {
    const bars = crossoverBars([100, 105, 99, 104], [104, 105, 102.5, 103]);
    const config = { ...chronologySpec, trailingStopPct: 2 };
    const prefix = runStrategySpecV2(bars.slice(0, 4), config);
    expect(prefix.trades[0]).toMatchObject({ exitPrice: 104, exitReason: "final_close" });
    const result = runStrategySpecV2(bars, config);
    expect(result.trades).toEqual([expect.objectContaining({
      exitTime: bars[4].time, exitPrice: expect.closeTo(102.9, 6), pnlUsd: 290, exitReason: "trailing_stop",
    })]);
    expect(result.equityCurve[3].equity).toBe(10400);
  });

  it("tests the session at the eligible open and never buys from an already-above average", () => {
    const bars = crossoverBars([100, 101, 99, 100]);
    expect(runStrategySpecV2(bars, {
      ...chronologySpec, sessionFilterUtc: { startHour: 7, endHour: 8 },
    }).trades).toHaveLength(1);
    expect(runStrategySpecV2(bars, {
      ...chronologySpec, sessionFilterUtc: { startHour: 6, endHour: 7 },
    }).trades).toHaveLength(0);

    const rising = bars.map(({ time }, i) => ({ time, open: 99 + i, high: 99 + i, low: 99 + i, close: 99 + i }));
    expect(runStrategySpecV2(rising, chronologySpec).trades).toHaveLength(0);
    expect(() => runStrategySpecV2(rising.slice(0, 3), chronologySpec)).toThrow(/at least 4 candles/);
  });

  it("fills a daily guard at the next open", () => {
    const bars = crossoverBars([100, 101, 97, 98], [96, 101, 95, 99]);
    const result = runStrategySpecV2(bars, { ...chronologySpec, maxDailyLossPct: 1.5 });
    expect(result.trades[0]).toMatchObject({
      exitTime: bars[4].time, exitPrice: 96, pnlUsd: -400, exitReason: "daily_loss_guard",
    });
  });

  it("includes exact notional fees and forced close in the final equity and drawdown", () => {
    const bars = crossoverBars([100, 100, 100, 100]);
    const result = runStrategySpecV2(bars, { ...chronologySpec, initialCapital: 10_100, feeBps: 100 });
    expect(result.trades[0]).toMatchObject({ quantity: 100, fees: 200, pnlUsd: -200, exitReason: "final_close" });
    expect(result.finalEquity).toBe(9_900);
    expect(result.equityCurve.at(-1)?.equity).toBe(9_900);
    expect(result.maxDrawdownPct).toBe(1.98);
    expect(result.openPosition).toBe(false);
  });
});
