/**
 * IFX Strategy Specification V2 — Risk Controls, Session Filter & Deterministic Execution
 * Supports stop-loss, take-profit, trailing stop, UTC session filter, daily loss guard,
 * and conservative intrabar ambiguity ordering (stop-loss checked before take-profit).
 */

import type { BacktestResult, BacktestTrade, Candle, EquityPoint } from "./backtest";
import { computeEMA, computeSMA, computeRSI } from "./indicators";

export type ExitReason =
  | "signal"
  | "stop_loss"
  | "take_profit"
  | "trailing_stop"
  | "daily_loss_guard"
  | "final_close";

export interface SessionFilterUtc {
  startHour: number; // 0..23 inclusive
  endHour: number;   // 1..24 exclusive
  weekdays?: number[]; // 0=Sun..6=Sat
}

export interface StrategySpecV2 {
  version: "2.0.0";
  name: string;
  fastMa: { kind: "sma" | "ema"; period: number };
  slowMa: { kind: "sma" | "ema"; period: number };
  rsiFilter?: { period: number; maxEntryRsi: number };
  exitOnOppositeCross?: boolean;
  stopLossPct?: number;
  takeProfitPct?: number;
  trailingStopPct?: number;
  sessionFilterUtc?: SessionFilterUtc;
  maxDailyLossPct?: number;
  initialCapital?: number;
  feeBps?: number;
  slippageBps?: number;
}

export interface TradeV2 {
  entryTime: number;
  exitTime: number;
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  fees: number;
  pnlUsd: number;
  returnPct: number;
  exitReason: ExitReason;
}

export interface BacktestV2Result {
  classification: "HISTORICAL_SIMULATION";
  version: "2.0.0";
  trades: TradeV2[];
  equityCurve: EquityPoint[];
  finalEquity: number;
  totalReturnPct: number;
  maxDrawdownPct: number;
  winRatePct: number;
  totalFees: number;
  openPosition: boolean;
  exitBreakdown: Record<ExitReason, number>;
  assumptions: string[];
}

function isInSession(unixSeconds: number, filter?: SessionFilterUtc): boolean {
  if (!filter) return true;
  const d = new Date(unixSeconds * 1000);
  const hour = d.getUTCHours();
  const day = d.getUTCDay();
  if (filter.weekdays && filter.weekdays.length > 0 && !filter.weekdays.includes(day)) return false;
  if (filter.startHour <= filter.endHour) {
    return hour >= filter.startHour && hour < filter.endHour;
  }
  return hour >= filter.startHour || hour < filter.endHour;
}

function utcDayKey(unixSeconds: number): string {
  return new Date(unixSeconds * 1000).toISOString().slice(0, 10);
}

/**
 * Runs deterministic long-only V2 simulation:
 * Signals from the prior close fill at the next open. Protective orders apply
 * after scheduled fills, including on the entry bar. Trailing stops use prices
 * known by the open. If both intrabar levels are touched, the stop fills first.
 */
