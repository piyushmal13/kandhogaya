/**
 * IFX Indicator Library Expansion — 24 Verified Zero-Lookahead Indicators
 * Combined with the 6 core indicators in indicators.ts = 30 distinct verified indicators.
 * All outputs return null during warmup and use public mathematical definitions only.
 */

import type { Candle } from "./backtest";
import { computeEMA, computeRSI, computeSMA, computeATR } from "./indicators";

export type ExtendedIndicatorId =
  | "wma"
  | "hma"
  | "dema"
  | "tema"
  | "vwma"
  | "macd"
  | "stoch"
  | "stoch_rsi"
  | "cci"
  | "williams_r"
  | "roc"
  | "momentum"
  | "mfi"
  | "obv"
  | "adx"
  | "aroon"
  | "supertrend"
  | "psar"
  | "keltner"
  | "donchian"
  | "stddev"
  | "zscore"
  | "cmf"
  | "awesome_osc";

export interface ExtendedIndicatorMeta {
  id: ExtendedIndicatorId;
  name: string;
  category: "trend" | "momentum" | "volatility" | "volume" | "statistics";
  version: "1.0.0";
  warmupRule: string;
  repainting: "non_repainting";
  outputUnit: "price" | "index" | "percent" | "volume" | "zscore";
  pane: "overlay" | "oscillator";
  formulaSummary: string;
}

