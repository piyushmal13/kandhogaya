/**
 * iFXTrades OS — Deterministic Classification Dictionaries
 * Location: /ifx-os/engine/classify/dictionaries.ts
 */

import { EventType, EventCategory } from '../../contracts/events';

export interface EntityMapping {
  code: string;
  name: string;
  aliases: string[];
}

export interface CentralBankEntity {
  name: string;
  country: string;
  currency: string;
  aliases: string[];
}

export const SUPPORTED_CURRENCIES: Record<string, string[]> = {
  USD: ['usd', 'dollar', 'greenback', 'buck', 'dxy', 'us dollar', 'federal reserve'],
  EUR: ['eur', 'euro', 'single currency', 'ecb', 'eurozone', 'european union'],
  GBP: ['gbp', 'pound', 'sterling', 'quid', 'cable', 'boe', 'bank of england', 'uk'],
  JPY: ['jpy', 'yen', 'boj', 'bank of japan', 'tokyo'],
  CHF: ['chf', 'franc', 'swiss franc', 'snb', 'swiss national bank'],
  CAD: ['cad', 'loonie', 'canadian dollar', 'boc', 'bank of canada'],
  AUD: ['aud', 'aussie', 'australian dollar', 'rba', 'reserve bank of australia'],
  NZD: ['nzd', 'kiwi', 'new zealand dollar', 'rbnz', 'reserve bank of new zealand'],
  CNY: ['cny', 'cnh', 'yuan', 'renminbi', 'pboc', 'china', 'chinese'],
  INR: ['inr', 'rupee', 'rbi', 'reserve bank of india', 'india', 'indian']
};

export const COUNTRY_TO_CURRENCY: Record<string, { currency: string; name: string }> = {
  US: { currency: 'USD', name: 'United States' },
  EU: { currency: 'EUR', name: 'Eurozone' },
  DE: { currency: 'EUR', name: 'Germany' },
  FR: { currency: 'EUR', name: 'France' },
  IT: { currency: 'EUR', name: 'Italy' },
  ES: { currency: 'EUR', name: 'Spain' },
  GB: { currency: 'GBP', name: 'United Kingdom' },
  UK: { currency: 'GBP', name: 'United Kingdom' },
  JP: { currency: 'JPY', name: 'Japan' },
  CH: { currency: 'CHF', name: 'Switzerland' },
  CA: { currency: 'CAD', name: 'Canada' },
  AU: { currency: 'AUD', name: 'Australia' },
  NZ: { currency: 'NZD', name: 'New Zealand' },
  CN: { currency: 'CNY', name: 'China' },
  IN: { currency: 'INR', name: 'India' }
};

export const CENTRAL_BANKS: CentralBankEntity[] = [
  {
    name: 'Federal Reserve',
    country: 'US',
    currency: 'USD',
    aliases: ['federal reserve', 'fed', 'fomc', 'chair powell', 'jerome powell', 'board of governors', 'frb']
  },
  {
    name: 'European Central Bank',
    country: 'EU',
    currency: 'EUR',
    aliases: ['european central bank', 'ecb', 'governing council', 'christine lagarde', 'lagarde']
  },
  {
    name: 'Bank of England',
    country: 'GB',
    currency: 'GBP',
    aliases: ['bank of england', 'boe', 'monetary policy committee', 'mpc', 'andrew bailey', 'bailey']
  },
  {
    name: 'Bank of Japan',
    country: 'JP',
    currency: 'JPY',
    aliases: ['bank of japan', 'boj', 'kazuo ueda', 'ueda', 'policy board']
  },
  {
    name: 'Swiss National Bank',
    country: 'CH',
    currency: 'CHF',
    aliases: ['swiss national bank', 'snb', 'thomas jordan', 'martin schlegel']
  },
  {
    name: 'Bank of Canada',
    country: 'CA',
    currency: 'CAD',
    aliases: ['bank of canada', 'boc', 'tiff macklem', 'macklem']
  },
  {
    name: 'Reserve Bank of Australia',
    country: 'AU',
    currency: 'AUD',
    aliases: ['reserve bank of australia', 'rba', 'michele bullock', 'bullock']
  },
  {
    name: 'Reserve Bank of New Zealand',
    country: 'NZ',
    currency: 'NZD',
    aliases: ['reserve bank of new zealand', 'rbnz', 'adrian orr', 'orr']
  },
  {
    name: 'People\'s Bank of China',
    country: 'CN',
    currency: 'CNY',
    aliases: ['people\'s bank of china', 'peoples bank of china', 'pboc', 'pan gongsheng']
  },
  {
    name: 'Reserve Bank of India',
    country: 'IN',
    currency: 'INR',
    aliases: ['reserve bank of india', 'rbi', 'shaktikanta das']
  }
];

