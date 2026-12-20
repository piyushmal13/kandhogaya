/**
 * IFX Research Studio — Isolated Paper Trading Engine (V6 Agent B7)
 * Strictly separated from ACTUAL_CUSTOMER_LEDGER and live brokerages.
 * All executions use simulated virtual capital, adverse slippage, and fees.
 */
import type { Candle } from "./backtest";

export type PaperOrderSide = "BUY" | "SELL";
export type PaperOrderType = "MARKET" | "LIMIT";

export interface PaperOrderRecord {
  id: string;
  time: number;
  side: PaperOrderSide;
  type: PaperOrderType;
  quantity: number;
  fillPrice: number;
  fee: number;
  realizedPnl: number;
  note?: string;
}

export interface PendingLimitOrder {
  id: string;
  side: PaperOrderSide;
  limitPrice: number;
  fraction: number;
  createdAt: number;
}

export interface PaperAccountState {
  readonly dataClassification: "PAPER_TRADING";
  readonly virtualCapital: number;
  readonly cash: number;
  readonly positionQty: number;
  readonly avgEntryPrice: number;
  readonly realizedPnl: number;
  readonly totalFees: number;
  readonly feeBps: number;
  readonly slippageBps: number;
  readonly stopLoss: number | null;
  readonly takeProfit: number | null;
  readonly pendingLimits: readonly PendingLimitOrder[];
  readonly orders: readonly PaperOrderRecord[];
}

export function createPaperAccount(
  virtualCapital = 10_000,
  feeBps = 5,
  slippageBps = 2
): PaperAccountState {
  if (!Number.isFinite(virtualCapital) || virtualCapital <= 0) {
    throw new Error("Virtual capital must be a positive finite number.");
  }
  if (!Number.isFinite(feeBps) || feeBps < 0 || !Number.isFinite(slippageBps) || slippageBps < 0) {
    throw new Error("Fee and slippage bps must be non-negative finite numbers.");
  }
  return {
    dataClassification: "PAPER_TRADING",
    virtualCapital,
    cash: virtualCapital,
    positionQty: 0,
    avgEntryPrice: 0,
    realizedPnl: 0,
    totalFees: 0,
    feeBps,
    slippageBps,
    stopLoss: null,
    takeProfit: null,
    pendingLimits: [],
    orders: [],
  };
}

export function setPaperRiskGuards(
  state: PaperAccountState,
  stopLoss: number | null,
  takeProfit: number | null
): PaperAccountState {
  if (stopLoss !== null && (!Number.isFinite(stopLoss) || stopLoss <= 0)) {
    throw new Error("Stop-loss must be a positive finite price.");
  }
  if (takeProfit !== null && (!Number.isFinite(takeProfit) || takeProfit <= 0)) {
    throw new Error("Take-profit must be a positive finite price.");
  }
  return { ...state, stopLoss, takeProfit };
}

export function placePaperLimitOrder(
  state: PaperAccountState,
  side: PaperOrderSide,
  limitPrice: number,
  fraction: number,
  time: number
): PaperAccountState {
  if (!Number.isFinite(limitPrice) || limitPrice <= 0) {
    throw new Error("Limit price must be a positive finite number.");
  }
  if (!Number.isFinite(fraction) || fraction <= 0 || fraction > 1) {
    throw new Error("Order fraction must be in (0, 1].");
  }
  const pending: PendingLimitOrder = {
    id: `lim-${state.pendingLimits.length + state.orders.length + 1}`,
    side,
    limitPrice,
    fraction,
    createdAt: time,
  };
  return { ...state, pendingLimits: [...state.pendingLimits, pending] };
}

