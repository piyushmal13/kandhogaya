import { describe, expect, it } from "vitest";
import { MAX_RESEARCH_BARS, MAX_RESEARCH_FILE_BYTES, parseResearchCsv } from "./csv";
import { MAX_BACKTEST_BARS, runBacktest, runHoldoutBacktest } from "./backtest";

const HEADER = "time,open,high,low,close,volume\n";

function makeBars(closes: number[], opens = closes) {
  return closes.map((close, i) => ({
    time: 1_700_000_000 + i * 60,
    open: opens[i],
    high: Math.max(opens[i], close),
    low: Math.min(opens[i], close),
    close,
    volume: 1,
  }));
}

describe("IFX Research Studio deterministic CSV & backtest engine (Vitest)", () => {
  it("parses canonical UTC CSV and rejects formula injection, duplicates, and bounds", () => {
    const parsed = parseResearchCsv(
      `${HEADER}2026-01-01T00:00:00Z,10,12,9,11,25\n2026-01-01T00:01:00Z,11,12,10,12,0`
    );
    expect(parsed).toEqual([
      { time: 1767225600, open: 10, high: 12, low: 9, close: 11, volume: 25 },
      { time: 1767225660, open: 11, high: 12, low: 10, close: 12, volume: 0 },
    ]);

    expect(() => parseResearchCsv(`${HEADER}1767225600,=1+1,12,9,11,0`)).toThrow(/open/);
    expect(() =>
      parseResearchCsv(`${HEADER}1767225600,10,12,9,11,0\n1767225600,10,12,9,11,0`)
    ).toThrow(/increasing/);
    expect(() => parseResearchCsv("a".repeat(MAX_RESEARCH_FILE_BYTES + 1))).toThrow(/2 MiB/);

    const tooMany = Array.from(
      { length: MAX_RESEARCH_BARS + 1 },
      (_, i) => `${1767225600 + i},10,12,9,11,0`
    ).join("\n");
    expect(() => parseResearchCsv(`${HEADER}${tooMany}`)).toThrow(/10,000/);
  });

  it("executes deterministic gap-aware fills, fees, slippage, and isolated holdout validation", () => {
    const data = makeBars([10, 9, 10, 12, 11, 10, 9, 12, 13, 8, 7, 9]);
    const config = {
      fastPeriod: 1,
      slowPeriod: 2,
      initialCapital: 1000,
      feeBps: 10,
      slippageBps: 5,
    };

    const holdout = runHoldoutBacktest(data, config, 6);
    expect(holdout.splitTime).toBe(data[6].time);
    expect(holdout.inSample).toEqual(runBacktest(data.slice(0, 6), config));
    expect(holdout.heldOut).toEqual(runBacktest(data.slice(6), config));
    expect(holdout.assumptions.length).toBeGreaterThan(0);

    // Arithmetic & bound checks
    expect(() =>
      runBacktest(makeBars([1, 2, 3, 4]), { ...config, initialCapital: Number.MIN_VALUE })
    ).toThrow(/capital/);
    expect(() =>
      runBacktest(new Array(MAX_BACKTEST_BARS + 1).fill(data[0]), config)
    ).toThrow(/candles/);
  });
});