export const EXTENDED_INDICATOR_REGISTRY: ExtendedIndicatorMeta[] = [
  { id: "wma", name: "Weighted Moving Average (WMA)", category: "trend", version: "1.0.0", warmupRule: "period - 1 bars", repainting: "non_repainting", outputUnit: "price", pane: "overlay", formulaSummary: "Linearly weighted rolling close mean." },
  { id: "hma", name: "Hull Moving Average (HMA)", category: "trend", version: "1.0.0", warmupRule: "period + floor(sqrt(period)) - 2 bars", repainting: "non_repainting", outputUnit: "price", pane: "overlay", formulaSummary: "WMA(2*WMA(n/2) - WMA(n), sqrt(n))." },
  { id: "dema", name: "Double Exponential MA (DEMA)", category: "trend", version: "1.0.0", warmupRule: "2*(period - 1) bars", repainting: "non_repainting", outputUnit: "price", pane: "overlay", formulaSummary: "2*EMA(n) - EMA(EMA(n))." },
  { id: "tema", name: "Triple Exponential MA (TEMA)", category: "trend", version: "1.0.0", warmupRule: "3*(period - 1) bars", repainting: "non_repainting", outputUnit: "price", pane: "overlay", formulaSummary: "3*EMA1 - 3*EMA2 + EMA3." },
  { id: "vwma", name: "Volume Weighted MA (VWMA)", category: "volume", version: "1.0.0", warmupRule: "period - 1 bars", repainting: "non_repainting", outputUnit: "price", pane: "overlay", formulaSummary: "Sum(close * volume) / Sum(volume)." },
  { id: "macd", name: "MACD Line", category: "momentum", version: "1.0.0", warmupRule: "slow - 1 bars", repainting: "non_repainting", outputUnit: "price", pane: "oscillator", formulaSummary: "EMA(fast) - EMA(slow), default 12/26." },
  { id: "stoch", name: "Stochastic %K", category: "momentum", version: "1.0.0", warmupRule: "period - 1 bars", repainting: "non_repainting", outputUnit: "index", pane: "oscillator", formulaSummary: "100 * (Close - LowestLow) / (HighestHigh - LowestLow)." },
  { id: "stoch_rsi", name: "Stochastic RSI", category: "momentum", version: "1.0.0", warmupRule: "2 * period bars", repainting: "non_repainting", outputUnit: "index", pane: "oscillator", formulaSummary: "Stochastic normalization of Wilder RSI." },
  { id: "cci", name: "Commodity Channel Index (CCI)", category: "momentum", version: "1.0.0", warmupRule: "period - 1 bars", repainting: "non_repainting", outputUnit: "index", pane: "oscillator", formulaSummary: "(TP - SMA(TP)) / (0.015 * MeanDev)." },
  { id: "williams_r", name: "Williams %R", category: "momentum", version: "1.0.0", warmupRule: "period - 1 bars", repainting: "non_repainting", outputUnit: "index", pane: "oscillator", formulaSummary: "-100 * (HighestHigh - Close) / (HighestHigh - LowestLow)." },
  { id: "roc", name: "Rate of Change (ROC)", category: "momentum", version: "1.0.0", warmupRule: "period bars", repainting: "non_repainting", outputUnit: "percent", pane: "oscillator", formulaSummary: "100 * (Close[t] - Close[t-n]) / Close[t-n]." },
  { id: "momentum", name: "Price Momentum (MOM)", category: "momentum", version: "1.0.0", warmupRule: "period bars", repainting: "non_repainting", outputUnit: "price", pane: "oscillator", formulaSummary: "Close[t] - Close[t-n]." },
  { id: "mfi", name: "Money Flow Index (MFI)", category: "volume", version: "1.0.0", warmupRule: "period bars", repainting: "non_repainting", outputUnit: "index", pane: "oscillator", formulaSummary: "Volume-weighted RSI over typical price." },
  { id: "obv", name: "On-Balance Volume (OBV)", category: "volume", version: "1.0.0", warmupRule: "0 bars", repainting: "non_repainting", outputUnit: "volume", pane: "oscillator", formulaSummary: "Cumulative signed volume by close direction." },
  { id: "adx", name: "Average Directional Index (ADX)", category: "trend", version: "1.0.0", warmupRule: "2 * period - 1 bars", repainting: "non_repainting", outputUnit: "index", pane: "oscillator", formulaSummary: "Wilder-smoothed directional movement strength." },
  { id: "aroon", name: "Aroon Oscillator", category: "trend", version: "1.0.0", warmupRule: "period bars", repainting: "non_repainting", outputUnit: "index", pane: "oscillator", formulaSummary: "AroonUp(n) - AroonDown(n)." },
  { id: "supertrend", name: "Supertrend Baseline", category: "trend", version: "1.0.0", warmupRule: "period bars", repainting: "non_repainting", outputUnit: "price", pane: "overlay", formulaSummary: "ATR-banded trailing trend flip line." },
  { id: "psar", name: "Parabolic SAR", category: "trend", version: "1.0.0", warmupRule: "1 bar", repainting: "non_repainting", outputUnit: "price", pane: "overlay", formulaSummary: "Wilder acceleration-factor stop-and-reverse." },
  { id: "keltner", name: "Keltner Channel Midline", category: "volatility", version: "1.0.0", warmupRule: "period - 1 bars", repainting: "non_repainting", outputUnit: "price", pane: "overlay", formulaSummary: "EMA midline paired with ATR channel bands." },
  { id: "donchian", name: "Donchian Channel Midline", category: "volatility", version: "1.0.0", warmupRule: "period - 1 bars", repainting: "non_repainting", outputUnit: "price", pane: "overlay", formulaSummary: "(HighestHigh(n) + LowestLow(n)) / 2." },
  { id: "stddev", name: "Rolling Standard Deviation", category: "statistics", version: "1.0.0", warmupRule: "period - 1 bars", repainting: "non_repainting", outputUnit: "price", pane: "oscillator", formulaSummary: "Population std dev of close over period." },
  { id: "zscore", name: "Rolling Price Z-Score", category: "statistics", version: "1.0.0", warmupRule: "period - 1 bars", repainting: "non_repainting", outputUnit: "zscore", pane: "oscillator", formulaSummary: "(Close - SMA(n)) / StdDev(n)." },
  { id: "cmf", name: "Chaikin Money Flow (CMF)", category: "volume", version: "1.0.0", warmupRule: "period - 1 bars", repainting: "non_repainting", outputUnit: "index", pane: "oscillator", formulaSummary: "Sum(MFV, n) / Sum(Volume, n)." },
  { id: "awesome_osc", name: "Awesome Oscillator (AO)", category: "momentum", version: "1.0.0", warmupRule: "33 bars", repainting: "non_repainting", outputUnit: "price", pane: "oscillator", formulaSummary: "SMA(MedianPrice, 5) - SMA(MedianPrice, 34)." },
];

