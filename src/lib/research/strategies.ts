/**
 * IFX Research Studio — Versioned Strategy Contract & Pure Implementations (V6 Phase 3)
 * Preserves src/lib/research/backtest.ts unchanged.
 * All signals are evaluated strictly at bar i close and filled on bar i+1 open.
 */
import type { BacktestResult, BacktestTrade, Candle, EquityPoint } from "./backtest";

export type StrategySignal = "buy" | "sell" | null;

export interface StrategyExecutionParams {
  stopLossPct?: number;
  initialCapital: number;
  feeBps: number;
  slippageBps: number;
}

export interface ResearchStrategy<TParams extends Record<string, number> = Record<string, number>> {
  readonly id: string;
  readonly version: string;
  readonly name: string;
  readonly description: string;
  readonly defaultParams: Readonly<TParams>;
  generateSignals: (candles: readonly Candle[], params: TParams) => StrategySignal[];
}

export function runStrategyBacktest<TParams extends Record<string, number>>(
  candles: readonly Candle[],
  strategy: ResearchStrategy<TParams>,
  strategyParams: TParams,
  exec: StrategyExecutionParams
): BacktestResult {
  if (!Number.isFinite(exec.initialCapital) || exec.initialCapital <= 0) {
    throw new Error("initialCapital must be a positive finite number.");
  }
  if (!Number.isFinite(exec.feeBps) || exec.feeBps < 0 || exec.feeBps > 1000) {
    throw new Error("feeBps must be between 0 and 1000.");
  }
  if (!Number.isFinite(exec.slippageBps) || exec.slippageBps < 0 || exec.slippageBps > 1000) {
    throw new Error("slippageBps must be between 0 and 1000.");
  }
  if (candles.length < 2) {
    throw new Error("At least 2 candles are required for strategy backtesting.");
  }

  const stop = exec.stopLossPct;
  if (stop !== undefined && (!Number.isFinite(stop) || stop <= 0 || stop > 50)) {
    throw Error("Price stop must be greater than 0 and at most 50%.");
  }
  const signals = strategy.generateSignals(candles, strategyParams);
  if (signals.length !== candles.length) {
    throw new Error("Strategy returned a signal vector whose length does not match candles.");
  }

  const feeRate = exec.feeBps / 10_000;
  const slipRate = exec.slippageBps / 10_000;
  const trades: BacktestTrade[] = [];
  const equityCurve: EquityPoint[] = [];

  let cash = exec.initialCapital;
  let position:
    | { time: number; price: number; quantity: number; fee: number; cost: number }
    | undefined;
  let pending: StrategySignal = null;
  let peak = exec.initialCapital;
  let maxDrawdown = 0;
  let totalFees = 0;
  let wins = 0;

  for (let i = 0; i < candles.length; i++) {
    const bar = candles[i];

    // Fill prior-close signal strictly at current bar open
    if (pending === "buy" && !position && cash > 0) {
      const price = bar.open * (1 + slipRate);
      const cost = cash;
      const quantity = cost / (price * (1 + feeRate));
      const fee = quantity * price * feeRate;
      position = { time: bar.time, price, quantity, fee, cost };
      totalFees += fee;
      cash = 0;
    }
    // A pending exit fills at open before later intrabar moves. Stops are
    // active from the entry bar and gap through at the worse opening price.
    const level = position && stop !== undefined ? position.price * (1 - stop / 100) : null;
    const hit = level !== null && bar.low <= level;
    if (position && (pending === "sell" || hit)) {
      const raw = pending === "sell" ? bar.open : Math.min(bar.open, level!);
      const price = raw * (1 - slipRate);
      const proceeds = position.quantity * price;
      const fee = proceeds * feeRate;
      const pnl = proceeds - fee - position.cost;
      totalFees += fee;
      cash = proceeds - fee;
      trades.push({
        entryTime: position.time,
        exitTime: bar.time,
        entryPrice: position.price,
        exitPrice: price,
        quantity: position.quantity,
        pnl,
        returnPct: (pnl / position.cost) * 100,
        fees: position.fee + fee,
      });
      if (pnl > 0) wins++;
      position = undefined;
    }

    const equity = cash + (position ? position.quantity * bar.close : 0);
    equityCurve.push({ time: bar.time, equity });
    peak = Math.max(peak, equity);
    maxDrawdown = Math.max(maxDrawdown, ((peak - equity) / peak) * 100);

    // Next bar fill comes strictly from current bar close signal
    pending = signals[i];
  }

  const finalEquity = equityCurve[equityCurve.length - 1].equity;
  return {
    trades,
    equityCurve,
    metrics: {
      initialCapital: exec.initialCapital,
      finalEquity,
      netReturnPct: ((finalEquity - exec.initialCapital) / exec.initialCapital) * 100,
      maxDrawdownPct: maxDrawdown,
      closedTrades: trades.length,
      winRatePct: trades.length ? (wins / trades.length) * 100 : null,
      totalFees,
      openPosition: Boolean(position),
    },
    assumptions: [
      `Strategy: ${strategy.id}@${strategy.version}.`,
      ...(stop === undefined ? [] : ["Price stop " + stop + "% from entry fill, gap-through at open, adverse exit slippage."]),
      "Signals evaluated on bar close and filled on the following bar open (no lookahead).",
      "Long-only full-equity sizing with symmetric feeBps and adverse slippageBps.",
      "Research-only simulation; no live market feed or order execution.",
    ],
  };
}

