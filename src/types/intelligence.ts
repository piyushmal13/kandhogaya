/**
 * iFXTrades OS  -  Client-Facing Intelligence Types
 * Location: /src/types/intelligence.ts
 */

export type MarketDataStatus = 'live' | 'delayed' | 'last_known' | 'unavailable';

export interface WebsiteMarketQuote {
  symbol: string;
  price: number | null;
  change_24h_pct: number | null;
  bid: number | null;
  ask: number | null;
  status: MarketDataStatus;
  timestamp: string;
  delay_seconds: number;
  source: string;
}

export interface LatestEvent {
  id: string;
  event_key: string;
  title: string;
  category: string;
  country: string;
  currency: string;
  impact_score: number;
  impact_tier: 'HIGH' | 'MEDIUM' | 'LOW';
  affected_currencies: string[];
  summary: string;
  source_name: string;
  source_url: string;
  published_at: string;
}

export interface WebsiteScenario {
  condition: string;
  expected_direction: 'BULLISH' | 'BEARISH' | 'NEUTRAL' | 'VOLATILE';
  affected_assets: string[];
  rationale: string;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  invalidation_condition: string;
}

export interface WebsiteFact {
  text: string;
  actual?: string | number | null;
  forecast?: string | number | null;
  previous?: string | number | null;
}

export interface TopDriver {
  event_id: string;
  headline: string;
  subheadline: string;
  category: string;
  impact_score: number;
  impact_tier: 'HIGH' | 'MEDIUM' | 'LOW';
  affected_assets: string[];
  key_facts: WebsiteFact[];
  scenarios: WebsiteScenario[];
  why_it_matters: string;
  source_name: string;
  source_url: string;
  published_at: string;
}

export interface EconomicRelease {
  id: string;
  event_name: string;
  country: string;
  currency: string;
  scheduled_time: string;
  actual: number | null;
  forecast: number | null;
  previous: number | null;
  revised_previous: number | null;
  unit: string | null;
  impact: 'low' | 'medium' | 'high' | 'extreme';
  status: 'scheduled' | 'released' | 'revised' | 'cancelled' | 'unavailable';
  is_released: boolean;
  source: string;
}

export interface EditorialStory {
  editorial_id: string;
  slug: string;
  headline: string;
  subheadline: string;
  summary: string;
  why_it_matters: string;
  key_facts: WebsiteFact[];
  analyst_takeaways: string[];
  scenarios: WebsiteScenario[];
  risk_notes: string[];
  uncertainties: string[];
  source_references: Array<{
    source_name: string;
    url: string;
    title: string;
  }>;
  disclaimer: string;
  published_at: string;
  reading_time_minutes: number;
}

export interface HomepageIntelligence {
  top_driver: TopDriver | null;
  live_pulse: LatestEvent[];
  upcoming_releases: EconomicRelease[];
  featured_research: EditorialStory[];
  market_snapshot: WebsiteMarketQuote[];
  as_of: string;
}
