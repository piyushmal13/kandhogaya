import type { TradeExecution } from "../lib/forexMath";

export interface JournalEquityPoint {
  tradeId: string;
  closedAt: string;
  symbol: string;
  pnl: number;
  equity: number;
  peak: number;
  drawdownCurrency: number;
  drawdownPercent: number;
}

export interface JournalAnalytics {
  points: JournalEquityPoint[];
  startingBalance: number;
  finalEquity: number;
  netProfit: number;
  winRate: number;
  profitFactor: number;
  expectancy: number;
  maxDrawdownCurrency: number;
  maxDrawdownPercent: number;
  totalTrades: number;
}

export function calculateJournalAnalytics(startingBalance: number, trades: TradeExecution[]): JournalAnalytics {
  if (!Number.isFinite(startingBalance) || startingBalance < 0) {
    throw new Error("Starting balance must be a finite non-negative amount.");
  }
  const ordered = [...trades].sort((a, b) => a.closeTime.localeCompare(b.closeTime));
  let equity = startingBalance;
  let peak = startingBalance;
  let grossWins = 0;
  let grossLosses = 0;
  let wins = 0;
  let maxDrawdownCurrency = 0;
  let maxDrawdownPercent = 0;
  let netProfit = 0;

  const points = ordered.map((trade, index) => {
    const pnl = trade.pnl + (trade.commission ?? 0) + (trade.swap ?? 0);
    if (!Number.isFinite(pnl)) throw new Error(`Trade ${trade.ticket || index + 1} has invalid net P&L.`);
    equity += pnl;
    netProfit += pnl;
    if (pnl > 0) { grossWins += pnl; wins++; }
    else if (pnl < 0) grossLosses += Math.abs(pnl);
    peak = Math.max(peak, equity);
    const drawdownCurrency = Math.max(0, peak - equity);
    const drawdownPercent = peak > 0 ? drawdownCurrency / peak * 100 : 0;
    maxDrawdownCurrency = Math.max(maxDrawdownCurrency, drawdownCurrency);
    maxDrawdownPercent = Math.max(maxDrawdownPercent, drawdownPercent);
    return {
      tradeId: trade.id || trade.ticket || String(index + 1),
      closedAt: trade.closeTime,
      symbol: trade.symbol,
      pnl,
      equity,
      peak,
      drawdownCurrency,
      drawdownPercent
    };
  });

  const totalTrades = ordered.length;
  return {
    points, startingBalance, finalEquity: equity, netProfit,
    winRate: totalTrades ? wins / totalTrades * 100 : 0,
    profitFactor: grossLosses ? grossWins / grossLosses : grossWins > 0 ? Infinity : 0,
    expectancy: totalTrades ? netProfit / totalTrades : 0,
    maxDrawdownCurrency, maxDrawdownPercent, totalTrades
  };
}
