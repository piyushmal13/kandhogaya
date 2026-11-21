/**
 * iFXTrades OS — Server-side Twelve Data market feed.
 * Provider credentials are injected by the server-only MarketAdapter.
 * The browser must never call this provider or receive its API key.
 */
import { MarketDataProvider, ProviderHealth, WebsiteMarketQuote, MarketDataStatus } from './types';

export interface TwelveDataConfig {
  apiKey: string;
  baseUrl?: string;
  timeoutMs?: number;
  isRealtimeTier?: boolean;
  delaySeconds?: number;
}

function finiteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

function sourceTimestamp(detail: Record<string, unknown>): string | null {
  const unixSeconds = finiteNumber(detail.timestamp);
  if (unixSeconds !== null && unixSeconds > 0) {
    const date = new Date(unixSeconds * 1000);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }

  if (typeof detail.datetime === 'string' && detail.datetime.trim()) {
    const date = new Date(detail.datetime);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }

  return null;
}

export class TwelveDataProvider implements MarketDataProvider {
  readonly providerId = 'twelvedata';
  readonly displayName = 'Twelve Data';
  readonly delaySeconds: number;

  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(config: TwelveDataConfig) {
    this.apiKey = config.apiKey || '';
    this.baseUrl = (config.baseUrl || 'https://api.twelvedata.com').replace(/\/$/, '');
    this.timeoutMs = config.timeoutMs || 7000;
    this.delaySeconds = Math.max(0, config.delaySeconds ?? (config.isRealtimeTier ? 0 : 900));
  }

  async getQuotes(symbols: string[]): Promise<WebsiteMarketQuote[]> {
    if (!this.apiKey || symbols.length === 0) return [];

    const requested = [...new Set(symbols.map((symbol) => symbol.trim().toUpperCase()).filter(Boolean))];
    if (requested.length === 0) return [];

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const url = new URL(`${this.baseUrl}/quote`);
      url.searchParams.set('symbol', requested.join(','));
      url.searchParams.set('apikey', this.apiKey);

      const response = await fetch(url.toString(), {
        signal: controller.signal,
        headers: { Accept: 'application/json' }
      });
      if (!response.ok) return [];

      const data: unknown = await response.json();
      if (!data || typeof data !== 'object' || Array.isArray(data)) return [];
      const root = data as Record<string, unknown>;
      if (root.status === 'error' || finiteNumber(root.code) === 429) return [];

      const entries: Array<[string, unknown]> =
        typeof root.symbol === 'string' && requested.length === 1
          ? [[root.symbol, root]]
          : Object.entries(root);

      const requestedSet = new Set(requested);
      const quotes: WebsiteMarketQuote[] = [];

      for (const [symbolKey, value] of entries) {
        if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
        const detail = value as Record<string, unknown>;
        const symbol = String(detail.symbol || symbolKey).trim().toUpperCase();
        if (!requestedSet.has(symbol)) continue;

        const price = finiteNumber(detail.close ?? detail.price);
        const timestamp = sourceTimestamp(detail);
        // Never invent a quote timestamp or turn an empty/invalid response into a price.
        if (price === null || price <= 0 || !timestamp) continue;

        const change = finiteNumber(detail.percent_change);
        const bid = finiteNumber(detail.bid);
        const ask = finiteNumber(detail.ask);
        const ageSeconds = Math.max(0, Math.floor((Date.now() - new Date(timestamp).getTime()) / 1000));
        const effectiveDelay = Math.max(this.delaySeconds, ageSeconds);
        const status: MarketDataStatus =
          effectiveDelay === 0 ? 'live' : 'delayed';

        quotes.push({
          symbol,
          price,
          change_24h_pct: change,
          bid: bid !== null && bid > 0 ? bid : null,
          ask: ask !== null && ask > 0 ? ask : null,
          status,
          timestamp,
          delay_seconds: effectiveDelay,
          source: this.displayName
        });
      }

      return quotes;
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }

  async getQuote(symbol: string): Promise<WebsiteMarketQuote | null> {
    const quotes = await this.getQuotes([symbol]);
    return quotes[0] || null;
  }

  async healthCheck(): Promise<ProviderHealth> {
    const start = Date.now();
    if (!this.apiKey) {
      return {
        healthy: false,
        latencyMs: 0,
        message: 'No server-side Twelve Data API key configured',
        lastChecked: new Date().toISOString()
      };
    }

    const quote = await this.getQuote('EUR/USD');
    return {
      healthy: Boolean(quote),
      latencyMs: Date.now() - start,
      message: quote ? 'Twelve Data source timestamp verified' : 'Empty response, timeout, or provider limit',
      lastChecked: new Date().toISOString()
    };
  }
}
