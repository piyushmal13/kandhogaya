/**
 * iFXTrades OS — Intelligence Controller (Phase 7 API Boundary)
 * Location: /server-api/controllers/IntelligenceController.ts
 *
 * Provides public read endpoints for website consumption:
 * - Homepage intelligence bundle, merged news/event pulse, live economic calendar
 * - Live multi-asset OHLCV candles, spot market board, and AI event explainer
 * - Strict TypeScript (zero `any`) and clean service boundary encapsulation
 */

import { Request, Response } from "express";
import { websiteIntelligenceAdapter } from "../../ifx-os/website/adapters/websiteAdapter";
import { websiteMarketAdapter } from "../../ifx-os/website/market/marketAdapter";
import { LiveMarketFeedProvider } from "../../ifx-os/website/market/liveMarketFeedProvider";
import { defaultForexReferenceRateProvider } from "../../ifx-os/website/market/forexReferenceRateProvider";
import { freeForexProvider } from "../../ifx-os/website/market/freeForexProvider";
import { type EconomicRelease } from "../../ifx-os/website/contracts/types";
import { refreshFreeNewsWire } from "../services/freeNewsWireService";
import { BroadcastController } from "./BroadcastController";
import { pingIndexNowUrls } from "./SeoController";
import {
  getLiveEconomicCalendar,
  syncAndVerifyEconomicCalendar,
  inferCalendarCategory,
  type LiveCalendarEvent,
  type CalendarImpact,
  type CalendarCategory,
} from "../services/liveCalendarService";
import {
  getLiveCandles,
  getLiveMultiAssetBoard,
  type OhlcvTimeframe,
} from "../services/liveOhlcvService";
import {
  explainMarketEventOrNews,
  type EventExplainerInput,
} from "../services/eventExplainerService";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "string" && err.trim()) return err;
  return fallback;
}

