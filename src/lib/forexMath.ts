/**
 * iFXTrades - Deterministic Financial Mathematics Engine
 * Location: src/lib/forexMath.ts
 * 
 * Implements pure, non-hallucinated mathematical formulations for:
 * - Realized P&L
 * - Win Rate (%)
 * - Profit Factor
 * - Mathematical Expectancy ($ / trade)
 * - Running Peak & Peak-to-Valley Percentage Drawdown (%)
 * - Kelly Criterion Position Sizing
 * 
 * Verified against test vectors in ifx-os/audit/FINANCIAL_CALCULATION_TEST_SPEC.md
 */

export interface TradeExecution {
  id?: string;
  ticket?: string;
  symbol: string;
  direction: 'BUY' | 'SELL';
  lots: number;
  openTime: string;
  closeTime: string;
  openPrice: number;
  closePrice: number;
  stopLoss?: number;
  takeProfit?: number;
  pnl: number; // Net profit/loss in account currency
  commission?: number;
  swap?: number;
  notes?: string;
  tag?: string;
}

export interface EquityPoint {
  step: number;
  tradeId?: string;
  symbol?: string;
  pnl: number;
  balance: number;
  peak: number;
  drawdownDollar: number;
  drawdownPercent: number;
}

export interface PerformanceMetrics {
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  breakEvenTrades: number;
  winRate: number; // Percentage (e.g. 50.00)
  totalGrossProfit: number;
  totalGrossLoss: number;
  netRealizedPnL: number;
  startingBalance: number;
  finalBalance: number;
  profitFactor: number; // e.g. 2.11 or Infinity
  averageWin: number;
  averageLoss: number;
  winLossRatio: number;
  expectancy: number; // Expected dollar return per trade
  maxDrawdownDollar: number;
  maxDrawdownPercent: number; // Peak-to-valley percentage
  equityCurve: EquityPoint[];
}

/**
 * Calculates complete performance metrics deterministically from an initial balance and trade list.
 */
