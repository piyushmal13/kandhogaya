import { describe, expect, it } from "vitest";
import {
  createPaperAccount,
  placePaperLimitOrder,
  setPaperRiskGuards,
  stepPaperAccountOnBar,
  submitPaperOrder,
} from "./paperTrading";
import { runStrategySpecV2 } from "./strategySpecV2";
import { compareTradebookWithSimulation } from "./tradebookCompare";
import { filterVisibleCalendarEvents } from "./calendarEvents";
import {
  computeEventWindowStats,
  findWorstSetup,
} from "../journal/tradebookIntelligence";
import {
  LEGACY_GUEST_TRADES_KEY,
  QUARANTINED_DRAFTS_KEY,
  quarantineLegacyGuestTrades,
  type QuarantineEnvelopeV2,
} from "../journal/guestDraftQuarantine";

describe("Independent Wave 5 QA Oracles & Regressions", () => {
  it("D-04-07: paperTrading realizedPnl includes BUY-side fee matching exact cash delta", () => {
    let acc = createPaperAccount(10_000, 100, 0); // 1% fee per side, 0 slippage
    const bar1 = { time: 1000, open: 100, high: 100, low: 100, close: 100 };
    const bar2 = { time: 2000, open: 100, high: 100, low: 100, close: 100 };
    acc = submitPaperOrder(acc, "BUY", bar1, 1);
    acc = submitPaperOrder(acc, "SELL", bar2, 1);
    const cashDelta = acc.cash - 10_000;
    expect(acc.realizedPnl).toBeCloseTo(cashDelta, 4);
    expect(acc.realizedPnl).toBeCloseTo(-acc.totalFees, 4);
  });

  it("D-04-08: marketable gap-open pending SELL limit fills before intrabar SL and clears guards", () => {
    let acc = createPaperAccount(10_000, 0, 0);
    acc = submitPaperOrder(acc, "BUY", { time: 1000, open: 100, high: 100, low: 100, close: 100 }, 1);
    acc = setPaperRiskGuards(acc, 98, null);
    acc = placePaperLimitOrder(acc, "SELL", 102, 1, 1000);
    acc = stepPaperAccountOnBar(acc, { time: 2000, open: 103, high: 104, low: 95, close: 96 });
    expect(acc.positionQty).toBe(0);
    expect(acc.stopLoss).toBeNull();
    expect(acc.orders[acc.orders.length - 1].type).toBe("LIMIT");
    expect(acc.orders[acc.orders.length - 1].fillPrice).toBeCloseTo(103, 4);
    expect(acc.realizedPnl).toBeCloseTo(300, 2);
  });

  it("D-04-C4: strategySpecV2 rejects negative, zero, NaN, or >=100 risk percentages", () => {
    const candles = [100, 101, 102, 103, 104, 105].map((c, i) => ({
      time: 1_700_000_000 + i * 3600,
      open: c,
      high: c + 1,
      low: c - 1,
      close: c,
    }));
    const baseSpec = {
      version: "2.0.0" as const,
      name: "Bounds",
      fastMa: { kind: "sma" as const, period: 2 },
      slowMa: { kind: "sma" as const, period: 3 },
    };
    expect(() => runStrategySpecV2(candles, { ...baseSpec, stopLossPct: -1 })).toThrow(/Stop-loss/i);
    expect(() => runStrategySpecV2(candles, { ...baseSpec, stopLossPct: 100 })).toThrow(/Stop-loss/i);
    expect(() => runStrategySpecV2(candles, { ...baseSpec, takeProfitPct: Number.NaN })).toThrow(/Take-profit/i);
    expect(() => runStrategySpecV2(candles, { ...baseSpec, trailingStopPct: 0 })).toThrow(/Trailing/i);
    expect(() => runStrategySpecV2(candles, { ...baseSpec, maxDailyLossPct: 150 })).toThrow(/Max daily loss/i);
  });

  it("D-06-03 & D-07-01: tradebookIntelligence uses MT5 signed commission and rejects empty currencies", () => {
    const t = {
      ticket: "1",
      symbol: "EURUSD",
      direction: "BUY" as const,
      lots: 1,
      openPrice: 1.1,
      closePrice: 1.101,
      openTime: "2026-12-01T08:00:00Z",
      closeTime: "2026-12-01T08:30:00Z",
      pnl: 100,
      commission: -7,
      swap: 0,
    };
    const worst = findWorstSetup([t], { "1": { setupTag: "BREAKOUT" } }, 1);
    expect(worst.worst?.netPnL).toBe(93);

    const ev = computeEventWindowStats([t], [
      { currency: "", impact: "high", scheduled_at: "2026-12-01T08:05:00Z" },
    ]);
    expect(ev.matchedEventCount).toBe(0);
    expect(ev.inWindow.count).toBe(0);
  });

  it("D-06-05: tradebookCompare returns null totalFeesDelta on non-finite fees", () => {
    const candles = [100, 99, 98, 99, 102, 104, 105].map((c, idx) => ({
      time: 1_700_000_000 + idx * 3600,
      open: c,
      high: c + 0.5,
      low: c - 0.5,
      close: c,
    }));
    const v2 = runStrategySpecV2(candles, {
      version: "2.0.0",
      name: "Test",
      fastMa: { kind: "sma", period: 2 },
      slowMa: { kind: "sma", period: 3 },
      feeBps: 0,
      slippageBps: 0,
    });
    const diff = compareTradebookWithSimulation(
      {
        closedTrades: 1,
        netReturnPct: 0.5,
        maxDrawdownPct: 1,
        winRatePct: 50,
        profitFactor: 1.1,
        totalFees: Number.NaN,
      },
      {
        trades: [],
        equityCurve: v2.equityCurve,
        metrics: {
          initialCapital: 10000,
          finalEquity: 10200,
          netReturnPct: 2,
          maxDrawdownPct: 1,
          closedTrades: 1,
          winRatePct: 100,
          totalFees: 0,
          openPosition: false,
        },
        assumptions: [],
      }
    );
    expect(diff.netReturnPctDelta).toBeCloseTo(1.5, 6);
    expect(diff.totalFeesDelta).toBeNull();
  });

  it("D-06-08: quarantineLegacyGuestTrades deduplicates corrupt raw backups across retries", () => {
    const map = new Map<string, string>([[LEGACY_GUEST_TRADES_KEY, "{broken-json"]]);
    const storage: Storage = {
      get length() { return map.size; },
      clear() { map.clear(); },
      getItem(k) { return map.get(k) ?? null; },
      key(i) { return Array.from(map.keys())[i] ?? null; },
      setItem(k, v) { map.set(k, v); },
      removeItem(k) { if (k === LEGACY_GUEST_TRADES_KEY) return; map.delete(k); }, // simulate interrupted removal
    };
    quarantineLegacyGuestTrades(storage, "2026-12-22T01:00:00Z");
    quarantineLegacyGuestTrades(storage, "2026-12-22T01:05:00Z");
    const env = JSON.parse(map.get(QUARANTINED_DRAFTS_KEY)!) as QuarantineEnvelopeV2;
    expect(env.corruptBackups).toHaveLength(1);
  });

  it("D-07-03: filterVisibleCalendarEvents rejects non-finite publishedAt and revisedAt", () => {
    const out = filterVisibleCalendarEvents(
      [
        {
          id: "e1",
          releaseTime: 100,
          publishedAt: Number.NaN,
          currency: "USD",
          title: "Bad pub",
          impact: "high",
          actual: "1",
          forecast: "1",
          previous: "1",
          source: "test",
          classification: "HISTORICAL_MARKET",
        },
        {
          id: "e2",
          releaseTime: 100,
          revisedAt: Number.NaN,
          currency: "USD",
          title: "Bad rev",
          impact: "high",
          actual: "1",
          forecast: "1",
          previous: "1",
          source: "test",
          classification: "HISTORICAL_MARKET",
        },
      ],
      0,
      200
    );
    expect(out).toHaveLength(0);
  });
});
