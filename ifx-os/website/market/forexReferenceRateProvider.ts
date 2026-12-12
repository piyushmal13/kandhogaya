/**
 * iFXTrades OS — Official European Central Bank (ECB) Reference Rate Provider
 * Location: /ifx-os/website/market/forexReferenceRateProvider.ts
 *
 * Implements Section 11 of the Master Engineering Directive:
 * - Ingests official daily Euro foreign exchange reference rates from the European Central Bank
 * - Strictly classifies quotes as 'reference_rate' with explicit non-execution notice
 * - Never hallucinates or fabricates prices
 * - Computes major direct and cross rates (EUR/USD, EUR/GBP, USD/JPY, GBP/USD, etc.)
 */

import { MarketDataProvider, WebsiteMarketQuote, ProviderHealth } from './types';

const ECB_DAILY_XML_URL = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml';
const REQUEST_TIMEOUT_MS = 4000;
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour TTL (ECB fixes once daily around 16:00 CET)

interface EcbRatesCache {
  rates: Map<string, number>;
  fixingDate: string;
  fetchedAt: number;
}

export class ForexReferenceRateProvider implements MarketDataProvider {
  readonly providerId = 'ecb-official-reference-rates';
  readonly displayName = 'European Central Bank (ECB Reference Rates)';
  readonly delaySeconds = 86400; // Daily fixing rate (24h reference timeframe)

  private cache: EcbRatesCache | null = null;
  private inFlight: Promise<EcbRatesCache | null> | null = null;
  private retryAfter = 0;

  /**
   * Health check diagnostic for ECB endpoint.
   */
  async healthCheck(): Promise<ProviderHealth> {
    const startedAt = Date.now();
    try {
      const rates = await this.fetchEcbRates();
      return {
        healthy: rates !== null && rates.rates.size > 0 && Date.now() - Date.parse(`${rates.fixingDate}T00:00:00.000Z`) <= 7 * 86400_000,
        latencyMs: Date.now() - startedAt,
        message: rates
          ? `ECB reference rates active for fixing date: ${rates.fixingDate} (${rates.rates.size} currencies)`
          : 'ECB daily XML endpoint unreachable',
        lastChecked: new Date().toISOString()
      };
    } catch (err: any) {
      return {
        healthy: false,
        latencyMs: Date.now() - startedAt,
        message: `ECB health check failed: ${err.message}`,
        lastChecked: new Date().toISOString()
      };
    }
  }

  /**
   * Single symbol quote.
   */
  async getQuote(symbol: string): Promise<WebsiteMarketQuote | null> {
    const quotes = await this.getQuotes([symbol]);
    return quotes[0] || null;
  }

