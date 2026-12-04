import { describe, expect, it } from "vitest";
import {
  calculateJournalAnalytics,
  computeAdvancedJournalStats,
  computeRealMaeMfeOptimization,
  runMonteCarloSimulation,
} from "../journalAnalytics";
import type { TradeExecution } from "../../lib/forexMath";

const trade = (ticket: string, closeTime: string, pnl: number, commission = 0, swap = 0, tag = "London Sweep"): TradeExecution => ({
  ticket, symbol: "EURUSD", direction: "BUY", lots: 1,
  openTime: "2026-01-01T09:00:00Z", closeTime, openPrice: 1.1, closePrice: pnl >= 0 ? 1.12 : 1.09,
  stopLoss: 1.09,
  pnl, commission, swap, tag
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

  it("computes SQN, R-distribution, playbooks, real MAE/MFE optimization & deterministic Monte Carlo cones", () => {
    const sample = [
      trade("1", "2026-01-02T10:00:00Z", 600, 0, 0, "London Sweep"),
      trade("2", "2026-01-03T10:00:00Z", -250, 0, 0, "Revenge Recovery"),
      trade("3", "2026-01-04T10:00:00Z", 550, 0, 0, "London Sweep"),
    ];
    const adv = computeAdvancedJournalStats(10000, sample);
    expect(adv.playbooks).toHaveLength(2);
    expect(adv.playbooks[0].tag).toBe("London Sweep");
    expect(adv.playbooks[0].grade).toBe("A+");
    expect(adv.totalR).toBe(3);

    const opt = computeRealMaeMfeOptimization(sample);
    expect(opt.scenarios.length).toBeGreaterThanOrEqual(4);
    expect(opt.recommendedTpPips).toBeGreaterThan(opt.recommendedSlPips);

    const mc1 = runMonteCarloSimulation(10000, sample, { iterations: 120, horizonTrades: 20, seed: 99 });
    const mc2 = runMonteCarloSimulation(10000, sample, { iterations: 120, horizonTrades: 20, seed: 99 });
    expect(mc1.medianFinalEquity).toBe(mc2.medianFinalEquity);
    expect(mc1.probPassPropPct).toBeGreaterThan(50);
  });
});
