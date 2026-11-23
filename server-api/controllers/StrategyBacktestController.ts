import { Request, Response } from 'express';
import { executeStrategyBacktest } from '../../src/services/strategyBacktestService';
import { logger } from '../config';

export class StrategyBacktestController {
  /**
   * POST /api/auditor/backtest
   * Compiles plain-English strategy description, loads authentic historical OHLCV bars,
   * and runs deterministic backtest simulation with verified metrics.
   */
  static async runBacktest(req: Request, res: Response): Promise<void> {
    try {
      const { strategy_prompt, symbol = 'XAUUSD', timeframe = '1h' } = req.body || {};

      if (!strategy_prompt || typeof strategy_prompt !== 'string' || strategy_prompt.trim().length < 5) {
        res.status(400).json({
          success: false,
          data: null,
          error: 'Strategy description must be at least 5 characters long.',
          meta: {}
        });
        return;
      }

      const cleanSymbol = String(symbol).toUpperCase().replace('/', '').trim();
      const validSymbols = ['XAUUSD', 'EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'BTCUSD'];
      const chosenSymbol = validSymbols.includes(cleanSymbol) ? cleanSymbol : 'XAUUSD';

      const cleanTimeframe = String(timeframe).toLowerCase().trim();
      const validTimeframes = ['15m', '1h', '4h', '1d'];
      const chosenTimeframe = validTimeframes.includes(cleanTimeframe) ? cleanTimeframe : '1h';

      const result = await executeStrategyBacktest(
        strategy_prompt.trim(),
        chosenSymbol,
        chosenTimeframe
      );

      res.status(200).json({
        success: true,
        data: result,
        error: null,
        meta: {
          simulated_bars: result.candle_count,
          computed_at: new Date().toISOString()
        }
      });
    } catch (err: any) {
      logger.error({ err }, 'Error in StrategyBacktestController.runBacktest');
      res.status(500).json({
        success: false,
        data: null,
        error: err.message || 'Failed to execute strategy backtest',
        meta: {}
      });
    }
  }
}
