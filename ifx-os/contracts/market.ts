/**
 * iFXTrades OS — Genuine Market Data Contracts
 * Location: /ifx-os/contracts/market.ts
 */

export type AssetClass = 'forex' | 'metals' | 'crypto' | 'indices' | 'commodities';

export type MarketDataStatus = 'live' | 'delayed' | 'market_closed' | 'unavailable';

export interface IfxMarketSnapshot {
  id: string; // UUID
  symbol: string; // e.g. "EURUSD", "XAUUSD"
  asset_class: AssetClass;

  price: number;
  bid?: number;
  ask?: number;
  change_24h?: number;
  change_24h_pct?: number;
  volume_24h?: number;

  timestamp: string; // ISO 8601 UTC
  delay_seconds: number; // 0 for real-time, 900 for 15-min delay
  source: string; // Data provider name
  status: MarketDataStatus;

  created_at: string;
}

export interface IfxEconomicCalendarItem {
  id: string; // UUID
  event_name: string; // e.g. "US Core CPI (MoM)"
  country: string; // ISO 3166-1 alpha-2
  currency: string; // ISO 4217
  scheduled_time: string; // ISO 8601 UTC
  scheduled_at?: string; // DB column alias

  actual?: number;
  forecast?: number;
  previous?: number;
  revised_previous?: number;
  unit?: string;

  impact: 'low' | 'medium' | 'high' | 'extreme';
  source: string;
  source_id?: string;
  source_url?: string;
  status?: 'scheduled' | 'released' | 'revised' | 'cancelled' | 'unknown';
  is_released: boolean;
  released_at?: string;

  created_at: string;
  updated_at?: string;
}
