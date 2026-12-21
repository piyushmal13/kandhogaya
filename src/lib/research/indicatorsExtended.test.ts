import { describe, expect, it } from "vitest";
import { INDICATOR_REGISTRY } from "./indicators";
import {
  EXTENDED_INDICATOR_REGISTRY,
  computeExtendedIndicator,
} from "./indicatorsExtended";
import type { Candle } from "./backtest";

function makeCandles(count = 80): Candle[] {
  const out: Candle[] = [];
  for (let i = 0; i < count; i += 1) {
    const base = 100 + Math.sin(i * 0.25) * 4 + i * 0.15;
    out.push({
      time: 1_700_000_000 + i * 3600,
      open: Number((base - 0.3).toFixed(4)),
      high: Number((base + 1.2).toFixed(4)),
      low: Number((base - 1.1).toFixed(4)),
      close: Number((base + 0.4).toFixed(4)),
      volume: 1000 + (i % 7) * 150,
    });
  }
  return out;
}

describe("Extended indicator library (30 verified total)", () => {
  it("registers 6 core + 24 extended = 30 distinct indicator IDs", () => {
    const ids = new Set([
      ...INDICATOR_REGISTRY.map((i) => i.id),
      ...EXTENDED_INDICATOR_REGISTRY.map((i) => i.id),
    ]);
    expect(INDICATOR_REGISTRY.length).toBe(6);
    expect(EXTENDED_INDICATOR_REGISTRY.length).toBe(24);
    expect(ids.size).toBe(30);
  });

  it("produces finite, equal-length, zero-lookahead outputs for all 24 extended indicators", () => {
    const full = makeCandles(80);
    const prefix = full.slice(0, 60);

    for (const meta of EXTENDED_INDICATOR_REGISTRY) {
      const sFull = computeExtendedIndicator(full, meta.id, 14);
      const sPrefix = computeExtendedIndicator(prefix, meta.id, 14);
      expect(sFull.length, meta.id).toBe(full.length);
      expect(sFull.some((v) => v !== null && Number.isFinite(v)), meta.id).toBe(true);
      for (let i = 0; i < prefix.length; i += 1) {
        if (sPrefix[i] === null) expect(sFull[i], `${meta.id}@${i}`).toBeNull();
        else expect(sFull[i], `${meta.id}@${i}`).toBeCloseTo(sPrefix[i]!, 8);
      }
    }
  });
});
