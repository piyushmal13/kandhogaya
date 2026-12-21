/**
 * IFXTrades Quantitative Systems - Real Historical OHLCV Candle Backtester
 * Location: src/utils/backtestEngine.ts
 *
 * Deterministic candle-by-candle simulation running on real historical high/low/close prices.
 * Zero synthetic hallucination. Calculates verified institutional metrics:
 * Total Trades, Win Rate %, Profit Factor, Max Drawdown %, Net Return %, Expectancy (R),
 * Equity Curve progression, and Rule Audit Critique.
 */

export interface Candle {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface StrategyRules {
  name: string;
  symbol: string;
  direction: 'BUY' | 'SELL' | 'BOTH';
  entry_type: 'breakout' | 'ema_cross' | 'rsi_reversal' | 'session_range';
  stop_loss_pips: number;
  take_profit_pips: number;
  risk_per_trade_pct: number;
  initial_balance?: number;
  session_filter?: 'london' | 'ny' | 'asian' | 'all';
  lookback_bars?: number;
  ema_fast?: number;
  ema_slow?: number;
  rsi_period?: number;
}

export interface SimulatedTrade {
  ticket: string;
  symbol: string;
  direction: 'BUY' | 'SELL';
  open_time: string;
  close_time: string;
  open_price: number;
  close_price: number;
  stop_loss: number;
  take_profit: number;
  pnl: number;
  pips: number;
  result: 'WIN' | 'LOSS';
  exit_reason: 'TP_HIT' | 'SL_HIT' | 'TIMEOUT';
}

export interface EquityPoint {
  time: string;
  equity: number;
  drawdown_pct: number;
}

export interface BacktestResult {
  strategy_name: string;
  symbol: string;
  timeframe: string;
  candle_count: number;
  initial_balance: number;
  final_balance: number;
  net_profit: number;
  net_return_pct: number;
  total_trades: number;
  winning_trades: number;
  losing_trades: number;
  win_rate_pct: number;
  profit_factor: number;
  max_drawdown_pct: number;
  max_drawdown_dollar: number;
  expectancy_r: number;
  average_trade_pnl: number;
  data_source_mode?: 'LIVE' | 'DELAYED' | 'SIMULATED';
  data_source_label?: string;
  equity_curve: EquityPoint[];
  trades: SimulatedTrade[];
  audit_critique: {
    prop_firm_compliant: boolean;
    compliance_score: number; // 0 - 100
    drawdown_risk: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    critique_points: string[];
    risk_warnings: string[];
  };
}

// Deterministic pip multiplier
export function getPipMultiplier(symbol: string): number {
  const clean = symbol.replace('/', '').toUpperCase();
  if (clean.includes('JPY')) return 100;
  if (clean === 'XAUUSD') return 10; // $1.00 = 10 pips in gold standard quoting
  if (clean === 'BTCUSD') return 1;  // $1.00 = 1 point in BTC
  return 10000; // Standard 4-digit FX
}

// Indicator helpers
export function calculateEMA(prices: number[], period: number): number[] {
  if (prices.length === 0) return [];
  const k = 2 / (period + 1);
  const emaArray: number[] = new Array(prices.length);
  let initialSma = 0;
  const seedCount = Math.min(period, prices.length);
  for (let i = 0; i < seedCount; i++) initialSma += prices[i];
  emaArray[seedCount - 1] = initialSma / seedCount;

  for (let i = seedCount; i < prices.length; i++) {
    emaArray[i] = prices[i] * k + emaArray[i - 1] * (1 - k);
  }
  return emaArray;
}

export function calculateRSI(closes: number[], period: number = 14): number[] {
  const rsi: number[] = new Array(closes.length).fill(50);
  if (closes.length <= period) return rsi;

  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses += Math.abs(diff);
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;

  const initialRs = avgLoss === 0 ? 100 : avgGain / avgLoss;
  rsi[period] = avgLoss === 0 ? 100 : Number((100 - (100 / (1 + initialRs))).toFixed(2));

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;

    const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
    rsi[i] = avgLoss === 0 ? 100 : Number((100 - (100 / (1 + rs))).toFixed(2));
  }
  return rsi;
}

/**
 * Runs a real candle-by-candle backtest simulation on historical OHLCV data.
 */
