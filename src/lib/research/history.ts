import type { Candle } from "./backtest";

export const pairs = ["EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "USDCAD", "USDCHF"] as const;
export const periods = { "1d": 86400, "4h": 14400, "1h": 3600, "15m": 900 };
export type HistoryInterval = keyof typeof periods;

const VERIFIED_SOURCES = new Set(["Yahoo Finance", "Binance Spot"]);
const MAX_HISTORY_BARS = 500;
const MIN_CLOSED_BARS = 12;

export class HistoryError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function positiveNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function formatUtc(seconds: number) {
  return new Date(seconds * 1000).toISOString().slice(0, 16).replace("T", " ");
}

export function validateHistory(data: unknown, symbol: string, tf: HistoryInterval, now = Date.now()) {
  if (!isRecord(data) || data.symbol !== symbol || data.timeframe !== tf) {
    throw new HistoryError("History does not match the selected market and interval.");
  }

  const { source, candles } = data;
  if (typeof source !== "string" || !VERIFIED_SOURCES.has(source)) {
    throw new HistoryError("The history provider could not be verified.");
  }
  if (!Array.isArray(candles) || candles.length > MAX_HISTORY_BARS) {
    throw new HistoryError("The provider returned an invalid history response.");
  }

  const intervalSeconds = periods[tf];
  const bars: Candle[] = [];
  let previousTime = 0;
  for (const row of candles as unknown[]) {
    if (!isRecord(row)) throw new HistoryError("The provider returned an invalid candle.");
    const { time, open, high, low, close, volume } = row;
    if (typeof time !== "number" || !Number.isSafeInteger(time) || time <= 0 || time >= 4_102_444_800) {
      throw new HistoryError("The provider returned invalid timestamps. Expected UTC seconds.");
    }
    if (time <= previousTime) {
      throw new HistoryError("The provider returned duplicate or out-of-order candles.");
    }
    previousTime = time;
    if (!positiveNumber(open) || !positiveNumber(high) || !positiveNumber(low) || !positiveNumber(close) ||
        low > Math.min(open, close) || high < Math.max(open, close)) {
      throw new HistoryError("The provider returned an invalid candle price range.");
    }
    if (volume != null && (typeof volume !== "number" || !Number.isFinite(volume) || volume < 0)) {
      throw new HistoryError("The provider returned an invalid candle volume.");
    }
    if ((time + intervalSeconds) * 1000 <= now) {
      bars.push(typeof volume === "number" ? { time, open, high, low, close, volume } : { time, open, high, low, close });
    }
  }

  if (bars.length < MIN_CLOSED_BARS) {
    throw new HistoryError(bars.length
      ? "Too few closed candles to run a backtest."
      : "The provider returned no closed candles for this market.");
  }
  const firstOpen = bars[0].time;
  const lastClose = bars[bars.length - 1].time + intervalSeconds;
  const hoursSinceClose = Math.floor((now / 1000 - lastClose) / 3600);
  const historyAge = hoursSinceClose >= 24 ? ` · Last close ${hoursSinceClose} hours ago` : "";
  const instMeta = isRecord(data.instrument) ? data.instrument : null;
  const proxyTag =
    instMeta?.isProxy === true && typeof instMeta.provenanceLabel === "string"
      ? ` · ${instMeta.provenanceLabel}`
      : "";
  return {
    bars,
    source,
    instrument: instMeta,
    label: `${symbol} · ${tf} · ${source}${proxyTag} · ${bars.length} closed candles · ${formatUtc(firstOpen)} to ${formatUtc(lastClose)} UTC${historyAge}`,
  };
}
