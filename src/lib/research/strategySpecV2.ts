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
 * - Signals evaluate on bar close `i-1`, market entries/exits fill on open `i`.
 * - Intrabar SL/TP conflict is resolved conservatively (stop-loss checked before take-profit).
 */
export function runStrategySpecV2(candles: readonly Candle[], spec: StrategySpecV2): BacktestV2Result {
  if (candles.length < 3) {
    throw new Error("At least 3 candles are required for V2 simulation.");
  }
  if (spec.fastMa.period >= spec.slowMa.period) {
    throw new Error("Fast MA period must be strictly less than Slow MA period.");
  }

  const fast = spec.fastMa.kind === "ema"
    ? computeEMA(candles, spec.fastMa.period)
    : computeSMA(candles, spec.fastMa.period);
  const slow = spec.slowMa.kind === "ema"
    ? computeEMA(candles, spec.slowMa.period)
    : computeSMA(candles, spec.slowMa.period);
  const rsi = spec.rsiFilter ? computeRSI(candles, spec.rsiFilter.period) : null;

  const initialCapital = spec.initialCapital ?? 10_000;
  const feeRate = (spec.feeBps ?? 1) / 10_000;
  const slipRate = (spec.slippageBps ?? 1) / 10_000;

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
    const prev = candles[i - 1];
    const bar = candles[i];
    const day = utcDayKey(bar.time);
    if (day !== currentDay) {
      currentDay = day;
      dayStartEquity = qty > 0 ? qty * bar.open : cash;
      dailyLocked = false;
    }

    // Check intrabar risk exits FIRST when holding a position (conservative SL before TP)
    if (qty > 0) {
      peakPrice = Math.max(peakPrice, bar.high);
      const slLevel = spec.stopLossPct ? entryPrice * (1 - spec.stopLossPct / 100) : null;
      const trailLevel = spec.trailingStopPct ? peakPrice * (1 - spec.trailingStopPct / 100) : null;
      const effectiveStop =
        slLevel !== null && trailLevel !== null
          ? Math.max(slLevel, trailLevel)
          : slLevel ?? trailLevel;
      const effectiveReason: ExitReason =
        trailLevel !== null && (slLevel === null || trailLevel > slLevel) ? "trailing_stop" : "stop_loss";
      const tpLevel = spec.takeProfitPct ? entryPrice * (1 + spec.takeProfitPct / 100) : null;

      if (effectiveStop !== null && bar.low <= effectiveStop) {
        const stopFill = bar.open < effectiveStop ? bar.open : effectiveStop;
        closePosition(bar.time, stopFill, effectiveReason);
      } else if (tpLevel !== null && bar.high >= tpLevel) {
        const tpFill = bar.open > tpLevel ? bar.open : tpLevel;
        closePosition(bar.time, tpFill, "take_profit");
      }
    }

    // Evaluate MA crossover signal on previous closed bar `i - 1`
    const fPrev = fast[i - 1];
    const sPrev = slow[i - 1];
    const fPrev2 = i >= 2 ? fast[i - 2] : null;
    const sPrev2 = i >= 2 ? slow[i - 2] : null;

    if (fPrev !== null && sPrev !== null && fPrev2 !== null && sPrev2 !== null) {
      const bullCross = fPrev2 <= sPrev2 && fPrev > sPrev;
      const bearCross = fPrev2 >= sPrev2 && fPrev < sPrev;
      const rsiOk = !spec.rsiFilter || (rsi?.[i - 1] !== null && rsi![i - 1]! <= spec.rsiFilter.maxEntryRsi);

      if (qty > 0 && bearCross) {
        closePosition(bar.time, bar.open, "signal");
      } else if (qty === 0 && bullCross && rsiOk && !dailyLocked && isInSession(prev.time, spec.sessionFilterUtc)) {
        const fill = bar.open * (1 + slipRate);
        entryFee = cash * feeRate;
        totalFees += entryFee;
        const netCapital = cash - entryFee;
        qty = netCapital / fill;
        entryPrice = fill;
        entryTime = bar.time;
        peakPrice = fill;
        cash = 0;
      }
    }

    // Daily loss circuit breaker evaluated at close
    const equity = qty > 0 ? qty * bar.close : cash;
    if (spec.maxDailyLossPct && dayStartEquity > 0) {
      const dayDdPct = ((dayStartEquity - equity) / dayStartEquity) * 100;
      if (dayDdPct >= spec.maxDailyLossPct) {
        dailyLocked = true;
        if (qty > 0) closePosition(bar.time, bar.close, "daily_loss_guard");
      }
    }

    const eqAfter = qty > 0 ? qty * bar.close : cash;
    equityCurve.push({ time: bar.time, equity: Number(eqAfter.toFixed(2)) });
    peakEquity = Math.max(peakEquity, eqAfter);
    if (peakEquity > 0) {
      maxDrawdownPct = Math.max(maxDrawdownPct, ((peakEquity - eqAfter) / peakEquity) * 100);
    }
  }

  let openPosition = false;
  if (qty > 0) {
    openPosition = true;
    const last = candles[candles.length - 1];
    closePosition(last.time, last.close, "final_close");
    equityCurve[equityCurve.length - 1] = { time: last.time, equity: Number(cash.toFixed(2)) };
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
    openPosition,
    exitBreakdown,
    assumptions: [
      `Spec V2 (${spec.fastMa.kind.toUpperCase()} ${spec.fastMa.period} / ${spec.slowMa.kind.toUpperCase()} ${spec.slowMa.period})`,
      "Long-only, full-equity position sizing",
      "Signals evaluated on bar close (i-1); entries fill at next bar open (i)",
      "Intrabar SL/TP conflict resolved conservatively (stop-loss checked before take-profit)",
      spec.stopLossPct ? `Price Stop-Loss: ${spec.stopLossPct}%` : "No fixed stop-loss %",
      spec.takeProfitPct ? `Price Take-Profit: ${spec.takeProfitPct}%` : "No fixed take-profit %",
      spec.sessionFilterUtc
        ? `UTC Session Filter: ${spec.sessionFilterUtc.startHour}:00–${spec.sessionFilterUtc.endHour}:00 UTC`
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
