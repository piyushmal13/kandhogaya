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
import { defaultForexReferenceRateProvider } from '../../ifx-os/website/market/forexReferenceRateProvider';
import { refreshFreeNewsWire } from '../services/freeNewsWireService';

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
      const [home, rssWire] = await Promise.all([
        websiteIntelligenceAdapter.getHomepageIntelligence(),
        refreshFreeNewsWire(false).catch(() => []),
      ]);

      const rssMapped = rssWire.map((item) => ({
        id: item.id,
        event_key: `RSS:${item.source_name}:${item.id}`,
        title: item.headline,
        category: item.category,
        country: item.currency_exposure[0]?.slice(0, 2) || 'GLOBAL',
        currency: item.currency_exposure[0] || 'USD',
        impact_score: item.impact === 'HIGH' ? 85 : item.impact === 'MEDIUM' ? 60 : 40,
        impact_tier: item.impact,
        affected_currencies: item.currency_exposure,
        summary: item.summary,
        source_name: item.source_name,
        source_url: item.source_url,
        published_at: item.published_at,
      }));

      const seenTitles = new Set<string>();
      const merged = [...rssMapped, ...(home.live_pulse || [])].filter((ev) => {
        const key = String(ev.title || '').toLowerCase().slice(0, 64);
        if (!key || seenTitles.has(key)) return false;
        seenTitles.add(key);
        return true;
      });

      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60');
      res.status(200).json(merged);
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

      // ECB Official Euro Reference Rates for FX symbols when primary provider is unconfigured/unavailable
      const fxSymbolsToFallback = quotes
        .filter(q => (q.status === 'unconfigured' || q.status === 'unavailable') && normalizeSymbol(q.symbol) !== 'BTCUSD')
        .map(q => q.symbol);

      if (fxSymbolsToFallback.length > 0) {
        const ecbQuotes = await defaultForexReferenceRateProvider.getQuotes(fxSymbolsToFallback);
        for (const ecbQuote of ecbQuotes) {
          if (ecbQuote.status === 'reference_rate' && ecbQuote.price !== null) {
            const idx = quotes.findIndex(q => q.symbol === ecbQuote.symbol);
            if (idx >= 0) {
              quotes[idx] = ecbQuote;
            }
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

  /**
   * GET /api/cron/ingest-wire
   * Forced RSS refresh protected cleanly by CRON_SECRET when set.
   */
  static async cronIngestWire(req: Request, res: Response): Promise<void> {
    const cronSecret = (process.env.CRON_SECRET || "").trim();
    if (cronSecret) {
      const auth = (req.headers["authorization"] || "").trim();
      const querySecret = String(req.query.secret || "").trim();
      if (auth !== `Bearer ${cronSecret}` && querySecret !== cronSecret) {
        res.status(401).json({ success: false, error: "Unauthorized cron secret", data: null, meta: {} });
        return;
      }
    }

    try {
      const items = await refreshFreeNewsWire(true);
      res.status(200).json({
        success: true,
        data: { refreshed_count: items.length, timestamp: new Date().toISOString() },
        error: null,
        meta: {},
      });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Wire cron failed", meta: {} });
    }
  }
}
