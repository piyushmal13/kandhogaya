/**
 * Live Multi-Asset OHLCV & Spot Market Data Service
 * Fetches live candlestick bars and spot summaries from Binance Spot API
 * (crypto) and Yahoo Finance v8 Chart API (Forex, Metals, Energy, Indices),
 * with 60s TTL caching and strict ascending unix-seconds sanitization for
 * TradingView `lightweight-charts`.
 */

import {
  CANONICAL_INSTRUMENTS,
  resolveCanonicalInstrument,
  type CanonicalInstrument,
  type ContractType,
} from "../../shared/contracts/research/marketData";

export type OhlcvTimeframe = "15m" | "1h" | "4h" | "1d";

export interface OhlcvCandle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface InstrumentProvenanceMeta {
  canonicalSymbol: string;
  providerSymbol: string;
  contractType: ContractType;
  underlyingAsset: string;
  isProxy: boolean;
  provenanceLabel: string;
}

export interface SpotSummary {
  symbol: string;
  price: number;
  prevClose: number;
  changePct: number;
  high24h: number;
  low24h: number;
  source: string;
  asOf: string;
  instrument?: InstrumentProvenanceMeta;
}

export interface LiveCandlesResult {
  symbol: string;
  timeframe: string;
  source: string;
  candles: OhlcvCandle[];
  spot: SpotSummary | null;
  instrument?: InstrumentProvenanceMeta;
}

type SymbolMapping = CanonicalInstrument;

interface CachedCandlesEntry {
  result: LiveCandlesResult;
  cachedAt: number;
}

const CACHE_TTL_MS = 60 * 1000;
const FETCH_TIMEOUT_MS = 7000;
const MAX_CANDLE_CACHE_ENTRIES = 120;
const REALISTIC_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function toProvenanceMeta(mapping: CanonicalInstrument): InstrumentProvenanceMeta {
  return {
    canonicalSymbol: mapping.canonical,
    providerSymbol: mapping.providerSymbol,
    contractType: mapping.contractType,
    underlyingAsset: mapping.underlyingAsset,
    isProxy: mapping.isProxy,
    provenanceLabel: mapping.provenanceLabel,
  };
}

const BOARD_SYMBOLS: readonly string[] = [
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "USDCAD",
  "AUDUSD",
  "USDCHF",
  "XAUUSD",
  "XAGUSD",
  "WTI",
  "SPX",
  "NDX",
  "DXY",
  "BTCUSD",
  "ETHUSD",
  "SOLUSD",
];

const candlesCache = new Map<string, CachedCandlesEntry>();
const candlesInFlight = new Map<string, Promise<LiveCandlesResult>>();
let boardCache: { items: SpotSummary[]; cachedAt: number } = {
  items: [],
  cachedAt: 0,
};
let boardInFlight: Promise<SpotSummary[]> | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function roundPrice(value: number): number {
  return Number(value.toFixed(6));
}

function roundPct(value: number): number {
  return Number(value.toFixed(3));
}

function normalizeSymbol(rawSymbol: string): SymbolMapping | null {
  return resolveCanonicalInstrument(rawSymbol);
}

function normalizeTimeframe(timeframe?: string): OhlcvTimeframe {
  if (timeframe === "15m" || timeframe === "1h" || timeframe === "4h" || timeframe === "1d") {
    return timeframe;
  }
  return "1h";
}

function sanitizeAndSortCandles(rawCandles: OhlcvCandle[]): OhlcvCandle[] {
  const byTimestamp = new Map<number, OhlcvCandle>();

  for (const c of rawCandles) {
    const time = Math.floor(c.time);
    if (!Number.isFinite(time) || time <= 0) continue;
    if (
      !Number.isFinite(c.open) ||
      !Number.isFinite(c.high) ||
      !Number.isFinite(c.low) ||
      !Number.isFinite(c.close) ||
      c.open <= 0 ||
      c.high <= 0 ||
      c.low <= 0 ||
      c.close <= 0
    ) {
      continue;
    }

    const open = roundPrice(c.open);
    const close = roundPrice(c.close);
    const high = roundPrice(Math.max(c.high, open, close));
    const low = roundPrice(Math.min(c.low, open, close));
    const volume = Number.isFinite(c.volume) && c.volume >= 0 ? roundPrice(c.volume) : 0;

    byTimestamp.set(time, { time, open, high, low, close, volume });
  }

  return Array.from(byTimestamp.values()).sort((a, b) => a.time - b.time);
}

