/**
 * iFXTrades OS — Market Data Provider Abstraction Contracts
 * Location: /ifx-os/website/market/types.ts
 */

import { WebsiteMarketQuote, MarketDataStatus } from '../contracts/types';

export type { WebsiteMarketQuote, MarketDataStatus };

export interface ProviderHealth {
  healthy: boolean;
  latencyMs: number;
  message?: string;
  lastChecked: string;
}

export interface MarketDataProvider {
  readonly providerId: string;
  readonly displayName: string;
  readonly delaySeconds: number;

  /**
   * Fetch normalized quotes for a set of symbols.
   * Never throws unhandled errors; returns empty or degraded states.
   */
  getQuotes(symbols: string[]): Promise<WebsiteMarketQuote[]>;

  /**
   * Fetch single symbol quote.
   */
  getQuote(symbol: string): Promise<WebsiteMarketQuote | null>;

  /**
   * Diagnostic health check for the provider connection.
   */
  healthCheck(): Promise<ProviderHealth>;
}
