import { describe, expect, it } from "vitest";
import {
  createPaperAccount,
  markPaperAccount,
  placePaperLimitOrder,
  setPaperRiskGuards,
  stepPaperAccountOnBar,
  submitPaperOrder,
} from "./paperTrading";
import type { Candle } from "./backtest";

const BAR_1: Candle = { time: 1_700_000_000, open: 100, high: 102, low: 99, close: 100, volume: 10 };
const BAR_2: Candle = { time: 1_700_003_600, open: 100, high: 112, low: 99, close: 110, volume: 12 };

describe("Isolated Paper Trading Engine (PAPER_TRADING)", () => {
  it("executes BUY then SELL with adverse slippage & fees and isolates classification", () => {
    const initial = createPaperAccount(10_000, 10, 10);
    expect(initial.dataClassification).toBe("PAPER_TRADING");

    const afterBuy = submitPaperOrder(initial, "BUY", BAR_1, 1);
    expect(afterBuy.cash).toBe(0);
    expect(afterBuy.positionQty).toBeGreaterThan(99);
    expect(afterBuy.totalFees).toBeGreaterThan(0);

    const marked = markPaperAccount(afterBuy, BAR_2.close);
    expect(marked.unrealizedPnl).toBeGreaterThan(900);
    expect(marked.returnPct).toBeGreaterThan(9);

    const afterSell = submitPaperOrder(afterBuy, "SELL", BAR_2, 1);
    expect(afterSell.positionQty).toBe(0);
    expect(afterSell.realizedPnl).toBeGreaterThan(900);
    expect(afterSell.orders).toHaveLength(2);
  });

  it("evaluates LIMIT orders and Take-Profit guards on replay bar step", () => {
    let acc = createPaperAccount(10_000, 5, 2);
    acc = placePaperLimitOrder(acc, "BUY", 99.5, 0.5, BAR_1.time);
    acc = setPaperRiskGuards(acc, 95, 111);
    acc = stepPaperAccountOnBar(acc, BAR_1);
    expect(acc.pendingLimits).toHaveLength(0);
    expect(acc.positionQty).toBeGreaterThan(0);

    acc = stepPaperAccountOnBar(acc, BAR_2);
    expect(acc.positionQty).toBe(0);
    expect(acc.orders[acc.orders.length - 1].note).toBe("Take-Profit Triggered");
  });

  it("rejects SELL without an open position", () => {
    const initial = createPaperAccount(5_000);
    expect(() => submitPaperOrder(initial, "SELL", BAR_1, 1)).toThrow(/no open paper position/i);
  });
});