export function aggregateTo4h(hourlyCandles: OhlcvCandle[]): OhlcvCandle[] {
  const sorted = sanitizeAndSortCandles(hourlyCandles);
  const bucketSeconds = 4 * 3600;
  const buckets = new Map<number, { candle: OhlcvCandle; hours: Set<number> }>();

  for (const bar of sorted) {
    const hourSlot = Math.floor(bar.time / 3600);
    const bucketTime = Math.floor(bar.time / bucketSeconds) * bucketSeconds;
    const existing = buckets.get(bucketTime);
    if (!existing) {
      buckets.set(bucketTime, {
        candle: {
          time: bucketTime,
          open: bar.open,
          high: bar.high,
          low: bar.low,
          close: bar.close,
          volume: bar.volume,
        },
        hours: new Set([hourSlot]),
      });
    } else {
      existing.hours.add(hourSlot);
      existing.candle.high = roundPrice(Math.max(existing.candle.high, bar.high));
      existing.candle.low = roundPrice(Math.min(existing.candle.low, bar.low));
      existing.candle.close = bar.close;
      existing.candle.volume = roundPrice(existing.candle.volume + bar.volume);
    }
  }

  // Drop partial 1h–3h buckets across session/weekend gaps or forming bars so
  // incomplete intervals are never emitted as closed 4h history.
  const complete = Array.from(buckets.values())
    .filter((entry) => entry.hours.size === 4)
    .map((entry) => entry.candle);

  return sanitizeAndSortCandles(complete);
}

