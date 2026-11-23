import Decimal from 'decimal.js';

export type SessionWindow = 'ASIA_RANGE' | 'LONDON_OPEN' | 'NY_OVERLAP' | 'LONDON_CLOSE' | 'OFF_SESSION';
export type VolatilityRegime = 'ATR_COMPRESSION' | 'TREND_EXPANSION' | 'NEWS_SHOCK' | 'NORMAL';

export interface RuleAdherenceFlags {
  no_sl_violation: boolean;
  revenge_sizing: boolean;
  frenzy_reentry: boolean;
  early_exit: boolean;
  off_session: boolean;
}

export interface TradeForensicInput {
  symbol: string;
  direction: 'BUY' | 'SELL';
  lots: number;
  open_time: string | Date;
  close_time: string | Date;
  open_price: number;
  close_price: number;
  stop_loss?: number | null;
  take_profit?: number | null;
  pnl: number;
  pips?: number | null;
  // Excursion bounds if supplied from tick/candle feed or simulated
  high_during_trade?: number | null;
  low_during_trade?: number | null;
}

export interface QuantForensicsResult {
  pips: number;
  mae_pips: number;
  mfe_pips: number;
  capture_efficiency_ratio: number;
  session_window: SessionWindow;
  volatility_regime: VolatilityRegime;
  tilt_score: number;
  rule_adherence_flags: RuleAdherenceFlags;
  optimal_sl_suggestion_pips: number;
}

/**
 * Returns the pip multiplier for a given symbol.
 */
export function getPipMultiplier(symbol: string): Decimal {
  const s = symbol.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (s.includes('JPY')) {
    return new Decimal(100);
  }
  if (s.includes('XAU') || s.includes('GOLD')) {
    return new Decimal(10);
  }
  if (s.includes('BTC') || s.includes('ETH') || s.includes('CRYPTO')) {
    return new Decimal(1);
  }
  if (s.includes('US30') || s.includes('NAS100') || s.includes('SPX500') || s.includes('GER40')) {
    return new Decimal(1);
  }
  // Standard Forex (EURUSD, GBPUSD, etc.)
  return new Decimal(10000);
}

/**
 * Classifies an execution timestamp into institutional 24x5 Killzones (UTC).
 */
export function classifySessionWindow(dateInput: string | Date): SessionWindow {
  const d = new Date(dateInput);
  const hour = d.getUTCHours();
  const minute = d.getUTCMinutes();
  const timeFraction = hour + minute / 60;

  // 00:00 - 07:00 UTC: Asian Session & Tokyo Fix
  if (timeFraction >= 0 && timeFraction < 7) {
    return 'ASIA_RANGE';
  }
  // 07:00 - 12:00 UTC: London Open & Frankfurt Expansion
  if (timeFraction >= 7 && timeFraction < 12) {
    return 'LONDON_OPEN';
  }
  // 12:00 - 17:00 UTC: London/NY Peak Liquidity Overlap & US Morning Flow
  if (timeFraction >= 12 && timeFraction < 17) {
    return 'NY_OVERLAP';
  }
  // 17:00 - 21:00 UTC: London Fixing & NY Afternoon Run
  if (timeFraction >= 17 && timeFraction < 21) {
    return 'LONDON_CLOSE';
  }
  // 21:00 - 24:00 UTC: Post-US Market Roll & Spread Widening
  return 'OFF_SESSION';
}

/**
 * Evaluates behavioral tilt and rule violations based on current trade and recent previous trade.
 */
export function evaluateTiltRisk(
  current: TradeForensicInput,
  previous?: TradeForensicInput | null
): { tilt_score: number; flags: RuleAdherenceFlags } {
  let score = 0;
  const no_sl = !current.stop_loss || Number(current.stop_loss) <= 0;
  if (no_sl) {
    score += 40; // Critical institutional risk rule violation
  }

  let revenge_sizing = false;
  let frenzy_reentry = false;

  if (previous) {
    const prevClosedLoss = previous.pnl < 0;
    const curOpen = new Date(current.open_time).getTime();
    const prevClose = new Date(previous.close_time).getTime();
    const secondsBetween = Math.max(0, (curOpen - prevClose) / 1000);

    if (prevClosedLoss) {
      // Revenge sizing: lot size jumped >1.5x after a loss within 2 hours
      if (current.lots >= previous.lots * 1.5 && secondsBetween <= 7200) {
        revenge_sizing = true;
        score += 35;
      }
      // Frenzy re-entry: opened another trade within 180 seconds of taking a loss
      if (secondsBetween <= 180) {
        frenzy_reentry = true;
        score += 25;
      }
    }
  }

  const session = classifySessionWindow(current.open_time);
  const off_session = session === 'OFF_SESSION';
  if (off_session) {
    score += 15;
  }

  // Early exit evaluation: closed in profit but held for very short duration compared to average
  const early_exit = false; // Evaluated dynamically when MFE is present

  const finalScore = Math.min(100, Math.max(0, score));

  return {
    tilt_score: finalScore,
    flags: {
      no_sl_violation: no_sl,
      revenge_sizing,
      frenzy_reentry,
      early_exit,
      off_session
    }
  };
}

/**
 * Computes deterministic MAE, MFE, and Capture Efficiency using Decimal.js.
 */
