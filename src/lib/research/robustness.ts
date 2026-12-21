/**
 * IFX Research Studio — Robustness & Overfitting Diagnostics (V6 Phase 3)
 * Pure, deterministic, seeded statistical validation. Zero fake claims.
 */
import type { BacktestConfig, BacktestResult, BacktestTrade, Candle } from "./backtest";
import { runBacktest } from "./backtest";

export interface WalkForwardWindowResult {
  windowIndex: number;
  trainStartTime: number;
  testStartTime: number;
  testEndTime: number;
  inSample: BacktestResult;
  outOfSample: BacktestResult;
  returnDegradationPct: number | null;
}

export interface WalkForwardSummary {
  windows: WalkForwardWindowResult[];
  meanOutOfSampleReturnPct: number | null;
  overfittingWarnings: string[];
}

export function runWalkForwardValidation(
  candles: readonly Candle[],
  config: BacktestConfig,
  windowSize: number,
  stepSize: number,
  trainRatio = 0.7
): WalkForwardSummary {
  if (!Number.isInteger(windowSize) || windowSize < (config.slowPeriod + 2) * 2) {
    throw new Error("windowSize is too small for independent train/test segments.");
  }
  if (!Number.isInteger(stepSize) || stepSize < 1) {
    throw new Error("stepSize must be a positive integer.");
  }
  if (trainRatio <= 0 || trainRatio >= 1) {
    throw new Error("trainRatio must be strictly between 0 and 1.");
  }

  const trainLen = Math.floor(windowSize * trainRatio);
  const minimum = config.slowPeriod + 2;
  if (trainLen < minimum || windowSize - trainLen < minimum) {
    throw new Error("Both train and test portions of each window need at least " + minimum + " candles.");
  }

  const windows: WalkForwardWindowResult[] = [];
  let idx = 0;
  for (let start = 0; start + windowSize <= candles.length; start += stepSize) {
    const trainSlice = candles.slice(start, start + trainLen);
    const testSlice = candles.slice(start + trainLen, start + windowSize);
    const inSample = runBacktest(trainSlice, config);
    const outOfSample = runBacktest(testSlice, config);
    const returnDegradationPct =
      inSample.metrics.netReturnPct > 0
        ? ((inSample.metrics.netReturnPct - outOfSample.metrics.netReturnPct) /
            inSample.metrics.netReturnPct) *
          100
        : null;

    windows.push({
      windowIndex: idx++,
      trainStartTime: trainSlice[0].time,
      testStartTime: testSlice[0].time,
      testEndTime: testSlice[testSlice.length - 1].time,
      inSample,
      outOfSample,
      returnDegradationPct,
    });
  }

  const warnings: string[] = [];
  if (windows.length === 0) {
    return {
      windows,
      meanOutOfSampleReturnPct: null,
      overfittingWarnings: ["Insufficient bars for walk-forward validation."],
    };
  }

  const meanOos =
    windows.reduce((acc, w) => acc + w.outOfSample.metrics.netReturnPct, 0) / windows.length;
  const totalOosTrades = windows.reduce((acc, w) => acc + w.outOfSample.metrics.closedTrades, 0);

  if (totalOosTrades < 20) {
    warnings.push("Low out-of-sample trade count (<20); statistical confidence is insufficient.");
  }
  const severeDegradations = windows.filter(
    (w) => w.returnDegradationPct !== null && w.returnDegradationPct > 50
  ).length;
  if (severeDegradations > 0) {
    warnings.push(
      `${severeDegradations} window(s) showed >50% out-of-sample return degradation versus in-sample.`
    );
  }

  return {
    windows,
    meanOutOfSampleReturnPct: meanOos,
    overfittingWarnings: warnings,
  };
}

/** Deterministic Mulberry32 PRNG */
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface MonteCarloSummary {
  seed: number;
  iterations: number;
  tradeCount: number;
  percentiles: {
    p5: number | null;
    p25: number | null;
    p50: number | null;
    p75: number | null;
    p95: number | null;
  };
  warnings: string[];
}

function percentile(sorted: readonly number[], p: number): number {
  const pos = (sorted.length - 1) * p;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

/**
 * Reproducible Monte Carlo bootstrap over closed trade return percentages.
 * Compounding trade-by-trade with replacement using a seeded PRNG.
 */
export function runMonteCarloBootstrap(
  trades: readonly Pick<BacktestTrade, "returnPct">[],
  iterations = 500,
  seed = 42
): MonteCarloSummary {
  if (!Number.isInteger(iterations) || iterations < 10 || iterations > 5000) {
    throw new Error("iterations must be an integer between 10 and 5000.");
  }
  if (!trades.length) {
    return {
      seed,
      iterations,
      tradeCount: 0,
      percentiles: { p5: null, p25: null, p50: null, p75: null, p95: null },
      warnings: ["No closed trades available for Monte Carlo bootstrap."],
    };
  }

  const rng = createSeededRng(seed);
  const terminalReturns: number[] = [];
  for (let it = 0; it < iterations; it++) {
    let eq = 1;
    for (let i = 0; i < trades.length; i++) {
      const pick = trades[Math.floor(rng() * trades.length)];
      eq *= 1 + pick.returnPct / 100;
    }
    terminalReturns.push((eq - 1) * 100);
  }
  terminalReturns.sort((a, b) => a - b);

  const warnings: string[] = [];
  if (trades.length < 20) {
    warnings.push("Sample size < 20 trades; bootstrap distribution is unstable.");
  }

  return {
    seed,
    iterations,
    tradeCount: trades.length,
    percentiles: {
      p5: percentile(terminalReturns, 0.05),
      p25: percentile(terminalReturns, 0.25),
      p50: percentile(terminalReturns, 0.5),
      p75: percentile(terminalReturns, 0.75),
      p95: percentile(terminalReturns, 0.95),
    },
    warnings,
  };
}
