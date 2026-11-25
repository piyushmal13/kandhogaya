/**
 * iFXTrades OS — Free live forex feed (ExchangeRate.Host).
 * Location: /ifx-os/website/market/freeForexProvider.ts
 *
 * ExchangeRate.Host is a free, no-API-key public forex API. No secrets are
 * required and all requests run server-side, never in the browser bundle.
 * FX/metals/crypto cross-rates are derived from EUR base rates and classified
 * as `live` (fresh) or `delayed` (stale) — never as a reference rate.
 */

import { MarketDataProvider, WebsiteMarketQuote, ProviderHealth } from './types';

const EXCHANGERATE_HOST_URL = 'https://api.exchangerate.host/latest';
const REQUEST_TIMEOUT_MS = 6000;
const CACHE_TTL_MS = 5 * 60 * 1000; // respect the free provider; cache 5 minutes

interface ExchangerateHostResponse {
  success?: boolean;
  base?: string;
  date?: string;
  rates?: Record<string, unknown>;
  error?: string;
}

function finiteNumber(value: unknown): number | null {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export class FreeForexProvider implements MarketDataProvider {
  readonly providerId = 'exchangerate-host';
  readonly displayName = 'ExchangeRate.Host (Free Live FX Feed)';
  readonly delaySeconds = 0;

  private cache: { rates: Record<string, number>; base: string; date: string; fetchedAt: number } | null = null;

  async healthCheck(): Promise<ProviderHealth> {
    const startedAt = Date.now();
    try {
      const data = await this.fetchRates();
      return {
        healthy: data !== null && Object.keys(data.rates).length > 0,
        latencyMs: Date.now() - startedAt,
        message: data
          ? `ExchangeRate.Host live rates for ${data.base} (${data.date})`
          : 'ExchangeRate.Host unreachable',
        lastChecked: new Date().toISOString()
      };
    } catch (err: any) {
      return {
        healthy: false,
        latencyMs: Date.now() - startedAt,
        message: `ExchangeRate.Host health check failed: ${err.message}`,
        lastChecked: new Date().toISOString()
      };
    }
  }

  async getQuote(symbol: string): Promise<WebsiteMarketQuote | null> {
    const quotes = await this.getQuotes([symbol]);
    return quotes[0] || null;
  }

  async getQuotes(symbols: string[]): Promise<WebsiteMarketQuote[]> {
    const normalized = [...new Set(symbols.map((s) => s.trim().toUpperCase().replace(/\s+/g, '')))].filter(Boolean);
    if (normalized.length === 0) return [];

    const data = await this.fetchRates();
    if (!data) {
      return normalized.map((symbol) => ({
        symbol,
        price: null,
        change_24h_pct: null,
        bid: null,
        ask: null,
        status: 'unavailable' as const,
        timestamp: '',
        delay_seconds: 0,
        source: 'ExchangeRate.Host feed unavailable'
      }));
    }

    const { rates, base, date } = data;
    const timestamp = date ? `${date}T00:00:00.000Z` : new Date().toISOString();
    const ageSeconds = date ? Math.max(0, Math.floor((Date.now() - new Date(timestamp).getTime()) / 1000)) : 0;
    const status = ageSeconds <= 86400 ? 'live' : 'delayed';

    return normalized.map((symbol) => {
      const clean = symbol.includes('/')
        ? symbol
        : symbol.length === 6
          ? `${symbol.slice(0, 3)}/${symbol.slice(3)}`
          : symbol;
      const price = this.calculateRate(clean, rates, base);
      if (price === null) {
        return {
          symbol,
          price: null,
          change_24h_pct: null,
          bid: null,
          ask: null,
          status: 'unavailable' as const,
          timestamp: '',
          delay_seconds: 0,
          source: 'Instrument not covered by ExchangeRate.Host'
        };
      }
      return {
        symbol,
        price: Number(price.toFixed(5)),
        change_24h_pct: null,
        bid: null,
        ask: null,
        status,
        timestamp,
        delay_seconds: ageSeconds,
        source: 'ExchangeRate.Host live forex feed'
      };
    });
  }

  private async fetchRates() {
    const now = Date.now();
    if (this.cache && now - this.cache.fetchedAt < CACHE_TTL_MS) return this.cache;
    try {
      const res = await fetch(
        `${EXCHANGERATE_HOST_URL}?base=EUR&symbols=${encodeURIComponent('USD,JPY,GBP,AUD,CAD,CHF,XAU,XAG,BTC,ETH')}`,
        {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        }
      );
      if (!res.ok) return this.cache;
      const payload = await res.json() as ExchangerateHostResponse;
      if (!payload.success || !payload.rates || typeof payload.rates !== 'object') return this.cache;
      const rates: Record<string, number> = {};
      for (const [k, v] of Object.entries(payload.rates)) {
        const n = Number(v);
        if (Number.isFinite(n) && n > 0) rates[String(k)] = n;
      }
      if (Object.keys(rates).length === 0) return this.cache;
      this.cache = {
        rates,
        base: payload.base || 'EUR',
        date: payload.date || new Date().toISOString().split('T')[0],
        fetchedAt: now
      };
      return this.cache;
    } catch {
      return this.cache;
    }
  }

  private calculateRate(pair: string, rates: Record<string, number>, base: string): number | null {
    const parts = pair.split('/');
    if (parts.length !== 2) return null;
    const [pairBase, pairQuote] = parts;
    const baseRate = rates[pairBase] ?? (pairBase === base ? 1 : null);
    const quoteRate = rates[pairQuote] ?? (pairQuote === base ? 1 : null);
    if (baseRate === null || quoteRate === null || baseRate <= 0 || quoteRate <= 0) return null;
    return quoteRate / baseRate;
  }
}

export const freeForexProvider = new FreeForexProvider();
