/**
 * IFX Research Studio — Isolated Paper Trading Engine (V6 Agent B7)
 * Strictly separated from ACTUAL_CUSTOMER_LEDGER and live brokerages.
 * All executions use simulated virtual capital, adverse slippage, and fees.
 */
import type { Candle } from "./backtest";

export type PaperOrderSide = "BUY" | "SELL";

export interface PaperOrderRecord {
  id: string;
  time: number;
  side: PaperOrderSide;
  quantity: number;
  fillPrice: number;
  fee: number;
  realizedPnl: number;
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
    orders: [],
  };
}

export function submitPaperOrder(
  state: PaperAccountState,
  side: PaperOrderSide,
  bar: Candle,
  fraction = 1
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
      quantity: qty,
      fillPrice,
      fee,
      realizedPnl: 0,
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
    quantity: sellQty,
    fillPrice,
    fee,
    realizedPnl: realized,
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
