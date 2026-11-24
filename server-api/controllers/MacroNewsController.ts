import { Request, Response } from 'express';
import { supabase } from '../../src/lib/supabase';

export interface MacroNewsItem {
  id: string;
  headline: string;
  summary: string;
  category: 'gold' | 'majors' | 'crypto' | 'macro';
  impact: 'HIGH' | 'MEDIUM' | 'LOW';
  source: string;
  sourceUrl?: string;
  timestamp: string;
  relatedSymbols: string[];
  bias: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
}

export class MacroNewsController {
  static async getNews(req: Request, res: Response): Promise<void> {
    const category = (req.query.category as string || 'all').toLowerCase();
    const limit = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit || '20'), 10) || 20));
    const since = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString();

    try {
      const { data, error } = await supabase
        .from('macro_news')
        .select('*')
        .gte('published_at', since)
        .order('published_at', { ascending: false })
        .limit(limit);

      let newsItems: MacroNewsItem[] = [];

      if (!error && Array.isArray(data) && data.length > 0) {
        newsItems = data
          .filter((item: any) => typeof (item.headline || item.title) === 'string' && (item.headline || item.title).trim())
          .map((item: any) => {
            const impactScore = Number(item.impact_score ?? item.impact ?? 1);
            const rawCategory = String(item.category || 'macro').toLowerCase();
            const mappedCategory = rawCategory.includes('gold') ? 'gold'
              : rawCategory.includes('crypto') ? 'crypto'
              : rawCategory.includes('major') || rawCategory.includes('forex') ? 'majors'
              : 'macro';
            const rawBias = String(item.sentiment || item.bias || 'NEUTRAL').toUpperCase();
            return {
              id: String(item.id || item.external_id || `${item.source_name || item.source || 'feed'}-${item.published_at}`),
              headline: String(item.headline || item.title),
              summary: String(item.summary || item.content || item.description || ''),
              category: mappedCategory as MacroNewsItem['category'],
              impact: impactScore >= 3 || String(item.impact).toUpperCase() === 'HIGH' ? 'HIGH'
                : impactScore >= 2 || String(item.impact).toUpperCase() === 'MEDIUM' ? 'MEDIUM' : 'LOW',
              source: String(item.source_name || item.source || 'Source not identified'),
              sourceUrl: typeof item.source_url === 'string' ? item.source_url : typeof item.url === 'string' ? item.url : typeof item.canonical_url === 'string' ? item.canonical_url : undefined,
              timestamp: String(item.published_at),
              relatedSymbols: Array.isArray(item.affected_pairs) ? item.affected_pairs
                : Array.isArray(item.related_symbols) ? item.related_symbols
                : Array.isArray(item.symbols) ? item.symbols : [],
              bias: (['BULLISH', 'BEARISH', 'NEUTRAL'].includes(rawBias) ? rawBias : 'NEUTRAL') as MacroNewsItem['bias']
            };
          });
      }

      if (category && category !== 'all') {
        if (category === 'high_impact' || category === 'high') {
          newsItems = newsItems.filter(item => item.impact === 'HIGH');
        } else {
          newsItems = newsItems.filter(item => item.category === category);
        }
      }

      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');
      res.status(200).json({
        success: true,
        count: newsItems.length,
        category,
        status: newsItems.length > 0 ? 'available' : 'unavailable',
        sources: [...new Set(newsItems.map(item => item.source))],
        news: newsItems
      });
    } catch {
      res.setHeader('Cache-Control', 'public, max-age=30');
      res.status(200).json({
        success: true,
        count: 0,
        category,
        status: 'unavailable',
        sources: [],
        news: []
      });
    }
  }
}
