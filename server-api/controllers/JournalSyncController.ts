import { Request, Response } from 'express';
import crypto from 'node:crypto';
import { supabaseAdmin } from '../utils/supabase';
import { ensureOffloadSchema, getOffloadClient } from '../../src/lib/db/client';
import { logger } from '../config';
import {
  computeQuantForensics,
  optimizeStopLossThresholds,
  TradeForensicInput
} from '../../src/lib/journal/quant-forensics';
import { getHistoricalCandlesWithMeta } from '../../src/services/strategyBacktestService';

const getSyncSecret = (): string =>
  (process.env.JOURNAL_SYNC_SECRET || process.env.ADMIN_SECRET_KEY || '').trim();

export function signSyncToken(userId: string): string {
  const secret = getSyncSecret();
  if (!secret) throw new Error('JOURNAL_SYNC_SECRET is not configured');
  const hmac = crypto.createHmac('sha256', secret).update(`ifx_sync:${userId}`).digest('hex').slice(0, 32);
  const encodedUser = Buffer.from(userId, 'utf-8').toString('base64url');
  return `ifx_st_${encodedUser}_${hmac}`;
}

export function verifySyncToken(token: string): string | null {
  const secret = getSyncSecret();
  if (!secret || !token || !token.startsWith('ifx_st_')) return null;
  const parts = token.slice(7).split('_');
  if (parts.length !== 2) return null;
  const [encodedUser, signature] = parts;
  try {
    const userId = Buffer.from(encodedUser, 'base64url').toString('utf-8');
    const expected = crypto.createHmac('sha256', secret).update(`ifx_sync:${userId}`).digest('hex').slice(0, 32);
    if (crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
      return userId;
    }
  } catch {
    return null;
  }
  return null;
}