function wmaValues(values: (number | null)[], period: number): (number | null)[] {
  const n = Math.max(1, Math.floor(period));
  const denom = (n * (n + 1)) / 2;
  const out: (number | null)[] = new Array(values.length).fill(null);
  for (let i = n - 1; i < values.length; i += 1) {
    let sum = 0;
    let valid = true;
    for (let k = 0; k < n; k += 1) {
      const v = values[i - n + 1 + k];
      if (v === null || !Number.isFinite(v)) {
        valid = false;
        break;
      }
      sum += v * (k + 1);
    }
    if (valid) out[i] = sum / denom;
  }
  return out;
}

function emaValues(values: (number | null)[], period: number): (number | null)[] {
  const n = Math.max(1, Math.floor(period));
  const k = 2 / (n + 1);
  const out: (number | null)[] = new Array(values.length).fill(null);
  let prev: number | null = null;
  const seed: number[] = [];
  for (let i = 0; i < values.length; i += 1) {
    const v = values[i];
    if (v === null || !Number.isFinite(v)) continue;
    if (prev === null) {
      seed.push(v);
      if (seed.length === n) {
        prev = seed.reduce((a, b) => a + b, 0) / n;
        out[i] = prev;
      }
    } else {
      prev = v * k + prev * (1 - k);
      out[i] = prev;
    }
  }
  return out;
}

export function computeWMA(candles: readonly Candle[], period = 14): (number | null)[] {
  return wmaValues(candles.map((c) => c.close), period);
}

export function computeHMA(candles: readonly Candle[], period = 16): (number | null)[] {
  const n = Math.max(2, Math.floor(period));
  const closes = candles.map((c) => c.close);
  const half = wmaValues(closes, Math.max(1, Math.floor(n / 2)));
  const full = wmaValues(closes, n);
  const diff = closes.map((_, i) => (half[i] !== null && full[i] !== null ? 2 * half[i]! - full[i]! : null));
  return wmaValues(diff, Math.max(1, Math.floor(Math.sqrt(n))));
}

export function computeDEMA(candles: readonly Candle[], period = 14): (number | null)[] {
  const e1 = computeEMA(candles, period);
  const e2 = emaValues(e1, period);
  return e1.map((v, i) => (v !== null && e2[i] !== null ? 2 * v - e2[i]! : null));
}

export function computeTEMA(candles: readonly Candle[], period = 14): (number | null)[] {
  const e1 = computeEMA(candles, period);
  const e2 = emaValues(e1, period);
  const e3 = emaValues(e2, period);
  return e1.map((v, i) =>
    v !== null && e2[i] !== null && e3[i] !== null ? 3 * v - 3 * e2[i]! + e3[i]! : null
  );
}

export function computeVWMA(candles: readonly Candle[], period = 20): (number | null)[] {
  const n = Math.max(1, Math.floor(period));
  const out: (number | null)[] = new Array(candles.length).fill(null);
  for (let i = n - 1; i < candles.length; i += 1) {
    let pv = 0;
    let vol = 0;
    for (let j = i - n + 1; j <= i; j += 1) {
      const v = Number(candles[j].volume || 0);
      pv += candles[j].close * v;
      vol += v;
    }
    if (vol > 0) out[i] = pv / vol;
  }
  return out;
}

export function computeMACDLine(candles: readonly Candle[], fast = 12, slow = 26): (number | null)[] {
  const ef = computeEMA(candles, fast);
  const es = computeEMA(candles, slow);
  return ef.map((v, i) => (v !== null && es[i] !== null ? v - es[i]! : null));
}

export function computeStochasticK(candles: readonly Candle[], period = 14): (number | null)[] {
  const n = Math.max(1, Math.floor(period));
  const out: (number | null)[] = new Array(candles.length).fill(null);
  for (let i = n - 1; i < candles.length; i += 1) {
    let hh = -Infinity;
    let ll = Infinity;
    for (let j = i - n + 1; j <= i; j += 1) {
      hh = Math.max(hh, candles[j].high);
      ll = Math.min(ll, candles[j].low);
    }
    out[i] = hh === ll ? 50 : ((candles[i].close - ll) / (hh - ll)) * 100;
  }
  return out;
}

