/**
 * IFX Research Studio — Extended Quantitative Metrics & Multi-Strategy Comparison
 * Zero fabricated values: undefined ratios (e.g., profit factor with zero loss) return `null`.
 */
import type { BacktestResult, BacktestTrade, Candle } from "./backtest";
import { runBacktest } from "./backtest";
import {
  donchianBreakoutStrategy,
  emaCrossoverStrategy,
  meanReversionZScoreStrategy,
  momentumRocStrategy,
  runStrategyBacktest,
  type StrategyExecutionParams,
} from "./strategies";

export interface ExtendedTradeMetrics {
  grossProfit: number;
  grossLoss: number;
  profitFactor: number | null;
  expectancy: number | null;
  avgWin: number | null;
  avgLoss: number | null;
  payoffRatio: number | null;
  maxConsecutiveWins: number;
  maxConsecutiveLosses: number;
}

export function computeExtendedMetrics(
  trades: readonly Pick<BacktestTrade, "pnl">[]
): ExtendedTradeMetrics {
  if (trades.length === 0) {
    return {
      grossProfit: 0,
      grossLoss: 0,
      profitFactor: null,
      expectancy: null,
      avgWin: null,
      avgLoss: null,
      payoffRatio: null,
      maxConsecutiveWins: 0,
      maxConsecutiveLosses: 0,
    };
  }

  let grossProfit = 0;
  let grossLoss = 0;
  let winCount = 0;
  let lossCount = 0;
  let curW = 0;
  let curL = 0;
  let maxW = 0;
  let maxL = 0;
  let totalPnl = 0;

  for (const t of trades) {
    totalPnl += t.pnl;
    if (t.pnl > 0) {
      grossProfit += t.pnl;
      winCount++;
      curW++;
      curL = 0;
      if (curW > maxW) maxW = curW;
    } else if (t.pnl < 0) {
      grossLoss += Math.abs(t.pnl);
      lossCount++;
      curL++;
      curW = 0;
      if (curL > maxL) maxL = curL;
    } else {
      curW = 0;
      curL = 0;
    }
  }

  const avgWin = winCount > 0 ? grossProfit / winCount : null;
  const avgLoss = lossCount > 0 ? grossLoss / lossCount : null;
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : null;
  const payoffRatio = avgWin !== null && avgLoss !== null && avgLoss > 0 ? avgWin / avgLoss : null;

  return {
    grossProfit,
    grossLoss,
    profitFactor,
    expectancy: totalPnl / trades.length,
    avgWin,
    avgLoss,
    payoffRatio,
    maxConsecutiveWins: maxW,
    maxConsecutiveLosses: maxL,
  };
}

export interface StrategyComparisonRow {
  id: string;
  version: string;
  name: string;
  result: BacktestResult;
  extended: ExtendedTradeMetrics;
}

/**
 * Evaluates all 5 deterministic IFX strategies on the exact same candle slice & cost model.
 * Returned sorted by netReturnPct descending; historical results never imply future performance.
 */
export function compareAllStrategies(
  candles: readonly Candle[],
  fastPeriod: number,
  slowPeriod: number,
  exec: StrategyExecutionParams
): StrategyComparisonRow[] {
  const rows: StrategyComparisonRow[] = [];
  const safeFast = Math.max(1, fastPeriod);
  const safeSlow = Math.max(safeFast + 1, slowPeriod);

  const candidates: Array<{ id: string; version: string; name: string; run: () => BacktestResult }> = [
    {
      id: "sma_crossover",
      version: "1.0.0",
      name: "SMA Crossover",
      run: () => runBacktest(candles, { fastPeriod: safeFast, slowPeriod: safeSlow, ...exec }),
    },
    {
      id: "ema_crossover",
      version: "1.0.0",
      name: "EMA Crossover",
      run: () => runStrategyBacktest(candles, emaCrossoverStrategy, { fastPeriod: safeFast, slowPeriod: safeSlow }, exec),
    },
    {
      id: "momentum_roc",
      version: "1.0.0",
      name: "Momentum ROC",
      run: () => runStrategyBacktest(candles, momentumRocStrategy, { lookback: safeSlow, entryPct: 1, exitPct: 0 }, exec),
    },
    {
      id: "mean_reversion_zscore",
      version: "1.0.0",
      name: "Mean Reversion Z-Score",
      run: () => runStrategyBacktest(candles, meanReversionZScoreStrategy, { period: Math.max(2, safeSlow), entryZ: 1.2, exitZ: 0 }, exec),
    },
    {
      id: "donchian_breakout",
      version: "1.0.0",
      name: "Donchian Breakout",
      run: () => runStrategyBacktest(candles, donchianBreakoutStrategy, { entryPeriod: Math.max(2, safeSlow), exitPeriod: safeFast }, exec),
    },
  ];

  for (const c of candidates) {
    try {
      const result = c.run();
      rows.push({
        id: c.id,
        version: c.version,
        name: c.name,
        result,
        extended: computeExtendedMetrics(result.trades),
      });
    } catch {
      // Skip only if a specific strategy requires more bars than provided
    }
  }

  return rows.sort((a, b) => b.result.metrics.netReturnPct - a.result.metrics.netReturnPct);
}
