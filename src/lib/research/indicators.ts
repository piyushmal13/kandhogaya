/**
 * IFX Research Studio — Versioned Deterministic Indicator Library (V6 Phase 4)
 * Pure, zero-lookahead calculations. Returns `null` during warmup or undefined denominators
 * (never fabricates zeroes or Infinity).
 */
import type { Candle } from "./backtest";

export type IndicatorId = "sma" | "ema" | "rsi" | "bollinger" | "atr" | "vwap";

export interface IndicatorMeta {
  readonly id: IndicatorId;
  readonly version: string;
  readonly name: string;
  readonly category: "trend" | "momentum" | "volatility" | "volume";
  readonly overlay: boolean;
  readonly formula: string;
  readonly units: string;
  readonly requiredFields: readonly ("open" | "high" | "low" | "close" | "volume")[];
  readonly warmupDescription: string;
  readonly limitations: string;
  readonly provenance: string;
}

export const INDICATOR_REGISTRY: readonly IndicatorMeta[] = [
  {
    id: "sma",
    version: "1.0.0",
    name: "Simple Moving Average",
    category: "trend",
    overlay: true,
    formula: "SMA_t = (1/N) * sum(close[t-N+1..t])",
    units: "price",
    requiredFields: ["close"],
    warmupDescription: "Returns null for first N-1 bars.",
    limitations: "Equal weighting lags sharp reversals.",
    provenance: "IFX clean-room mathematical implementation.",
  },
  {
    id: "ema",
    version: "1.0.0",
    name: "Exponential Moving Average",
    category: "trend",
    overlay: true,
    formula: "k = 2/(N+1); EMA_t = close_t*k + EMA_{t-1}*(1-k), seeded with SMA_N",
    units: "price",
    requiredFields: ["close"],
    warmupDescription: "Returns null for first N-1 bars; bar N-1 equals SMA_N.",
    limitations: "Sensitive to initial seed on very short histories.",
    provenance: "IFX clean-room mathematical implementation.",
  },
  {
    id: "rsi",
    version: "1.0.0",
    name: "Relative Strength Index (Wilder)",
    category: "momentum",
    overlay: false,
    formula: "RSI = 100 - 100/(1 + avgGain/avgLoss) using Wilder smoothing",
    units: "oscillator (0-100)",
    requiredFields: ["close"],
    warmupDescription: "Returns null for first N bars (requires N price deltas).",
    limitations: "Returns 100 on pure gains, 50 when both avgGain and avgLoss are 0.",
    provenance: "IFX clean-room Wilder (1978) implementation.",
  },
  {
    id: "bollinger",
    version: "1.0.0",
    name: "Bollinger Bands",
    category: "volatility",
    overlay: true,
    formula: "middle = SMA_N; upper/lower = middle ± mult * populationStdDev_N",
    units: "price",
    requiredFields: ["close"],
    warmupDescription: "Returns null for first N-1 bars.",
    limitations: "Assumes symmetric dispersion; heavy tails exceed bands frequently.",
    provenance: "IFX clean-room mathematical implementation.",
  },
  {
    id: "atr",
    version: "1.0.0",
    name: "Average True Range (Wilder)",
    category: "volatility",
    overlay: false,
    formula: "TR = max(H-L, |H-C_prev|, |L-C_prev|); ATR Wilder-smoothed over N",
    units: "price",
    requiredFields: ["high", "low", "close"],
    warmupDescription: "Returns null for first N-1 bars.",
    limitations: "Measures range magnitude, not direction.",
    provenance: "IFX clean-room Wilder (1978) implementation.",
  },
  {
    id: "vwap",
    version: "1.0.0",
    name: "Cumulative Session VWAP",
    category: "volume",
    overlay: true,
    formula: "VWAP_t = sum(typicalPrice_i * vol_i) / sum(vol_i)",
    units: "price",
    requiredFields: ["high", "low", "close", "volume"],
    warmupDescription: "Returns null whenever cumulative volume is 0 or missing.",
    limitations: "Tick/proxy volume in decentralized FX is not consolidated exchange volume.",
    provenance: "IFX clean-room mathematical implementation.",
  },
];