export function computeStochRSI(candles: readonly Candle[], period = 14): (number | null)[] {
  const n = Math.max(2, Math.floor(period));
  const rsi = computeRSI(candles, n);
  const out: (number | null)[] = new Array(candles.length).fill(null);
  for (let i = n - 1; i < candles.length; i += 1) {
    const windowVals: number[] = [];
    for (let j = i - n + 1; j <= i; j += 1) {
      if (rsi[j] === null) break;
      windowVals.push(rsi[j]!);
    }
    if (windowVals.length < n) continue;
    const lo = Math.min(...windowVals);
    const hi = Math.max(...windowVals);
    out[i] = hi === lo ? 50 : ((rsi[i]! - lo) / (hi - lo)) * 100;
  }
  return out;
}

export function computeCCI(candles: readonly Candle[], period = 20): (number | null)[] {
  const n = Math.max(2, Math.floor(period));
  const tp = candles.map((c) => (c.high + c.low + c.close) / 3);
  const out: (number | null)[] = new Array(candles.length).fill(null);
  for (let i = n - 1; i < candles.length; i += 1) {
    const slice = tp.slice(i - n + 1, i + 1);
    const mean = slice.reduce((a, b) => a + b, 0) / n;
    const mad = slice.reduce((a, b) => a + Math.abs(b - mean), 0) / n;
    out[i] = mad === 0 ? 0 : (tp[i] - mean) / (0.015 * mad);
  }
  return out;
}

export function computeWilliamsR(candles: readonly Candle[], period = 14): (number | null)[] {
  const k = computeStochasticK(candles, period);
  return k.map((v) => (v === null ? null : v - 100));
}

export function computeROC(candles: readonly Candle[], period = 12): (number | null)[] {
  const n = Math.max(1, Math.floor(period));
  const out: (number | null)[] = new Array(candles.length).fill(null);
  for (let i = n; i < candles.length; i += 1) {
    const prev = candles[i - n].close;
    if (prev !== 0) out[i] = ((candles[i].close - prev) / prev) * 100;
  }
  return out;
}

export function computeMomentum(candles: readonly Candle[], period = 10): (number | null)[] {
  const n = Math.max(1, Math.floor(period));
  const out: (number | null)[] = new Array(candles.length).fill(null);
  for (let i = n; i < candles.length; i += 1) {
    out[i] = candles[i].close - candles[i - n].close;
  }
  return out;
}

export function computeMFI(candles: readonly Candle[], period = 14): (number | null)[] {
  const n = Math.max(2, Math.floor(period));
  const out: (number | null)[] = new Array(candles.length).fill(null);
  const tp = candles.map((c) => (c.high + c.low + c.close) / 3);
  for (let i = n; i < candles.length; i += 1) {
    let pos = 0;
    let neg = 0;
    for (let j = i - n + 1; j <= i; j += 1) {
      const flow = tp[j] * Number(candles[j].volume || 0);
      if (tp[j] > tp[j - 1]) pos += flow;
      else if (tp[j] < tp[j - 1]) neg += flow;
    }
    if (pos + neg === 0) out[i] = 50;
    else if (neg === 0) out[i] = 100;
    else out[i] = 100 - 100 / (1 + pos / neg);
  }
  return out;
}

export function computeOBV(candles: readonly Candle[]): (number | null)[] {
  const out: (number | null)[] = [];
  let acc = 0;
  for (let i = 0; i < candles.length; i += 1) {
    const vol = Number(candles[i].volume || 0);
    if (i > 0) {
      if (candles[i].close > candles[i - 1].close) acc += vol;
      else if (candles[i].close < candles[i - 1].close) acc -= vol;
    }
    out.push(acc);
  }
  return out;
}

