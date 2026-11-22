import { describe, expect, it } from "vitest";
import { calculateJournalAnalytics } from "../journalAnalytics";
import type { TradeExecution } from "../../lib/forexMath";

const trade = (ticket: string, closeTime: string, pnl: number, commission = 0, swap = 0): TradeExecution => ({
  ticket, symbol: "EURUSD", direction: "BUY", lots: 1,
  openTime: "2026-01-01T09:00:00Z", closeTime, openPrice: 1.1, closePrice: 1.2,
  pnl, commission, swap
});

describe("calculateJournalAnalytics", () => {
  it("returns the initial balance and zero metrics for an empty journal", () => {
    const result = calculateJournalAnalytics(10000, []);
    expect(result.finalEquity).toBe(10000);
    expect(result.totalTrades).toBe(0);
    expect(result.maxDrawdownCurrency).toBe(0);
    expect(result.maxDrawdownPercent).toBe(0);
  });

  it("sorts by close time and includes commission and swap in realized equity", () => {
    const result = calculateJournalAnalytics(10000, [
      trade("2", "2026-01-03T10:00:00Z", -500, -5, -2),
      trade("1", "2026-01-02T10:00:00Z", 1000, -5, 1)
    ]);
    expect(result.points.map(p => p.tradeId)).toEqual(["1", "2"]);
    expect(result.points[0].equity).toBe(10996);
    expect(result.finalEquity).toBe(10489);
    expect(result.maxDrawdownCurrency).toBe(507);
    expect(result.maxDrawdownPercent).toBeCloseTo(4.6108, 3);
  });

  it("handles a single winning trade without drawdown", () => {
    const result = calculateJournalAnalytics(5000, [trade("1", "2026-01-02T10:00:00Z", 250)]);
    expect(result.finalEquity).toBe(5250);
    expect(result.winRate).toBe(100);
    expect(result.profitFactor).toBe(Infinity);
    expect(result.maxDrawdownCurrency).toBe(0);
  });
});