function readOptionalString(obj: Record<string, unknown>, key: string): string | undefined {
  const val = obj[key];
  if (typeof val !== "string") return undefined;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function readNullableMetric(obj: Record<string, unknown>, key: string): string | null | undefined {
  const val = obj[key];
  if (val === undefined) return undefined;
  if (val === null) return null;
  if (typeof val === "number") return Number.isFinite(val) ? String(val) : null;
  if (typeof val === "string") {
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return undefined;
}

function formatReleaseMetric(value: number | null, unit: string | null): string | null {
  if (value === null || !Number.isFinite(value)) return null;
  const unitStr = typeof unit === "string" ? unit.trim() : "";
  return unitStr ? `${value}${unitStr}` : String(value);
}

function mapUpcomingReleaseToCalendarEvent(release: EconomicRelease): LiveCalendarEvent {
  const impact: CalendarImpact =
    release.impact === "extreme" || release.impact === "high"
      ? "high"
      : release.impact === "medium"
        ? "medium"
        : "low";

  return {
    id: release.id,
    title: release.event_name,
    country: release.country,
    currency: release.currency,
    impact,
    scheduled_at: release.scheduled_time,
    actual: formatReleaseMetric(release.actual, release.unit),
    forecast: formatReleaseMetric(release.forecast, release.unit),
    previous: formatReleaseMetric(release.previous, release.unit),
    category: inferCalendarCategory(release.event_name),
    source: release.source,
  };
}

function normalizeCalendarImpactFilter(raw: unknown): CalendarImpact | undefined {
  if (typeof raw !== "string") return undefined;
  const lower = raw.trim().toLowerCase();
  if (lower === "high" || lower === "medium" || lower === "low") return lower;
  return undefined;
}

function normalizeCalendarCategoryFilter(raw: unknown): CalendarCategory | undefined {
  if (typeof raw !== "string") return undefined;
  const lower = raw.trim().toLowerCase();
  if (
    lower === "inflation" ||
    lower === "employment" ||
    lower === "central_bank" ||
    lower === "growth" ||
    lower === "sentiment"
  ) {
    return lower;
  }
  return undefined;
}

export class IntelligenceController {
  /**
   * GET /api/intelligence/home
   * Returns bundled HomepageIntelligence model (top driver, pulse, calendar, research, market).
   */
  static async getHome(_req: Request, res: Response): Promise<void> {
    try {
      const data = await websiteIntelligenceAdapter.getHomepageIntelligence();
      res.setHeader("Cache-Control", "public, max-age=60, s-maxage=60");
      res.status(200).json(data);
    } catch (err: unknown) {
      res.status(500).json({
        error: "Failed to retrieve homepage intelligence",
        message: getErrorMessage(err, "Unknown homepage intelligence error"),
      });
    }
  }

  /**
   * GET /api/intelligence/events
   * Returns latest verified canonical events merged with live news wire.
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
        country: item.currency_exposure[0]?.slice(0, 2) || "GLOBAL",
        currency: item.currency_exposure[0] || "USD",
        impact_score: item.impact === "HIGH" ? 85 : item.impact === "MEDIUM" ? 60 : 40,
        impact_tier: item.impact,
        affected_currencies: item.currency_exposure,
        summary: item.summary,
        source_name: item.source_name,
        source_url: item.source_url,
        image_url: item.image_url,
        primary_symbol: item.primary_symbol,
        published_at: item.published_at,
      }));

      const seenTitles = new Set<string>();
      const merged = [...rssMapped, ...(home.live_pulse || [])].filter((ev) => {
        const key = String(ev.title || "").toLowerCase().slice(0, 64);
        if (!key || seenTitles.has(key)) return false;
        seenTitles.add(key);
        return true;
      });

      res.setHeader("Cache-Control", "public, max-age=60, s-maxage=60");
      res.status(200).json(merged);
    } catch (err: unknown) {
      res.status(500).json({
        error: "Failed to retrieve intelligence events",
        message: getErrorMessage(err, "Unknown intelligence events error"),
      });
    }
  }

  /**
   * GET /api/intelligence/calendar
   * Returns live macroeconomic calendar indicators, falling back to canonical
   * homepage releases strictly when the live calendar service returns `[]`.
   */
  static async getCalendar(req: Request, res: Response): Promise<void> {
    try {
      const forceRefresh = req.query.refresh === "true";
      const currencyFilter =
        typeof req.query.currency === "string" && req.query.currency.trim()
          ? req.query.currency.trim().toUpperCase()
          : undefined;
      const impactFilter = normalizeCalendarImpactFilter(req.query.impact);
      const categoryFilter = normalizeCalendarCategoryFilter(req.query.category);

      const liveCalendar = await getLiveEconomicCalendar({ forceRefresh }).catch(
        (): LiveCalendarEvent[] => []
      );

      let resolvedEvents: LiveCalendarEvent[];
      if (liveCalendar.length > 0) {
        resolvedEvents = liveCalendar;
      } else {
        const home = await websiteIntelligenceAdapter.getHomepageIntelligence();
        resolvedEvents = (home.upcoming_releases || []).map(mapUpcomingReleaseToCalendarEvent);
      }

      const filtered = resolvedEvents.filter((ev) => {
        if (currencyFilter && ev.currency.toUpperCase() !== currencyFilter) return false;
        if (impactFilter && ev.impact !== impactFilter) return false;
        if (categoryFilter && ev.category !== categoryFilter) return false;
        return true;
      });

      res.setHeader("Cache-Control", "public, max-age=180, s-maxage=300");
      res.status(200).json(filtered);
    } catch (err: unknown) {
      res.status(500).json({
        error: "Failed to retrieve economic calendar",
        message: getErrorMessage(err, "Unknown economic calendar error"),
      });
    }
  }

  /**
   * GET /api/intelligence/market
   * Returns market quotes with truthful status and timestamps.
   */
  static async getMarketQuotes(req: Request, res: Response): Promise<void> {
    try {
      const symbolsParam = typeof req.query.symbols === "string" ? req.query.symbols : "";
      const symbols = symbolsParam
        ? symbolsParam
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
        : [
          "EUR/USD",
          "GBP/USD",
          "USD/JPY",
          "AUD/USD",
          "USD/CAD",
          "USD/CHF",
          "XAU/USD",
          "BTC/USD",
        ];

      const quotes = await websiteMarketAdapter.getQuotes(symbols);

      // Binance is approved for public crypto display only; never use it as an FX/metals source.
      const normalizeSymbol = (symbol: string) =>
        symbol.trim().toUpperCase().replace("/", "").replace(/USDT$/, "USD");
      // Crypto fallbacks (Coinbase / Binance) for BTC/USD & ETH/USD
      for (const cryptoSym of ["BTC/USD", "ETH/USD"]) {
        const cleanCrypto = normalizeSymbol(cryptoSym);
        const requested = symbols.some((s) => normalizeSymbol(s) === cleanCrypto);
        if (!requested) continue;
        const idx = quotes.findIndex((q) => normalizeSymbol(q.symbol) === cleanCrypto);
        const existing = idx >= 0 ? quotes[idx] : null;
        if (!existing || existing.price === null || existing.status === "unconfigured" || existing.status === "unavailable") {
          let fetchedQuote = cleanCrypto === "BTCUSD" ? await new LiveMarketFeedProvider().getQuote("BTC/USD") : null;
          if (!fetchedQuote || fetchedQuote.price === null || fetchedQuote.status === "unavailable") {
            const pairHyphen = cleanCrypto === "ETHUSD" ? "ETH-USD" : "BTC-USD";
            try {
              const r = await fetch(`https://api.coinbase.com/v2/prices/${pairHyphen}/spot`, {
                signal: AbortSignal.timeout(4000),
              });
              if (r.ok) {
                const j = (await r.json()) as { data?: { amount?: string } };
                const amt = Number(j?.data?.amount);
                if (Number.isFinite(amt) && amt > 0) {
                  fetchedQuote = {
                    symbol: cryptoSym,
                    price: amt,
                    bid: null,
                    ask: null,
                    change_24h_pct: null,
                    timestamp: new Date().toISOString(),
                    source: "coinbase-spot",
                    status: "live",
                    delay_seconds: 0,
                  };
                }
              }
            } catch {
              // ignore
            }
          }
          if (fetchedQuote && fetchedQuote.price !== null) {
            if (idx >= 0) {
              quotes[idx] = { ...fetchedQuote, symbol: quotes[idx].symbol };
            } else {
              quotes.push(fetchedQuote);
            }
          }
        }
      }

      // Ensure all requested symbols exist in quotes array before FX/Metals fallback
      for (const reqSym of symbols) {
        if (!quotes.some((q) => normalizeSymbol(q.symbol) === normalizeSymbol(reqSym))) {
          quotes.push({
            symbol: reqSym,
            price: null,
            bid: null,
            ask: null,
            change_24h_pct: null,
            timestamp: "",
            source: "unconfigured",
            status: "unavailable",
            delay_seconds: 0,
          });
        }
      }

      // Free open.er-api.com FX spot rates + ECB reference fallback
      const fxSymbolsToFallback = quotes
        .filter(
          (q) =>
            (q.status === "unconfigured" || q.status === "unavailable" || q.price === null) &&
            !["BTCUSD", "ETHUSD", "XAUUSD", "XAGUSD"].includes(normalizeSymbol(q.symbol))
        )
        .map((q) => q.symbol);

      if (fxSymbolsToFallback.length > 0) {
        try {
          const erRes = await fetch("https://open.er-api.com/v6/latest/USD", {
            signal: AbortSignal.timeout(4000),
          });
          if (erRes.ok) {
            const erJson = (await erRes.json()) as {
              result?: string;
              base_code?: string;
              time_last_update_unix?: number;
              time_last_update_utc?: string;
              rates?: Record<string, number>;
            };
            const rates = erJson?.rates;
            const updatedAtMs = typeof erJson.time_last_update_unix === "number"
              ? erJson.time_last_update_unix * 1000
              : Date.parse(erJson.time_last_update_utc || "");
            const hasVerifiedSnapshot = erJson.result === "success"
              && erJson.base_code === "USD"
              && rates !== undefined
              && Number.isFinite(updatedAtMs)
              && updatedAtMs > 0;
            if (hasVerifiedSnapshot && rates) {
              const timestamp = new Date(updatedAtMs).toISOString();
              const delaySeconds = Math.max(0, Math.floor((Date.now() - updatedAtMs) / 1000));
              for (const sym of fxSymbolsToFallback) {
                const parts = sym.toUpperCase().split("/");
                if (parts.length !== 2) continue;
                const [base, quote] = parts;
                const rBase = base === "USD" ? 1 : rates[base];
                const rQuote = quote === "USD" ? 1 : rates[quote];
                if (typeof rBase === "number" && Number.isFinite(rBase) && rBase > 0
                  && typeof rQuote === "number" && Number.isFinite(rQuote) && rQuote > 0) {
                  const crossPrice = rQuote / rBase;
                  const idx = quotes.findIndex((q) => q.symbol === sym);
                  if (idx >= 0) {
                    quotes[idx] = {
                      symbol: sym,
                      price: Number(crossPrice.toFixed(quote === "JPY" ? 3 : 5)),
                      bid: null,
                      ask: null,
                      change_24h_pct: null,
                      timestamp,
                      source: "ExchangeRate-API daily reference rate",
                      status: "reference_rate",
                      delay_seconds: delaySeconds,
                    };
                  }
                }
              }
            }
          }
        } catch {
          // fall through to ECB
        }

        const stillMissingFx = quotes
          .filter(
            (q) =>
              (q.status === "unconfigured" || q.status === "unavailable" || q.price === null) &&
              !["BTCUSD", "ETHUSD", "XAUUSD", "XAGUSD"].includes(normalizeSymbol(q.symbol))
          )
          .map((q) => q.symbol);

        if (stillMissingFx.length > 0) {
          const ecbQuotes = await defaultForexReferenceRateProvider.getQuotes(stillMissingFx);
          for (const ecbQuote of ecbQuotes) {
            if (ecbQuote.status === "reference_rate" && ecbQuote.price !== null) {
              const idx = quotes.findIndex((q) => q.symbol === ecbQuote.symbol);
              if (idx >= 0) {
                quotes[idx] = ecbQuote;
              }
            }
          }
        }

        const remainingMissing = quotes
          .filter(
            (q) =>
              (q.status === "unconfigured" || q.status === "unavailable" || q.price === null) &&
              normalizeSymbol(q.symbol) !== "BTCUSD" &&
              normalizeSymbol(q.symbol) !== "ETHUSD"
          )
          .map((q) => q.symbol);

        if (remainingMissing.length > 0) {
          const liveFxQuotes = await freeForexProvider.getQuotes(remainingMissing);
          for (const fxQuote of liveFxQuotes) {
            if (fxQuote.price !== null && (fxQuote.status === "live" || fxQuote.status === "delayed")) {
              const idx = quotes.findIndex((q) => q.symbol === fxQuote.symbol);
              if (idx >= 0) {
                quotes[idx] = fxQuote;
              }
            }
          }
        }
      }

      // Gold (XAU/USD) & Silver (XAG/USD) spot fallbacks via Gold-API
      for (const [metalSym, metalCode] of [["XAU/USD", "XAU"], ["XAG/USD", "XAG"]] as const) {
        const mIdx = quotes.findIndex(
          (q) => normalizeSymbol(q.symbol) === `${metalCode}USD` && (q.price === null || q.status === "unavailable" || q.status === "unconfigured")
        );
        if (mIdx >= 0) {
          try {
            const r = await fetch(`https://api.gold-api.com/price/${metalCode}`, {
              signal: AbortSignal.timeout(4000),
            });
            if (r.ok) {
              const j = (await r.json()) as { price?: number };
              if (typeof j?.price === "number" && Number.isFinite(j.price) && j.price > 0) {
                quotes[mIdx] = {
                  symbol: quotes[mIdx].symbol || metalSym,
                  price: j.price,
                  bid: null,
                  ask: null,
                  change_24h_pct: null,
                  timestamp: new Date().toISOString(),
                  source: "gold-api",
                  status: "live",
                  delay_seconds: 0,
                };
              }
            }
          } catch {
            // keep unavailable if unreachable
          }
        }
      }

      // Enrich any remaining unavailable or change-missing symbols (XAU, XAG, WTI, SPX, NDX, SOL, DXY) from multi-asset Yahoo/Binance board
      const needsBoardEnrich = quotes.some(
        (q) => q.price === null || q.change_24h_pct === null || q.status === "unavailable" || q.status === "unconfigured"
      );
      if (needsBoardEnrich) {
        try {
          const boardItems = await getLiveMultiAssetBoard();
          const boardMap = new Map(boardItems.map((item) => [item.symbol.toUpperCase(), item]));
          for (let i = 0; i < quotes.length; i += 1) {
            const symKey = normalizeSymbol(quotes[i].symbol);
            const aliasKey = symKey === "US30" ? "SPX" : symKey === "NAS100" || symKey === "NDX100" ? "NDX" : symKey;
            const boardMatch = boardMap.get(aliasKey);
            if (!boardMatch) continue;
            if (quotes[i].price === null || quotes[i].status === "unavailable" || quotes[i].status === "unconfigured") {
              quotes[i] = {
                symbol: quotes[i].symbol,
                price: boardMatch.price,
                bid: null,
                ask: null,
                change_24h_pct: boardMatch.changePct,
                timestamp: boardMatch.asOf || new Date().toISOString(),
                source: boardMatch.source,
                status: "live",
                delay_seconds: 0,
              };
            } else if (quotes[i].change_24h_pct === null && Number.isFinite(boardMatch.changePct)) {
              quotes[i].change_24h_pct = boardMatch.changePct;
            }
          }
        } catch {
          // non-blocking
        }
      }

      res.setHeader("Cache-Control", "public, max-age=15, s-maxage=30, stale-while-revalidate=15");
      res.status(200).json(quotes);
    } catch (err: unknown) {
      res.status(500).json({
        error: "Failed to retrieve market quotes",
        message: getErrorMessage(err, "Unknown market quotes error"),
      });
    }
  }

  /**
   * GET /api/intelligence/candles?symbol=EURUSD&tf=1h
   * Returns sanitized live OHLCV candlestick bars and spot telemetry.
   */
  static async getCandles(req: Request, res: Response): Promise<void> {
    try {
      const symbol =
        typeof req.query.symbol === "string" && req.query.symbol.trim()
          ? req.query.symbol.trim()
          : "EURUSD";
      const rawTf =
        typeof req.query.tf === "string"
          ? req.query.tf.trim().toLowerCase()
          : typeof req.query.timeframe === "string"
            ? req.query.timeframe.trim().toLowerCase()
            : "1h";
      const tf: OhlcvTimeframe =
        rawTf === "15m" || rawTf === "1h" || rawTf === "4h" || rawTf === "1d"
          ? rawTf
          : "1h";

      const rawLimit =
        typeof req.query.limit === "string" ? Number.parseInt(req.query.limit, 10) : 120;
      const limit = Number.isFinite(rawLimit)
        ? Math.min(500, Math.max(10, rawLimit))
        : 120;

      const result = await getLiveCandles(symbol, tf, limit);

      res.setHeader("Cache-Control", "public, max-age=30, s-maxage=60");
      res.status(200).json({
        success: true,
        data: result,
        error: null,
        meta: {},
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: getErrorMessage(err, "Failed to retrieve live OHLCV candles"),
        meta: {},
      });
    }
  }

  /**
   * GET /api/intelligence/market-board
   * Returns live multi-asset spot strip covering FX, Metals, Energy, Indices, and Crypto.
   */
  static async getMarketBoard(_req: Request, res: Response): Promise<void> {
    try {
      const board = await getLiveMultiAssetBoard();

      res.setHeader("Cache-Control", "public, max-age=30, s-maxage=60");
      res.status(200).json({
        success: true,
        data: board,
        error: null,
        meta: {},
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: getErrorMessage(err, "Failed to retrieve multi-asset market board"),
        meta: {},
      });
    }
  }

  /**
   * POST /api/intelligence/explain
   * Explains an economic calendar release or macro headline grounded in live OHLCV spot rates.
   */
  static async explainEvent(req: Request, res: Response): Promise<void> {
    const rawBody: unknown = req.body;
    if (!isRecord(rawBody)) {
      res.status(400).json({
        success: false,
        data: null,
        error: "Request body must be a JSON object with a non-empty title",
        meta: {},
      });
      return;
    }

    const title = readOptionalString(rawBody, "title");
    if (!title) {
      res.status(400).json({
        success: false,
        data: null,
        error: "A non-empty event or headline title is required",
        meta: {},
      });
      return;
    }

    const rawKind = readOptionalString(rawBody, "kind")?.toLowerCase();
    const kind: EventExplainerInput["kind"] = rawKind === "news" ? "news" : "calendar";

    const payload: EventExplainerInput = {
      kind,
      title,
      currency: readOptionalString(rawBody, "currency"),
      impact: readOptionalString(rawBody, "impact"),
      forecast: readNullableMetric(rawBody, "forecast"),
      previous: readNullableMetric(rawBody, "previous"),
      actual: readNullableMetric(rawBody, "actual"),
      summary: readOptionalString(rawBody, "summary"),
    };

    try {
      const explanation = await explainMarketEventOrNews(payload);
      res.status(200).json({
        success: true,
        data: explanation,
        error: null,
        meta: {},
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: getErrorMessage(err, "Failed to generate event explanation"),
        meta: {},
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
        res.status(400).json({ error: "Slug parameter is required" });
        return;
      }

      const article = await websiteIntelligenceAdapter.getResearchArticleBySlug(slug);
      if (!article) {
        res.status(404).json({ error: "Research article not found or not published" });
        return;
      }

      res.setHeader("Cache-Control", "public, max-age=300, s-maxage=300");
      res.status(200).json(article);
    } catch (err: unknown) {
      res.status(500).json({
        error: "Failed to retrieve research article",
        message: getErrorMessage(err, "Unknown research article error"),
      });
    }
  }

  /**
   * GET /api/cron/ingest-wire
   * Forced RSS & Finnhub refresh protected cleanly by CRON_SECRET when set.
   */
  static async cronIngestWire(req: Request, res: Response): Promise<void> {
    const cronSecret = (process.env.CRON_SECRET || "").trim();
    if (cronSecret) {
      const auth = (req.headers["authorization"] || "").trim();
      const querySecret =
        typeof req.query.secret === "string" ? req.query.secret.trim() : "";
      if (auth !== `Bearer ${cronSecret}` && querySecret !== cronSecret) {
        res.status(401).json({
          success: false,
          error: "Unauthorized cron secret",
          data: null,
          meta: {},
        });
        return;
      }
    }

    try {
      const [items, calendarSync] = await Promise.all([
        refreshFreeNewsWire(true),
        syncAndVerifyEconomicCalendar().catch(() => null),
      ]);
      const freshUrls = items
        .slice(0, 12)
        .filter((item) => item?.id)
        .map((item) => `https://www.ifxtrades.com/intelligence/${encodeURIComponent(item.id)}`);
      const [indexNow, socialCycle] = await Promise.all([
        freshUrls.length > 0 ? pingIndexNowUrls(freshUrls).catch(() => null) : Promise.resolve(null),
        process.env.TELEGRAM_BOT_TOKEN ||
        process.env.WHATSAPP_BRIDGE_WEBHOOK_URL ||
        process.env.WHATSAPP_CLOUD_TOKEN
          ? BroadcastController.executeTelegramTeamCycle({
              role: "auto",
              force: false,
              respectAutoSetting: true,
            }).catch(() => null)
          : Promise.resolve(null),
      ]);
      const linkedinDigest = socialCycle?.linkedin?.sent
        ? { triggered: false, sent: true, reason: "dispatched_by_social_cycle", post_id: socialCycle.linkedin.post_id }
        : await BroadcastController.ensureDailyLinkedInCompanyDigest().catch(() => null);
      res.status(200).json({
        success: true,
        data: {
          refreshed_count: items.length,
          calendar_sync: calendarSync,
          indexnow: indexNow,
          social_cycle: socialCycle ? { role: socialCycle.role, dispatched: socialCycle.dispatched, dedup_key: socialCycle.dedup_key } : null,
          linkedin_digest: linkedinDigest,
          timestamp: new Date().toISOString(),
        },
        error: null,
        meta: {},
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: getErrorMessage(err, "Wire cron failed"),
        meta: {},
      });
    }
  }
}