async function fetchJsonWithTimeout(url: string, headers: Record<string, string>): Promise<unknown | null> {
  try {
    const res = await fetch(url, {
      method: "GET",
      headers,
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    return (await res.json()) as unknown;
  } catch {
    return null;
  }
}

async function fetchBinanceCandlesAndSpot(
  mapping: SymbolMapping,
  timeframe: OhlcvTimeframe,
  limit: number
): Promise<{ source: string; candles: OhlcvCandle[]; spot: SpotSummary | null } | null> {
  const binanceSym = mapping.binanceSymbol;
  if (!binanceSym) return null;

  const hosts = ["https://api.binance.com", "https://data-api.binance.vision"];
  let rawKlines: unknown = null;
  let activeHost = hosts[0];

  for (const host of hosts) {
    const klineUrl = `${host}/api/v3/klines?symbol=${encodeURIComponent(binanceSym)}&interval=${encodeURIComponent(timeframe)}&limit=${limit}`;
    const data = await fetchJsonWithTimeout(klineUrl, {
      "User-Agent": REALISTIC_USER_AGENT,
      Accept: "application/json",
    });
    if (Array.isArray(data) && data.length > 0) {
      rawKlines = data;
      activeHost = host;
      break;
    }
  }

  if (!Array.isArray(rawKlines)) return null;

  const parsed: OhlcvCandle[] = [];
  for (const row of rawKlines) {
    if (!Array.isArray(row) || row.length < 6) continue;
    const openTimeMs = toFiniteNumber(row[0]);
    const open = toFiniteNumber(row[1]);
    const high = toFiniteNumber(row[2]);
    const low = toFiniteNumber(row[3]);
    const close = toFiniteNumber(row[4]);
    const volume = toFiniteNumber(row[5]) ?? 0;

    if (
      openTimeMs === null ||
      open === null ||
      high === null ||
      low === null ||
      close === null
    ) {
      continue;
    }

    parsed.push({
      time: Math.floor(openTimeMs / 1000),
      open,
      high,
      low,
      close,
      volume,
    });
  }

  const candles = sanitizeAndSortCandles(parsed).slice(-limit);
  if (candles.length === 0) return null;

  // Fetch exact 24h ticker summary from Binance
  const tickerUrl = `${activeHost}/api/v3/ticker/24hr?symbol=${encodeURIComponent(binanceSym)}`;
  const tickerRaw = await fetchJsonWithTimeout(tickerUrl, {
    "User-Agent": REALISTIC_USER_AGENT,
    Accept: "application/json",
  });

  let spot: SpotSummary | null = null;
  if (isRecord(tickerRaw)) {
    const lastPrice = toFiniteNumber(tickerRaw.lastPrice);
    const prevClose = toFiniteNumber(tickerRaw.prevClosePrice);
    const highPrice = toFiniteNumber(tickerRaw.highPrice);
    const lowPrice = toFiniteNumber(tickerRaw.lowPrice);
    const changePct = toFiniteNumber(tickerRaw.priceChangePercent);

    if (lastPrice !== null && lastPrice > 0) {
      const resolvedPrev = prevClose && prevClose > 0 ? prevClose : candles[0].open;
      const resolvedPct =
        changePct !== null
          ? changePct
          : resolvedPrev > 0
            ? ((lastPrice - resolvedPrev) / resolvedPrev) * 100
            : 0;

      spot = {
        symbol: mapping.canonical,
        price: roundPrice(lastPrice),
        prevClose: roundPrice(resolvedPrev),
        changePct: roundPct(resolvedPct),
        high24h: roundPrice(highPrice && highPrice > 0 ? highPrice : lastPrice),
        low24h: roundPrice(lowPrice && lowPrice > 0 ? lowPrice : lastPrice),
        source: "Binance Spot",
        asOf: new Date().toISOString(),
      };
    }
  }

  if (!spot) {
    const latest = candles[candles.length - 1];
    const prev = candles.length > 1 ? candles[candles.length - 2].close : latest.open;
    const changePct = prev > 0 ? ((latest.close - prev) / prev) * 100 : 0;
    const highs = candles.slice(-24).map((c) => c.high);
    const lows = candles.slice(-24).map((c) => c.low);

    spot = {
      symbol: mapping.canonical,
      price: latest.close,
      prevClose: prev,
      changePct: roundPct(changePct),
      high24h: Math.max(...highs),
      low24h: Math.min(...lows),
      source: "Binance Spot",
      asOf: new Date(latest.time * 1000).toISOString(),
    };
  }

  return {
    source: "Binance Spot",
    candles,
    spot,
  };
}

function getYahooQueryParams(
  timeframe: OhlcvTimeframe,
  limit: number
): { interval: string; range: string } {
  switch (timeframe) {
    case "15m":
      return { interval: "15m", range: limit > 250 ? "1mo" : "5d" };
    case "1h":
      return { interval: "1h", range: limit > 250 ? "3mo" : "1mo" };
    case "4h":
      // Yahoo Finance does not natively expose 4h; fetch 1h and aggregate cleanly
      return { interval: "1h", range: limit > 150 ? "6mo" : "3mo" };
    case "1d":
      return { interval: "1d", range: limit > 240 ? "2y" : "1y" };
  }
}

function extractYahooChartResult(payload: unknown): {
  meta: Record<string, unknown>;
  candles: OhlcvCandle[];
} | null {
  if (!isRecord(payload) || !isRecord(payload.chart)) return null;
  const results = payload.chart.result;
  if (!Array.isArray(results) || results.length === 0 || !isRecord(results[0])) {
    return null;
  }

  const first = results[0];
  const meta = isRecord(first.meta) ? first.meta : {};
  const timestamps = Array.isArray(first.timestamp) ? first.timestamp : [];
  const indicators = isRecord(first.indicators) ? first.indicators : null;
  const quoteList = indicators && Array.isArray(indicators.quote) ? indicators.quote : [];
  const quote = quoteList.length > 0 && isRecord(quoteList[0]) ? quoteList[0] : null;

  if (!quote || timestamps.length === 0) {
    return { meta, candles: [] };
  }

  const opens = Array.isArray(quote.open) ? quote.open : [];
  const highs = Array.isArray(quote.high) ? quote.high : [];
  const lows = Array.isArray(quote.low) ? quote.low : [];
  const closes = Array.isArray(quote.close) ? quote.close : [];
  const volumes = Array.isArray(quote.volume) ? quote.volume : [];

  const parsed: OhlcvCandle[] = [];
  for (let i = 0; i < timestamps.length; i += 1) {
    const time = toFiniteNumber(timestamps[i]);
    const open = toFiniteNumber(opens[i]);
    const high = toFiniteNumber(highs[i]);
    const low = toFiniteNumber(lows[i]);
    const close = toFiniteNumber(closes[i]);
    const volume = toFiniteNumber(volumes[i]) ?? 0;

    if (
      time === null ||
      open === null ||
      high === null ||
      low === null ||
      close === null
    ) {
      continue;
    }

    parsed.push({ time, open, high, low, close, volume });
  }

  return {
    meta,
    candles: sanitizeAndSortCandles(parsed),
  };
}

function buildYahooSpotSummary(
  canonicalSymbol: string,
  meta: Record<string, unknown>,
  candles: OhlcvCandle[]
): SpotSummary | null {
  const latestCandle = candles.length > 0 ? candles[candles.length - 1] : null;
  const prevCandle = candles.length > 1 ? candles[candles.length - 2] : null;

  const metaPrice = toFiniteNumber(meta.regularMarketPrice);
  const price = metaPrice && metaPrice > 0 ? metaPrice : latestCandle?.close ?? null;
  if (price === null || price <= 0) return null;

  const metaPrevClose =
    toFiniteNumber(meta.chartPreviousClose) ?? toFiniteNumber(meta.previousClose);
  const prevClose =
    metaPrevClose && metaPrevClose > 0
      ? metaPrevClose
      : prevCandle?.close ?? latestCandle?.open ?? price;

  const changePct = prevClose > 0 ? ((price - prevClose) / prevClose) * 100 : 0;

  const metaDayHigh = toFiniteNumber(meta.regularMarketDayHigh);
  const metaDayLow = toFiniteNumber(meta.regularMarketDayLow);
  const recentWindow = candles.slice(-24);
  const windowHigh =
    recentWindow.length > 0 ? Math.max(...recentWindow.map((c) => c.high)) : price;
  const windowLow =
    recentWindow.length > 0 ? Math.min(...recentWindow.map((c) => c.low)) : price;

  const high24h = metaDayHigh && metaDayHigh > 0 ? metaDayHigh : Math.max(windowHigh, price);
  const low24h = metaDayLow && metaDayLow > 0 ? metaDayLow : Math.min(windowLow, price);

  const marketTime = toFiniteNumber(meta.regularMarketTime);
  const asOf =
    marketTime && marketTime > 0
      ? new Date(marketTime * 1000).toISOString()
      : latestCandle
        ? new Date(latestCandle.time * 1000).toISOString()
        : new Date().toISOString();

  return {
    symbol: canonicalSymbol,
    price: roundPrice(price),
    prevClose: roundPrice(prevClose),
    changePct: roundPct(changePct),
    high24h: roundPrice(Math.max(high24h, price)),
    low24h: roundPrice(Math.min(low24h, price)),
    source: "Yahoo Finance",
    asOf,
  };
}

async function fetchYahooCandlesAndSpot(
  mapping: SymbolMapping,
  timeframe: OhlcvTimeframe,
  limit: number
): Promise<{ source: string; candles: OhlcvCandle[]; spot: SpotSummary | null } | null> {
  const { interval, range } = getYahooQueryParams(timeframe, limit);
  const encodedTicker = encodeURIComponent(mapping.yahooTicker);
  const hosts = ["https://query1.finance.yahoo.com", "https://query2.finance.yahoo.com"];

  for (const host of hosts) {
    const url = `${host}/v8/finance/chart/${encodedTicker}?interval=${interval}&range=${range}&includePrePost=false`;
    const payload = await fetchJsonWithTimeout(url, {
      "User-Agent": REALISTIC_USER_AGENT,
      Accept: "application/json",
    });
    const extracted = extractYahooChartResult(payload);
    if (!extracted) continue;

    const aggregated =
      timeframe === "4h" ? aggregateTo4h(extracted.candles) : extracted.candles;
    const candles = aggregated.slice(-limit);
    const spot = buildYahooSpotSummary(mapping.canonical, extracted.meta, candles);

    if (candles.length > 0 || spot) {
      return {
        source: "Yahoo Finance",
        candles,
        spot,
      };
    }
  }

  return null;
}

function setBoundedCandlesCache(key: string, result: LiveCandlesResult): void {
  if (candlesCache.size >= MAX_CANDLE_CACHE_ENTRIES) {
    const oldestKey = candlesCache.keys().next().value;
    if (oldestKey) candlesCache.delete(oldestKey);
  }
  candlesCache.set(key, { result, cachedAt: Date.now() });
}

/**
 * Fetches sanitized OHLCV candles (strictly ascending unix seconds) and spot
 * telemetry for the requested asset symbol and timeframe, cached for 60s.
 */
export async function getLiveCandles(
  symbol: string,
  timeframe: OhlcvTimeframe = "1h",
  limit = 120
): Promise<LiveCandlesResult> {
  const tf = normalizeTimeframe(timeframe);
  const boundedLimit = Math.max(10, Math.min(500, Math.floor(limit) || 120));
  const mapping = normalizeSymbol(symbol);

  if (!mapping) {
    return {
      symbol: symbol.trim().toUpperCase(),
      timeframe: tf,
      source: "unsupported",
      candles: [],
      spot: null,
    };
  }

  const cacheKey = `${mapping.canonical}:${tf}:${boundedLimit}`;
  const cached = candlesCache.get(cacheKey);
  if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
    return cached.result;
  }

  const existingInFlight = candlesInFlight.get(cacheKey);
  if (existingInFlight) {
    return existingInFlight;
  }

  const loadPromise = (async (): Promise<LiveCandlesResult> => {
    let liveData: { source: string; candles: OhlcvCandle[]; spot: SpotSummary | null } | null =
      null;

    if (mapping.provider === "binance") {
      liveData = await fetchBinanceCandlesAndSpot(mapping, tf, boundedLimit);
      if (!liveData) {
        // Fallback to Yahoo crypto ticker if Binance regional mirror is blocked
        liveData = await fetchYahooCandlesAndSpot(mapping, tf, boundedLimit);
      }
    } else {
      liveData = await fetchYahooCandlesAndSpot(mapping, tf, boundedLimit);
    }

    const instrument = toProvenanceMeta(mapping);
    if (liveData) {
      const result: LiveCandlesResult = {
        symbol: mapping.canonical,
        timeframe: tf,
        source: liveData.source,
        candles: liveData.candles,
        spot: liveData.spot ? { ...liveData.spot, instrument } : null,
        instrument,
      };
      setBoundedCandlesCache(cacheKey, result);
      return result;
    }

    // Return stale cached candles safely if upstream experienced a transient blip
    if (cached) {
      return cached.result;
    }

    return {
      symbol: mapping.canonical,
      timeframe: tf,
      source: mapping.provider === "binance" ? "Binance Spot" : "Yahoo Finance",
      candles: [],
      spot: null,
      instrument,
    };
  })();

  candlesInFlight.set(cacheKey, loadPromise);
  try {
    return await loadPromise;
  } finally {
    candlesInFlight.delete(cacheKey);
  }
}

async function fetchBinanceBatchSpots(): Promise<Map<string, SpotSummary>> {
  const map = new Map<string, SpotSummary>();
  const binanceMappings = BOARD_SYMBOLS.map((s) => CANONICAL_INSTRUMENTS[s]).filter(
    (m): m is SymbolMapping => Boolean(m && m.provider === "binance" && m.binanceSymbol)
  );
  const symbolParam = encodeURIComponent(
    JSON.stringify(binanceMappings.map((m) => m.binanceSymbol))
  );

  const hosts = ["https://api.binance.com", "https://data-api.binance.vision"];
  for (const host of hosts) {
    const url = `${host}/api/v3/ticker/24hr?symbols=${symbolParam}`;
    const payload = await fetchJsonWithTimeout(url, {
      "User-Agent": REALISTIC_USER_AGENT,
      Accept: "application/json",
    });

    if (!Array.isArray(payload)) continue;

    for (const row of payload) {
      if (!isRecord(row)) continue;
      const rawSym = typeof row.symbol === "string" ? row.symbol.toUpperCase() : "";
      const matched = binanceMappings.find((m) => m.binanceSymbol === rawSym);
      if (!matched) continue;

      const price = toFiniteNumber(row.lastPrice);
      const prevClose = toFiniteNumber(row.prevClosePrice);
      const high24h = toFiniteNumber(row.highPrice);
      const low24h = toFiniteNumber(row.lowPrice);
      const changePct = toFiniteNumber(row.priceChangePercent);

      if (price === null || price <= 0) continue;
      const resolvedPrev = prevClose && prevClose > 0 ? prevClose : price;
      const resolvedPct =
        changePct !== null
          ? changePct
          : resolvedPrev > 0
            ? ((price - resolvedPrev) / resolvedPrev) * 100
            : 0;

      map.set(matched.canonical, {
        symbol: matched.canonical,
        price: roundPrice(price),
        prevClose: roundPrice(resolvedPrev),
        changePct: roundPct(resolvedPct),
        high24h: roundPrice(high24h && high24h > 0 ? high24h : price),
        low24h: roundPrice(low24h && low24h > 0 ? low24h : price),
        source: "Binance Spot",
        asOf: new Date().toISOString(),
        instrument: toProvenanceMeta(matched),
      });
    }

    if (map.size > 0) break;
  }

  return map;
}

/**
 * Returns live multi-asset spot strip covering Forex, Gold/Silver/WTI,
 * equity/dollar indices, and major crypto pairs (60s TTL cache).
 */
export async function getLiveMultiAssetBoard(): Promise<SpotSummary[]> {
  if (boardCache.items.length > 0 && Date.now() - boardCache.cachedAt < CACHE_TTL_MS) {
    return boardCache.items;
  }

  if (boardInFlight) {
    return boardInFlight;
  }

  boardInFlight = (async (): Promise<SpotSummary[]> => {
    const [binanceBatchResult, yahooResults] = await Promise.all([
      fetchBinanceBatchSpots(),
      Promise.allSettled(
        BOARD_SYMBOLS.filter((sym) => CANONICAL_INSTRUMENTS[sym]?.provider === "yahoo").map(async (sym) => {
          const res = await getLiveCandles(sym, "1d", 10);
          return res.spot;
        })
      ),
    ]);

    const spotBySymbol = new Map<string, SpotSummary>(binanceBatchResult);

    for (const res of yahooResults) {
      if (res.status === "fulfilled" && res.value) {
        spotBySymbol.set(res.value.symbol, res.value);
      }
    }

    // Fill any missing crypto tickers from Yahoo Finance fallback if Binance batch failed
    const missingCrypto = BOARD_SYMBOLS.filter(
      (sym) => CANONICAL_INSTRUMENTS[sym]?.provider === "binance" && !spotBySymbol.has(sym)
    );
    if (missingCrypto.length > 0) {
      const cryptoFallbacks = await Promise.allSettled(
        missingCrypto.map(async (sym) => {
          const res = await getLiveCandles(sym, "1d", 10);
          return res.spot;
        })
      );
      for (const res of cryptoFallbacks) {
        if (res.status === "fulfilled" && res.value) {
          spotBySymbol.set(res.value.symbol, res.value);
        }
      }
    }

    const ordered = BOARD_SYMBOLS.map((sym) => spotBySymbol.get(sym)).filter(
      (item): item is SpotSummary => Boolean(item)
    );

    if (ordered.length > 0) {
      boardCache = { items: ordered, cachedAt: Date.now() };
      return ordered;
    }

    return boardCache.items;
  })();

  try {
    return await boardInFlight;
  } finally {
    boardInFlight = null;
  }
}
