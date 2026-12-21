import { describe, expect, it } from "vitest";
import {
  computeATR,
  computeBollinger,
  computeEMA,
  computeRSI,
  computeSMA,
  computeVWAP,
  INDICATOR_REGISTRY,
} from "./indicators";
import type { Candle } from "./backtest";

function makeBars(closes: number[], volume = 10): Candle[] {
  return closes.map((close, i) => ({
    time: 1_700_000_000 + i * 60,
    open: close,
    high: close + 1,
    low: close - 1,
    close,
    volume,
  }));
}

describe("V6 Versioned Indicator Library (Phase 4)", () => {
  it("documents metadata and provenance for all 6 indicators", () => {
    expect(INDICATOR_REGISTRY.map((i) => `${i.id}@${i.version}`)).toEqual([
      "sma@1.0.0",
      "ema@1.0.0",
      "rsi@1.0.0",
      "bollinger@1.0.0",
      "atr@1.0.0",
      "vwap@1.0.0",
    ]);
  });

  it("computes exact SMA and EMA values with null warmup", () => {
    const bars = makeBars([10, 20, 30, 40]);
    expect(computeSMA(bars, 2)).toEqual([null, 15, 25, 35]);
    const ema = computeEMA(bars, 2);
    expect(ema[0]).toBeNull();
    expect(ema[1]).toBeCloseTo(15, 8);
    expect(ema[2]).toBeCloseTo(25, 8); // k=2/3: 30*(2/3)+15*(1/3)=25
    expect(ema[3]).toBeCloseTo(35, 8); // 40*(2/3)+25*(1/3)=35
  });

  it("computes Wilder RSI boundaries cleanly (100 pure gain, 50 flat)", () => {
    expect(computeRSI(makeBars([10, 11, 12, 13]), 2)[2]).toBe(100);
    expect(computeRSI(makeBars([10, 10, 10, 10]), 2)[2]).toBe(50);
    const mixed = computeRSI(makeBars([10, 12, 11, 13, 12]), 2);
    expect(mixed[0]).toBeNull();
    expect(mixed[1]).toBeNull();
    expect(mixed[2] as number).toBeGreaterThan(50);
    expect(mixed[2] as number).toBeLessThan(100);
  });

  it("computes Bollinger bands and Wilder ATR accurately", () => {
    const bb = computeBollinger(makeBars([10, 10, 10]), 3, 2);
    expect(bb[0]).toBeNull();
    expect(bb[2]).toEqual({ middle: 10, upper: 10, lower: 10 });

    const atr = computeATR(makeBars([10, 10, 10]), 2);
    expect(atr[0]).toBeNull();
    expect(atr[1]).toBe(2); // high=11, low=9 -> TR=2
    expect(atr[2]).toBe(2);
  });

  it("returns null for VWAP when volume is zero (never divides by zero)", () => {
    expect(computeVWAP(makeBars([10, 20, 30], 0))).toEqual([null, null, null]);
    const vwap = computeVWAP(makeBars([10, 20], 10));
    expect(vwap[0]).toBeCloseTo(10, 8);
    expect(vwap[1]).toBeCloseTo(15, 8);
  });
});
