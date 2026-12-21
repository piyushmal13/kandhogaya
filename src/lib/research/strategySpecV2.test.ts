import { describe, expect, it } from "vitest";
import { runStrategySpecV2 } from "./strategySpecV2";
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