export const ASSET_CLASSES: Record<string, string[]> = {
  forex: ['forex', 'fx', 'currency', 'currencies', 'cross rate', 'exchange rate', 'cable', 'greenback'],
  commodities: ['commodity', 'commodities', 'gold', 'silver', 'crude', 'oil', 'brent', 'wti', 'natgas', 'natural gas', 'copper', 'metals', 'precious metals', 'opec'],
  fixed_income: ['treasury', 'yield', 'yields', 'bond', 'bonds', 'gilt', 'gilts', 'bund', 'bunds', 'jgb', '10-year', '2-year', 'sovereign debt'],
  equities: ['equities', 'stock', 'stocks', 'equity', 'shares', 's&p', 'spx', 'nasdaq', 'dow jones', 'dax', 'ftse', 'nikkei', 'wall street'],
  crypto: ['crypto', 'cryptocurrency', 'bitcoin', 'btc', 'ethereum', 'eth', 'digital asset'],
  macro: ['macro', 'macroeconomics', 'economy', 'economic', 'fiscal', 'recession', 'growth', 'deflation', 'stagflation']
};

export const INSTRUMENT_PATTERNS: { pair: string; patterns: RegExp[] }[] = [
  { pair: 'EURUSD', patterns: [/\beur\/?usd\b/i, /\beurusd\b/i, /\beuro[-\s]dollar\b/i] },
  { pair: 'GBPUSD', patterns: [/\bgbp\/?usd\b/i, /\bgbpusd\b/i, /\bcable\b/i, /\bpound[-\s]dollar\b/i] },
  { pair: 'USDJPY', patterns: [/\busd\/?jpy\b/i, /\busdjpy\b/i, /\bdollar[-\s]yen\b/i] },
  { pair: 'USDCHF', patterns: [/\busd\/?chf\b/i, /\busdchf\b/i, /\bdollar[-\s]swiss(ie)?\b/i] },
  { pair: 'USDCAD', patterns: [/\busd\/?cad\b/i, /\busdcad\b/i, /\bdollar[-\s]loonie\b/i] },
  { pair: 'AUDUSD', patterns: [/\baud\/?usd\b/i, /\baudusd\b/i, /\baussie[-\s]dollar\b/i] },
  { pair: 'NZDUSD', patterns: [/\bnzd\/?usd\b/i, /\bnzdusd\b/i, /\bkiwi[-\s]dollar\b/i] },
  { pair: 'EURGBP', patterns: [/\beur\/?gbp\b/i, /\beurgbp\b/i] },
  { pair: 'EURJPY', patterns: [/\beur\/?jpy\b/i, /\beurjpy\b/i] },
  { pair: 'GBPJPY', patterns: [/\bgbp\/?jpy\b/i, /\bgbpjpy\b/i] },
  { pair: 'XAUUSD', patterns: [/\bxau\/?usd\b/i, /\bxauusd\b/i, /\bgold\s+(?:spot|price|futures)\b/i, /\bspot\s+gold\b/i] },
  { pair: 'XAGUSD', patterns: [/\bxag\/?usd\b/i, /\bxagusd\b/i, /\bsilver\s+(?:spot|price)\b/i, /\bspot\s+silver\b/i] },
  { pair: 'DXY', patterns: [/\bdxy\b/i, /\bus\s+dollar\s+index\b/i, /\bdollar\s+index\b/i] }
];

export interface IndicatorRule {
  type: EventType;
  category: EventCategory;
  patterns: RegExp[];
  priority: number; // Higher numbers take precedence
}