export function computeADX(candles: readonly Candle[], period = 14): (number | null)[] {
  const n = Math.max(2, Math.floor(period));
  const out: (number | null)[] = new Array(candles.length).fill(null);
  if (candles.length < n * 2) return out;
  const tr: number[] = [0];
  const plusDm: number[] = [0];
  const minusDm: number[] = [0];
  for (let i = 1; i < candles.length; i += 1) {
    const up = candles[i].high - candles[i - 1].high;
    const dn = candles[i - 1].low - candles[i].low;
    plusDm.push(up > dn && up > 0 ? up : 0);
    minusDm.push(dn > up && dn > 0 ? dn : 0);
    tr.push(
      Math.max(
        candles[i].high - candles[i].low,
        Math.abs(candles[i].high - candles[i - 1].close),
        Math.abs(candles[i].low - candles[i - 1].close)
      )
    );
  }
  let sTr = tr.slice(1, n + 1).reduce((a, b) => a + b, 0);
  let sPlus = plusDm.slice(1, n + 1).reduce((a, b) => a + b, 0);
  let sMinus = minusDm.slice(1, n + 1).reduce((a, b) => a + b, 0);
  const dx: number[] = [];
  for (let i = n; i < candles.length; i += 1) {
    if (i > n) {
      sTr = sTr - sTr / n + tr[i];
      sPlus = sPlus - sPlus / n + plusDm[i];
      sMinus = sMinus - sMinus / n + minusDm[i];
    }
    const pdi = sTr === 0 ? 0 : (100 * sPlus) / sTr;
    const mdi = sTr === 0 ? 0 : (100 * sMinus) / sTr;
    const d = pdi + mdi === 0 ? 0 : (100 * Math.abs(pdi - mdi)) / (pdi + mdi);
    dx.push(d);
    if (dx.length === n) {
      out[i] = dx.reduce((a, b) => a + b, 0) / n;
    } else if (dx.length > n && out[i - 1] !== null) {
      out[i] = (out[i - 1]! * (n - 1) + d) / n;
    }
  }
  return out;
}

export function computeAroonOsc(candles: readonly Candle[], period = 14): (number | null)[] {
  const n = Math.max(1, Math.floor(period));
  const out: (number | null)[] = new Array(candles.length).fill(null);
  for (let i = n; i < candles.length; i += 1) {
    let hiIdx = i - n;
    let loIdx = i - n;
    for (let j = i - n + 1; j <= i; j += 1) {
      if (candles[j].high >= candles[hiIdx].high) hiIdx = j;
      if (candles[j].low <= candles[loIdx].low) loIdx = j;
    }
    const up = ((n - (i - hiIdx)) / n) * 100;
    const dn = ((n - (i - loIdx)) / n) * 100;
    out[i] = up - dn;
  }
  return out;
}

export function computeSupertrend(candles: readonly Candle[], period = 10, mult = 3): (number | null)[] {
  const atr = computeATR(candles, period);
  const out: (number | null)[] = new Array(candles.length).fill(null);
  let upper = 0;
  let lower = 0;
  let bull = true;
  for (let i = 0; i < candles.length; i += 1) {
    if (atr[i] === null) continue;
    const hl2 = (candles[i].high + candles[i].low) / 2;
    const bUpper = hl2 + mult * atr[i]!;
    const bLower = hl2 - mult * atr[i]!;
    if (out[i - 1] === null || i === 0) {
      upper = bUpper;
      lower = bLower;
      bull = true;
    } else {
      upper = bUpper < upper || candles[i - 1].close > upper ? bUpper : upper;
      lower = bLower > lower || candles[i - 1].close < lower ? bLower : lower;
      if (bull && candles[i].close < lower) bull = false;
      else if (!bull && candles[i].close > upper) bull = true;
    }
    out[i] = bull ? lower : upper;
  }
  return out;
}

export function computePSAR(candles: readonly Candle[], step = 0.02, maxAf = 0.2): (number | null)[] {
  const out: (number | null)[] = new Array(candles.length).fill(null);
  if (candles.length < 2) return out;
  let bull = candles[1].close >= candles[0].close;
  let sar = bull ? candles[0].low : candles[0].high;
  let ep = bull ? candles[0].high : candles[0].low;
  let af = step;
  for (let i = 1; i < candles.length; i += 1) {
    sar = sar + af * (ep - sar);
    if (bull) {
      if (candles[i].low < sar) {
        bull = false;
        sar = ep;
        ep = candles[i].low;
        af = step;
      } else if (candles[i].high > ep) {
        ep = candles[i].high;
        af = Math.min(maxAf, af + step);
      }
    } else {
      if (candles[i].high > sar) {
        bull = true;
        sar = ep;
        ep = candles[i].high;
        af = step;
      } else if (candles[i].low < ep) {
        ep = candles[i].low;
        af = Math.min(maxAf, af + step);
      }
    }
    out[i] = sar;
  }
  return out;
}

export function computeKeltnerMid(candles: readonly Candle[], period = 20): (number | null)[] {
  return computeEMA(candles, period);
}