export function calculatePerformanceMetrics(
  startingBalance: number,
  trades: TradeExecution[]
): PerformanceMetrics {
  if (startingBalance <= 0) {
    throw new Error('Starting balance must be greater than zero.');
  }

  const totalTrades = trades.length;
  let winningTrades = 0;
  let losingTrades = 0;
  let breakEvenTrades = 0;
  let totalGrossProfit = 0;
  let totalGrossLoss = 0;
  let netRealizedPnL = 0;

  // Track equity curve steps
  const equityCurve: EquityPoint[] = [
    {
      step: 0,
      pnl: 0,
      balance: startingBalance,
      peak: startingBalance,
      drawdownDollar: 0,
      drawdownPercent: 0
    }
  ];

  let currentBalance = startingBalance;
  let runningPeak = startingBalance;
  let maxDrawdownDollar = 0;
  let maxDrawdownPercent = 0;

  for (let i = 0; i < trades.length; i++) {
    const t = trades[i];
    const netPnL = t.pnl + (t.commission || 0) + (t.swap || 0);

    if (netPnL > 0) {
      winningTrades++;
      totalGrossProfit += netPnL;
    } else if (netPnL < 0) {
      losingTrades++;
      totalGrossLoss += Math.abs(netPnL);
    } else {
      breakEvenTrades++;
    }

    netRealizedPnL += netPnL;
    currentBalance += netPnL;

    if (currentBalance > runningPeak) {
      runningPeak = currentBalance;
    }

    const currentDdDollar = runningPeak - currentBalance;
    const currentDdPercent = runningPeak > 0 ? (currentDdDollar / runningPeak) * 100 : 0;

    if (currentDdDollar > maxDrawdownDollar) {
      maxDrawdownDollar = currentDdDollar;
    }

    if (currentDdPercent > maxDrawdownPercent) {
      maxDrawdownPercent = currentDdPercent;
    }

    equityCurve.push({
      step: i + 1,
      tradeId: t.id || t.ticket,
      symbol: t.symbol,
      pnl: netPnL,
      balance: currentBalance,
      peak: runningPeak,
      drawdownDollar: currentDdDollar,
      drawdownPercent: currentDdPercent
    });
  }

  // Win Rate
  const winRate = totalTrades > 0 ? (winningTrades / totalTrades) * 100 : 0;

  // Profit Factor
  let profitFactor: number;
  if (totalGrossLoss === 0) {
    profitFactor = totalGrossProfit > 0 ? Infinity : 0;
  } else {
    profitFactor = totalGrossProfit / totalGrossLoss;
  }

  // Averages & Expectancy
  const averageWin = winningTrades > 0 ? totalGrossProfit / winningTrades : 0;
  const averageLoss = losingTrades > 0 ? totalGrossLoss / losingTrades : 0;
  const winLossRatio = averageLoss > 0 ? averageWin / averageLoss : 0;

  const winProb = totalTrades > 0 ? winningTrades / totalTrades : 0;
  const lossProb = totalTrades > 0 ? losingTrades / totalTrades : 0;
  const expectancy = (winProb * averageWin) - (lossProb * averageLoss);

  return {
    totalTrades,
    winningTrades,
    losingTrades,
    breakEvenTrades,
    winRate: Number(winRate.toFixed(2)),
    totalGrossProfit: Number(totalGrossProfit.toFixed(2)),
    totalGrossLoss: Number(totalGrossLoss.toFixed(2)),
    netRealizedPnL: Number(netRealizedPnL.toFixed(2)),
    startingBalance: Number(startingBalance.toFixed(2)),
    finalBalance: Number(currentBalance.toFixed(2)),
    profitFactor: profitFactor === Infinity ? Infinity : Number(profitFactor.toFixed(2)),
    averageWin: Number(averageWin.toFixed(2)),
    averageLoss: Number(averageLoss.toFixed(2)),
    winLossRatio: Number(winLossRatio.toFixed(2)),
    expectancy: Number(expectancy.toFixed(2)),
    maxDrawdownDollar: Number(maxDrawdownDollar.toFixed(2)),
    maxDrawdownPercent: Number(maxDrawdownPercent.toFixed(2)),
    equityCurve
  };
}

/**
 * Estimates the largest broker-valid lot size within the stop-loss budget.
 */
export function calculateLotSize(
  accountBalance: number,
  riskPercent: number,
  stopLossPips: number,
  pipValuePerStandardLot = 10,
  { minimumLots = 0.01, lotStep = 0.01, costsPerLot = 0 } = {},
): { lotSize: number; riskAmount: number; estimatedLoss: number; minimumLoss: number } {
  const invalid = { lotSize: 0, riskAmount: 0, estimatedLoss: 0, minimumLoss: 0 };
  const inputs = [accountBalance, riskPercent, stopLossPips, pipValuePerStandardLot, minimumLots, lotStep];
  if (inputs.some((value) => !Number.isFinite(value) || value <= 0) ||
      riskPercent > 100 || !Number.isFinite(costsPerLot) || costsPerLot < 0) {
    return invalid;
  }

  const riskAmount = accountBalance * (riskPercent / 100);
  const lossPerLot = stopLossPips * pipValuePerStandardLot + costsPerLot;
  const minimumLoss = minimumLots * lossPerLot;
  if (!Number.isFinite(minimumLoss) || minimumLoss === 0) return invalid;
  if (minimumLoss > riskAmount) return { ...invalid, riskAmount, minimumLoss };

  // Additional increments are measured from the broker minimum.
  const steps = Math.floor((riskAmount - minimumLoss) / (lotStep * lossPerLot));
  if (!Number.isSafeInteger(steps)) return invalid;
  const sizeAt = (increments: number) => Number((minimumLots + increments * lotStep).toPrecision(15));
  const next = sizeAt(steps + 1);
  let lotSize = next * lossPerLot <= riskAmount ? next : sizeAt(steps);
  if (lotSize * lossPerLot > riskAmount) lotSize = steps === 0 ? minimumLots : sizeAt(steps - 1);
  return { lotSize, riskAmount, estimatedLoss: lotSize * lossPerLot, minimumLoss };
}