export function runStrategySpecV2(candles: readonly Candle[], spec: StrategySpecV2): BacktestV2Result {
  if (!Number.isInteger(spec.fastMa.period) || !Number.isInteger(spec.slowMa.period) ||
      spec.fastMa.period < 1 || spec.fastMa.period >= spec.slowMa.period) {
    throw new Error("Moving-average periods must be positive integers with fast less than slow.");
  }
  const minimumBars = Math.max(spec.slowMa.period + 2, spec.rsiFilter ? spec.rsiFilter.period + 2 : 0);
  if (candles.length < minimumBars) {
    throw new Error(`Each simulation segment needs at least ${minimumBars} candles for warmup and an eligible fill.`);
  }

  const initialCapital = spec.initialCapital ?? 10_000;
  const feeBps = spec.feeBps ?? 1;
  const slippageBps = spec.slippageBps ?? 1;
  if (!Number.isFinite(initialCapital) || initialCapital < 0.01 || initialCapital > 1_000_000_000) {
    throw new Error("Initial capital must be between 0.01 and 1,000,000,000.");
  }
  for (const [label, value] of [["Fee", feeBps], ["Slippage", slippageBps]] as const) {
    if (!Number.isFinite(value) || value < 0 || value > 1_000) {
      throw new Error(`${label} must be between 0 and 1000 basis points.`);
    }
  }
  for (const [label, value] of [
    ["Stop-loss", spec.stopLossPct],
    ["Take-profit", spec.takeProfitPct],
    ["Trailing stop", spec.trailingStopPct],
    ["Max daily loss", spec.maxDailyLossPct],
  ] as const) {
    if (value !== undefined && (!Number.isFinite(value) || value <= 0 || value >= 100)) {
      throw new Error(`${label} percentage must be greater than 0 and less than 100.`);
    }
  }

  const fast = spec.fastMa.kind === "ema"
    ? computeEMA(candles, spec.fastMa.period)
    : computeSMA(candles, spec.fastMa.period);
  const slow = spec.slowMa.kind === "ema"
    ? computeEMA(candles, spec.slowMa.period)
    : computeSMA(candles, spec.slowMa.period);
  const rsi = spec.rsiFilter ? computeRSI(candles, spec.rsiFilter.period) : null;
  const feeRate = feeBps / 10_000;
  const slipRate = slippageBps / 10_000;

  let cash = initialCapital;
  let qty = 0;
  let entryPrice = 0;
  let entryFee = 0;
  let entryTime = 0;
  let peakPrice = 0;
  let peakEquity = initialCapital;
  let maxDrawdownPct = 0;
  let totalFees = 0;
  let currentDay = "";
  let dayStartEquity = initialCapital;
  let dailyLocked = false;
  let dailyExitPending = false;
  let previousEquity = initialCapital;

  const trades: TradeV2[] = [];
  const equityCurve: EquityPoint[] = [{ time: candles[0].time, equity: initialCapital }];
  const exitBreakdown: Record<ExitReason, number> = {
    signal: 0,
    stop_loss: 0,
    take_profit: 0,
    trailing_stop: 0,
    daily_loss_guard: 0,
    final_close: 0,
  };

  const closePosition = (exitTime: number, rawExitPrice: number, reason: ExitReason) => {
    const fill = rawExitPrice * (1 - slipRate);
    const grossProceeds = qty * fill;
    const exitFee = grossProceeds * feeRate;
    const proceeds = grossProceeds - exitFee;
    const cost = qty * entryPrice + entryFee;
    const pnlUsd = proceeds - cost;
    const fees = entryFee + exitFee;
    totalFees += exitFee;
    trades.push({
      entryTime,
      exitTime,
      entryPrice,
      exitPrice: fill,
      quantity: qty,
      fees: Number(fees.toFixed(4)),
      pnlUsd: Number(pnlUsd.toFixed(2)),
      returnPct: cost > 0 ? Number(((pnlUsd / cost) * 100).toFixed(2)) : 0,
      exitReason: reason,
    });
    exitBreakdown[reason] += 1;
    cash = proceeds;
    qty = 0;
    entryPrice = 0;
    entryFee = 0;
    peakPrice = 0;
  };

  for (let i = 1; i < candles.length; i += 1) {
    const bar = candles[i];
    const day = utcDayKey(bar.time);
    if (day !== currentDay) {
      currentDay = day;
      dayStartEquity = previousEquity;
      dailyLocked = false;
    }

    // The scheduled open is known before the high and low of this bar.
    const guardExitNow = dailyExitPending && qty > 0;
    if (guardExitNow) closePosition(bar.time, bar.open, "daily_loss_guard");
    dailyExitPending = false;

    const fPrev = fast[i - 1];
    const sPrev = slow[i - 1];
    const fPrev2 = i >= 2 ? fast[i - 2] : null;
    const sPrev2 = i >= 2 ? slow[i - 2] : null;
    if (!guardExitNow && fPrev !== null && sPrev !== null && fPrev2 !== null && sPrev2 !== null) {
      const bullCross = fPrev2 <= sPrev2 && fPrev > sPrev;
      const bearCross = fPrev2 >= sPrev2 && fPrev < sPrev;
      const priorRsi = rsi?.[i - 1] ?? null;
      const rsiOk = !spec.rsiFilter || (priorRsi !== null && priorRsi <= spec.rsiFilter.maxEntryRsi);

      if (qty > 0 && bearCross && spec.exitOnOppositeCross !== false) {
        closePosition(bar.time, bar.open, "signal");
      } else if (qty === 0 && bullCross && rsiOk && !dailyLocked && isInSession(bar.time, spec.sessionFilterUtc)) {
        const fill = bar.open * (1 + slipRate);
        const notional = cash / (1 + feeRate);
        qty = notional / fill;
        entryFee = notional * feeRate;
        totalFees += entryFee;
        entryPrice = fill;
        entryTime = bar.time;
        peakPrice = fill;
        cash = 0;
      }
    }

    if (qty > 0) {
      const knownPeak = Math.max(peakPrice, bar.open);
      const slLevel = spec.stopLossPct ? entryPrice * (1 - spec.stopLossPct / 100) : null;
      const trailLevel = spec.trailingStopPct ? knownPeak * (1 - spec.trailingStopPct / 100) : null;
      const effectiveStop = slLevel !== null && trailLevel !== null
        ? Math.max(slLevel, trailLevel)
        : slLevel ?? trailLevel;
      const effectiveReason: ExitReason =
        trailLevel !== null && (slLevel === null || trailLevel > slLevel) ? "trailing_stop" : "stop_loss";
      const tpLevel = spec.takeProfitPct ? entryPrice * (1 + spec.takeProfitPct / 100) : null;

      if (effectiveStop !== null && bar.open <= effectiveStop) {
        closePosition(bar.time, bar.open, effectiveReason);
      } else if (tpLevel !== null && bar.open >= tpLevel) {
        closePosition(bar.time, bar.open, "take_profit");
      } else if (effectiveStop !== null && bar.low <= effectiveStop) {
        closePosition(bar.time, effectiveStop, effectiveReason);
      } else if (tpLevel !== null && bar.high >= tpLevel) {
        closePosition(bar.time, tpLevel, "take_profit");
      } else {
        // An OHLC bar cannot tell us whether its high occurred before its low.
        peakPrice = Math.max(knownPeak, bar.high);
      }
    }

    if (qty > 0 && i === candles.length - 1) {
      closePosition(bar.time, bar.close, "final_close");
    }

    const equity = qty > 0 ? qty * bar.close : cash;
    if (spec.maxDailyLossPct && dayStartEquity > 0 &&
        ((dayStartEquity - equity) / dayStartEquity) * 100 >= spec.maxDailyLossPct) {
      dailyLocked = true;
      dailyExitPending = qty > 0;
    }

    equityCurve.push({ time: bar.time, equity: Number(equity.toFixed(2)) });
    peakEquity = Math.max(peakEquity, equity);
    maxDrawdownPct = Math.max(maxDrawdownPct, ((peakEquity - equity) / peakEquity) * 100);
    previousEquity = equity;
  }

  const finalEquity = Number(cash.toFixed(2));
  const wins = trades.filter((t) => t.pnlUsd > 0).length;

  return {
    classification: "HISTORICAL_SIMULATION",
    version: "2.0.0",
    trades,
    equityCurve,
    finalEquity,
    totalReturnPct: Number((((finalEquity - initialCapital) / initialCapital) * 100).toFixed(2)),
    maxDrawdownPct: Number(maxDrawdownPct.toFixed(2)),
    winRatePct: trades.length > 0 ? Number(((wins / trades.length) * 100).toFixed(1)) : 0,
    totalFees: Number(totalFees.toFixed(4)),
    openPosition: false,
    exitBreakdown,
    assumptions: [
      `Spec V2 (${spec.fastMa.kind.toUpperCase()} ${spec.fastMa.period} / ${spec.slowMa.kind.toUpperCase()} ${spec.slowMa.period})`,
      "Long-only, full-equity position sizing",
      "Signals from the prior close execute at the next open before protective orders",
      "Protective orders apply from the entry bar. Opening gaps fill at the open. If both levels are later touched, the stop fills first",
      "Trailing stops use the previous high-water mark and current open; the current high updates the next bar's stop",
      "Daily loss is measured from prior day equity. A breached guard closes at the next open",
      "Any remaining position is closed at the last bar's close and includes exit costs",
      spec.exitOnOppositeCross === false ? "No opposite-cross exit" : "Exit on the opposite cross",
      spec.stopLossPct ? `Price Stop-Loss: ${spec.stopLossPct}%` : "No fixed stop-loss %",
      spec.takeProfitPct ? `Price Take-Profit: ${spec.takeProfitPct}%` : "No fixed take-profit %",
      spec.sessionFilterUtc
        ? `Entry open must fall in ${spec.sessionFilterUtc.startHour}:00–${spec.sessionFilterUtc.endHour}:00 UTC`
        : "All UTC hours eligible",
      `Symmetric fee ${spec.feeBps ?? 1} bps and slippage ${spec.slippageBps ?? 1} bps per side`,
    ],
  };
}