export const emaCrossoverStrategy: ResearchStrategy<{
  fastPeriod: number;
  slowPeriod: number;
}> = {
  id: "ema_crossover",
  version: "1.0.0",
  name: "EMA Crossover",
  description: "Long-only exponential moving average crossover with SMA seed warmup.",
  defaultParams: { fastPeriod: 5, slowPeriod: 13 },
  generateSignals(candles, { fastPeriod, slowPeriod }) {
    if (
      !Number.isInteger(fastPeriod) ||
      !Number.isInteger(slowPeriod) ||
      fastPeriod < 1 ||
      slowPeriod <= fastPeriod
    ) {
      throw new Error("EMA periods require integers with 1 <= fastPeriod < slowPeriod.");
    }
    const signals: StrategySignal[] = new Array(candles.length).fill(null);
    if (candles.length < slowPeriod + 1) return signals;

    const kFast = 2 / (fastPeriod + 1);
    const kSlow = 2 / (slowPeriod + 1);

    let fastEma = 0;
    let slowEma = 0;
    for (let i = 0; i < fastPeriod; i++) fastEma += candles[i].close;
    fastEma /= fastPeriod;
    for (let i = fastPeriod; i < slowPeriod; i++) {
      fastEma = (candles[i].close - fastEma) * kFast + fastEma;
    }
    for (let i = 0; i < slowPeriod; i++) slowEma += candles[i].close;
    slowEma /= slowPeriod;

    let prevDiff = fastEma - slowEma;
    let inPosition = false;

    for (let i = slowPeriod; i < candles.length; i++) {
      const c = candles[i].close;
      fastEma = (c - fastEma) * kFast + fastEma;
      slowEma = (c - slowEma) * kSlow + slowEma;
      const diff = fastEma - slowEma;
      if (!inPosition && prevDiff <= 0 && diff > 0) {
        signals[i] = "buy";
        inPosition = true;
      } else if (inPosition && prevDiff >= 0 && diff < 0) {
        signals[i] = "sell";
        inPosition = false;
      }
      prevDiff = diff;
    }
    return signals;
  },
};

