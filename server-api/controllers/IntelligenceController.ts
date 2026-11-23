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

// One process-local provider instance deduplicates requests and caches source quotes.
const liveMarketFeedProvider = new LiveMarketFeedProvider();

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
      const home = await websiteIntelligenceAdapter.getHomepageIntelligence();
      res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300');
      res.status(200).json(home.upcoming_releases);
    } catch (err: any) {
      res.status(500).json({
        error: 'Failed to retrieve economic calendar',
        message: err.message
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

      // Add the approved crypto-only public fallback when the licensed primary feed is unavailable.
      const hasMissing = quotes.length === 0 || quotes.some(q => q.price === null || q.status === 'unconfigured');
      if (hasMissing) {
        try {
          const liveQuotes = await liveMarketFeedProvider.getQuotes(symbols);
          const liveMap = new Map<string, any>();
          for (const lq of liveQuotes) {
            liveMap.set(lq.symbol.toUpperCase(), lq);
            liveMap.set(lq.symbol.replace('/', '').toUpperCase(), lq);
          }
          if (quotes.length === 0) {
            quotes = liveQuotes;
          } else {
            quotes = quotes.map(q => {
              if (q.price !== null && q.status !== 'unconfigured') return q;
              const live = liveMap.get(q.symbol.toUpperCase()) || liveMap.get(q.symbol.replace('/', '').toUpperCase());
              return live || q;
            });
          }
        } catch {
          // Graceful fallback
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