export function stepPaperAccountOnBar(
  state: PaperAccountState,
  bar: Candle
): PaperAccountState {
  let next = state;

  // 1. Evaluate Stop-Loss / Take-Profit on open long position (conservative SL-first)
  if (next.positionQty > 0) {
    if (next.stopLoss !== null && bar.low <= next.stopLoss) {
      next = submitPaperOrder(
        { ...next, stopLoss: null, takeProfit: null },
        "SELL",
        { ...bar, close: next.stopLoss },
        1,
        "Stop-Loss Triggered"
      );
    } else if (next.takeProfit !== null && bar.high >= next.takeProfit) {
      next = submitPaperOrder(
        { ...next, stopLoss: null, takeProfit: null },
        "SELL",
        { ...bar, close: next.takeProfit },
        1,
        "Take-Profit Triggered"
      );
    }
  }

  // 2. Evaluate pending LIMIT orders against bar range
  if (next.pendingLimits.length > 0) {
    const remaining: PendingLimitOrder[] = [];
    for (const lim of next.pendingLimits) {
      const triggered =
        (lim.side === "BUY" && bar.low <= lim.limitPrice) ||
        (lim.side === "SELL" && bar.high >= lim.limitPrice);
      if (!triggered) {
        remaining.push(lim);
        continue;
      }
      try {
        next = submitPaperOrder(
          next,
          lim.side,
          { ...bar, close: lim.limitPrice },
          lim.fraction,
          `Limit ${lim.side} @ ${lim.limitPrice.toFixed(4)}`,
          "LIMIT"
        );
      } catch {
        // Keep unfilled if cash/position unavailable
        remaining.push(lim);
      }
    }
    next = { ...next, pendingLimits: remaining };
  }

  return next;
}

export function submitPaperOrder(
  state: PaperAccountState,
  side: PaperOrderSide,
  bar: Candle,
  fraction = 1,
  note?: string,
  orderType: PaperOrderType = "MARKET"
): PaperAccountState {
  if (!Number.isFinite(bar.close) || bar.close <= 0) {
    throw new Error("Valid positive bar close is required for paper execution.");
  }
  if (!Number.isFinite(fraction) || fraction <= 0 || fraction > 1) {
    throw new Error("Order fraction must be in (0, 1].");
  }

  const slipMult = state.slippageBps / 10_000;
  const feeMult = state.feeBps / 10_000;

  if (side === "BUY") {
    const budget = state.cash * fraction;
    if (budget <= 0) throw new Error("Insufficient virtual cash for BUY order.");
    const fillPrice = bar.close * (1 + slipMult);
    const grossCost = budget / (1 + feeMult);
    const qty = grossCost / fillPrice;
    const fee = budget - grossCost;
    const newQty = state.positionQty + qty;
    const newAvg =
      newQty > 0
        ? (state.positionQty * state.avgEntryPrice + qty * fillPrice) / newQty
        : 0;
    const order: PaperOrderRecord = {
      id: `paper-${state.orders.length + 1}`,
      time: bar.time,
      side: "BUY",
      type: orderType,
      quantity: qty,
      fillPrice,
      fee,
      realizedPnl: 0,
      note,
    };
    return {
      ...state,
      cash: Math.max(0, state.cash - budget),
      positionQty: newQty,
      avgEntryPrice: newAvg,
      totalFees: state.totalFees + fee,
      orders: [...state.orders, order],
    };
  }

  // SELL closes `fraction` of current open long position (long-only paper ledger)
  if (state.positionQty <= 0) {
    throw new Error("No open paper position to SELL.");
  }
  const sellQty = state.positionQty * fraction;
  const fillPrice = bar.close * (1 - slipMult);
  const grossProceeds = sellQty * fillPrice;
  const fee = grossProceeds * feeMult;
  const netProceeds = grossProceeds - fee;
  const realized = (fillPrice - state.avgEntryPrice) * sellQty - fee;
  const remainingQty = Math.max(0, state.positionQty - sellQty);
  const order: PaperOrderRecord = {
    id: `paper-${state.orders.length + 1}`,
    time: bar.time,
    side: "SELL",
    type: orderType,
    quantity: sellQty,
    fillPrice,
    fee,
    realizedPnl: realized,
    note,
  };
  return {
    ...state,
    cash: state.cash + netProceeds,
    positionQty: remainingQty,
    avgEntryPrice: remainingQty === 0 ? 0 : state.avgEntryPrice,
    realizedPnl: state.realizedPnl + realized,
    totalFees: state.totalFees + fee,
    orders: [...state.orders, order],
  };
}

export function markPaperAccount(
  state: PaperAccountState,
  markPrice: number | null
): { equity: number; unrealizedPnl: number; returnPct: number } {
  if (markPrice === null || !Number.isFinite(markPrice) || markPrice <= 0) {
    const equity = state.cash;
    return {
      equity,
      unrealizedPnl: 0,
      returnPct: ((equity - state.virtualCapital) / state.virtualCapital) * 100,
    };
  }
  const positionValue = state.positionQty * markPrice;
  const unrealizedPnl = state.positionQty * (markPrice - state.avgEntryPrice);
  const equity = state.cash + positionValue;
  return {
    equity,
    unrealizedPnl,
    returnPct: ((equity - state.virtualCapital) / state.virtualCapital) * 100,
  };
}