export class JournalSyncController {
  /**
   * POST /api/journal/sync-token
   * Generates or retrieves the trader's personal EA/Terminal webhook token.
   */
  static async getSyncToken(req: Request, res: Response): Promise<void> {
    try {
      const user = (req as any).user;
      let userId = user?.id || user?.sub;

      if (!userId && req.headers.authorization) {
        const token = req.headers.authorization.replace('Bearer ', '').trim();
        try {
          const { data } = await supabaseAdmin.auth.getUser(token);
          if (data?.user?.id) userId = data.user.id;
        } catch {
          // Unverified
        }
      }

      if (!userId) {
        res.status(401).json({
          success: false,
          data: null,
          error: 'Unauthorized: Authentication required to generate Tradebook sync token',
          meta: {}
        });
        return;
      }

      if (!getSyncSecret()) {
        res.status(503).json({ success: false, data: null, error: 'Journal sync is not configured on this server', meta: {} });
        return;
      }

      const syncToken = signSyncToken(userId);
      res.status(200).json({
        success: true,
        data: {
          sync_token: syncToken,
          push_url: '/api/journal/push-trade',
          ingest_url: '/api/journal/ingest-mt5',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-IFX-Sync-Token': syncToken
          }
        },
        error: null,
        meta: { userId }
      });
    } catch (err: any) {
      logger.error({ err }, 'Error in JournalSyncController.getSyncToken');
      res.status(503).json({
        success: false,
        data: null,
        error: 'Failed to generate sync token',
        meta: {}
      });
    }
  }

  /**
   * POST /api/journal/ingest-mt5 & POST /api/journal/push-trade
   * Idempotent MT5/MT4 trade ingestion with deterministic quant forensics,
   * excursion math, session classification, and behavioral tilt tracking.
   */
  static async ingestMt5(req: Request, res: Response): Promise<void> {
    try {
      const token =
        (req.headers['x-ifx-sync-token'] as string) ||
        (req.headers['x-sync-token'] as string) ||
        (req.query.token as string) ||
        req.body?.token ||
        req.body?.sync_token;

      let userId = (req as any).user?.id || (req as any).user?.sub;
      if (!userId && token) {
        userId = verifySyncToken(String(token).trim());
      }

      if (!userId) {
        res.status(401).json({
          success: false,
          data: null,
          error: 'Unauthorized: Valid X-IFX-Sync-Token or authenticated session required',
          meta: {}
        });
        return;
      }

      const rawList = Array.isArray(req.body?.trades) ? req.body.trades : [req.body || {}];
      if (rawList.length === 0) {
        res.status(400).json({ success: false, data: null, error: 'At least one trade payload is required', meta: {} });
        return;
      }

      const isBatch = Array.isArray(req.body?.trades);
      if (!isBatch) {
        const { symbol, direction, lots } = rawList[0] || {};
        if (!symbol || typeof symbol !== 'string') {
          res.status(400).json({ success: false, data: null, error: 'Symbol is required', meta: {} });
          return;
        }
        const cleanDirection = String(direction || '').toUpperCase();
        if (cleanDirection !== 'BUY' && cleanDirection !== 'SELL') {
          res.status(400).json({ success: false, data: null, error: 'Direction must be BUY or SELL', meta: {} });
          return;
        }
        const parsedLots = Number(lots);
        if (!Number.isFinite(parsedLots) || parsedLots <= 0) {
          res.status(400).json({ success: false, data: null, error: 'Valid volume in lots (> 0) required', meta: {} });
          return;
        }
      }

      const { accountId, dbAvailable: initialDbAvailable } = await JournalSyncController.resolveOrCreateJournalAccount(userId);
      const { results, skipped, dbPersistenceAvailable } = await JournalSyncController.upsertNormalizedTrades(
        userId,
        accountId,
        rawList,
        initialDbAvailable
      );

      if (isBatch) {
        res.status(200).json({
          success: true,
          data: {
            inserted: results.length,
            skipped,
            trades: results,
          },
          error: null,
          meta: { mode: 'mt4_mt5_batch_sync', persisted: dbPersistenceAvailable && Boolean(accountId) },
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: results[0],
        error: null,
        meta: {
          execution_guard: (results[0]?.rule_adherence_flags as Record<string, unknown> | undefined)?.no_sl_violation ? 'VIOLATION' : 'PASSED',
          is_idempotent: true,
          persisted: Boolean(results[0]?.id),
        }
      });
    } catch (err: any) {
      logger.error({ err }, 'Error in JournalSyncController.ingestMt5');
      res.status(503).json({
        success: false,
        data: null,
        error: err.message || 'Failed to ingest MT5 trade',
        meta: {}
      });
    }
  }

  /**
   * GET /api/journal/quant-edge
   * Queries deterministic quant telemetry from get_trader_quant_edge RPC and
   * computes historical SL/TP optimizer recommendations.
   */
  static async getQuantEdge(req: Request, res: Response): Promise<void> {
    try {
      const user = (req as any).user;
      const userId = user?.id || user?.sub;

      if (!userId) {
        res.status(401).json({ success: false, data: null, error: 'Unauthorized', meta: {} });
        return;
      }

      const days = Number(req.query.days) || 90;

      // 1. Call RPC get_trader_quant_edge
      let rpcData: any = null;
      try {
        const { data, error: rpcError } = await supabaseAdmin.rpc('get_trader_quant_edge', {
          p_user_id: userId,
          p_days: days
        });
        if (rpcError) {
          logger.error({ rpcError }, 'Error calling get_trader_quant_edge RPC');
        } else {
          rpcData = data;
        }
      } catch (rpcEx: any) {
        logger.warn({ err: rpcEx?.message }, 'get_trader_quant_edge RPC exception');
      }

      // 2. Fetch raw recent trades for SL optimizer
      let trades: any[] = [];
      try {
        const { data } = await supabaseAdmin
          .from('journal_trades')
          .select('pnl, pips, mae_pips, mfe_pips')
          .eq('user_id', userId)
          .order('close_time', { ascending: false })
          .limit(100);
        if (Array.isArray(data)) trades = data;
      } catch (tradesEx: any) {
        logger.warn({ err: tradesEx?.message }, 'journal_trades lookup exception in getQuantEdge');
      }

      const mappedTrades = trades.map(t => ({
        pnl: Number(t.pnl || 0),
        pips: Number(t.pips || 0),
        mae_pips: Number(t.mae_pips || 0),
        mfe_pips: Number(t.mfe_pips || 0)
      }));

      const slOptimizer = optimizeStopLossThresholds(mappedTrades);

      res.status(200).json({
        success: true,
        data: {
          telemetry: rpcData || { summary: {}, sessions: {} },
          optimizer: slOptimizer
        },
        error: null,
        meta: { days, sample_size: mappedTrades.length }
      });
    } catch (err: any) {
      logger.error({ err }, 'Error in JournalSyncController.getQuantEdge');
      res.status(503).json({ success: false, data: null, error: err.message, meta: {} });
    }
  }

  /**
   * POST /api/journal/ai-debrief
   * Computes mathematical forensics first, then provides institutional debrief.
   */
  static async getAiDebrief(req: Request, res: Response): Promise<void> {
    try {
      const user = (req as any).user;
      const userId = user?.id || user?.sub;

      if (!userId) {
        res.status(401).json({ success: false, data: null, error: 'Unauthorized', meta: {} });
        return;
      }

      // 1. Fetch RPC telemetry
      let rpcData: any = null;
      try {
        const { data } = await supabaseAdmin.rpc('get_trader_quant_edge', {
          p_user_id: userId,
          p_days: 90
        });
        rpcData = data;
      } catch (rpcEx: any) {
        logger.warn({ err: rpcEx?.message }, 'get_trader_quant_edge RPC exception in getAiDebrief');
      }

      const summary = rpcData?.summary || {};
      const sessions = rpcData?.sessions || {};

      // Deterministic institutional critique
      const totalTrades = summary.total_trades || 0;
      const winRate = summary.win_rate_pct || 0;
      const profitFactor = summary.profit_factor || 0;
      const costOfTilt = summary.cost_of_tilt_usd || 0;
      const avgWinMae = summary.avg_win_mae_pips || 0;
      const avgLossMae = summary.avg_loss_mae_pips || 0;

      let coachingFocus = 'Maintain disciplined execution and scale volume systematically.';
      if (costOfTilt > 0) {
        coachingFocus = `Eliminating tilt-induced trades (No-SL & revenge sizing) would immediately recover $${Number(costOfTilt).toLocaleString()} of pure capital leakage.`;
      } else if (winRate < 45 && profitFactor > 1.4) {
        coachingFocus = 'Asymmetric risk-reward engine verified: high payoff ratio overcomes sub-50% strike rate. Maintain wide runners.';
      } else if (winRate > 65 && profitFactor < 1.1) {
        coachingFocus = 'Asymmetry deficiency detected: high strike rate compromised by tail-risk losses. Enforce hard Stop-Loss to limit max adverse excursion.';
      }

      res.status(200).json({
        success: true,
        data: {
          summary,
          sessions,
          debrief: {
            headline: costOfTilt > 0 ? 'CRITICAL LEAKAGE DETECTED IN BEHAVIORAL EXECUTION' : 'INSTITUTIONAL EXECUTION INTEGRITY CONFIRMED',
            coaching_focus: coachingFocus,
            rules_audited: [
              { rule: 'Mandatory Protective Stop-Loss', status: summary.tilt_trade_count === 0 ? 'PASSED' : 'VIOLATION_DETECTED' },
              { rule: 'Post-Loss Revenge Sizing Lock', status: summary.cost_of_tilt_usd === 0 ? 'COMPLIANT' : 'LEAKAGE_IDENTIFIED' },
              { rule: 'Capture Efficiency Buffer', status: (summary.avg_win_mfe_pips > 0 && summary.avg_win_mae_pips < summary.avg_win_mfe_pips) ? 'OPTIMAL' : 'MONITOR' }
            ],
            generated_at: new Date().toISOString()
          }
        },
        error: null,
        meta: { deterministic: true }
      });
    } catch (err: any) {
      logger.error({ err }, 'Error in JournalSyncController.getAiDebrief');
      res.status(503).json({ success: false, data: null, error: err.message, meta: {} });
    }
  }

  /**
   * GET /api/journal/verify/:hash & POST /api/journal/create-verification
   * Public Cryptographic Track-Record verification endpoints.
   */
  static async getVerifiedRecord(req: Request, res: Response): Promise<void> {
    try {
      const hash = req.params.hash || (req.query.hash as string);
      if (!hash) {
        res.status(400).json({ success: false, data: null, error: 'Verification hash is required', meta: {} });
        return;
      }

      const { data, error } = await supabaseAdmin
        .from('journal_verified_records')
        .select('*')
        .eq('verification_hash', hash)
        .eq('is_revoked', false)
        .single();

      if (error || !data) {
        res.status(404).json({ success: false, data: null, error: 'Verified track-record record not found or revoked', meta: {} });
        return;
      }

      res.status(200).json({
        success: true,
        data,
        error: null,
        meta: { verified_by: 'IFXTrades Sovereign Quant Engine', timestamp: new Date().toISOString() }
      });
    } catch (err: any) {
      res.status(503).json({ success: false, data: null, error: err.message || 'Verification lookup unavailable', meta: {} });
    }
  }

  /**
   * POST /api/journal/create-verification
   * Computes verified track-record metrics strictly server-side from journal_trades
   * and writes an immutable verification snapshot into journal_verified_records.
   */
  static async createVerification(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user?.id || (req as any).user?.sub;
      if (!userId) {
        res.status(401).json({ success: false, data: null, error: 'Unauthorized', meta: {} });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const accountId =
        typeof body.account_id === 'string' && body.account_id.trim()
          ? body.account_id.trim()
          : null;
      const traderAlias =
        typeof body.trader_alias === 'string' && body.trader_alias.trim()
          ? body.trader_alias.trim().slice(0, 60)
          : 'Institutional Desk Operator';

      let query = supabaseAdmin
        .from('journal_trades')
        .select('id, symbol, pnl, pips, tilt_score, session_window, close_time')
        .eq('user_id', userId)
        .order('close_time', { ascending: true })
        .limit(2500);

      if (accountId) {
        query = query.eq('account_id', accountId);
      }

      const { data: rows, error: fetchErr } = await query;
      if (fetchErr) {
        res.status(503).json({ success: false, data: null, error: fetchErr.message, meta: {} });
        return;
      }

      const trades = (rows || []) as Array<Record<string, unknown>>;
      if (trades.length === 0) {
        res.status(400).json({
          success: false,
          data: null,
          error: 'At least one logged trade is required to generate a verified track record.',
          meta: {},
        });
        return;
      }

      let wins = 0;
      let grossProfit = 0;
      let grossLoss = 0;
      let totalPips = 0;
      let cumulative = 0;
      let peak = 0;
      let maxDdAbs = 0;
      let tiltSaved = 0;
      const negativePnls: number[] = [];
      const equityCurve: Array<{ index: number; cumulative_pnl: number; date: string }> = [];
      const sessionMatrix: Record<string, { trades: number; wins: number; net_pnl: number }> = {};

      trades.forEach((t, idx) => {
        const pnl = Number(t.pnl ?? 0);
        const pips = Number(t.pips ?? 0);
        const tilt = Number(t.tilt_score ?? 0);
        const session = String(t.session_window || 'OFF_SESSION');

        if (pnl > 0) {
          wins += 1;
          grossProfit += pnl;
        } else if (pnl < 0) {
          grossLoss += Math.abs(pnl);
          negativePnls.push(pnl);
          if (tilt >= 75) {
            tiltSaved += Math.abs(pnl);
          }
        }

        totalPips += Number.isFinite(pips) ? pips : 0;
        cumulative += Number.isFinite(pnl) ? pnl : 0;
        if (cumulative > peak) peak = cumulative;
        const dd = peak - cumulative;
        if (dd > maxDdAbs) maxDdAbs = dd;

        if (!sessionMatrix[session]) {
          sessionMatrix[session] = { trades: 0, wins: 0, net_pnl: 0 };
        }
        sessionMatrix[session].trades += 1;
        if (pnl > 0) sessionMatrix[session].wins += 1;
        sessionMatrix[session].net_pnl = Number((sessionMatrix[session].net_pnl + pnl).toFixed(2));

        if (idx % Math.max(1, Math.floor(trades.length / 40)) === 0 || idx === trades.length - 1) {
          equityCurve.push({
            index: idx + 1,
            cumulative_pnl: Number(cumulative.toFixed(2)),
            date: String(t.close_time || ''),
          });
        }
      });

      const sampleSize = trades.length;
      const winRatePct = Number(((wins / sampleSize) * 100).toFixed(2));
      const profitFactor =
        grossLoss > 0
          ? Number((grossProfit / grossLoss).toFixed(4))
          : grossProfit > 0
            ? 99.9
            : 0;
      const netExpectancyPips = Number((totalPips / sampleSize).toFixed(4));
      const baselinePeak = Math.max(peak, 10000);
      const maxDrawdownPct = Number(Math.min(100, (maxDdAbs / baselinePeak) * 100).toFixed(2));
      const downsideVariance =
        negativePnls.length > 0
          ? negativePnls.reduce((acc, v) => acc + v * v, 0) / negativePnls.length
          : 0;
      const downsideDev = Math.sqrt(downsideVariance);
      const meanPnl = cumulative / sampleSize;
      const sortinoRatio =
        downsideDev > 0
          ? Number((meanPnl / downsideDev).toFixed(4))
          : meanPnl > 0
            ? 9.99
            : 0;

      const digestInput = `${userId}:${sampleSize}:${cumulative.toFixed(2)}:${winRatePct}:${Date.now()}`;
      const verificationHash = crypto
        .createHash('sha256')
        .update(digestInput)
        .digest('base64url')
        .slice(0, 18);

      const { data: inserted, error: insertErr } = await supabaseAdmin
        .from('journal_verified_records')
        .upsert(
          {
            user_id: userId,
            account_id: accountId,
            verification_hash: verificationHash,
            trader_alias: traderAlias,
            display_balance_masked: body.display_balance_masked !== false,
            sample_size_trades: sampleSize,
            win_rate_pct: winRatePct,
            profit_factor: profitFactor,
            net_expectancy_pips: netExpectancyPips,
            max_drawdown_pct: maxDrawdownPct,
            sortino_ratio: sortinoRatio,
            cost_of_tilt_saved: Number(tiltSaved.toFixed(2)),
            equity_curve: equityCurve,
            session_matrix: sessionMatrix,
            is_revoked: false,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'verification_hash' }
        )
        .select('*')
        .single();

      if (insertErr) {
        res.status(503).json({ success: false, data: null, error: insertErr.message, meta: {} });
        return;
      }

      res.status(201).json({
        success: true,
        data: {
          verification_hash: verificationHash,
          share_url: `/verify/${verificationHash}`,
          record: inserted,
        },
        error: null,
        meta: { computed_server_side: true },
      });
    } catch (err: any) {
      logger.error({ err }, 'Error in JournalSyncController.createVerification');
      res.status(503).json({ success: false, data: null, error: err?.message || 'Verification generation failed', meta: {} });
    }
  }

  /**
   * GET /api/journal/risk-directive
   * Returns live behavioral circuit breaker instructions to client terminals / MT5 EAs.
   * Enforces 30-minute cooldown & lot ceiling if tilt_score >= 75 or daily loss exceeds threshold.
   */
  static async getRiskDirective(req: Request, res: Response): Promise<void> {
    try {
      const token = (req.headers['x-ifx-sync-token'] as string) ||
        (req.query.token as string);

      let userId = (req as any).user?.id || (req as any).user?.sub;
      if (!userId && token) {
        userId = verifySyncToken(token);
      }

      if (!userId) {
        res.status(401).json({
          success: false,
          data: null,
          error: 'Unauthorized: Valid X-IFX-Sync-Token or authenticated session required',
          meta: {}
        });
        return;
      }

      // Fetch last 10 trades within past 24 hours
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      let recentTrades: any[] = [];
      try {
        const { data } = await supabaseAdmin
          .from('journal_trades')
          .select('ticket_number, symbol, pnl, tilt_score, rule_adherence_flags, close_time, lots')
          .eq('user_id', userId)
          .gte('close_time', oneDayAgo)
          .order('close_time', { ascending: false })
          .limit(10);
        if (Array.isArray(data)) recentTrades = data;
      } catch (tradesErr: any) {
        logger.warn({ err: tradesErr?.message }, 'JournalSyncController.getRiskDirective lookup warning');
      }

      const trades = recentTrades;
      const latestTrade = trades[0] || null;

      // Cumulative daily loss
      const dailyPnl = trades.reduce((acc, t) => acc + (Number(t.pnl) || 0), 0);
      const latestTilt = latestTrade ? Number(latestTrade.tilt_score) || 0 : 0;

      // Check violation triggers
      const activeViolations: string[] = [];
      if (latestTilt >= 75) {
        activeViolations.push(`HIGH_BEHAVIORAL_TILT (Score: ${latestTilt}/100)`);
      }
      if (dailyPnl <= -500) {
        activeViolations.push(`EXCESSIVE_DAILY_DRAWDOWN ($${dailyPnl.toFixed(2)})`);
      }

      let tradingAllowed = true;
      let maxAllowedLot = 5.0; // Normal maximum lot cap
      let cooldownUntil: string | null = null;
      let reason = 'SYSTEM_NOMINAL: Zero tilt violations detected. Standard risk governance active.';

      if (latestTilt >= 75 || dailyPnl <= -500) {
        // Enforce 30-minute cooldown from the close time of the violating trade
        const lastCloseMs = latestTrade ? new Date(latestTrade.close_time).getTime() : Date.now();
        const cooldownEndMs = lastCloseMs + (30 * 60 * 1000);
        const nowMs = Date.now();

        if (nowMs < cooldownEndMs) {
          tradingAllowed = false;
          maxAllowedLot = 0.5; // Clamped to 0.5x lot cap
          cooldownUntil = new Date(cooldownEndMs).toISOString();
          reason = `BEHAVIORAL_TILT_BREAKER: 30-minute cooling period active until ${cooldownUntil}. Active triggers: ${activeViolations.join(', ')}.`;
        } else {
          // Cooldown finished, but lot cap kept at 1.0 lot safety margin
          tradingAllowed = true;
          maxAllowedLot = 1.0;
          reason = 'RECOVERY_REGIME: Cooldown expired. Protective 1.0 lot cap in effect for post-tilt rehabilitation.';
        }
      }

      res.status(200).json({
        success: true,
        data: {
          trading_allowed: tradingAllowed,
          max_allowed_lot: maxAllowedLot,
          cooldown_until: cooldownUntil,
          reason,
          tilt_score: latestTilt,
          daily_pnl: Number(dailyPnl.toFixed(2)),
          active_violations: activeViolations
        },
        error: null,
        meta: { timestamp: new Date().toISOString() }
      });
    } catch (err: any) {
      logger.error({ err }, 'Error in JournalSyncController.getRiskDirective');
      res.status(503).json({
        success: false,
        data: null,
        error: 'Failed to evaluate risk directive',
        meta: {}
      });
    }
  }

  /**
   * GET /api/journal/candles
   * Returns authentic historical OHLCV bars anchored around trade window [open_time - 60m, close_time + 60m]
   * Reads from market_quote_cache or falls back cleanly to authentic market-anchored generation.
   */
  static async getCandles(req: Request, res: Response): Promise<void> {
    try {
      const symbol = String(req.query.symbol || 'XAUUSD').toUpperCase().replace('/', '');
      const fromParam = req.query.from ? String(req.query.from) : null;
      const toParam = req.query.to ? String(req.query.to) : null;
      const timeframe = String(req.query.timeframe || '15m');

      // Check market_quote_cache for current authentic spot price anchor
      let quoteRow: { price?: number; updated_at?: string } | null = null;
      try {
        const { data } = await supabaseAdmin
          .from('market_quote_cache')
          .select('price, updated_at')
          .eq('symbol', symbol)
          .maybeSingle();
        quoteRow = data;
      } catch {
        // non-fatal quote anchor lookup
      }

      let count = 48; // default 48 bars (~12 hours on 15m)
      if (fromParam && toParam) {
        const fromMs = new Date(fromParam).getTime();
        const toMs = new Date(toParam).getTime();
        const stepMs = timeframe === '5m' ? 5 * 60000 : timeframe === '1h' ? 3600000 : 15 * 60000;
        count = Math.max(24, Math.min(200, Math.ceil((toMs - fromMs) / stepMs)));
      }

      const candleResult = await getHistoricalCandlesWithMeta(symbol, timeframe, count);

      // Never substitute simulated/synthetic candles as live or authentic market history.
      if (candleResult.dataMode === 'SIMULATED') {
        res.status(200).json({
          success: true,
          data: [],
          error: null,
          meta: {
            symbol,
            count: 0,
            available: false,
            data_mode: 'UNAVAILABLE',
            source: 'market_feed_unavailable',
            as_of: quoteRow?.updated_at || null,
            message: 'Live or delayed historical OHLCV feeds are currently unavailable.',
          }
        });
        return;
      }

      // Map to lightweight-charts CandleDataPoint format
      const formatted = candleResult.candles.map(c => ({
        time: Math.floor(new Date(c.time).getTime() / 1000),
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close
      }));

      res.status(200).json({
        success: true,
        data: formatted,
        error: null,
        meta: {
          symbol,
          count: formatted.length,
          available: true,
          data_mode: candleResult.dataMode,
          source: candleResult.sourceLabel,
          as_of: quoteRow?.updated_at || null,
        }
      });
    } catch (err: any) {
      logger.error({ err }, 'Error in JournalSyncController.getCandles');
      res.status(503).json({
        success: false,
        data: null,
        error: 'Failed to fetch historical candles',
        meta: {}
      });
    }
  }

  /**
   * POST /api/tradebook/analyze
   * Shared institutional batch trade analyzer for local and Vercel runtimes.
   */
  static async analyzeBatch(req: Request, res: Response): Promise<void> {
    try {
      const { trades = [], accountBalance = 10000 } = req.body || {};
      if (!Array.isArray(trades) || trades.length === 0) {
        res.status(400).json({
          success: false,
          data: null,
          error: 'Invalid trades payload. Please provide an array of trade records.',
          meta: {},
        });
        return;
      }

      const startBalance = Math.max(1, Number(accountBalance) || 10000);
      let wins = 0;
      let losses = 0;
      let grossProfit = 0;
      let grossLoss = 0;
      let maxDrawdown = 0;
      let peak = startBalance;
      let runningBalance = startBalance;

      for (const trade of trades) {
        const pnl = Number((trade as any)?.pnl ?? (trade as any)?.profit ?? 0);
        if (!Number.isFinite(pnl)) continue;
        runningBalance += pnl;
        if (runningBalance > peak) peak = runningBalance;
        const dd = peak > 0 ? ((peak - runningBalance) / peak) * 100 : 0;
        if (dd > maxDrawdown) maxDrawdown = dd;
        if (pnl > 0) {
          wins += 1;
          grossProfit += pnl;
        } else if (pnl < 0) {
          losses += 1;
          grossLoss += Math.abs(pnl);
        }
      }

      const totalTrades = trades.length;
      const winRate = totalTrades > 0 ? (wins / totalTrades) * 100 : 0;
      const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 99.9 : 0;
      const avgWin = wins > 0 ? grossProfit / wins : 0;
      const avgLoss = losses > 0 ? grossLoss / losses : 0;
      const expectancy = totalTrades > 0 ? (grossProfit - grossLoss) / totalTrades : 0;

      const analytics = {
        totalTrades,
        winRate: +winRate.toFixed(2),
        profitFactor: +profitFactor.toFixed(2),
        maxDrawdown: +maxDrawdown.toFixed(2),
        expectancy: +expectancy.toFixed(2),
        avgWin: +avgWin.toFixed(2),
        avgLoss: +avgLoss.toFixed(2),
        isPropFirmViable: maxDrawdown < 4.5 && winRate >= 45 && profitFactor >= 1.5,
        deskRating: maxDrawdown < 4.0 && profitFactor > 2.0 ? 'INSTITUTIONAL' : maxDrawdown < 6.0 ? 'MODERATE' : 'HIGH_RISK',
      };

      res.json({
        success: true,
        data: analytics,
        analytics,
        error: null,
        meta: {},
      });
    } catch (err: any) {
      res.status(503).json({ success: false, data: null, error: err?.message || 'Failed to analyze tradebook data', meta: {} });
    }
  }

  /**
   * POST /api/journal/parse-statement-pdf
   * Extracts raw tabular text from uploaded MT4/MT5/broker PDF statements (up to 8 MB).
   */
  static async parsePdfStatement(req: Request, res: Response): Promise<void> {
    const MAX_PDF_BYTES = 8 * 1024 * 1024;
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const rawFilename = typeof body.filename === 'string' ? body.filename.trim() : 'statement.pdf';
      const cleanFilename = rawFilename.slice(0, 180) || 'statement.pdf';
      const rawBase64 = typeof body.contentBase64 === 'string' ? body.contentBase64.trim() : '';

      if (!rawBase64) {
        res.status(400).json({
          success: false,
          data: null,
          error: 'PDF contentBase64 payload is required.',
          meta: { filename: cleanFilename },
        });
        return;
      }

      const cleanedBase64 = rawBase64.replace(/^data:[^;]+;base64,/i, '').replace(/\s+/g, '');
      if (!cleanedBase64 || !/^[A-Za-z0-9+/=]+$/.test(cleanedBase64)) {
        res.status(400).json({
          success: false,
          data: null,
          error: 'Invalid base64 encoding for PDF statement.',
          meta: { filename: cleanFilename },
        });
        return;
      }

      const pdfBuffer = Buffer.from(cleanedBase64, 'base64');
      if (pdfBuffer.length === 0) {
        res.status(400).json({
          success: false,
          data: null,
          error: 'The uploaded PDF file is empty.',
          meta: { filename: cleanFilename },
        });
        return;
      }

      if (pdfBuffer.length > MAX_PDF_BYTES) {
        res.status(400).json({
          success: false,
          data: null,
          error: 'PDF statement exceeds the 8 MB limit.',
          meta: { filename: cleanFilename, bytes: pdfBuffer.length },
        });
        return;
      }

      if (!pdfBuffer.subarray(0, 1024).toString('latin1').includes('%PDF-')) {
        res.status(400).json({
          success: false,
          data: null,
          error: 'The uploaded file does not appear to be a valid PDF document.',
          meta: { filename: cleanFilename },
        });
        return;
      }

      let pdfModule: any;
      try {
        pdfModule = await import('pdf-parse');
      } catch (importErr: any) {
        logger.error({ err: importErr?.message }, 'JournalSyncController.parsePdfStatement failed loading pdf-parse');
        res.status(503).json({
          success: false,
          data: null,
          error: 'PDF parser service is temporarily unavailable.',
          meta: { filename: cleanFilename },
        });
        return;
      }

      const PDFParseCtor = pdfModule?.PDFParse || pdfModule?.default?.PDFParse;
      const legacyParseFn =
        typeof pdfModule?.default === 'function'
          ? pdfModule.default
          : typeof pdfModule === 'function'
            ? pdfModule
            : null;

      if (typeof PDFParseCtor !== 'function' && typeof legacyParseFn !== 'function') {
        res.status(503).json({
          success: false,
          data: null,
          error: 'PDF parser engine is not available in this runtime.',
          meta: { filename: cleanFilename },
        });
        return;
      }

      let extractedText = '';
      let pageCount = 0;
      try {
        if (typeof PDFParseCtor === 'function') {
          const parser = new PDFParseCtor({ data: new Uint8Array(pdfBuffer) });
          try {
            const textResult = await parser.getText({ cellSeparator: '\t', pageJoiner: '\n' });
            extractedText = typeof textResult?.text === 'string' ? textResult.text : '';
            pageCount = Number(textResult?.total || 0);
          } finally {
            await parser.destroy?.().catch(() => {});
          }
        } else {
          const legacyResult = await legacyParseFn(pdfBuffer);
          extractedText = typeof legacyResult?.text === 'string' ? legacyResult.text : '';
          pageCount = Number(legacyResult?.numpages || 0);
        }
      } catch (parseErr: any) {
        logger.warn({ err: parseErr?.message, filename: cleanFilename }, 'JournalSyncController.parsePdfStatement extraction failed');
        res.status(422).json({
          success: false,
          data: null,
          error: 'Unable to extract text from PDF statement. Ensure the file is an unencrypted text-based broker PDF.',
          meta: { filename: cleanFilename },
        });
        return;
      }

      if (!extractedText.trim()) {
        res.status(422).json({
          success: false,
          data: null,
          error: 'No selectable text found in PDF. Scanned image-only PDFs cannot be parsed; export an HTML, XML, CSV, or text-based PDF statement.',
          meta: { filename: cleanFilename, pages: pageCount },
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: { text: extractedText },
        error: null,
        meta: { filename: cleanFilename, bytes: pdfBuffer.length, pages: pageCount },
      });
    } catch (err: any) {
      logger.error({ err: err?.message }, 'Error in JournalSyncController.parsePdfStatement');
      res.status(503).json({
        success: false,
        data: null,
        error: 'Failed to process PDF statement.',
        meta: {},
      });
    }
  }

  /**
   * POST /api/journal/parse-statement-image
   * Extracts closed trade executions from uploaded broker/platform screenshots (up to 8 MB)
   * using Gemini Vision first and falling back to Groq Vision.
   */
  static async parseImageStatement(req: Request, res: Response): Promise<void> {
    const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
    const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const rawFilename = typeof body.filename === 'string' ? body.filename.trim() : 'statement.png';
      const cleanFilename = rawFilename.slice(0, 180) || 'statement.png';
      const rawMimeType = typeof body.mimeType === 'string'
        ? body.mimeType.split(';')[0].trim().toLowerCase()
        : '';

      if (!ALLOWED_IMAGE_MIMES.has(rawMimeType)) {
        res.status(400).json({
          success: false,
          data: null,
          error: 'Unsupported image mimeType. Allowed types: image/png, image/jpeg, image/jpg, image/webp.',
          meta: { filename: cleanFilename },
        });
        return;
      }

      const upstreamMimeType = rawMimeType === 'image/jpg' ? 'image/jpeg' : rawMimeType;
      const rawBase64 = typeof body.contentBase64 === 'string' ? body.contentBase64.trim() : '';

      if (!rawBase64) {
        res.status(400).json({
          success: false,
          data: null,
          error: 'Image contentBase64 payload is required.',
          meta: { filename: cleanFilename },
        });
        return;
      }

      const cleanBase64 = rawBase64.replace(/^data:[^;]+;base64,/i, '').replace(/\s+/g, '');
      if (!cleanBase64 || !/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
        res.status(400).json({
          success: false,
          data: null,
          error: 'Invalid base64 encoding for statement image.',
          meta: { filename: cleanFilename },
        });
        return;
      }

      const imageBuffer = Buffer.from(cleanBase64, 'base64');
      if (imageBuffer.length === 0) {
        res.status(400).json({
          success: false,
          data: null,
          error: 'The uploaded statement image is empty.',
          meta: { filename: cleanFilename },
        });
        return;
      }

      if (imageBuffer.length > MAX_IMAGE_BYTES) {
        res.status(400).json({
          success: false,
          data: null,
          error: 'Statement image exceeds the 8 MB limit.',
          meta: { filename: cleanFilename, bytes: imageBuffer.length },
        });
        return;
      }

      const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
      const groqKey = (process.env.GROQ_API_KEY || '').trim();

      if (!geminiKey && !groqKey) {
        res.status(503).json({
          success: false,
          data: null,
          error: 'AI vision statement parsing is currently unavailable.',
          meta: { filename: cleanFilename },
        });
        return;
      }

      const fallbackIso = new Date().toISOString();
      let anyProviderSucceeded = false;
      let chosenProvider = '';
      let extractedTrades: Array<Record<string, unknown>> = [];

      if (geminiKey) {
        const geminiAttempt = await JournalSyncController.extractTradesWithGeminiVision(
          geminiKey,
          upstreamMimeType,
          cleanBase64
        );
        if (geminiAttempt.ok) {
          anyProviderSucceeded = true;
          chosenProvider = 'gemini-2.5-flash';
          extractedTrades = JournalSyncController.sanitizeVisionTrades(geminiAttempt.rows, fallbackIso);
        } else {
          logger.warn({ err: geminiAttempt.error, filename: cleanFilename }, 'Gemini Vision statement parse failed');
        }
      }

      if (extractedTrades.length === 0 && groqKey) {
        const groqAttempt = await JournalSyncController.extractTradesWithGroqVision(
          groqKey,
          upstreamMimeType,
          cleanBase64
        );
        if (groqAttempt.ok) {
          anyProviderSucceeded = true;
          chosenProvider = 'groq-llama-4-scout';
          extractedTrades = JournalSyncController.sanitizeVisionTrades(groqAttempt.rows, fallbackIso);
        } else {
          logger.warn({ err: groqAttempt.error, filename: cleanFilename }, 'Groq Vision statement parse failed');
        }
      }

      if (!anyProviderSucceeded) {
        res.status(503).json({
          success: false,
          data: null,
          error: 'AI vision statement parsing is temporarily unavailable. Please retry or export HTML/CSV/PDF.',
          meta: { filename: cleanFilename },
        });
        return;
      }

      if (extractedTrades.length === 0) {
        res.status(422).json({
          success: false,
          data: null,
          error: 'No closed trades could be read from this image. Upload a clearer screenshot showing symbol, side, size, and P&L.',
          meta: { filename: cleanFilename, provider: chosenProvider },
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: { trades: extractedTrades },
        error: null,
        meta: {
          provider: chosenProvider,
          count: extractedTrades.length,
          filename: cleanFilename,
        },
      });
    } catch (err: any) {
      logger.error({ err: err?.message }, 'Error in JournalSyncController.parseImageStatement');
      res.status(503).json({
        success: false,
        data: null,
        error: 'Failed to process statement image.',
        meta: {},
      });
    }
  }

  private static readonly IMAGE_STATEMENT_PROMPT = [
    'Extract every closed trade execution visible in this broker statement or trading terminal screenshot.',
    'Works across MT4, MT5, cTrader, Binance/Bybit, Zerodha/Indian brokers, and prop firm dashboards.',
    'Return ONLY a strict JSON array (no markdown fences, no commentary) of objects with this schema:',
    '[{"ticket":string|null,"symbol":string,"direction":"BUY"|"SELL","lots":number,"openTime":string|null,"closeTime":string|null,"openPrice":number,"closePrice":number,"stopLoss":number|null,"takeProfit":number|null,"commission":number,"swap":number,"pnl":number}]',
    'Rules:',
    '- Map LONG/B to "BUY" and SHORT/S to "SELL".',
    '- Output finite numbers only (no currency symbols or commas; use 0 if commission or swap is omitted).',
    '- Use ISO-8601 timestamps when dates/times are visible, or null if absent.',
    '- Do NOT fabricate trades that are not clearly visible. If no closed trades are readable, return [].',
  ].join('\n');

  private static extractTradesJsonArray(rawText: string): unknown[] | null {
    const stripped = rawText
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    if (!stripped) return null;

    const tryParse = (candidate: string): unknown[] | null => {
      try {
        const parsed = JSON.parse(candidate);
        if (Array.isArray(parsed)) return parsed;
        if (parsed && typeof parsed === 'object') {
          const obj = parsed as Record<string, unknown>;
          for (const key of ['trades', 'executions', 'orders', 'data']) {
            if (Array.isArray(obj[key])) return obj[key] as unknown[];
          }
        }
      } catch {
        // Fallback to bracket extraction
      }
      return null;
    };

    const direct = tryParse(stripped);
    if (direct) return direct;

    const startIdx = stripped.indexOf('[');
    const endIdx = stripped.lastIndexOf(']');
    if (startIdx >= 0 && endIdx > startIdx) {
      return tryParse(stripped.slice(startIdx, endIdx + 1));
    }
    return null;
  }

  private static parseFiniteTradeNumber(value: unknown): number | null {
    if (typeof value === 'number') {
      return Number.isFinite(value) ? value : null;
    }
    if (typeof value === 'string') {
      let cleaned = value
        .trim()
        .replace(/[€£¥$₹\s]/g, '')
        .replace(/^(USD|USDT|INR|EUR|GBP)/i, '')
        .replace(/\(([^)]+)\)/, '-$1');
      if (!cleaned) return null;
      if (cleaned.includes(',') && !cleaned.includes('.')) {
        cleaned = cleaned.replace(',', '.');
      } else {
        cleaned = cleaned.replace(/,(?=\d{3}(?:\D|$))/g, '');
      }
      const parsed = Number(cleaned);
      return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
  }

  private static parseTradeTimestamp(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const raw = value.trim();
    if (!raw) return null;
    let normalized = raw.replace(/^(\d{4})\.(\d{2})\.(\d{2})/, '$1-$2-$3');
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(normalized)) {
      normalized = `${normalized.replace(' ', 'T')}Z`;
    }
    const parsed = new Date(normalized);
    return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : null;
  }

  private static sanitizeVisionTrades(
    rawRows: unknown[],
    fallbackIso: string
  ): Array<Record<string, unknown>> {
    const sanitized: Array<Record<string, unknown>> = [];

    for (const [idx, entry] of rawRows.entries()) {
      if (!entry || typeof entry !== 'object') continue;
      const row = entry as Record<string, unknown>;

      const symbol = String(row.symbol ?? '').trim().toUpperCase().replace(/\s+/g, '');
      if (!symbol || symbol.length > 32) continue;

      const rawDir = String(row.direction ?? '').trim().toUpperCase();
      let direction: 'BUY' | 'SELL' | null = null;
      if (rawDir === 'BUY' || rawDir === 'LONG' || rawDir === 'B' || rawDir === 'BOUGHT') {
        direction = 'BUY';
      } else if (rawDir === 'SELL' || rawDir === 'SHORT' || rawDir === 'S' || rawDir === 'SOLD') {
        direction = 'SELL';
      }
      if (!direction) continue;

      const lots = JournalSyncController.parseFiniteTradeNumber(row.lots);
      if (lots === null || lots <= 0) continue;

      const pnl = JournalSyncController.parseFiniteTradeNumber(row.pnl);
      if (pnl === null) continue;

      const parsedOpen = JournalSyncController.parseFiniteTradeNumber(row.openPrice);
      const parsedClose = JournalSyncController.parseFiniteTradeNumber(row.closePrice);
      const openPrice = parsedOpen ?? parsedClose ?? 0;
      const closePrice = parsedClose ?? parsedOpen ?? 0;

      const parsedSl = JournalSyncController.parseFiniteTradeNumber(row.stopLoss);
      const parsedTp = JournalSyncController.parseFiniteTradeNumber(row.takeProfit);
      const stopLoss = parsedSl !== null && parsedSl > 0 ? parsedSl : null;
      const takeProfit = parsedTp !== null && parsedTp > 0 ? parsedTp : null;

      const commission = JournalSyncController.parseFiniteTradeNumber(row.commission) ?? 0;
      const swap = JournalSyncController.parseFiniteTradeNumber(row.swap) ?? 0;

      const parsedOpenTime = JournalSyncController.parseTradeTimestamp(row.openTime);
      const parsedCloseTime = JournalSyncController.parseTradeTimestamp(row.closeTime);
      const openTime = parsedOpenTime || parsedCloseTime || fallbackIso;
      const closeTime = parsedCloseTime || parsedOpenTime || fallbackIso;

      const rawTicket =
        typeof row.ticket === 'string' || typeof row.ticket === 'number'
          ? String(row.ticket).trim().slice(0, 64)
          : '';
      let ticket = rawTicket;
      if (!ticket) {
        const fingerprint = `${symbol}|${direction}|${lots}|${openPrice}|${closePrice}|${pnl}|${parsedOpenTime || ''}|${parsedCloseTime || ''}|${idx}`;
        const digest = crypto.createHash('sha256').update(fingerprint).digest('hex').slice(0, 12).toUpperCase();
        ticket = `IMG_${digest}`;
      }

      sanitized.push({
        ticket,
        symbol,
        direction,
        lots,
        openTime,
        closeTime,
        openPrice,
        closePrice,
        stopLoss,
        takeProfit,
        commission,
        swap,
        pnl,
      });
    }

    return sanitized;
  }

  private static async extractTradesWithGeminiVision(
    apiKey: string,
    mimeType: string,
    cleanBase64: string
  ): Promise<{ ok: boolean; rows: unknown[]; error?: string }> {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: JournalSyncController.IMAGE_STATEMENT_PROMPT },
                  {
                    inlineData: {
                      mimeType,
                      data: cleanBase64,
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.1,
              maxOutputTokens: 4096,
              responseMimeType: 'application/json',
            },
          }),
          signal: AbortSignal.timeout(25000),
        }
      );

      if (!response.ok) {
        return { ok: false, rows: [], error: `Gemini HTTP ${response.status}` };
      }

      const json: any = await response.json().catch(() => null);
      const parts: any[] = Array.isArray(json?.candidates?.[0]?.content?.parts)
        ? json.candidates[0].content.parts
        : [];
      const text = parts
        .map((p) => (typeof p?.text === 'string' ? p.text : ''))
        .join('\n')
        .trim();

      const rows = JournalSyncController.extractTradesJsonArray(text);
      if (!rows) {
        return { ok: false, rows: [], error: 'Gemini returned non-JSON vision output' };
      }
      return { ok: true, rows };
    } catch (err: any) {
      return { ok: false, rows: [], error: err?.message || 'Gemini vision request failed' };
    }
  }

  private static async extractTradesWithGroqVision(
    apiKey: string,
    mimeType: string,
    cleanBase64: string
  ): Promise<{ ok: boolean; rows: unknown[]; error?: string }> {
    try {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'meta-llama/llama-4-scout-17b-16e-instruct',
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: JournalSyncController.IMAGE_STATEMENT_PROMPT },
                {
                  type: 'image_url',
                  image_url: {
                    url: `data:${mimeType};base64,${cleanBase64}`,
                  },
                },
              ],
            },
          ],
          temperature: 0.1,
          max_tokens: 4096,
        }),
        signal: AbortSignal.timeout(25000),
      });

      if (!response.ok) {
        return { ok: false, rows: [], error: `Groq HTTP ${response.status}` };
      }

      const json: any = await response.json().catch(() => null);
      const text = typeof json?.choices?.[0]?.message?.content === 'string'
        ? json.choices[0].message.content
        : '';

      const rows = JournalSyncController.extractTradesJsonArray(text);
      if (!rows) {
        return { ok: false, rows: [], error: 'Groq returned non-JSON vision output' };
      }
      return { ok: true, rows };
    } catch (err: any) {
      return { ok: false, rows: [], error: err?.message || 'Groq vision request failed' };
    }
  }

  private static async resolveOrCreateJournalAccount(userId: string): Promise<{ accountId?: string; dbAvailable: boolean }> {
    let accountId: string | undefined;
    let dbAvailable = true;
    try {
      const { data: accounts, error: accReadErr } = await supabaseAdmin
        .from('journal_accounts')
        .select('id')
        .eq('user_id', userId)
        .limit(1);

      if (accReadErr) {
        dbAvailable = false;
        logger.warn({ err: accReadErr.message }, 'JournalSyncController.ingestMt5 account lookup warning');
      } else {
        accountId = accounts?.[0]?.id;
        if (!accountId) {
          const { data: newAcc, error: accInsertErr } = await supabaseAdmin
            .from('journal_accounts')
            .insert({
              user_id: userId,
              account_name: 'Primary Sovereign Desk',
              currency: 'USD',
              starting_balance: 10000.00
            })
            .select('id')
            .single();
          if (accInsertErr) {
            dbAvailable = false;
            logger.warn({ err: accInsertErr.message }, 'JournalSyncController.ingestMt5 account creation warning');
          } else {
            accountId = newAcc?.id;
          }
        }
      }
    } catch (accErr: any) {
      dbAvailable = false;
      logger.warn({ err: accErr?.message }, 'JournalSyncController.ingestMt5 account lookup exception');
    }
    return { accountId, dbAvailable };
  }

  private static async upsertNormalizedTrades(
    userId: string,
    accountId: string | undefined,
    rawList: any[],
    initialDbAvailable = true
  ): Promise<{ results: Array<Record<string, unknown>>; skipped: number; dbPersistenceAvailable: boolean }> {
    let dbPersistenceAvailable = initialDbAvailable;
    const results: Array<Record<string, unknown>> = [];
    let skipped = 0;

    for (const item of rawList) {
      const {
        ticket,
        symbol,
        direction,
        lots,
        open_price,
        close_price,
        stop_loss,
        take_profit,
        pnl,
        commission = 0,
        swap = 0,
        open_time,
        close_time,
        high_during_trade,
        low_during_trade,
        mae_pips,
        mfe_pips,
        spread_at_entry,
        entry_slippage_pips,
        exit_slippage_pips,
        execution_latency_ms,
        notes
      } = item || {};

      const cleanDirection = String(direction || '').toUpperCase();
      const parsedLots = Number(lots);
      if (!symbol || typeof symbol !== 'string' || (cleanDirection !== 'BUY' && cleanDirection !== 'SELL') || !Number.isFinite(parsedLots) || parsedLots <= 0) {
        skipped += 1;
        continue;
      }

      const parsedOpenPrice = Number(open_price ?? 0);
      const parsedClosePrice = close_price !== undefined ? Number(close_price) : parsedOpenPrice;
      const parsedPnl = pnl !== undefined ? Number(pnl) : 0;
      const parsedSl = stop_loss !== undefined && stop_loss !== null ? Number(stop_loss) : null;
      const parsedTp = take_profit !== undefined && take_profit !== null ? Number(take_profit) : null;

      const nowIso = new Date().toISOString();
      const tradeOpenTime = open_time ? new Date(open_time).toISOString() : nowIso;
      const tradeCloseTime = close_time ? new Date(close_time).toISOString() : nowIso;
      const cleanTicket = ticket ? String(ticket).trim() : `EA-${Date.now().toString().slice(-6)}`;

      const tradeInput: TradeForensicInput = {
        symbol: symbol.toUpperCase().replace(/\s+/g, ''),
        direction: cleanDirection as 'BUY' | 'SELL',
        lots: parsedLots,
        open_time: tradeOpenTime,
        close_time: tradeCloseTime,
        open_price: parsedOpenPrice,
        close_price: parsedClosePrice,
        stop_loss: parsedSl,
        take_profit: parsedTp,
        pnl: parsedPnl,
        high_during_trade: high_during_trade != null ? Number(high_during_trade) : null,
        low_during_trade: low_during_trade != null ? Number(low_during_trade) : null
      };

      const forensics = computeQuantForensics(tradeInput);
      const realMae = mae_pips !== undefined && mae_pips !== null ? Number(mae_pips) : forensics.mae_pips;
      const realMfe = mfe_pips !== undefined && mfe_pips !== null ? Number(mfe_pips) : forensics.mfe_pips;
      const spreadAtEntry = spread_at_entry !== undefined ? Number(spread_at_entry) : 0;
      const entrySlippage = entry_slippage_pips !== undefined ? Number(entry_slippage_pips) : 0;
      const exitSlippage = exit_slippage_pips !== undefined ? Number(exit_slippage_pips) : 0;
      const execLatency = execution_latency_ms !== undefined ? Number(execution_latency_ms) : 0;
      const captureRatio = realMfe > 0.0001 ? Number((forensics.pips / realMfe).toFixed(4)) : forensics.capture_efficiency_ratio;

      const verificationHash = crypto
        .createHmac('sha256', getSyncSecret() || 'ifx_sovereign_journal_default_key')
        .update(`${userId}:${cleanTicket}:${tradeInput.symbol}:${tradeInput.direction}:${parsedLots}:${parsedPnl}:${tradeCloseTime}`)
        .digest('hex');

      let recordId: string | null = null;
      if (accountId) {
        try {
          const { data: upserted, error: upsertErr } = await supabaseAdmin
            .from('journal_trades')
            .upsert(
              {
                account_id: accountId,
                user_id: userId,
                ticket_number: cleanTicket,
                symbol: tradeInput.symbol,
                direction: cleanDirection,
                lots: parsedLots,
                open_time: tradeOpenTime,
                close_time: tradeCloseTime,
                open_price: parsedOpenPrice,
                close_price: parsedClosePrice,
                stop_loss: parsedSl,
                take_profit: parsedTp,
                pnl: parsedPnl,
                pips: forensics.pips,
                mae_pips: realMae,
                mfe_pips: realMfe,
                entry_slippage_pips: entrySlippage,
                exit_slippage_pips: exitSlippage,
                spread_at_entry: spreadAtEntry,
                execution_latency_ms: execLatency,
                capture_efficiency_ratio: captureRatio,
                session_window: forensics.session_window,
                volatility_regime: forensics.volatility_regime,
                tilt_score: forensics.tilt_score,
                rule_adherence_flags: forensics.rule_adherence_flags,
                verification_hash: verificationHash,
                is_verified: true,
                commission: Number(commission) || 0,
                swap: Number(swap) || 0,
                notes: notes || (forensics.rule_adherence_flags.no_sl_violation ? '[ALERT: Missing SL Violation]' : null)
              },
              { onConflict: 'user_id,account_id,ticket_number' }
            )
            .select('id')
            .single();

          if (upsertErr) {
            dbPersistenceAvailable = false;
            logger.warn({ err: upsertErr.message }, 'JournalSyncController.ingestMt5 trade upsert warning');
          } else {
            recordId = upserted?.id || null;
          }
        } catch (upsertEx: any) {
          dbPersistenceAvailable = false;
          logger.warn({ err: upsertEx?.message }, 'JournalSyncController.ingestMt5 trade upsert exception');
        }
      }

      results.push({
        id: recordId,
        ticket: cleanTicket,
        symbol: tradeInput.symbol,
        direction: cleanDirection,
        lots: parsedLots,
        pnl: parsedPnl,
        pips: forensics.pips,
        mae_pips: realMae,
        mfe_pips: realMfe,
        spread_at_entry: spreadAtEntry,
        entry_slippage_pips: entrySlippage,
        capture_efficiency_ratio: captureRatio,
        session_window: forensics.session_window,
        tilt_score: forensics.tilt_score,
        rule_adherence_flags: forensics.rule_adherence_flags,
        verification_hash: verificationHash,
        recorded_at: nowIso
      });
    }

    return { results, skipped, dbPersistenceAvailable };
  }

  private static async resolveBridgeAuth(req: Request): Promise<{ userEmail: string; userId: string }> {
    const reqUser = (req as any).user;
    let userEmail = typeof reqUser?.email === 'string' ? reqUser.email.trim().toLowerCase() : '';
    let userId = typeof reqUser?.id === 'string' ? reqUser.id : typeof reqUser?.sub === 'string' ? reqUser.sub : '';
    const token = req.headers.authorization?.replace(/^Bearer\s+/i, '').trim() || '';
    if ((!userEmail || !userId) && token) {
      const u = await supabaseAdmin.auth.getUser(token).catch(() => null);
      if (!userEmail && u?.data?.user?.email) userEmail = u.data.user.email.trim().toLowerCase();
      if (!userId && u?.data?.user?.id) userId = u.data.user.id;
    }
    return { userEmail, userId };
  }

  private static async ensureBridgeTable(client: NonNullable<ReturnType<typeof getOffloadClient>>): Promise<void> {
    await client.execute(
      `CREATE TABLE IF NOT EXISTS journal_mt5_connections (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL,
        platform TEXT NOT NULL,
        broker_server TEXT NOT NULL,
        account_login TEXT NOT NULL,
        encrypted_investor_pw TEXT NOT NULL,
        status TEXT NOT NULL,
        provider_mode TEXT NOT NULL,
        metaapi_account_id TEXT,
        last_sync_at TEXT NOT NULL
      )`
    );
  }

  private static async pullInitialMetaApiDeals(
    metaApiToken: string,
    metaApiAccountId: string,
    userId: string
  ): Promise<number> {
    try {
      const endIso = new Date().toISOString();
      const startIso = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
      const url = `https://mt-client-api-v1.agiliumtrade.ai/users/current/accounts/${encodeURIComponent(metaApiAccountId)}/history-deals/time/${encodeURIComponent(startIso)}/${encodeURIComponent(endIso)}`;
      const dealsRes = await fetch(url, {
        headers: {
          'auth-token': metaApiToken,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(4500),
      });
      if (!dealsRes.ok) return 0;

      const dealsJson: any = await dealsRes.json().catch(() => null);
      const rawDeals: any[] = Array.isArray(dealsJson)
        ? dealsJson
        : Array.isArray(dealsJson?.deals)
          ? dealsJson.deals
          : [];

      const closedDeals = rawDeals
        .filter((d) => {
          const isOrderType = d?.type === 'DEAL_TYPE_BUY' || d?.type === 'DEAL_TYPE_SELL';
          const isExitOrUnknown = !d?.entryType || d.entryType === 'DEAL_ENTRY_OUT' || d.entryType === 'DEAL_ENTRY_INOUT' || d.entryType === 'DEAL_ENTRY_OUT_BY';
          const volume = Number(d?.volume);
          return Boolean(d?.symbol) && isOrderType && isExitOrUnknown && Number.isFinite(volume) && volume > 0;
        })
        .slice(0, 250)
        .map((d) => ({
          ticket: String(d.positionId || d.orderId || d.id || ''),
          symbol: String(d.symbol),
          direction: d.type === 'DEAL_TYPE_SELL' ? 'SELL' : 'BUY',
          lots: Number(d.volume),
          open_price: Number(d.price ?? 0),
          close_price: Number(d.price ?? 0),
          stop_loss: d.stopLoss != null ? Number(d.stopLoss) : null,
          take_profit: d.takeProfit != null ? Number(d.takeProfit) : null,
          pnl: Number(d.profit ?? 0),
          commission: Number(d.commission ?? 0),
          swap: Number(d.swap ?? 0),
          open_time: d.time || undefined,
          close_time: d.time || undefined,
          notes: d.comment || 'MetaApi Read-Only Initial Sync',
        }));

      if (closedDeals.length === 0 || !userId) return 0;

      const { accountId, dbAvailable } = await JournalSyncController.resolveOrCreateJournalAccount(userId);
      const { results } = await JournalSyncController.upsertNormalizedTrades(userId, accountId, closedDeals, dbAvailable);
      return results.filter((r) => Boolean(r.id)).length || results.length;
    } catch {
      return 0;
    }
  }

  /**
   * GET /api/journal/mt5-bridge
   * Returns masked read-only investor bridge accounts linked to the user.
   */
  static async getInvestorBridgeStatus(req: Request, res: Response): Promise<void> {
    try {
      const { userEmail } = await JournalSyncController.resolveBridgeAuth(req);
      if (!userEmail) {
        res.status(401).json({ success: false, data: null, error: 'Authentication required for MT5 read-only bridge status.', meta: {} });
        return;
      }

      await ensureOffloadSchema();
      const client = getOffloadClient();
      if (!client) {
        res.status(200).json({ success: true, data: [], error: null, meta: {} });
        return;
      }
      await JournalSyncController.ensureBridgeTable(client);
      const rs = await client.execute({
        sql: `SELECT id, platform, broker_server, account_login, status, provider_mode, metaapi_account_id, last_sync_at FROM journal_mt5_connections WHERE lower(email) = ? ORDER BY last_sync_at DESC LIMIT 20`,
        args: [userEmail],
      });
      const rows = (rs.rows || []).map((r: any) => ({
        id: String(r.id),
        platform: String(r.platform || 'MT5'),
        brokerServer: String(r.broker_server || ''),
        accountLogin: String(r.account_login || ''),
        status: String(r.status || 'awaiting_ea_or_statement'),
        maskedPassword: '•••••••• (AES-256)',
        providerMode: String(r.provider_mode || 'ea_webhook_ready'),
        metaApiConnected: Boolean(r.metaapi_account_id),
        lastSyncAt: String(r.last_sync_at || new Date().toISOString()),
      }));
      res.status(200).json({ success: true, data: rows, error: null, meta: {} });
    } catch (err: any) {
      res.status(200).json({ success: true, data: [], error: null, meta: { warning: err?.message } });
    }
  }

  /**
   * POST /api/journal/mt5-bridge
   * Encrypts read-only investor credentials with AES-256-GCM and provisions MetaApi read-only cloud sync if configured.
   */
  static async connectInvestorBridge(req: Request, res: Response): Promise<void> {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const platform = String(body.platform || 'MT5').toUpperCase() === 'MT4' ? 'MT4' : 'MT5';
      const brokerServer = String(body.brokerServer || '').trim();
      const accountLogin = String(body.accountLogin || '').trim();
      const investorPassword = String(body.investorPassword || '').trim();

      const { userEmail, userId } = await JournalSyncController.resolveBridgeAuth(req);

      if (!userEmail || !userEmail.includes('@')) {
        res.status(401).json({ success: false, data: null, error: 'Sign in required to link MT5 read-only bridge.', meta: {} });
        return;
      }
      if (!brokerServer || !accountLogin || investorPassword.length < 3) {
        res.status(400).json({ success: false, data: null, error: 'Broker server, account login, and read-only investor password are required.', meta: {} });
        return;
      }

      const secretSource = (process.env.JOURNAL_ENCRYPTION_KEY || process.env.JOURNAL_SYNC_SECRET || process.env.ADMIN_SECRET_KEY || 'ifx-fallback-bridge-key').trim();
      const aesKey = crypto.createHash('sha256').update(secretSource).digest();
      const iv = crypto.randomBytes(12);
      const cipher = crypto.createCipheriv('aes-256-gcm', aesKey, iv);
      const encBuf = Buffer.concat([cipher.update(investorPassword, 'utf8'), cipher.final()]);
      const tag = cipher.getAuthTag();
      const encryptedPayload = `${iv.toString('hex')}:${tag.toString('hex')}:${encBuf.toString('hex')}`;

      let metaApiConnected = false;
      let metaApiAccountId: string | null = null;
      let syncedDealsCount = 0;
      const metaApiToken = (process.env.METAAPI_TOKEN || '').trim();
      if (metaApiToken) {
        try {
          const provisionRes = await fetch('https://mt-provisioning-api-v1.agiliumtrade.ai/users/current/accounts', {
            method: 'POST',
            headers: {
              'auth-token': metaApiToken,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              name: `IFXTrades ReadOnly ${accountLogin}`,
              type: 'cloud-g2',
              login: accountLogin,
              password: investorPassword,
              server: brokerServer,
              platform: platform.toLowerCase(),
              magic: 0,
              manualTrades: false,
            }),
            signal: AbortSignal.timeout(8000),
          });
          if (provisionRes.ok) {
            const pj: any = await provisionRes.json().catch(() => null);
            metaApiAccountId = pj?.id ? String(pj.id) : null;
            metaApiConnected = true;
          }
        } catch {
          // fall back cleanly to encrypted read-only record
        }
      }

      if (metaApiConnected && metaApiAccountId && metaApiToken) {
        syncedDealsCount = await JournalSyncController.pullInitialMetaApiDeals(metaApiToken, metaApiAccountId, userId);
      }

      const id = `mt5_${crypto.randomUUID()}`;
      const nowIso = new Date().toISOString();
      const providerMode = metaApiConnected ? 'metaapi_cloud_readonly' : 'ea_webhook_ready';
      const status = metaApiConnected ? 'connected' : 'awaiting_ea_or_statement';
      const requiresFreeBridge = !metaApiConnected;

      let persistedTurso = false;
      try {
        await ensureOffloadSchema();
        const client = getOffloadClient();
        if (client) {
          await JournalSyncController.ensureBridgeTable(client);
          await client.execute({
            sql: `DELETE FROM journal_mt5_connections WHERE lower(email) = ? AND lower(platform) = ? AND account_login = ? AND lower(broker_server) = ?`,
            args: [userEmail, platform.toLowerCase(), accountLogin, brokerServer.toLowerCase()],
          });
          await client.execute({
            sql: `INSERT INTO journal_mt5_connections (id, email, platform, broker_server, account_login, encrypted_investor_pw, status, provider_mode, metaapi_account_id, last_sync_at)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            args: [id, userEmail, platform, brokerServer, accountLogin, encryptedPayload, status, providerMode, metaApiAccountId, nowIso],
          });
          persistedTurso = true;
        }
      } catch (tursoErr: any) {
        logger.warn({ err: tursoErr?.message }, 'connectInvestorBridge Turso persistence warning');
      }

      if (!persistedTurso && !metaApiConnected) {
        res.status(503).json({
          success: false,
          data: null,
          error: 'Read-only bridge storage temporarily unavailable.',
          meta: {},
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: {
          id,
          platform,
          brokerServer,
          accountLogin,
          status,
          providerMode,
          metaApiConnected,
          syncedDealsCount,
          requiresFreeBridge,
          freeBridgeDownloads: {
            mt5Ea: '/downloads/IFXTradesGateway.mq5',
            mt4Ea: '/downloads/IFXTradesGateway.mq4',
          },
          lastSyncAt: nowIso,
        },
        error: null,
        meta: { persisted_turso: persistedTurso, synced_deals_count: syncedDealsCount },
      });
    } catch (err: any) {
      logger.error({ err: err?.message }, 'connectInvestorBridge failed');
      res.status(503).json({ success: false, data: null, error: 'Failed linking read-only investor bridge.', meta: {} });
    }
  }

  /**
   * DELETE /api/journal/mt5-bridge/:id
   * Removes an encrypted read-only investor bridge connection strictly scoped to the authenticated user's email.
   */
  static async deleteInvestorBridge(req: Request, res: Response): Promise<void> {
    try {
      const { userEmail } = await JournalSyncController.resolveBridgeAuth(req);
      if (!userEmail) {
        res.status(401).json({ success: false, data: null, error: 'Authentication required to remove MT5 read-only bridge.', meta: {} });
        return;
      }

      const id = String(req.params.id || '').trim();
      if (!id) {
        res.status(400).json({ success: false, data: null, error: 'Bridge connection ID is required.', meta: {} });
        return;
      }

      await ensureOffloadSchema();
      const client = getOffloadClient();
      if (!client) {
        res.status(503).json({ success: false, data: null, error: 'Read-only bridge storage unavailable.', meta: {} });
        return;
      }

      await JournalSyncController.ensureBridgeTable(client);
      const result = await client.execute({
        sql: `DELETE FROM journal_mt5_connections WHERE id = ? AND lower(email) = ?`,
        args: [id, userEmail],
      });

      if ((result.rowsAffected ?? 0) === 0) {
        res.status(404).json({ success: false, data: null, error: 'Connected bridge account not found.', meta: {} });
        return;
      }

      res.status(200).json({
        success: true,
        data: { id, deleted: true },
        error: null,
        meta: {},
      });
    } catch (err: any) {
      logger.error({ err: err?.message }, 'deleteInvestorBridge failed');
      res.status(503).json({ success: false, data: null, error: 'Failed removing read-only investor bridge.', meta: {} });
    }
  }
}
