import type { Candle } from "./backtest";

export const MAX_RESEARCH_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_RESEARCH_BARS = 10_000;
const REQUIRED = ["time", "open", "high", "low", "close"] as const;
const DECIMAL = /^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/;
const ISO_UTC = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})Z$/;

function parseTime(value: string, line: number): number {
  if (/^\d{1,10}$/.test(value)) {
    const t = Number(value);
    if (Number.isSafeInteger(t) && t > 0 && t < 4_102_444_800) return t;
  }
  if (ISO_UTC.test(value)) {
    const ms = Date.parse(value);
    const seconds = ms / 1000;
    // Date.parse silently normalizes some invalid calendar dates.
    if (Number.isSafeInteger(seconds) && seconds > 0 && seconds < 4_102_444_800 &&
      new Date(ms).toISOString().replace(".000Z", "Z") === value) return seconds;
  }
  throw new Error(`Row ${line}: time must be UTC Unix seconds or YYYY-MM-DDTHH:mm:ssZ, before 2100.`);
}

function parseNumber(value: string, line: number, field: string, allowZero: boolean): number {
  const parsed = Number(value);
  if (!DECIMAL.test(value) || !Number.isFinite(parsed) || (allowZero ? parsed < 0 : parsed <= 0)) {
    throw new Error(`Row ${line}: invalid ${field}.`);
  }
  return parsed;
}

/**
 * Canonical single-instrument OHLCV CSV only. No quoted fields, metadata,
 * formulas, HTML, arbitrary headers, automatic sorting or silent repair.
 */
export function parseResearchCsv(text: string): Candle[] {
  if (text.length > MAX_RESEARCH_FILE_BYTES) throw new Error("CSV exceeds the 2 MiB limit.");
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const header = (lines[0] ?? "").split(",").map((value) => value.trim().toLowerCase());
  const allowed = new Set<string>([...REQUIRED, "volume"]);
  if (header.length < 5 || header.length > 6 ||
      new Set(header).size !== header.length ||
      header.some((name) => !allowed.has(name)) ||
      REQUIRED.some((name) => !header.includes(name))) {
    throw new Error("Use a CSV header with time,open,high,low,close and optional volume only.");
  }
  const index = Object.fromEntries(header.map((name, i) => [name, i]));
  const result: Candle[] = [];
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    if (result.length >= MAX_RESEARCH_BARS) throw new Error("CSV exceeds the 10,000-bar limit.");
    const fields = lines[i].split(",").map((value) => value.trim());
    const line = i + 1;
    if (fields.length !== header.length) throw new Error(`Row ${line}: wrong number of columns.`);
    const time = parseTime(fields[index.time], line);
    const open = parseNumber(fields[index.open], line, "open", false);
    const high = parseNumber(fields[index.high], line, "high", false);
    const low = parseNumber(fields[index.low], line, "low", false);
    const close = parseNumber(fields[index.close], line, "close", false);
    if (low > Math.min(open, close) || high < Math.max(open, close) || low > high) {
      throw new Error(`Row ${line}: invalid OHLC range.`);
    }
    if (result.length && time <= result[result.length - 1].time) {
      throw new Error(`Row ${line}: timestamps must be strictly increasing, without duplicates.`);
    }
    const candle: Candle = { time, open, high, low, close };
    if (index.volume !== undefined) candle.volume = parseNumber(fields[index.volume], line, "volume", true);
    result.push(candle);
  }
  if (!result.length) throw new Error("CSV contains no candles.");
  return result;
}