export const momentumRocStrategy: ResearchStrategy<{
  lookback: number;
  entryPct: number;
  exitPct: number;
}> = {
  id: "momentum_roc",
  version: "1.0.0",
  name: "Momentum ROC",
  description: "Rate-of-change threshold momentum system.",
  defaultParams: { lookback: 10, entryPct: 1, exitPct: 0 },
  generateSignals(candles, { lookback, entryPct, exitPct }) {
    if (!Number.isInteger(lookback) || lookback < 1) {
      throw new Error("lookback must be a positive integer.");
    }
    const signals: StrategySignal[] = new Array(candles.length).fill(null);
    let inPosition = false;
    for (let i = lookback; i < candles.length; i++) {
      const base = candles[i - lookback].close;
      const rocPct = ((candles[i].close - base) / base) * 100;
      if (!inPosition && rocPct > entryPct) {
        signals[i] = "buy";
        inPosition = true;
      } else if (inPosition && rocPct <= exitPct) {
        signals[i] = "sell";
        inPosition = false;
      }
    }
    return signals;
  },
};

export const meanReversionZScoreStrategy: ResearchStrategy<{
  period: number;
  entryZ: number;
  exitZ: number;
}> = {
  id: "mean_reversion_zscore",
  version: "1.0.0",
  name: "Mean Reversion Z-Score",
  description: "Enters long when close falls below -entryZ standard deviations from rolling mean.",
  defaultParams: { period: 10, entryZ: 1.5, exitZ: 0 },
  generateSignals(candles, { period, entryZ, exitZ }) {
    if (!Number.isInteger(period) || period < 2 || entryZ <= 0) {
      throw new Error("Mean reversion requires integer period >= 2 and entryZ > 0.");
    }
    const signals: StrategySignal[] = new Array(candles.length).fill(null);
    let inPosition = false;
    for (let i = period - 1; i < candles.length; i++) {
      let sum = 0;
      for (let j = i - period + 1; j <= i; j++) sum += candles[j].close;
      const mean = sum / period;
      let varianceSum = 0;
      for (let j = i - period + 1; j <= i; j++) {
        const d = candles[j].close - mean;
        varianceSum += d * d;
      }
      const std = Math.sqrt(varianceSum / period);
      if (std === 0) continue;
      const z = (candles[i].close - mean) / std;
      if (!inPosition && z <= -entryZ) {
        signals[i] = "buy";
        inPosition = true;
      } else if (inPosition && z >= exitZ) {
        signals[i] = "sell";
        inPosition = false;
      }
    }
    return signals;
  },
};

export const donchianBreakoutStrategy: ResearchStrategy<{
  entryPeriod: number;
  exitPeriod: number;
}> = {
  id: "donchian_breakout",
  version: "1.0.0",
  name: "Donchian Breakout",
  description: "Breaks above prior entryPeriod highs; exits below prior exitPeriod lows (no lookahead).",
  defaultParams: { entryPeriod: 5, exitPeriod: 3 },
  generateSignals(candles, { entryPeriod, exitPeriod }) {
    if (!Number.isInteger(entryPeriod) || !Number.isInteger(exitPeriod) || entryPeriod < 1 || exitPeriod < 1) {
      throw new Error("Donchian periods must be positive integers.");
    }
    const signals: StrategySignal[] = new Array(candles.length).fill(null);
    const warmup = Math.max(entryPeriod, exitPeriod);
    let inPosition = false;
    for (let i = warmup; i < candles.length; i++) {
      // Strictly prior bars [i - N, i - 1]
      let priorHigh = -Infinity;
      for (let j = i - entryPeriod; j < i; j++) priorHigh = Math.max(priorHigh, candles[j].high);
      let priorLow = Infinity;
      for (let j = i - exitPeriod; j < i; j++) priorLow = Math.min(priorLow, candles[j].low);

      const close = candles[i].close;
      if (!inPosition && close > priorHigh) {
        signals[i] = "buy";
        inPosition = true;
      } else if (inPosition && close < priorLow) {
        signals[i] = "sell";
        inPosition = false;
      }
    }
    return signals;
  },
};

export const STRATEGY_REGISTRY = [
  emaCrossoverStrategy,
  momentumRocStrategy,
  meanReversionZScoreStrategy,
  donchianBreakoutStrategy,
] as const;