export function computeQuantForensics(
  trade: TradeForensicInput,
  previousTrade?: TradeForensicInput | null
): QuantForensicsResult {
  const mult = getPipMultiplier(trade.symbol);
  const openP = new Decimal(trade.open_price);
  const closeP = new Decimal(trade.close_price);

  // Exact Realized Pips
  let realizedPips: Decimal;
  if (trade.direction === 'BUY') {
    realizedPips = closeP.minus(openP).times(mult);
  } else {
    realizedPips = openP.minus(closeP).times(mult);
  }

  // Derive high & low bounds during the trade
  const highP = trade.high_during_trade != null
    ? new Decimal(trade.high_during_trade)
    : Decimal.max(openP, closeP);
  const lowP = trade.low_during_trade != null
    ? new Decimal(trade.low_during_trade)
    : Decimal.min(openP, closeP);

  let maePips: Decimal;
  let mfePips: Decimal;

  if (trade.direction === 'BUY') {
    // BUY: MAE is max dip below entry; MFE is max peak above entry
    maePips = openP.minus(lowP).times(mult);
    mfePips = highP.minus(openP).times(mult);
  } else {
    // SELL: MAE is max spike above entry; MFE is max dip below entry
    maePips = highP.minus(openP).times(mult);
    mfePips = openP.minus(lowP).times(mult);
  }

  maePips = Decimal.max(0, maePips);
  mfePips = Decimal.max(0, mfePips);

  // Capture Efficiency Ratio: realized_pips / max(mfe_pips, 0.0001)
  let captureRatio = new Decimal(0);
  if (mfePips.greaterThan(0.0001)) {
    captureRatio = realizedPips.dividedBy(mfePips);
  }

  // Session Window
  const session = classifySessionWindow(trade.open_time);

  // Volatility Regime
  let regime: VolatilityRegime = 'NORMAL';
  const totalBarSpread = highP.minus(lowP).times(mult).toNumber();
  if (totalBarSpread > 80) {
    regime = 'NEWS_SHOCK';
  } else if (totalBarSpread > 40) {
    regime = 'TREND_EXPANSION';
  } else if (totalBarSpread < 12) {
    regime = 'ATR_COMPRESSION';
  }

  // Tilt Risk
  const { tilt_score, flags } = evaluateTiltRisk(trade, previousTrade);

  // Update early exit flag if trader captured less than 35% of available MFE on a winner
  if (realizedPips.greaterThan(0) && captureRatio.lessThan(0.35) && mfePips.greaterThan(20)) {
    flags.early_exit = true;
  }

  return {
    pips: Number(realizedPips.toFixed(2)),
    mae_pips: Number(maePips.toFixed(2)),
    mfe_pips: Number(mfePips.toFixed(2)),
    capture_efficiency_ratio: Number(captureRatio.toFixed(4)),
    session_window: session,
    volatility_regime: regime,
    tilt_score,
    rule_adherence_flags: flags,
    optimal_sl_suggestion_pips: Number(maePips.times(1.2).toFixed(1))
  };
}

/**
 * Institutional MAE/MFE Stop-Loss & Take-Profit Optimizer.
 * Evaluates candidate SL thresholds against historical trades to find
 * the mathematical sweet spot maximizing net expectancy.
 */
export function optimizeStopLossThresholds(trades: Array<{
  pnl: number;
  pips: number;
  mae_pips: number;
  mfe_pips: number;
}>): {
  recommended_sl_pips: number;
  recommended_tp_pips: number;
  baseline_expectancy_pips: number;
  optimized_expectancy_pips: number;
  edge_improvement_pct: number;
  scenarios: Array<{ sl_pips: number; tp_pips: number; win_rate_pct: number; expectancy_pips: number }>;
} {
  if (!trades || trades.length < 3) {
    return {
      recommended_sl_pips: 25,
      recommended_tp_pips: 50,
      baseline_expectancy_pips: 0,
      optimized_expectancy_pips: 0,
      edge_improvement_pct: 0,
      scenarios: []
    };
  }

  const baselineExpectancy = trades.reduce((acc, t) => acc + t.pips, 0) / trades.length;

  const candidateSLs = [15, 20, 25, 30, 35, 45, 60];
  const candidateTPs = [25, 40, 50, 75, 100, 150];

  let bestSL = 25;
  let bestTP = 50;
  let bestExpectancy = -9999;
  const scenarios: Array<{ sl_pips: number; tp_pips: number; win_rate_pct: number; expectancy_pips: number }> = [];

  for (const sl of candidateSLs) {
    for (const tp of candidateTPs) {
      let simulatedWins = 0;
      let totalSimPips = 0;

      for (const t of trades) {
        // Did the trade take heat beyond candidate SL?
        if (t.mae_pips >= sl) {
          // Stopped out
          totalSimPips -= sl;
        } else if (t.mfe_pips >= tp) {
          // Reached target
          totalSimPips += tp;
          simulatedWins++;
        } else {
          // Realized historical close
          totalSimPips += t.pips;
          if (t.pips > 0) simulatedWins++;
        }
      }

      const simExpectancy = totalSimPips / trades.length;
      const winRate = (simulatedWins / trades.length) * 100;

      scenarios.push({
        sl_pips: sl,
        tp_pips: tp,
        win_rate_pct: Number(winRate.toFixed(1)),
        expectancy_pips: Number(simExpectancy.toFixed(2))
      });

      if (simExpectancy > bestExpectancy) {
        bestExpectancy = simExpectancy;
        bestSL = sl;
        bestTP = tp;
      }
    }
  }

  const improvement = baselineExpectancy !== 0
    ? ((bestExpectancy - baselineExpectancy) / Math.abs(baselineExpectancy)) * 100
    : 0;

  return {
    recommended_sl_pips: bestSL,
    recommended_tp_pips: bestTP,
    baseline_expectancy_pips: Number(baselineExpectancy.toFixed(2)),
    optimized_expectancy_pips: Number(bestExpectancy.toFixed(2)),
    edge_improvement_pct: Number(improvement.toFixed(1)),
    scenarios: scenarios.slice(0, 10)
  };
}
