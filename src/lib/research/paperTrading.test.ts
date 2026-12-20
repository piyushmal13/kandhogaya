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

  it("enforces limit price protection (never worse than limit) and gap-through favorable fills", () => {
    // High slippagebps=500 (5%) must NOT push BUY limit above limitPrice
    let acc = createPaperAccount(10_000, 0, 500);
    acc = placePaperLimitOrder(acc, "BUY", 99.5, 1, BAR_1.time);
    // Same bar cannot fill placement bar
    acc = stepPaperAccountOnBar(acc, BAR_1);
    expect(acc.pendingLimits).toHaveLength(1);

    // Gap-down open at 95.0 fills at favorable 95.0 (< 99.5)
    const gapDownBar: Candle = { time: BAR_2.time, open: 95, high: 100, low: 94, close: 98, volume: 10 };
    acc = stepPaperAccountOnBar(acc, gapDownBar);
    expect(acc.pendingLimits).toHaveLength(0);
    expect(acc.orders[0].fillPrice).toBe(95);

    // SELL limit at 105 with high slippage must fill >= 105
    acc = placePaperLimitOrder(acc, "SELL", 105, 1, gapDownBar.time);
    const upBar: Candle = { time: BAR_2.time + 3600, open: 101, high: 106, low: 100, close: 104, volume: 10 };
    acc = stepPaperAccountOnBar(acc, upBar);
    expect(acc.orders[1].fillPrice).toBe(105);
  });

  it("applies SL-first on simultaneous SL/TP touch and handles zero fees/slippage", () => {
    let acc = createPaperAccount(10_000, 0, 0);
    acc = submitPaperOrder(acc, "BUY", BAR_1, 1);
    expect(acc.totalFees).toBe(0);
    expect(acc.orders[0].fillPrice).toBe(100);

    acc = setPaperRiskGuards(acc, 95, 110);
    const wideBar: Candle = { time: BAR_2.time, open: 100, high: 115, low: 92, close: 108, volume: 20 };
    acc = stepPaperAccountOnBar(acc, wideBar);
    expect(acc.positionQty).toBe(0);
    expect(acc.orders[1].note).toBe("Stop-Loss Triggered");
    expect(acc.orders[1].fillPrice).toBe(95);
  });

  it("expires pending limit orders after expiresAt and rejects SELL without open position", () => {
    let acc = createPaperAccount(5_000);
    acc = placePaperLimitOrder(acc, "BUY", 50, 1, BAR_1.time, BAR_1.time + 60);
    acc = stepPaperAccountOnBar(acc, BAR_2);
    expect(acc.pendingLimits).toHaveLength(0);
    expect(acc.orders).toHaveLength(0);
    expect(() => submitPaperOrder(acc, "SELL", BAR_1, 1)).toThrow(/no open paper position/i);
  });
});