export function runBacktestSimulation(
  candles: Candle[],
  rules: StrategyRules,
  timeframe: string = '1h'
): BacktestResult {
  if (!candles || candles.length < 20) {
    throw new Error('Insufficient historical candle data (minimum 20 bars required)');
  }

  const initialBalance = rules.initial_balance || 10000;
  let currentBalance = initialBalance;
  let peakBalance = initialBalance;
  let maxDrawdownDollar = 0;
  let maxDrawdownPct = 0;

  const pipMult = getPipMultiplier(rules.symbol);
  const pipValDollar = rules.symbol.includes('XAU') ? 10 : rules.symbol.includes('BTC') ? 1 : 10;
  const slPips = Math.max(rules.stop_loss_pips || 25, 5);
  const tpPips = Math.max(rules.take_profit_pips || 60, 5);
  const riskPct = Math.min(Math.max(rules.risk_per_trade_pct || 1.0, 0.1), 10.0);

  const closes = candles.map(c => c.close);
  const fastEma = rules.entry_type === 'ema_cross' ? calculateEMA(closes, rules.ema_fast || 20) : [];
  const slowEma = rules.entry_type === 'ema_cross' ? calculateEMA(closes, rules.ema_slow || 50) : [];
  const rsi = rules.entry_type === 'rsi_reversal' ? calculateRSI(closes, rules.rsi_period || 14) : [];

  const lookback = Math.max(rules.lookback_bars || 15, 10);
  const simulatedTrades: SimulatedTrade[] = [];
  const equityCurve: EquityPoint[] = [{ time: candles[0].time, equity: initialBalance, drawdown_pct: 0 }];

  interface OpenPosition {
    direction: 'BUY' | 'SELL';
    open_time: string;
    open_price: number;
    sl: number;
    tp: number;
    dollar_risk: number;
    dollar_reward: number;
  }

  let openPos: OpenPosition | null = null;

  for (let i = lookback; i < candles.length; i++) {
    const bar = candles[i];
    const prevBar = candles[i - 1];

    // Check if open position hit SL or TP on current bar
    if (openPos) {
      let exitPrice: number | null = null;
      let exitReason: 'TP_HIT' | 'SL_HIT' | null = null;
      let pnl = 0;

      if (openPos.direction === 'BUY') {
        if (bar.low <= openPos.sl) {
          exitPrice = openPos.sl;
          exitReason = 'SL_HIT';
          pnl = -openPos.dollar_risk;
        } else if (bar.high >= openPos.tp) {
          exitPrice = openPos.tp;
          exitReason = 'TP_HIT';
          pnl = openPos.dollar_reward;
        }
      } else {
        if (bar.high >= openPos.sl) {
          exitPrice = openPos.sl;
          exitReason = 'SL_HIT';
          pnl = -openPos.dollar_risk;
        } else if (bar.low <= openPos.tp) {
          exitPrice = openPos.tp;
          exitReason = 'TP_HIT';
          pnl = openPos.dollar_reward;
        }
      }

      if (exitReason && exitPrice !== null) {
        currentBalance += pnl;
        if (currentBalance > peakBalance) peakBalance = currentBalance;
        const currentDdDollar = peakBalance - currentBalance;
        const currentDdPct = (currentDdDollar / peakBalance) * 100;
        if (currentDdDollar > maxDrawdownDollar) maxDrawdownDollar = currentDdDollar;
        if (currentDdPct > maxDrawdownPct) maxDrawdownPct = currentDdPct;

        const pipsGained = (exitPrice - openPos.open_price) * (openPos.direction === 'BUY' ? 1 : -1) * pipMult;

        simulatedTrades.push({
          ticket: `BT-${simulatedTrades.length + 101}`,
          symbol: rules.symbol,
          direction: openPos.direction,
          open_time: openPos.open_time,
          close_time: bar.time,
          open_price: openPos.open_price,
          close_price: Number(exitPrice.toFixed(4)),
          stop_loss: openPos.sl,
          take_profit: openPos.tp,
          pnl: Number(pnl.toFixed(2)),
          pips: Number(pipsGained.toFixed(1)),
          result: pnl > 0 ? 'WIN' : 'LOSS',
          exit_reason: exitReason
        });

        equityCurve.push({
          time: bar.time,
          equity: Number(currentBalance.toFixed(2)),
          drawdown_pct: Number(currentDdPct.toFixed(2))
        });

        openPos = null;
      }
    }

    // If no position is open, check entry conditions
    if (!openPos && i < candles.length - 1) {
      // Session filter check
      const candleDate = new Date(bar.time);
      const utcHour = candleDate.getUTCHours();
      let sessionAllowed = true;
      if (rules.session_filter === 'london') sessionAllowed = (utcHour >= 7 && utcHour <= 15);
      else if (rules.session_filter === 'ny') sessionAllowed = (utcHour >= 12 && utcHour <= 20);
      else if (rules.session_filter === 'asian') sessionAllowed = (utcHour >= 0 && utcHour <= 8);

      if (sessionAllowed) {
        let triggerBuy = false;
        let triggerSell = false;

        if (rules.entry_type === 'breakout' || rules.entry_type === 'session_range') {
          let highestHigh = -Infinity;
          let lowestLow = Infinity;
          for (let k = i - lookback; k < i; k++) {
            if (candles[k].high > highestHigh) highestHigh = candles[k].high;
            if (candles[k].low < lowestLow) lowestLow = candles[k].low;
          }
          if (bar.close > highestHigh && (rules.direction === 'BUY' || rules.direction === 'BOTH')) triggerBuy = true;
          if (bar.close < lowestLow && (rules.direction === 'SELL' || rules.direction === 'BOTH')) triggerSell = true;
        } else if (rules.entry_type === 'ema_cross') {
          if (fastEma[i] > slowEma[i] && fastEma[i - 1] <= slowEma[i - 1] && (rules.direction === 'BUY' || rules.direction === 'BOTH')) triggerBuy = true;
          if (fastEma[i] < slowEma[i] && fastEma[i - 1] >= slowEma[i - 1] && (rules.direction === 'SELL' || rules.direction === 'BOTH')) triggerSell = true;
        } else if (rules.entry_type === 'rsi_reversal') {
          if (rsi[i - 1] < 30 && rsi[i] >= 30 && (rules.direction === 'BUY' || rules.direction === 'BOTH')) triggerBuy = true;
          if (rsi[i - 1] > 70 && rsi[i] <= 70 && (rules.direction === 'SELL' || rules.direction === 'BOTH')) triggerSell = true;
        }

        const chosenDirection = triggerBuy ? 'BUY' : triggerSell ? 'SELL' : null;

        if (chosenDirection) {
          const entryPrice = bar.close;
          const slDistance = slPips / pipMult;
          const tpDistance = tpPips / pipMult;

          const sl = chosenDirection === 'BUY' ? entryPrice - slDistance : entryPrice + slDistance;
          const tp = chosenDirection === 'BUY' ? entryPrice + tpDistance : entryPrice - tpDistance;

          const dollarRisk = currentBalance * (riskPct / 100);
          const dollarReward = dollarRisk * (tpPips / slPips);

          openPos = {
            direction: chosenDirection,
            open_time: bar.time,
            open_price: entryPrice,
            sl: Number(sl.toFixed(5)),
            tp: Number(tp.toFixed(5)),
            dollar_risk: Number(dollarRisk.toFixed(2)),
            dollar_reward: Number(dollarReward.toFixed(2))
          };
        }
      }
    }
  }

  // Aggregate quantitative results
  const totalTrades = simulatedTrades.length;
  const winningTrades = simulatedTrades.filter(t => t.result === 'WIN').length;
  const losingTrades = totalTrades - winningTrades;
  const winRatePct = totalTrades > 0 ? (winningTrades / totalTrades) * 100 : 0;

  const grossProfit = simulatedTrades.filter(t => t.pnl > 0).reduce((sum, t) => sum + t.pnl, 0);
  const grossLoss = Math.abs(simulatedTrades.filter(t => t.pnl < 0).reduce((sum, t) => sum + t.pnl, 0));
  const profitFactor = grossLoss > 0 ? Number((grossProfit / grossLoss).toFixed(2)) : grossProfit > 0 ? 99.0 : 0.0;

  const netProfit = Number((currentBalance - initialBalance).toFixed(2));
  const netReturnPct = Number(((netProfit / initialBalance) * 100).toFixed(2));
  const averageTradePnl = totalTrades > 0 ? Number((netProfit / totalTrades).toFixed(2)) : 0;

  const rrRatio = tpPips / slPips;
  const winRateDec = winRatePct / 100;
  const expectancyR = Number(((winRateDec * rrRatio) - ((1 - winRateDec) * 1)).toFixed(2));

  // Downsample equity curve to ~50 points if large
  let finalEquityCurve = equityCurve;
  if (equityCurve.length > 60) {
    const step = Math.ceil(equityCurve.length / 50);
    finalEquityCurve = equityCurve.filter((_, idx) => idx % step === 0 || idx === equityCurve.length - 1);
  }

  // Institutional Rule Audit Critique
  const critiquePoints: string[] = [];
  const riskWarnings: string[] = [];
  let complianceScore = 85;

  if (totalTrades === 0) {
    riskWarnings.push('INSUFFICIENT_EVIDENCE: 0 trades were triggered in this simulation window; drawdown compliance cannot be established.');
  } else if (maxDrawdownPct <= 4.5) {
    critiquePoints.push(`Observed Simulation Drawdown: Max historical drawdown of ${maxDrawdownPct.toFixed(2)}% stayed within 4.5% for this sample.`);
  } else {
    complianceScore -= 30;
    riskWarnings.push(`Drawdown Failure: Max drawdown reached ${maxDrawdownPct.toFixed(2)}%, breaching prop firm 4.5% daily drawdown limits.`);
  }

  if (slPips <= 0) {
    complianceScore -= 50;
    riskWarnings.push('CRITICAL RISK: Missing hard Stop-Loss causes unbounded tail risk and inevitable liquidation.');
  } else if (slPips > 50) {
    complianceScore -= 10;
    critiquePoints.push(`Wide Stop-Loss: ${slPips} pips requires smaller position sizing to stay within 1% risk.`);
  } else {
    critiquePoints.push(`Optimal Stop-Loss: ${slPips} pips maintains tight capital preservation.`);
  }

  if (rrRatio >= 1.8) {
    critiquePoints.push(`Favorable Asymmetry: 1:${rrRatio.toFixed(2)} Risk-to-Reward ratio provides statistical positive expectancy.`);
    complianceScore += 10;
  } else if (rrRatio < 1.0) {
    complianceScore -= 20;
    riskWarnings.push(`Negative Asymmetry: Risk-to-Reward is below 1:1, requiring an unrealistic >60% win rate.`);
  }

  if (profitFactor >= 1.6) {
    critiquePoints.push(`Institutional Profit Factor: ${profitFactor} demonstrates a robust edge over market friction.`);
  } else if (profitFactor < 1.1) {
    riskWarnings.push(`Marginal Edge: Profit Factor of ${profitFactor} risks being erased by live broker spreads and slippage.`);
  }

  const drawdownRisk = maxDrawdownPct <= 3.5 ? 'LOW' : maxDrawdownPct <= 4.5 ? 'MEDIUM' : maxDrawdownPct <= 8.0 ? 'HIGH' : 'CRITICAL';
  complianceScore = Math.max(0, Math.min(100, complianceScore));

  return {
    strategy_name: rules.name || 'Custom Strategy',
    symbol: rules.symbol,
    timeframe,
    candle_count: candles.length,
    initial_balance: initialBalance,
    final_balance: Number(currentBalance.toFixed(2)),
    net_profit: netProfit,
    net_return_pct: netReturnPct,
    total_trades: totalTrades,
    winning_trades: winningTrades,
    losing_trades: losingTrades,
    win_rate_pct: Number(winRatePct.toFixed(1)),
    profit_factor: profitFactor,
    max_drawdown_pct: Number(maxDrawdownPct.toFixed(2)),
    max_drawdown_dollar: Number(maxDrawdownDollar.toFixed(2)),
    expectancy_r: expectancyR,
    average_trade_pnl: averageTradePnl,
    equity_curve: finalEquityCurve,
    trades: simulatedTrades,
    audit_critique: {
      prop_firm_compliant: totalTrades > 0 && maxDrawdownPct <= 4.5 && slPips > 0,
      compliance_score: complianceScore,
      drawdown_risk: drawdownRisk,
      critique_points: critiquePoints,
      risk_warnings: riskWarnings
    }
  };
}
