/**
 * Public, server-side live market feeds that permit commercial display.
 *
 * The provider is deliberately instrument-specific:
 * - Binance public spot ticker for BTC and ETH (24/7 exchange markets)
 * - Gold API for XAU and XAG spot prices (commercial use permitted by its
 *   published terms)
 *
 * FX is intentionally not guessed from a daily/reference feed here. A raw
 * intraday FX feed needs a provider agreement that permits redistribution;
 * Twelve Data remains the opt-in path for that use case.
 */
import { MarketDataProvider, WebsiteMarketQuote, ProviderHealth } from './types';

const BINANCE_TICKER_URL = 'https://api.binance.com/api/v3/ticker/24hr?symbols=%5B%22BTCUSDT%22,%22ETHUSDT%22%5D';
const GOLD_API_BASE_URL = 'https://api.gold-api.com/price';
const REQUEST_TIMEOUT_MS = 3500;
const LIVE_MAX_AGE_SECONDS = 60;

type SupportedSymbol = 'BTC/USD' | 'ETH/USD' | 'XAU/USD' | 'XAG/USD';

interface BinanceTicker {
  symbol: string;
  lastPrice: number;
  bidPrice: number | null;
  askPrice: number | null;
  changePercent: number | null;
  closeTime: number;
}

interface GoldApiResponse {
  symbol?: unknown;
  price?: unknown;
  updatedAt?: unknown;
}

function normalizeSymbol(symbol: string): string {
  const clean = symbol.trim().toUpperCase().replace(/\s+/g, '');
  if (clean.includes('/')) return clean;
  if (clean.endsWith('USDT')) return `${clean.slice(0, -4)}/USD`;
  if (clean.length === 6) return `${clean.slice(0, 3)}/${clean.slice(3)}`;
  return clean;
}

function positiveNumber(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function nullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function quoteStatus(timestampMs: number): { status: 'live' | 'delayed'; delaySeconds: number } {
  const delaySeconds = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  return {
    status: delaySeconds <= LIVE_MAX_AGE_SECONDS ? 'live' : 'delayed',
    delaySeconds,
  };
}

function parseBinanceTicker(value: unknown): BinanceTicker | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const payload = value as Record<string, unknown>;
  const symbol = typeof payload.symbol === 'string' ? payload.symbol.toUpperCase() : '';
  const lastPrice = positiveNumber(payload.lastPrice);
  const closeTime = Number(payload.closeTime);
  if (!['BTCUSDT', 'ETHUSDT'].includes(symbol) || lastPrice === null) return null;
  if (!Number.isFinite(closeTime) || closeTime <= 0 || !Number.isFinite(new Date(closeTime).getTime())) return null;
  if (closeTime > Date.now() + 60_000) return null;

  return {
    symbol,
    lastPrice,
    bidPrice: positiveNumber(payload.bidPrice),
    askPrice: positiveNumber(payload.askPrice),
    changePercent: nullableNumber(payload.priceChangePercent),
    closeTime,
  };
}

async function fetchJson(url: string): Promise<unknown | null> {
  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    return await response.json() as unknown;
  } catch {
    return null;
  }
}

async function fetchBinanceTickers(): Promise<BinanceTicker[]> {
  const payload = await fetchJson(BINANCE_TICKER_URL);
  const values = Array.isArray(payload) ? payload : [payload];
  return values.flatMap((value) => {
    const parsed = parseBinanceTicker(value);
    return parsed ? [parsed] : [];
  });
}

async function fetchGoldQuote(symbol: 'XAU/USD' | 'XAG/USD'): Promise<WebsiteMarketQuote | null> {
  const code = symbol.slice(0, 3);
  const payload = await fetchJson(`${GOLD_API_BASE_URL}/${code}`);
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const response = payload as GoldApiResponse;
  const price = positiveNumber(response.price);
  const timestamp = typeof response.updatedAt === 'string' ? Date.parse(response.updatedAt) : NaN;
  if (price === null || !Number.isFinite(timestamp) || timestamp > Date.now() + 60_000) return null;

  const freshness = quoteStatus(timestamp);
  return {
    symbol,
    price,
    change_24h_pct: null,
    bid: null,
    ask: null,
    status: freshness.status,
    timestamp: new Date(timestamp).toISOString(),
    delay_seconds: freshness.delaySeconds,
    source: `Gold API spot ${symbol}`,
  };
}

function toBinanceQuote(ticker: BinanceTicker): WebsiteMarketQuote {
  const symbol: SupportedSymbol = ticker.symbol === 'BTCUSDT' ? 'BTC/USD' : 'ETH/USD';
  const freshness = quoteStatus(ticker.closeTime);
  return {
    symbol,
    price: ticker.lastPrice,
    change_24h_pct: ticker.changePercent,
    bid: ticker.bidPrice,
    ask: ticker.askPrice,
    status: freshness.status,
    timestamp: new Date(ticker.closeTime).toISOString(),
    delay_seconds: freshness.delaySeconds,
    source: `Binance Spot ${ticker.symbol}`,
  };
}

export class LiveMarketFeedProvider implements MarketDataProvider {
  readonly providerId = 'public-live-market-feeds';
  readonly displayName = 'Binance Spot + Gold API';
  readonly delaySeconds = 0;

  async getQuote(symbol: string): Promise<WebsiteMarketQuote | null> {
    const quotes = await this.getQuotes([symbol]);
    return quotes[0] || null;
  }

  async healthCheck(): Promise<ProviderHealth> {
    const startedAt = Date.now();
    const [tickers, gold] = await Promise.all([
      fetchBinanceTickers(),
      fetchGoldQuote('XAU/USD'),
    ]);
    const healthy = tickers.some((ticker) => quoteStatus(ticker.closeTime).status === 'live')
      || gold?.status === 'live';
    return {
      healthy,
      latencyMs: Date.now() - startedAt,
      message: healthy ? 'Public live market feeds are reachable' : 'Public live market feeds are unavailable',
      lastChecked: new Date().toISOString(),
    };
  }

  async getQuotes(symbols: string[]): Promise<WebsiteMarketQuote[]> {
    const requested = [...new Set(symbols.map(normalizeSymbol).filter(Boolean))];
    const cryptoRequested = requested.filter((symbol): symbol is 'BTC/USD' | 'ETH/USD' => symbol === 'BTC/USD' || symbol === 'ETH/USD');
    const metalsRequested = requested.filter((symbol): symbol is 'XAU/USD' | 'XAG/USD' => symbol === 'XAU/USD' || symbol === 'XAG/USD');
    if (!cryptoRequested.length && !metalsRequested.length) return [];

    const [binance, metals] = await Promise.all([
      cryptoRequested.length ? fetchBinanceTickers() : Promise.resolve([] as BinanceTicker[]),
      Promise.all(metalsRequested.map((symbol) => fetchGoldQuote(symbol))),
    ]);

    const bySymbol = new Map<string, WebsiteMarketQuote>();
    for (const ticker of binance) {
      const quote = toBinanceQuote(ticker);
      bySymbol.set(quote.symbol, quote);
    }
    for (const quote of metals) if (quote) bySymbol.set(quote.symbol, quote);
    return requested.flatMap((symbol) => {
      const quote = bySymbol.get(symbol);
      return quote ? [quote] : [];
    });
  }
}
