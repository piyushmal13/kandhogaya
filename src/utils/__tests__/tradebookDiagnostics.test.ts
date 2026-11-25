import { describe, expect, it } from "vitest";
import { analyzeTradebookDiagnostics, scoreInterrogation } from "../tradebookDiagnostics";
import type { TradeExecution } from "../../lib/forexMath";

describe("Tradebook Diagnostics Engine (Pre-Warnings, Overtrading, Fixtures, Interrogation)", () => {
  const sampleTrades: TradeExecution[] = [
    {
      id: "t-1",
      ticket: "1001",
      symbol: "XAUUSD",
      direction: "BUY",
      lots: 1.0,
      openPrice: 2650,
      closePrice: 2642,
      stopLoss: 2642,
      takeProfit: 2670,
      openTime: "2026-11-25T08:00:00Z",
      closeTime: "2026-11-25T08:20:00Z",
      pnl: -800,
      commission: 0,
      swap: 0,
    },
    {
      id: "t-2",
      ticket: "1002",
      symbol: "XAUUSD",
      direction: "SELL",
      lots: 1.8, // >1.35x lot escalation within 5 mins = revenge!
      openPrice: 2642,
      closePrice: 2650,
      stopLoss: undefined, // Missing Stop Loss!
      takeProfit: 2620,
      openTime: "2026-11-25T08:25:00Z",
      closeTime: "2026-11-25T08:40:00Z",
      pnl: -1440,
      commission: 0,
      swap: 0,
    },
  ];

  it("engages overtrading & drawdown circuit breaker and attributes revenge/no-SL leaks", () => {
    const diag = analyzeTradebookDiagnostics({
      trades: sampleTrades,
      rules: { maxTradesPerDay: 2, maxConsecutiveLosses: 2, maxDailyLossPct: 2.5, startingBalance: 10000 },
      now: new Date("2026-11-25T08:50:00Z"),
      calendarEvents: [
        {
          id: "ev-cpi",
          title: "US CPI YoY",
          currency: "USD",
          impact: "high",
          scheduled_at: "2026-11-25T09:30:00Z",
        },
      ],
    });

    expect(diag.circuitBreaker.isLockedOut).toBe(true);
    expect(diag.circuitBreaker.trailingLossStreak).toBe(2);
    expect(diag.preWarnings.some((w) => w.severity === "LOCKOUT")).toBe(true);
    expect(diag.preWarnings.some((w) => w.title.includes("US CPI YoY"))).toBe(true);

    const revengeItem = diag.mistakes.find((m) => m.category === "REVENGE_EXECUTION");
    expect(revengeItem?.count).toBe(1);
    expect(revengeItem?.netImpactUsd).toBe(1440);

    const noSlItem = diag.mistakes.find((m) => m.category === "MISSING_STOP_LOSS");
    expect(noSlItem?.count).toBe(1);
    expect(noSlItem?.netImpactUsd).toBe(1440);
  });

  it("computes process discipline score accurately from trade interrogation choices", () => {
    const aPlusScore = scoreInterrogation({
      tradeKey: "t-a",
      setupTag: "London Open Sweep",
      followedPlan: "A_PLUS",
      stopDiscipline: "HONORED",
      emotion: "CALM",
      exitQuality: "TARGET_HIT",
      lessonNote: "Stayed patient for confirmation.",
    });
    expect(aPlusScore).toBe(100);

    const impulseScore = scoreInterrogation({
      tradeKey: "t-b",
      setupTag: "Impulse Chase",
      followedPlan: "IMPULSE",
      stopDiscipline: "REMOVED",
      emotion: "REVENGE",
      exitQuality: "PANIC",
      lessonNote: "Chased after losing trade.",
    });
    expect(impulseScore).toBe(0);
  });
});
