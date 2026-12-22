/**
 * IFX Research Studio — Read-Only Tradebook vs. Simulation Comparison (V6 Lane B6)
 * Strictly non-mutating: compares actual Tradebook summary metrics with simulated backtest results.
 * Never writes simulated records into customer Tradebook storage.
 */
import type { BacktestResult } from "./backtest";
import { computeExtendedMetrics } from "./metrics";

export type TradebookSourceClass = "MANUAL_SUMMARY" | "ACTUAL_CUSTOMER_LEDGER";

export interface ActualTradebookSummary {
  sourceClass?: TradebookSourceClass;
  closedTrades: number;
  netReturnPct: number | null;
  maxDrawdownPct: number | null;
  winRatePct: number | null;
  profitFactor: number | null;
  totalFees: number;
}

export interface TradebookVsSimulationDiff {
  actualLabel: TradebookSourceClass;
  simulatedLabel: "HISTORICAL_SIMULATION";
  tradeCountDelta: number;
  netReturnPctDelta: number | null;
  maxDrawdownPctDelta: number | null;
  winRatePctDelta: number | null;
  profitFactorDelta: number | null;
  totalFeesDelta: number | null;
}

function diffNullable(sim: number | null, actual: number | null): number | null {
  if (sim === null || actual === null || !Number.isFinite(sim) || !Number.isFinite(actual)) {
    return null;
  }
  return sim - actual;
}

export function compareTradebookWithSimulation(
  actual: ActualTradebookSummary,
  simulated: BacktestResult
): TradebookVsSimulationDiff {
  const simExt = computeExtendedMetrics(simulated.trades);
  const actualLabel: TradebookSourceClass =
    actual.sourceClass === "ACTUAL_CUSTOMER_LEDGER" ? "ACTUAL_CUSTOMER_LEDGER" : "MANUAL_SUMMARY";
  return {
    actualLabel,
    simulatedLabel: "HISTORICAL_SIMULATION",
    tradeCountDelta: simulated.metrics.closedTrades - actual.closedTrades,
    netReturnPctDelta: diffNullable(simulated.metrics.netReturnPct, actual.netReturnPct),
    maxDrawdownPctDelta: diffNullable(simulated.metrics.maxDrawdownPct, actual.maxDrawdownPct),
    winRatePctDelta: diffNullable(simulated.metrics.winRatePct, actual.winRatePct),
    profitFactorDelta: diffNullable(simExt.profitFactor, actual.profitFactor),
    totalFeesDelta: diffNullable(simulated.metrics.totalFees, actual.totalFees),
  };
}
