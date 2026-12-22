import { describe, it, expect } from 'vitest';
import { calculatePerformanceMetrics, calculateLotSize, TradeExecution } from '../lib/forexMath';

describe('Deterministic Forex Mathematics Engine', () => {
  // Test Dataset verified from ifx-os/audit/FINANCIAL_CALCULATION_TEST_SPEC.md
  const sampleTrades: TradeExecution[] = [
    {
      ticket: '1001',
      symbol: 'EURUSD',
      direction: 'BUY',
      lots: 1.0,
      openTime: '2026-03-01T08:00:00Z',
      closeTime: '2026-03-01T12:00:00Z',
      openPrice: 1.0800,
      closePrice: 1.0850,
      pnl: 500.00
    },
    {
      ticket: '1002',
      symbol: 'GBPUSD',
      direction: 'SELL',
      lots: 1.0,
      openTime: '2026-03-02T09:00:00Z',
      closeTime: '2026-03-02T14:00:00Z',
      openPrice: 1.3000,
      closePrice: 1.3030,
      pnl: -300.00
    },
    {
      ticket: '1003',
      symbol: 'XAUUSD',
      direction: 'BUY',
      lots: 0.5,
      openTime: '2026-03-03T10:00:00Z',
      closeTime: '2026-03-03T16:00:00Z',
      openPrice: 2700.0,
      closePrice: 2716.0,
      pnl: 800.00
    },
    {
      ticket: '1004',
      symbol: 'USDJPY',
      direction: 'BUY',
      lots: 1.0,
      openTime: '2026-03-04T08:00:00Z',
      closeTime: '2026-03-04T11:00:00Z',
      openPrice: 154.00,
      closePrice: 153.60,
      pnl: -400.00
    },
    {
      ticket: '1005',
      symbol: 'EURUSD',
      direction: 'SELL',
      lots: 1.0,
      openTime: '2026-03-05T09:00:00Z',
      closeTime: '2026-03-05T13:00:00Z',
      openPrice: 1.0850,
      closePrice: 1.0870,
      pnl: -200.00
    },
    {
      ticket: '1006',
      symbol: 'AUDUSD',
      direction: 'BUY',
      lots: 1.0,
      openTime: '2026-03-06T08:00:00Z',
      closeTime: '2026-03-06T15:00:00Z',
      openPrice: 0.6500,
      closePrice: 0.6560,
      pnl: 600.00
    }
  ];

  it('matches hand-verified test vectors for 6-trade sequence', () => {
    const startingBalance = 10000.00;
    const metrics = calculatePerformanceMetrics(startingBalance, sampleTrades);

    expect(metrics.totalTrades).toBe(6);
    expect(metrics.winningTrades).toBe(3);
    expect(metrics.losingTrades).toBe(3);
    expect(metrics.winRate).toBe(50.00);

    // P&L Checks
    expect(metrics.totalGrossProfit).toBe(1900.00);
    expect(metrics.totalGrossLoss).toBe(900.00);
    expect(metrics.netRealizedPnL).toBe(1000.00);
    expect(metrics.finalBalance).toBe(11000.00);

    // Profit Factor & Expectancy
    expect(metrics.profitFactor).toBe(2.11);
    expect(metrics.averageWin).toBe(633.33);
    expect(metrics.averageLoss).toBe(300.00);
    expect(metrics.expectancy).toBe(166.67);

    // Drawdown Checks
    expect(metrics.maxDrawdownDollar).toBe(600.00);
    expect(metrics.maxDrawdownPercent).toBe(5.45);
  });

  it('calculates position lot sizing accurately', () => {
    // $10,000 account, 1% risk ($100), 20 pips stop, EURUSD standard ($10/pip) -> 0.50 lots
    const res = calculateLotSize(10000, 1.0, 20, 10.0);
    expect(res.riskAmount).toBe(100.00);
    expect(res.lotSize).toBe(0.50);
  });

  it('returns zero lots when the broker minimum would exceed the loss budget', () => {
    expect(calculateLotSize(100, 1, 20, 10)).toEqual({
      lotSize: 0, riskAmount: 1, estimatedLoss: 0, minimumLoss: 2,
    });
  });

  it('accounts for costs and rounds down from the broker minimum in valid increments', () => {
    const result = calculateLotSize(10_000, 1, 20, 10, {
      minimumLots: 0.03, lotStep: 0.05, costsPerLot: 10,
    });
    expect(result.lotSize).toBe(0.43);
    expect(result.estimatedLoss).toBeCloseTo(90.3);
    expect(0.48 * 210).toBeGreaterThan(result.riskAmount);
  });

  it('does not generate a position from non-finite or invalid parameters', () => {
    expect(calculateLotSize(Infinity, 1, 20, 10).lotSize).toBe(0);
    expect(calculateLotSize(10_000, 1, 20, 10, { lotStep: 0 }).lotSize).toBe(0);
  });
});