  /**
   * Batch quotes for requested symbols.
   * Returns normalized quotes with status 'reference_rate' for available currency pairs.
   */
  async getQuotes(symbols: string[]): Promise<WebsiteMarketQuote[]> {
    const normalizedSymbols = [...new Set(symbols.map(s => this.normalizePair(s)).filter(Boolean))];
    if (normalizedSymbols.length === 0) return [];

    const ecbData = await this.fetchEcbRates();
    if (!ecbData || ecbData.rates.size === 0 || Date.now() - Date.parse(`${ecbData.fixingDate}T00:00:00.000Z`) > 7 * 86400_000) {
      return normalizedSymbols.map(symbol => ({
        symbol,
        price: null,
        change_24h_pct: null,
        bid: null,
        ask: null,
        status: 'unavailable' as const,
        timestamp: '',
        delay_seconds: 0,
        source: 'European Central Bank feed unavailable'
      }));
    }

    const { rates, fixingDate } = ecbData;
    // The source supplies a date only. Preserve that date without inventing an intraday quote time.
    const fixingIso = `${fixingDate}T00:00:00.000Z`;
    const ageSeconds = Math.max(0, Math.floor((Date.now() - new Date(fixingIso).getTime()) / 1000));

    return normalizedSymbols.map(symbol => {
      const price = this.calculateRateForPair(symbol, rates);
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
          source: 'Instrument not covered by ECB Euro reference fixing'
        };
      }

      return {
        symbol,
        price: Number(price.toFixed(5)),
        change_24h_pct: null, // ECB daily single snapshot does not include intraday ticker change
        bid: null,
        ask: null,
        status: 'reference_rate' as const,
        timestamp: fixingIso,
        delay_seconds: ageSeconds,
        source: 'European Central Bank (ECB Official Daily Reference Fixing — Non-execution)'
      };
    });
  }

  /**
   * Fetch and parse the ECB daily reference XML with caching.
   */
  private async fetchEcbRates(): Promise<EcbRatesCache | null> {
    const now = Date.now();
    if (this.cache && now - this.cache.fetchedAt < CACHE_TTL_MS) {
      return this.cache;
    }

    if (this.inFlight) return this.inFlight;
    if (now < this.retryAfter) return this.cache;
    this.retryAfter = now + 60_000;
    this.inFlight = this.refreshEcbRates(now).finally(() => { this.inFlight = null; });
    return this.inFlight;
  }

  private async refreshEcbRates(now: number): Promise<EcbRatesCache | null> {
    try {
      const res = await fetch(ECB_DAILY_XML_URL, {
        headers: {
          'Accept': 'application/xml, text/xml, */*',
          'User-Agent': 'iFXTrades-Macro-Intelligence/1.0 (https://ifxtrades.com)'
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });

      if (!res.ok) return this.cache; // Return cached if available on transient failure
      const xml = await res.text();

      // Extract fixing date from <Cube time='YYYY-MM-DD'>
      const dateMatch = xml.match(/<Cube\s+time=['"](\d{4}-\d{2}-\d{2})['"]/i);
      if (!dateMatch) return this.cache;
      const fixingDate = dateMatch[1];
      const fixingTime = Date.parse(`${fixingDate}T00:00:00.000Z`);
      if (!Number.isFinite(fixingTime) || fixingTime > now || now - fixingTime > 7 * 86400_000) return this.cache;

      // Extract currency rate entries: <Cube currency='USD' rate='1.0939'/>
      const rates = new Map<string, number>();
      rates.set('EUR', 1.0); // EUR is the base currency of ECB reference rates

      const rateRegex = /<Cube\s+currency=['"]([A-Z]{3})['"]\s+rate=['"]([0-9.]+)['"]/gi;
      let match: RegExpExecArray | null;
      while ((match = rateRegex.exec(xml)) !== null) {
        const currency = match[1].toUpperCase();
        const rate = Number.parseFloat(match[2]);
        if (Number.isFinite(rate) && rate > 0) {
          rates.set(currency, rate);
        }
      }

      if (rates.size > 1) {
        this.cache = { rates, fixingDate, fetchedAt: now };
        return this.cache;
      }

      return this.cache;
    } catch {
      return this.cache;
    }
  }

  /**
   * Normalizes symbol into 'BASE/QUOTE' format.
   */
  private normalizePair(symbol: string): string {
    const clean = symbol.trim().toUpperCase().replace(/\s+/g, '');
    if (clean.includes('/')) return clean;
    if (clean.length === 6) return `${clean.slice(0, 3)}/${clean.slice(3)}`;
    return clean;
  }

  /**
   * Computes exchange rate for a pair from EUR-based reference rates.
   * e.g. EUR/USD = rates.get('USD')
   *      USD/JPY = rates.get('JPY') / rates.get('USD')
   *      GBP/USD = rates.get('USD') / rates.get('GBP')
   */
  private calculateRateForPair(pair: string, rates: Map<string, number>): number | null {
    const parts = pair.split('/');
    if (parts.length !== 2) return null;
    const [base, quote] = parts;

    const baseRate = rates.get(base);
    const quoteRate = rates.get(quote);

    if (!baseRate || !quoteRate) return null;

    // Rate = (Units of Quote per 1 EUR) / (Units of Base per 1 EUR)
    return quoteRate / baseRate;
  }
}

export const defaultForexReferenceRateProvider = new ForexReferenceRateProvider();
