/**
 * iFXTrades OS — Public Binance crypto quote fallback.
 *
 * Public redistribution is limited to crypto instruments approved by the
 * repository's provider evaluation. FX and metals require a separately
 * authorized commercial data provider and are never synthesized here.
 */
import { MarketDataProvider, WebsiteMarketQuote, ProviderHealth } from './types';

const BINANCE_BTC_TICKER_URL =
  'https://api.binance.com/api/v3/ticker/24hr?symbol=BTCUSDT';
const CACHE_TTL_MS = 15_000;
const MAX_STALE_MS = 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 3_000;

function finiteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function cachedAsStale(quote: WebsiteMarketQuote, now: number): WebsiteMarketQuote | null {
  const sourceTime = Date.parse(quote.timestamp);
  const ageMs = now - sourceTime;
  if (!Number.isFinite(sourceTime) || ageMs < 0 || ageMs > MAX_STALE_MS) return null;
  return {
    ...quote,
    status: 'stale_cache',
    delay_seconds: Math.max(0, Math.floor(ageMs / 1000))
  };
}

export class LiveMarketFeedProvider implements MarketDataProvider {
  readonly providerId = 'binance-public-crypto';
  readonly displayName = 'Binance Public Market Data';
  readonly delaySeconds = 0;

  private cachedQuote: WebsiteMarketQuote | null = null;
  private fetchedAt = 0;
  private lastAttemptAt = 0;
  private inFlight: Promise<WebsiteMarketQuote | null> | null = null;

  async getQuote(symbol: string): Promise<WebsiteMarketQuote | null> {
    const normalized = symbol.trim().toUpperCase().replace(/\//g, '');
    if (normalized !== 'BTCUSD' && normalized !== 'BTCUSDT') return null;
    return this.fetchBtcQuote();
  }

  async getQuotes(symbols: string[]): Promise<WebsiteMarketQuote[]> {
    const requested = [...new Set(symbols.map((symbol) =>
      symbol.trim().toUpperCase().replace(/\//g, '')
    ))];
    if (!requested.some((symbol) => symbol === 'BTCUSD' || symbol === 'BTCUSDT')) return [];

    const quote = await this.fetchBtcQuote();
    return quote ? [quote] : [];
  }

  private async fetchBtcQuote(): Promise<WebsiteMarketQuote | null> {
    const now = Date.now();
    if (this.cachedQuote && now - this.fetchedAt < CACHE_TTL_MS) {
      return this.cachedQuote;
    }
    if (this.inFlight) return this.inFlight;
    if (now - this.lastAttemptAt < CACHE_TTL_MS) {
      return this.cachedQuote ? cachedAsStale(this.cachedQuote, now) : null;
    }
    this.lastAttemptAt = now;

    this.inFlight = (async () => {
      try {
        const response = await fetch(BINANCE_BTC_TICKER_URL, {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        });
        if (!response.ok) throw new Error(`Binance returned HTTP ${response.status}`);

        const payload: unknown = await response.json();
        if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
          throw new Error('Binance returned an invalid ticker payload');
        }

        const data = payload as Record<string, unknown>;
        const price = finiteNumber(data.lastPrice);
        const change = finiteNumber(data.priceChangePercent);
        const bidValue = finiteNumber(data.bidPrice);
        const askValue = finiteNumber(data.askPrice);
        const closeTime = finiteNumber(data.closeTime);

        if (price === null || price <= 0 || closeTime === null || closeTime <= 0) {
          throw new Error('Binance ticker is missing a valid price or source timestamp');
        }

        const sourceDate = new Date(closeTime);
        const sourceTime = sourceDate.getTime();
        const checkedAt = Date.now();
        if (!Number.isFinite(sourceTime) || sourceTime > checkedAt + 60_000) {
          throw new Error('Binance ticker source timestamp is invalid or in the future');
        }

        const delaySeconds = Math.max(0, Math.floor((checkedAt - sourceTime) / 1000));
        const bid = bidValue !== null && bidValue > 0 ? bidValue : null;
        const ask = askValue !== null && askValue > 0 ? askValue : null;
        const validSpread = bid !== null && ask !== null && bid <= ask;

        const quote: WebsiteMarketQuote = {
          symbol: 'BTC/USD',
          price,
          change_24h_pct: change,
          bid: validSpread ? bid : null,
          ask: validSpread ? ask : null,
          status: delaySeconds > 2 ? 'delayed' : 'live',
          timestamp: sourceDate.toISOString(),
          delay_seconds: delaySeconds,
          source: this.displayName
        };

        this.cachedQuote = quote;
        this.fetchedAt = Date.now();
        return quote;
      } catch {
        return this.cachedQuote ? cachedAsStale(this.cachedQuote, Date.now()) : null;
      } finally {
        this.inFlight = null;
      }
    })();

    return this.inFlight;
  }

  async healthCheck(): Promise<ProviderHealth> {
    const startedAt = Date.now();
    const quote = await this.fetchBtcQuote();
    const lastChecked = new Date().toISOString();
    const healthy = Boolean(quote && quote.status !== 'stale_cache');
    return {
      healthy,
      latencyMs: Date.now() - startedAt,
      message: healthy
        ? 'Binance BTC/USDT ticker responded with a source timestamp'
        : quote
          ? 'Binance request failed; returning a timestamped cached quote'
          : 'Binance BTC/USDT ticker is unavailable',
      lastChecked
    };
  }
}
