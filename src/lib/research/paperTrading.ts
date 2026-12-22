/**
 * IFX Research Studio — Isolated Paper Trading Engine (V6 Agent B7 / Team B B1)
 * Strictly separated from ACTUAL_CUSTOMER_LEDGER and live brokerages.
 *
 * Conservative Execution Rules:
 * - MARKET orders apply adverse slippage (BUY: close*(1+slip), SELL: close*(1-slip)).
 * - LIMIT orders NEVER apply adverse slippage beyond the limit price:
 *   - BUY limit fills at min(limit, open) on gap-down, else limit (never > limit).
 *   - SELL limit fills at max(limit, open) on gap-up, else limit (never < limit).
 *   - Pending limit orders are only evaluated on bars strictly after placement (createdAt < bar.time).
 * - Stop-Loss is evaluated before Take-Profit on simultaneous intrabar touches,
 *   and gap-through opens fill at bar.open with adverse slippage.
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
  expiresAt?: number;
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
  time: number,
  expiresAt?: number
): PaperAccountState {
  if (!Number.isFinite(limitPrice) || limitPrice <= 0) {
    throw new Error("Limit price must be a positive finite number.");
  }
  if (!Number.isFinite(fraction) || fraction <= 0 || fraction > 1) {
    throw new Error("Order fraction must be in (0, 1].");
  }
  if (expiresAt !== undefined && (!Number.isFinite(expiresAt) || expiresAt <= time)) {
    throw new Error("Order expiration must be strictly after placement time.");
  }
  const existingNums = state.pendingLimits
    .concat(state.orders as unknown as PendingLimitOrder[])
    .map((o) => Number(String(o.id || "").replace(/\D+/g, "")))
    .filter(Number.isFinite);
  const nextSeq = existingNums.length > 0 ? Math.max(...existingNums) + 1 : 1;
  const pending: PendingLimitOrder = {
    id: `lim-${nextSeq}`,
    side,
    limitPrice,
    fraction,
    createdAt: time,
    expiresAt,
  };
  return { ...state, pendingLimits: [...state.pendingLimits, pending] };
}

function executePaperFill(
  state: PaperAccountState,
  side: PaperOrderSide,
  rawPrice: number,
  applySlippage: boolean,
  time: number,
  fraction: number,
  note?: string,
  orderType: PaperOrderType = "MARKET"
): PaperAccountState {
  if (!Number.isFinite(rawPrice) || rawPrice <= 0) {
    throw new Error("Valid positive execution price is required.");
  }
  if (!Number.isFinite(fraction) || fraction <= 0 || fraction > 1) {
    throw new Error("Order fraction must be in (0, 1].");
  }

  const slipMult = applySlippage ? state.slippageBps / 10_000 : 0;
  const feeMult = state.feeBps / 10_000;

  if (side === "BUY") {
    const budget = state.cash * fraction;
    if (budget <= 0) throw new Error("Insufficient virtual cash for BUY order.");
    const fillPrice = rawPrice * (1 + slipMult);
    const grossCost = budget / (1 + feeMult);
    const qty = grossCost / fillPrice;
    const fee = budget - grossCost;
    // Include buy-side fee in cost basis so realizedPnl reflects true round-trip cash P&L
    const effectiveCostBasis = budget;
    const newQty = state.positionQty + qty;
    const newAvg =
      newQty > 0
        ? (state.positionQty * state.avgEntryPrice + effectiveCostBasis) / newQty
        : 0;
    const order: PaperOrderRecord = {
      id: `paper-${state.orders.length + 1}`,
      time,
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

  if (state.positionQty <= 0) {
    throw new Error("No open paper position to SELL.");
  }
  const sellQty = state.positionQty * fraction;
  const fillPrice = rawPrice * (1 - slipMult);
  const grossProceeds = sellQty * fillPrice;
  const fee = grossProceeds * feeMult;
  const netProceeds = grossProceeds - fee;
  const realized = (fillPrice - state.avgEntryPrice) * sellQty - fee;
  const remainingQty = Math.max(0, state.positionQty - sellQty);
  const order: PaperOrderRecord = {
    id: `paper-${state.orders.length + 1}`,
    time,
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
    stopLoss: remainingQty === 0 ? null : state.stopLoss,
    takeProfit: remainingQty === 0 ? null : state.takeProfit,
    realizedPnl: state.realizedPnl + realized,
    totalFees: state.totalFees + fee,
    orders: [...state.orders, order],
  };
}

export function submitPaperOrder(
  state: PaperAccountState,
  side: PaperOrderSide,
  bar: Candle,
  fraction = 1,
  note?: string
): PaperAccountState {
  return executePaperFill(state, side, bar.close, true, bar.time, fraction, note, "MARKET");
}

export function stepPaperAccountOnBar(
  state: PaperAccountState,
  bar: Candle
): PaperAccountState {
  let next = state;

  // 1. Evaluate marketable gap-open pending SELL limits FIRST (known at bar open before intrabar low)
  if (next.pendingLimits.length > 0 && next.positionQty > 0) {
    const remainingOpen: PendingLimitOrder[] = [];
    for (const lim of next.pendingLimits) {
      if (lim.expiresAt !== undefined && bar.time > lim.expiresAt) continue;
      if (lim.side === "SELL" && lim.createdAt < bar.time && bar.open >= lim.limitPrice && next.positionQty > 0) {
        try {
          next = executePaperFill(
            next,
            "SELL",
            bar.open,
            false,
            bar.time,
            lim.fraction,
            `Limit SELL Gap @ ${bar.open.toFixed(4)}`,
            "LIMIT"
          );
          continue;
        } catch {
          remainingOpen.push(lim);
          continue;
        }
      }
      remainingOpen.push(lim);
    }
    next = { ...next, pendingLimits: remainingOpen };
  }

  // 2. Evaluate Stop-Loss / Take-Profit on open long position (conservative SL-first, gap-aware)
  if (next.positionQty > 0) {
    if (next.stopLoss !== null && bar.low <= next.stopLoss) {
      const triggerPrice = bar.open <= next.stopLoss ? bar.open : next.stopLoss;
      next = executePaperFill(
        { ...next, stopLoss: null, takeProfit: null },
        "SELL",
        triggerPrice,
        true,
        bar.time,
        1,
        bar.open <= next.stopLoss ? "Stop-Loss Gap Triggered" : "Stop-Loss Triggered",
        "MARKET"
      );
    } else if (next.takeProfit !== null && bar.high >= next.takeProfit) {
      const triggerPrice = bar.open >= next.takeProfit ? bar.open : next.takeProfit;
      next = executePaperFill(
        { ...next, stopLoss: null, takeProfit: null },
        "SELL",
        triggerPrice,
        false,
        bar.time,
        1,
        bar.open >= next.takeProfit ? "Take-Profit Gap Triggered" : "Take-Profit Triggered",
        "LIMIT"
      );
    }
  }

  // 2. Drop expired pending limits, then evaluate eligible limits (createdAt < bar.time)
  if (next.pendingLimits.length > 0) {
    const remaining: PendingLimitOrder[] = [];
    for (const lim of next.pendingLimits) {
      if (lim.expiresAt !== undefined && bar.time > lim.expiresAt) {
        continue; // expired
      }
      if (lim.createdAt >= bar.time) {
        remaining.push(lim); // cannot fill on placement bar or future bar
        continue;
      }

      const isBuyTrigger = lim.side === "BUY" && bar.low <= lim.limitPrice;
      const isSellTrigger = lim.side === "SELL" && bar.high >= lim.limitPrice;
      if (!isBuyTrigger && !isSellTrigger) {
        remaining.push(lim);
        continue;
      }

      const fillRaw =
        lim.side === "BUY"
          ? Math.min(lim.limitPrice, bar.open <= lim.limitPrice ? bar.open : lim.limitPrice)
          : Math.max(lim.limitPrice, bar.open >= lim.limitPrice ? bar.open : lim.limitPrice);

      try {
        next = executePaperFill(
          next,
          lim.side,
          fillRaw,
          false, // LIMIT fills never exceed BUY limit or fall below SELL limit
          bar.time,
          lim.fraction,
          `Limit ${lim.side} @ ${lim.limitPrice.toFixed(4)}`,
          "LIMIT"
        );
      } catch {
        remaining.push(lim);
      }
    }
    next = { ...next, pendingLimits: remaining };
  }

  return next;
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
