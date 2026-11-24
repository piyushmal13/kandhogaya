/**
 * iFXTrades OS — Intelligence Controller (Phase 7 API Boundary)
 * Location: /server-api/controllers/IntelligenceController.ts
 * 
 * Provides public read endpoints for website consumption.
 * Encapsulates iFX OS service boundary and prevents direct repository exposure.
 */

import { Request, Response } from 'express';
import { websiteIntelligenceAdapter } from '../../ifx-os/website/adapters/websiteAdapter';
import { websiteMarketAdapter } from '../../ifx-os/website/market/marketAdapter';
import { LiveMarketFeedProvider } from '../../ifx-os/website/market/liveMarketFeedProvider';
import { supabaseAdmin, safeQuery } from '../utils/supabase';

export class IntelligenceController {
  /**
   * GET /api/intelligence/home
   * Returns bundled HomepageIntelligence model (top driver, pulse, calendar, research, market).
   */
  static async getHome(_req: Request, res: Response): Promise<void> {
    try {
      const data = await websiteIntelligenceAdapter.getHomepageIntelligence();
      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60');
      res.status(200).json(data);
    } catch (err: any) {
      res.status(500).json({
        error: 'Failed to retrieve homepage intelligence',
        message: err.message
      });
    }
  }

  /**
   * GET /api/intelligence/events
   * Returns latest verified canonical events.
   */
  static async getEvents(_req: Request, res: Response): Promise<void> {
    try {
      const home = await websiteIntelligenceAdapter.getHomepageIntelligence();
      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60');
      res.status(200).json(home.live_pulse);
    } catch (err: any) {
      res.status(500).json({
        error: 'Failed to retrieve intelligence events',
        message: err.message
      });
    }
  }

  /**
   * GET /api/intelligence/calendar
   * Returns macroeconomic calendar indicators.
   */
  static async getCalendar(_req: Request, res: Response): Promise<void> {
    try {
      // Read only persisted calendar records. Never substitute a demo baseline.
      const rows = await safeQuery<any[]>(
        () => supabaseAdmin
          .from('ifx_economic_calendar')
          .select('id,event_name,country,currency,scheduled_at,actual,forecast,previous,revised_previous,unit,impact,source_id,source_url,status,is_released,released_at')
          .order('scheduled_at', { ascending: true })
          .limit(100),
        'intelligence.calendar'
      );

      const releases = (rows || []).filter(row => {
        const scheduledAt = Date.parse(String(row.scheduled_at || ''));
        const hasVerifiedSource = typeof row.source_id === 'string' && row.source_id.trim().length > 0
          && typeof row.source_url === 'string' && (row.source_url.startsWith('https://') || row.source_url.startsWith('http://'));
        return Boolean(row.id && row.event_name && row.country && row.currency)
          && Number.isFinite(scheduledAt) && hasVerifiedSource;
      }).map(row => ({
        id: row.id,
        event_name: row.event_name,
        country: row.country,
        currency: row.currency,
        scheduled_at: new Date(row.scheduled_at).toISOString(),
        actual: row.actual ?? null,
        forecast: row.forecast ?? null,
        previous: row.previous ?? null,
        revised_previous: row.revised_previous ?? null,
        unit: row.unit ?? null,
        impact: row.impact,
        source: row.source_id,
        source_url: row.source_url,
        status: row.status,
        is_released: Boolean(row.is_released),
        released_at: row.released_at ?? null
      }));

      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60, stale-while-revalidate=60');
      res.status(200).json(releases);
    } catch (err: any) {
      res.status(503).json({
        error: 'Economic calendar source unavailable',
        message: 'Verified calendar data could not be retrieved. No placeholder releases were substituted.'
      });
    }
  }

  /**
   * GET /api/intelligence/market
   * Returns market quotes with truthful status and timestamps.
   */
  static async getMarketQuotes(req: Request, res: Response): Promise<void> {
    try {
      const symbolsParam = req.query.symbols as string;
      const symbols = symbolsParam
        ? symbolsParam.split(',').map(s => s.trim()).filter(Boolean)
        : ['EUR/USD', 'GBP/USD', 'USD/JPY', 'AUD/USD', 'USD/CAD', 'USD/CHF', 'XAU/USD', 'BTC/USD'];

      let quotes = await websiteMarketAdapter.getQuotes(symbols);

      // Binance is approved for public crypto display only; never use it as an FX/metals source.
      const normalizeSymbol = (symbol: string) => symbol.trim().toUpperCase().replace('/', '').replace(/USDT$/, 'USD');
      const btcIndex = quotes.findIndex(quote => normalizeSymbol(quote.symbol) === 'BTCUSD');
      const btcRequested = symbols.some(symbol => normalizeSymbol(symbol) === 'BTCUSD');
      const currentBtc = btcIndex >= 0 ? quotes[btcIndex] : null;
      const needsBtcFallback = btcRequested && (
        !currentBtc ||
        currentBtc.price === null ||
        currentBtc.status === 'unconfigured' ||
        currentBtc.status === 'unavailable'
      );

      if (needsBtcFallback) {
        const btcQuote = await new LiveMarketFeedProvider().getQuote('BTC/USD');
        if (btcQuote) {
          if (btcIndex >= 0) {
            quotes[btcIndex] = { ...btcQuote, symbol: quotes[btcIndex].symbol };
          } else {
            quotes.push(btcQuote);
          }
        }
      }

      res.setHeader('Cache-Control', 'public, max-age=15, s-maxage=30, stale-while-revalidate=15');
      res.status(200).json(quotes);
    } catch (err: any) {
      res.status(500).json({
        error: 'Failed to retrieve market quotes',
        message: err.message
      });
    }
  }

  /**
   * GET /api/intelligence/research/:slug
   * Returns single published research story.
   */
  static async getResearchBySlug(req: Request, res: Response): Promise<void> {
    try {
      const slug = req.params.slug;
      if (!slug) {
        res.status(400).json({ error: 'Slug parameter is required' });
        return;
      }

      const article = await websiteIntelligenceAdapter.getResearchArticleBySlug(slug);
      if (!article) {
        res.status(404).json({ error: 'Research article not found or not published' });
        return;
      }

      res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300');
      res.status(200).json(article);
    } catch (err: any) {
      res.status(500).json({
        error: 'Failed to retrieve research article',
        message: err.message
      });
    }
  }
}