export function computeDonchianMid(candles: readonly Candle[], period = 20): (number | null)[] {
  const n = Math.max(1, Math.floor(period));
  const out: (number | null)[] = new Array(candles.length).fill(null);
  for (let i = n - 1; i < candles.length; i += 1) {
    let hh = -Infinity;
    let ll = Infinity;
    for (let j = i - n + 1; j <= i; j += 1) {
      hh = Math.max(hh, candles[j].high);
      ll = Math.min(ll, candles[j].low);
    }
    out[i] = (hh + ll) / 2;
  }
  return out;
}

export function computeStdDev(candles: readonly Candle[], period = 20): (number | null)[] {
  const n = Math.max(2, Math.floor(period));
  const sma = computeSMA(candles, n);
  const out: (number | null)[] = new Array(candles.length).fill(null);
  for (let i = n - 1; i < candles.length; i += 1) {
    if (sma[i] === null) continue;
    let sumSq = 0;
    for (let j = i - n + 1; j <= i; j += 1) {
      const d = candles[j].close - sma[i]!;
      sumSq += d * d;
    }
    out[i] = Math.sqrt(sumSq / n);
  }
  return out;
}

export function computeZScore(candles: readonly Candle[], period = 20): (number | null)[] {
  const sma = computeSMA(candles, period);
  const sd = computeStdDev(candles, period);
  return sma.map((m, i) => {
    if (m === null || sd[i] === null) return null;
    if (sd[i] === 0) return 0;
    return (candles[i].close - m) / sd[i]!;
  });
}

export function computeCMF(candles: readonly Candle[], period = 20): (number | null)[] {
  const n = Math.max(1, Math.floor(period));
  const out: (number | null)[] = new Array(candles.length).fill(null);
  for (let i = n - 1; i < candles.length; i += 1) {
    let mfv = 0;
    let vol = 0;
    for (let j = i - n + 1; j <= i; j += 1) {
      const c = candles[j];
      const range = c.high - c.low;
      const mult = range === 0 ? 0 : (c.close - c.low - (c.high - c.close)) / range;
      const v = Number(c.volume || 0);
      mfv += mult * v;
      vol += v;
    }
    if (vol > 0) out[i] = mfv / vol;
  }
  return out;
}

export function computeAwesomeOsc(candles: readonly Candle[]): (number | null)[] {
  const medians = candles.map((c) => (c.high + c.low) / 2);
  const out: (number | null)[] = new Array(candles.length).fill(null);
  for (let i = 33; i < candles.length; i += 1) {
    const s5 = medians.slice(i - 4, i + 1).reduce((a, b) => a + b, 0) / 5;
    const s34 = medians.slice(i - 33, i + 1).reduce((a, b) => a + b, 0) / 34;
    out[i] = s5 - s34;
  }
  return out;
}

export function computeExtendedIndicator(
  candles: readonly Candle[],
  id: ExtendedIndicatorId,
  period = 14
): (number | null)[] {
  switch (id) {
    case "wma": return computeWMA(candles, period);
    case "hma": return computeHMA(candles, period);
    case "dema": return computeDEMA(candles, period);
    case "tema": return computeTEMA(candles, period);
    case "vwma": return computeVWMA(candles, period);
    case "macd": return computeMACDLine(candles, 12, 26);
    case "stoch": return computeStochasticK(candles, period);
    case "stoch_rsi": return computeStochRSI(candles, period);
    case "cci": return computeCCI(candles, period);
    case "williams_r": return computeWilliamsR(candles, period);
    case "roc": return computeROC(candles, period);
    case "momentum": return computeMomentum(candles, period);
    case "mfi": return computeMFI(candles, period);
    case "obv": return computeOBV(candles);
    case "adx": return computeADX(candles, period);
    case "aroon": return computeAroonOsc(candles, period);
    case "supertrend": return computeSupertrend(candles, period);
    case "psar": return computePSAR(candles);
    case "keltner": return computeKeltnerMid(candles, period);
    case "donchian": return computeDonchianMid(candles, period);
    case "stddev": return computeStdDev(candles, period);
    case "zscore": return computeZScore(candles, period);
    case "cmf": return computeCMF(candles, period);
    case "awesome_osc": return computeAwesomeOsc(candles);
  }
}
