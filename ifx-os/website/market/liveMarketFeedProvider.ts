/**
 * Public website market fallback.
 *
 * Only Binance BTC/USDT is approved for public crypto display in this repository.
 * FX and metals stay unavailable until a licensed public redistribution feed is
 * configured through MarketAdapter. All requests run server-side, never in the browser.
 */
import { MarketDataProvider, WebsiteMarketQuote, ProviderHealth } from './types';

const BINANCE_BTC_TICKER_URL = 'https://api.binance.com/api/v3/ticker/24hr?symbol=BTCUSDT';
const REQUEST_TIMEOUT_MS = 3000;
const LIVE_MAX_AGE_SECONDS = 60;

interface BinanceBtcTicker {
  lastPrice: number;
  bidPrice: number | null;
  askPrice: number | null;
  changePercent: number | null;
  closeTime: number;
}

function optionalPositiveNumber(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

async function fetchBtcTicker(): Promise<BinanceBtcTicker | null> {
  try {
    const response = await fetch(BINANCE_BTC_TICKER_URL, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
    if (!response.ok) return null;

    const payload = await response.json() as Record<string, unknown>;
    const lastPrice = optionalPositiveNumber(payload.lastPrice);
    const closeTime = Number(payload.closeTime);
    if (!lastPrice || !Number.isFinite(closeTime) || closeTime <= 0 || !Number.isFinite(new Date(closeTime).getTime()) || closeTime > Date.now() + 60_000) return null;

    const rawChange = payload.priceChangePercent;
    const changePercent = rawChange === null || rawChange === undefined || rawChange === ''
      ? null
      : Number.isFinite(Number(rawChange)) ? Number(rawChange) : null;

    return {
      lastPrice,
      bidPrice: optionalPositiveNumber(payload.bidPrice),
      askPrice: optionalPositiveNumber(payload.askPrice),
      changePercent,
      closeTime
    };
  } catch {
    return null;
  }
}

function isSupportedBtcSymbol(symbol: string): boolean {
  const compact = symbol.trim().toUpperCase().replace('/', '');
  return compact === 'BTCUSD' || compact === 'BTCUSDT';
}

export class LiveMarketFeedProvider implements MarketDataProvider {
  readonly providerId = 'binance-public-crypto';
  readonly displayName = 'Binance Spot (BTCUSDT)';
  readonly delaySeconds = 0;

  async getQuote(symbol: string): Promise<WebsiteMarketQuote | null> {
    const quotes = await this.getQuotes([symbol]);
    return quotes[0] || null;
  }

  async healthCheck(): Promise<ProviderHealth> {
    const startedAt = Date.now();
    const ticker = await fetchBtcTicker();
    return {
      healthy: ticker !== null,
      latencyMs: Date.now() - startedAt,
      message: ticker ? 'Binance BTCUSDT ticker is reachable' : 'Binance BTCUSDT ticker is unavailable',
      lastChecked: new Date().toISOString()
    };
  }

  async getQuotes(symbols: string[]): Promise<WebsiteMarketQuote[]> {
    const requested = [...new Set(symbols.map(symbol => symbol.trim()).filter(Boolean))];
    const requestedBtc = requested.filter(isSupportedBtcSymbol);
    if (requestedBtc.length === 0) return [];

    const ticker = await fetchBtcTicker();
    if (!ticker) return [];

    const delaySeconds = Math.max(0, Math.floor((Date.now() - ticker.closeTime) / 1000));
    const timestamp = new Date(ticker.closeTime).toISOString();
    const quote: WebsiteMarketQuote = {
      symbol: 'BTC/USD',
      price: ticker.lastPrice,
      change_24h_pct: ticker.changePercent,
      bid: ticker.bidPrice,
      ask: ticker.askPrice,
      status: delaySeconds > LIVE_MAX_AGE_SECONDS ? 'delayed' : 'live',
      timestamp,
      delay_seconds: delaySeconds,
      source: 'Binance Spot 24h ticker (BTCUSDT)'
    };

    return requestedBtc.map(() => ({ ...quote }));
  }
}
