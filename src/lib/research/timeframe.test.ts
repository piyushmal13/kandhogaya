import { describe, expect, it } from "vitest";
import { aggregateCandles } from "./timeframe";
import type { Candle } from "./backtest";

const SAMPLE: Candle[] = [
  { time: 100, open: 10, high: 12, low: 9, close: 11, volume: 50 },
  { time: 200, open: 11, high: 15, low: 10, close: 14, volume: 60 },
  { time: 300, open: 14, high: 14, low: 8, close: 9, volume: 40 },
  { time: 400, open: 9, high: 13, low: 7, close: 12, volume: 30 },
  { time: 500, open: 12, high: 16, low: 11, close: 15, volume: 20 },
];

describe("aggregateCandles (multi-timeframe aggregation)", () => {
  it("aggregates OHLCV bars deterministically by factor", () => {
    const agg = aggregateCandles(SAMPLE, 4);
    expect(agg).toHaveLength(2);
    expect(agg[0]).toEqual({
      time: 100,
      open: 10,
      high: 15,
      low: 7,
      close: 12,
      volume: 180,
    });
    expect(agg[1]).toEqual({
      time: 500,
      open: 12,
      high: 16,
      low: 11,
      close: 15,
      volume: 20,
    });
  });

  it("rejects invalid aggregation factors", () => {
    expect(() => aggregateCandles(SAMPLE, 0)).toThrow(/factor/i);
  });
});
