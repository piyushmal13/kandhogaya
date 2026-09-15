/**
 * iFXTrades OS — Twelve Data Market Data Provider
 * Location: /ifx-os/website/market/twelveDataProvider.ts
 * 
 * Compliant Twelve Data integration for institutional currency and asset pricing.
 * Enforces truthful timestamps, status labeling, and zero synthetic jitter.
 */

import { MarketDataProvider, ProviderHealth, WebsiteMarketQuote, MarketDataStatus } from './types';

export interface TwelveDataConfig {
  apiKey: string;
  baseUrl?: string;
  timeoutMs?: number;
  isRealtimeTier?: boolean;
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
    this.baseUrl = config.baseUrl || 'https://api.twelvedata.com';
    this.timeoutMs = config.timeoutMs || 5000;
    this.delaySeconds = config.isRealtimeTier ? 0 : 900; // 0 for pro realtime, 15m (900s) for standard
  }

  async getQuotes(symbols: string[]): Promise<WebsiteMarketQuote[]> {
    if (!this.apiKey || symbols.length === 0) {
      return [];
    }

    try {
      const formattedSymbols = symbols.join(',');
      const url = `${this.baseUrl}/quote?symbol=${encodeURIComponent(formattedSymbols)}&apikey=${this.apiKey}`;
      
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);

      const response = await fetch(url, {
        signal: controller.signal,
        headers: { 'Accept': 'application/json' }
      });
      clearTimeout(timer);

      if (!response.ok) {
        return [];
      }

      const data = await response.json();

      // Check for TwelveData rate limit or error payload
      if (data && (data.code === 429 || data.status === 'error')) {
        return [];
      }

      const quotes: WebsiteMarketQuote[] = [];

      // TwelveData returns either an object with symbol keys (batch) or single object
      const entries: [string, any][] = symbols.length === 1 && data.symbol
        ? [[data.symbol, data]]
        : Object.entries(data);

      for (const [symbolKey, detail] of entries) {
        if (!detail || typeof detail !== 'object' || !detail.close) {
          continue;
        }

        const rawPrice = Number.parseFloat(detail.close);
        if (Number.isNaN(rawPrice)) {
          continue;
        }

        const rawChange = detail.percent_change ? Number.parseFloat(detail.percent_change) : null;
        const changePct = rawChange !== null && !Number.isNaN(rawChange) ? rawChange : null;

        // Extract ISO UTC timestamp
        let isoTimestamp: string;
        if (detail.timestamp) {
          isoTimestamp = new Date(detail.timestamp * 1000).toISOString();
        } else if (detail.datetime) {
          isoTimestamp = new Date(detail.datetime).toISOString();
        } else {
          isoTimestamp = new Date().toISOString();
        }

        const status: MarketDataStatus = this.delaySeconds === 0 ? 'live' : 'delayed';

        quotes.push({
          symbol: detail.symbol || symbolKey,
          price: rawPrice,
          change_24h_pct: changePct,
          bid: detail.bid ? Number.parseFloat(detail.bid) : null,
          ask: detail.ask ? Number.parseFloat(detail.ask) : null,
          status,
          timestamp: isoTimestamp,
          delay_seconds: this.delaySeconds,
          source: this.displayName
        });
      }

      return quotes;
    } catch {
      // Network error, abort timeout, or invalid JSON — return empty to trigger fallback
      return [];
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
        message: 'No API key configured for Twelve Data',
        lastChecked: new Date().toISOString()
      };
    }

    try {
      const quote = await this.getQuote('EUR/USD');
      const latencyMs = Date.now() - start;
      if (quote) {
        return {
          healthy: true,
          latencyMs,
          message: 'Twelve Data quote response verified',
          lastChecked: new Date().toISOString()
        };
      }
      return {
        healthy: false,
        latencyMs,
        message: 'Empty response or rate limit hit',
        lastChecked: new Date().toISOString()
      };
    } catch (err: any) {
      return {
        healthy: false,
        latencyMs: Date.now() - start,
        message: err.message || 'Twelve Data health check failed',
        lastChecked: new Date().toISOString()
      };
    }
  }
}
