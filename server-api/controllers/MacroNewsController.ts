import { Request, Response } from 'express';
import { supabase } from '../../src/lib/supabase';

export interface MacroNewsItem {
  id: string;
  headline: string;
  summary: string;
  category: 'gold' | 'majors' | 'crypto' | 'macro';
  impact: 'HIGH' | 'MEDIUM' | 'LOW';
  source: string;
  timestamp: string;
  relatedSymbols: string[];
  bias: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
}

export const FALLBACK_MACRO_NEWS: MacroNewsItem[] = [
  {
    id: "macro-001",
    headline: "FOMC Rate Cut Horizon: Dot Plot Implies Prolonged Divergence with ECB",
    summary: "Federal Reserve chair comments signal sustained restrictive policy until Core PCE sustainably approaches 2.0%. Real yields remain supported, compressing EURUSD upside momentum.",
    category: "majors",
    impact: "HIGH",
    source: "Federal Reserve / IFX Research Desk",
    timestamp: "12 mins ago",
    relatedSymbols: ["EURUSD", "USDJPY", "DXY"],
    bias: "BEARISH"
  },
  {
    id: "macro-002",
    headline: "Central Bank Gold Reserves Reach All-Time High Amid De-Dollarization",
    summary: "Sovereign reserves continue strategic rotation into physical bullion. Institutional desks observe aggressive dip-buying on XAUUSD whenever London fix tests 50-day EMA support.",
    category: "gold",
    impact: "HIGH",
    source: "World Gold Council / IFX Macro Wire",
    timestamp: "34 mins ago",
    relatedSymbols: ["XAUUSD", "US10Y", "GLD"],
    bias: "BULLISH"
  },
  {
    id: "macro-003",
    headline: "Bank of Japan Liquidity Desk Signals Yield Curve Tolerance Tweaks",
    summary: "Governor Ueda hints at potential rate normalization pacing if spring wage negotiations meet target. USDJPY tests critical 152.00 psychological defense zone with intervention risks.",
    category: "majors",
    impact: "HIGH",
    source: "BoJ Quarterly Briefing",
    timestamp: "1 hour ago",
    relatedSymbols: ["USDJPY", "GBPJPY", "NIKKEI"],
    bias: "BEARISH"
  },
  {
    id: "macro-004",
    headline: "Institutional Bitcoin ETF Inflows Stabilize as CME Basis Spreads Tighten",
    summary: "Institutional cash-and-carry basis on CME trades between 6.8% and 8.2% annualized. Systematic desks note reduced directional skew following quarterly futures expiration.",
    category: "crypto",
    impact: "MEDIUM",
    source: "CME Group / Glassnode Quant",
    timestamp: "2 hours ago",
    relatedSymbols: ["BTCUSD", "ETHUSD", "MSTR"],
    bias: "NEUTRAL"
  },
  {
    id: "macro-005",
    headline: "US Non-Farm Payrolls Forecast: Wage Growth Deceleration In Focus",
    summary: "Consensus expects +175k headline additions. IFX algorithmic desks prepare automated news kill-switches on CHIMERA EA 15 minutes prior to release to evade liquidity vacuum.",
    category: "macro",
    impact: "HIGH",
    source: "BLS / IFX Execution Desk",
    timestamp: "3 hours ago",
    relatedSymbols: ["XAUUSD", "USDJPY", "EURUSD"],
    bias: "NEUTRAL"
  },
  {
    id: "macro-006",
    headline: "UK Gilts & Sterling Volatility Elevated Post-BoE Monetary Policy Summary",
    summary: "MPC voting split reveals three-way disagreement over quantitative tightening reduction rate. GBPUSD trading tightly within 85-pip daily range as liquidity providers widen spreads.",
    category: "majors",
    impact: "MEDIUM",
    source: "Bank of England Wire",
    timestamp: "4 hours ago",
    relatedSymbols: ["GBPUSD", "EURGBP", "UK10Y"],
    bias: "NEUTRAL"
  }
];

export class MacroNewsController {
  static async getNews(req: Request, res: Response): Promise<void> {
    try {
      const category = (req.query.category as string || "all").toLowerCase();

      // Check if Supabase has macro_news table
      let newsItems: MacroNewsItem[] = [];

      try {
        const { data, error } = await supabase
          .from('macro_news')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(20);

        if (!error && data && data.length > 0) {
          newsItems = data.map((item: any) => ({
            id: item.id || `news-${Math.random()}`,
            headline: item.headline || item.title,
            summary: item.summary || item.content,
            category: item.category || 'macro',
            impact: item.impact || 'MEDIUM',
            source: item.source || 'IFX Research Desk',
            timestamp: item.timestamp || 'Recently',
            relatedSymbols: item.symbols || item.related_symbols || ['XAUUSD', 'EURUSD'],
            bias: item.bias || 'NEUTRAL'
          }));
        }
      } catch (dbErr) {
        // Silently proceed to fallback
      }

      if (newsItems.length === 0) {
        newsItems = [...FALLBACK_MACRO_NEWS];
      }

      // Filter by category if requested
      if (category && category !== "all") {
        if (category === "high_impact" || category === "high") {
          newsItems = newsItems.filter(item => item.impact === "HIGH");
        } else {
          newsItems = newsItems.filter(item => item.category === category);
        }
      }

      res.setHeader('Cache-Control', 'public, max-age=60');
      res.status(200).json({
        success: true,
        count: newsItems.length,
        category,
        news: newsItems
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: "Failed to fetch macro intelligence news",
        fallback: FALLBACK_MACRO_NEWS
      });
    }
  }
}