export const INDICATOR_RULES: IndicatorRule[] = [
  // 1. Interest Rate & Monetary Policy Decisions
  {
    type: 'interest_rate',
    category: 'central_bank',
    patterns: [
      /\b(?:interest\s+rate|policy\s+rate|rates?\s+decision|rate\s+hike|rate\s+cut|benchmark\s+rate|overnight\s+rate|fed\s+funds\s+rate|refinancing\s+rate|main\s+refinancing)\b/i,
      /\b(?:holds?\s+rates?|raises?\s+rates?|cuts?\s+rates?|rate\s+target\s+range)\b/i,
      /\b(?:fomc\s+statement|monetary\s+policy\s+decision)\b/i
    ],
    priority: 95
  },
  // 2. Central Bank Speeches & Remarks
  {
    type: 'central_bank_speech',
    category: 'central_bank',
    patterns: [
      /\b(?:speaks?|speech|remarks\s+by|testimony|press\s+conference|panel\s+discussion|keynote\s+address|delivers\s+remarks)\b/i
    ],
    priority: 90
  },
  // 3. Central Bank Statement / Minutes
  {
    type: 'central_bank_minutes',
    category: 'central_bank',
    patterns: [
      /\b(?:meeting\s+minutes|minutes\s+of\s+the|monetary\s+policy\s+meeting\s+minutes)\b/i
    ],
    priority: 92
  },
  {
    type: 'central_bank_statement',
    category: 'central_bank',
    patterns: [
      /\b(?:fomc\s+statement|policy\s+statement|board\s+statement|governing\s+council\s+statement)\b/i
    ],
    priority: 88
  },
  // 4. Inflation & Prices (CPI, PPI)
  {
    type: 'cpi',
    category: 'macro',
    patterns: [
      /\b(?:cpi|consumer\s+price\s+index|headline\s+cpi|core\s+cpi|hicp|harmonised\s+index\s+of\s+consumer\s+prices|pce\s+price\s+index|core\s+pce)\b/i,
      /\b(?:inflation\s+rate|consumer\s+prices)\b/i
    ],
    priority: 85
  },
  {
    type: 'ppi',
    category: 'macro',
    patterns: [
      /\b(?:ppi|producer\s+price\s+index|factory\s+gate\s+prices|producer\s+prices)\b/i
    ],
    priority: 84
  },
  // 5. Employment & Labor (NFP, Unemployment)
  {
    type: 'nfp',
    category: 'macro',
    patterns: [
      /\b(?:nfp|non-?farm\s+payrolls?|payrolls?\s+report|employment\s+situation)\b/i
    ],
    priority: 86
  },
  {
    type: 'unemployment',
    category: 'macro',
    patterns: [
      /\b(?:unemployment\s+rate|jobless\s+claims|initial\s+claims|continuing\s+claims)\b/i
    ],
    priority: 83
  },
  {
    type: 'employment',
    category: 'macro',
    patterns: [
      /\b(?:labor\s+market|employment\s+change|adp\s+employment|participation\s+rate|jolts)\b/i
    ],
    priority: 80
  },
  // 6. Growth (GDP)
  {
    type: 'gdp',
    category: 'macro',
    patterns: [
      /\b(?:gdp|gross\s+domestic\s+product|economic\s+growth\s+rate|quarterly\s+growth)\b/i
    ],
    priority: 85
  },
  // 7. Manufacturing & Services (PMI)
  {
    type: 'manufacturing',
    category: 'macro',
    patterns: [
      /\b(?:manufacturing\s+pmi|factory\s+orders|industrial\s+production|ism\s+manufacturing)\b/i
    ],
    priority: 80
  },
  {
    type: 'services',
    category: 'macro',
    patterns: [
      /\b(?:services\s+pmi|services\s+index|ism\s+services|non-manufacturing\s+pmi)\b/i
    ],
    priority: 80
  },
  {
    type: 'pmi',
    category: 'macro',
    patterns: [
      /\b(?:pmi|purchasing\s+managers\s+index|composite\s+pmi)\b/i
    ],
    priority: 78
  },
  // 8. Consumer & Retail
  {
    type: 'retail_sales',
    category: 'macro',
    patterns: [
      /\b(?:retail\s+sales|consumer\s+spending|household\s+spending)\b/i
    ],
    priority: 80
  },
  {
    type: 'consumer_confidence',
    category: 'macro',
    patterns: [
      /\b(?:consumer\s+confidence|michigan\s+sentiment|consumer\s+sentiment)\b/i
    ],
    priority: 75
  },
  // 9. External Trade
  {
    type: 'trade_balance',
    category: 'macro',
    patterns: [
      /\b(?:trade\s+balance|current\s+account|exports\s+and\s+imports|trade\s+deficit|trade\s+surplus)\b/i
    ],
    priority: 75
  },
  // 10. Geopolitics & Commodities
  {
    type: 'geopolitical',
    category: 'geopolitics',
    patterns: [
      /\b(?:sanctions|military\s+conflict|geopolitical\s+tensions?|missile\s+strike|strait\s+of\s+hormuz|war\s+escalation|ceasefire)\b/i
    ],
    priority: 70
  },
  {
    type: 'commodities',
    category: 'commodities',
    patterns: [
      /\b(?:crude\s+oil|brent\s+crude|wti\s+crude|opec\+|opec\s+output|gold\s+reserves|natural\s+gas\s+storage)\b/i
    ],
    priority: 68
  },
  // 11. Market Structure & Regulation
  {
    type: 'regulation',
    category: 'regulation',
    patterns: [
      /\b(?:regulatory\s+(?:framework|supervision|guidance)|sec\s+filing|cftc\s+rule|compliance\s+enforcement|basel\s+iii|risk\s+management\s+guidance|banking\s+organizations|supervisory\s+guidance)\b/i
    ],
    priority: 65
  },
  {
    type: 'market_structure',
    category: 'market_structure',
    patterns: [
      /\b(?:liquidity\s+crunch|settlement\s+failure|repo\s+facility|interbank\s+lending|order\s+flow)\b/i
    ],
    priority: 60
  }
];