export function computeSMA(candles: readonly Candle[], period: number): Array<number | null> {
  if (!Number.isInteger(period) || period < 1) {
    throw new Error("SMA period must be a positive integer.");
  }
  const out: Array<number | null> = new Array(candles.length).fill(null);
  let sum = 0;
  for (let i = 0; i < candles.length; i++) {
    sum += candles[i].close;
    if (i >= period) sum -= candles[i - period].close;
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

export function computeEMA(candles: readonly Candle[], period: number): Array<number | null> {
  if (!Number.isInteger(period) || period < 1) {
    throw new Error("EMA period must be a positive integer.");
  }
  const out: Array<number | null> = new Array(candles.length).fill(null);
  if (candles.length < period) return out;
  let sum = 0;
  for (let i = 0; i < period; i++) sum += candles[i].close;
  let ema = sum / period;
  out[period - 1] = ema;
  const k = 2 / (period + 1);
  for (let i = period; i < candles.length; i++) {
    ema = (candles[i].close - ema) * k + ema;
    out[i] = ema;
  }
  return out;
}

export function computeRSI(candles: readonly Candle[], period = 14): Array<number | null> {
  if (!Number.isInteger(period) || period < 1) {
    throw new Error("RSI period must be a positive integer.");
  }
  const out: Array<number | null> = new Array(candles.length).fill(null);
  if (candles.length <= period) return out;

  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const delta = candles[i].close - candles[i - 1].close;
    if (delta > 0) gainSum += delta;
    else lossSum += -delta;
  }
  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;

  const toRsi = (g: number, l: number) => {
    if (l === 0 && g === 0) return 50;
    if (l === 0) return 100;
    const rs = g / l;
    return 100 - 100 / (1 + rs);
  };

  out[period] = toRsi(avgGain, avgLoss);
  for (let i = period + 1; i < candles.length; i++) {
    const delta = candles[i].close - candles[i - 1].close;
    const gain = delta > 0 ? delta : 0;
    const loss = delta < 0 ? -delta : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out[i] = toRsi(avgGain, avgLoss);
  }
  return out;
}

export interface BollingerPoint {
  middle: number;
  upper: number;
  lower: number;
}

export function computeBollinger(
  candles: readonly Candle[],
  period = 20,
  mult = 2
): Array<BollingerPoint | null> {
  if (!Number.isInteger(period) || period < 2 || !Number.isFinite(mult) || mult <= 0) {
    throw new Error("Bollinger requires integer period >= 2 and mult > 0.");
  }
  const out: Array<BollingerPoint | null> = new Array(candles.length).fill(null);
  for (let i = period - 1; i < candles.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += candles[j].close;
    const mean = sum / period;
    let varSum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const d = candles[j].close - mean;
      varSum += d * d;
    }
    const std = Math.sqrt(varSum / period);
    out[i] = {
      middle: mean,
      upper: mean + mult * std,
      lower: mean - mult * std,
    };
  }
  return out;
}

export function computeATR(candles: readonly Candle[], period = 14): Array<number | null> {
  if (!Number.isInteger(period) || period < 1) {
    throw new Error("ATR period must be a positive integer.");
  }
  const out: Array<number | null> = new Array(candles.length).fill(null);
  if (candles.length < period) return out;

  const tr = (i: number) => {
    const bar = candles[i];
    if (i === 0) return bar.high - bar.low;
    const prevClose = candles[i - 1].close;
    return Math.max(
      bar.high - bar.low,
      Math.abs(bar.high - prevClose),
      Math.abs(bar.low - prevClose)
    );
  };

  let sum = 0;
  for (let i = 0; i < period; i++) sum += tr(i);
  let atr = sum / period;
  out[period - 1] = atr;
  for (let i = period; i < candles.length; i++) {
    atr = (atr * (period - 1) + tr(i)) / period;
    out[i] = atr;
  }
  return out;
}

export function computeVWAP(candles: readonly Candle[]): Array<number | null> {
  const out: Array<number | null> = new Array(candles.length).fill(null);
  let cumPV = 0;
  let cumVol = 0;
  for (let i = 0; i < candles.length; i++) {
    const vol = candles[i].volume ?? 0;
    if (vol > 0) {
      const tp = (candles[i].high + candles[i].low + candles[i].close) / 3;
      cumPV += tp * vol;
      cumVol += vol;
    }
    out[i] = cumVol > 0 ? cumPV / cumVol : null;
  }
  return out;
}
