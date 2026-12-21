import { describe, expect, it } from "vitest";
import {
  evaluateVisualStrategy,
  STRATEGY_BUILDER_TEMPLATES,
  validateVisualStrategySpec,
} from "./strategyBuilder";
import type { Candle } from "./backtest";

function makeWaveCandles(n = 45): Candle[] {
  const out: Candle[] = [];
  let prev = 100;
  for (let i = 0; i < n; i++) {
    const close = Number((100 + Math.sin(i / 3.5) * 6).toFixed(4));
    out.push({
      time: 1_767_225_600 + i * 3600,
      open: prev,
      high: Math.max(prev, close) + 0.5,
      low: Math.min(prev, close) - 0.5,
      close,
      volume: 100,
    });
    prev = close;
  }
  return out;
}

describe("Declarative Visual Strategy Builder (B6)", () => {
  it("evaluates built-in AST templates deterministically without eval", () => {
    const candles = makeWaveCandles();
    const res = evaluateVisualStrategy(candles, STRATEGY_BUILDER_TEMPLATES[0], {
      initialCapital: 10_000,
      feeBps: 5,
      slippageBps: 2,
    });
    expect(res.equityCurve).toHaveLength(candles.length);
    expect(res.metrics.closedTrades).toBeGreaterThan(0);
    expect(res.assumptions.some((a) => a.includes("AST-only"))).toBe(true);
  });

  it("enforces bounded periods and rule counts", () => {
    const bad = {
      ...STRATEGY_BUILDER_TEMPLATES[0],
      entryRules: [
        {
          id: "bad",
          left: { kind: "sma" as const, period: 999 },
          comparator: "gt" as const,
          rightMode: "threshold" as const,
          threshold: 100,
        },
      ],
    };
    expect(() => validateVisualStrategySpec(bad)).toThrow(/between 2 and 200/i);
  });
});