/**
 * Adapts a StrategySpecV2 result cleanly to the canonical BacktestResult contract
 * used by ResearchChart, ResearchEquityChart, Tradebook Diff, and reports.
 */
export function runStrategySpecV2AsBacktestResult(
  candles: readonly Candle[],
  spec: StrategySpecV2
): { result: BacktestResult; exitBreakdown: Record<ExitReason, number> } {
  const v2 = runStrategySpecV2(candles, spec);
  const trades: BacktestTrade[] = v2.trades.map((t) => ({
    entryTime: t.entryTime,
    exitTime: t.exitTime,
    entryPrice: t.entryPrice,
    exitPrice: t.exitPrice,
    quantity: t.quantity,
    pnl: t.pnlUsd,
    returnPct: t.returnPct,
    fees: t.fees,
  }));
  return {
    result: {
      trades,
      equityCurve: v2.equityCurve,
      metrics: {
        initialCapital: spec.initialCapital ?? 10_000,
        finalEquity: v2.finalEquity,
        netReturnPct: v2.totalReturnPct,
        maxDrawdownPct: v2.maxDrawdownPct,
        closedTrades: trades.length,
        winRatePct: trades.length > 0 ? v2.winRatePct : null,
        totalFees: v2.totalFees,
        openPosition: v2.openPosition,
      },
      assumptions: v2.assumptions,
    },
    exitBreakdown: v2.exitBreakdown,
  };
}
