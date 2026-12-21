import { describe, expect, it } from "vitest";
import {
  compareLondonVsNy,
  computeEventWindowStats,
  findWorstSetup,
  measurePostLossSizingBias,
} from "./tradebookIntelligence";
import type { TradeExecution } from "../forexMath";

function mkTrade(overrides: Partial<TradeExecution> & { id: string }): TradeExecution {
  return {
    ticket: overrides.id,
    symbol: "EURUSD",
    direction: "BUY",
    lots: 1,
    openPrice: 1.1,
    closePrice: 1.101,
    openTime: "2026-12-01T08:00:00.000Z",
    closeTime: "2026-12-01T08:30:00.000Z",
    pnl: 100,
    commission: 0,
    swap: 0,
    ...overrides,
  };
}

describe("tradebookIntelligence helpers", () => {
  it("keeps LDN-NY overlap separate from London and New York PM comparison", () => {
    const trades = [
      mkTrade({ id: "t1", openTime: "2026-12-01T08:00:00Z", pnl: 100 }), // London
      mkTrade({ id: "t2", openTime: "2026-12-01T13:00:00Z", pnl: 500 }), // Overlap (excluded from delta)
      mkTrade({ id: "t3", openTime: "2026-12-01T17:00:00Z", pnl: -40 }), // NY PM
    ];
    const res = compareLondonVsNy(trades);
    expect(res.london.count).toBe(1);
    expect(res.newYork.count).toBe(1);
    expect(res.overlap.count).toBe(1);
    expect(res.netPnlDeltaLondonMinusNy).toBe(140);
    expect(res.confidence).toBe("LOW");
  });

  it("identifies worst setup only when minTrades threshold is met", () => {
    const trades = [
      mkTrade({ id: "1", pnl: -50 }),
      mkTrade({ id: "2", pnl: -30 }),
      mkTrade({ id: "3", pnl: -20 }),
      mkTrade({ id: "4", pnl: 100 }),
    ];
    const res = findWorstSetup(
      trades,
      {
        "1": { setupTag: "BREAKOUT" },
        "2": { setupTag: "BREAKOUT" },
        "3": { setupTag: "BREAKOUT" },
        "4": { setupTag: "PULLBACK" },
      },
      3
    );
    expect(res.worst?.setupTag).toBe("BREAKOUT");
    expect(res.worst?.netPnL).toBe(-100);
  });

  it("measures post-loss lot escalation and quick re-entry", () => {
    const trades = [
      mkTrade({ id: "a", openTime: "2026-12-01T08:00:00Z", closeTime: "2026-12-01T08:10:00Z", lots: 1, pnl: -100 }),
      mkTrade({ id: "b", openTime: "2026-12-01T08:20:00Z", closeTime: "2026-12-01T08:40:00Z", lots: 2, pnl: -150 }),
    ];
    const res = measurePostLossSizingBias(trades);
    expect(res.postLossTrades).toBe(1);
    expect(res.escalatedCount).toBe(1);
    expect(res.quickReentryCount).toBe(1);
    expect(res.avgPostLossLotRatio).toBe(2);
  });

  it("discloses INSUFFICIENT_EVENTS when calendar list is empty and matches currency-aligned windows", () => {
    const trades = [mkTrade({ id: "e1", symbol: "EURUSD", openTime: "2026-12-01T13:35:00Z", pnl: -25 })];
    const empty = computeEventWindowStats(trades, []);
    expect(empty.disclosure).toContain("INSUFFICIENT_EVENTS");

    const matched = computeEventWindowStats(trades, [
      { currency: "USD", impact: "high", scheduled_at: "2026-12-01T13:30:00Z" },
    ]);
    expect(matched.inWindow.count).toBe(1);
    expect(matched.outsideWindow.count).toBe(0);
  });
});
