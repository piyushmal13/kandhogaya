import type { Candle } from "./backtest";

/**
 * Deterministically aggregates chronological OHLCV candles into a higher
 * timeframe by grouping consecutive `factor` bars (e.g. factor=4 turns 1h into 4h).
 * Incomplete trailing groups are preserved only if they have >= 1 bar.
 */
export function aggregateCandles(candles: readonly Candle[], factor: number): Candle[] {
  if (!Number.isInteger(factor) || factor < 1) {
    throw new Error(`Aggregation factor must be an integer >= 1 (received ${factor}).`);
  }
  if (factor === 1 || candles.length === 0) {
    return candles.map((c) => ({ ...c }));
  }

  const out: Candle[] = [];
  for (let i = 0; i < candles.length; i += factor) {
    const group = candles.slice(i, i + factor);
    const first = group[0];
    let high = first.high;
    let low = first.low;
    let volume = 0;
    for (const bar of group) {
      if (bar.high > high) high = bar.high;
      if (bar.low < low) low = bar.low;
      volume += bar.volume ?? 0;
    }
    out.push({
      time: first.time,
      open: first.open,
      high,
      low,
      close: group[group.length - 1].close,
      volume,
    });
  }
  return out;
}
