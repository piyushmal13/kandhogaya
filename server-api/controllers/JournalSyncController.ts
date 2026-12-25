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

export const BRIDGE_ENCRYPTION_UNCONFIGURED_ERROR =
  'MT4/MT5 investor bridge encryption key is not configured on the server.';

export function getBridgeEncryptionSecret(): string {
  return (
    process.env.JOURNAL_ENCRYPTION_KEY ||
    process.env.JOURNAL_SYNC_SECRET ||
    process.env.ADMIN_SECRET_KEY ||
    process.env.JWT_SECRET ||
    ''
  ).trim();
}

export function encryptInvestorPassword(investorPassword: string): string {
  const secretSource = getBridgeEncryptionSecret();
  if (!secretSource) {
    throw new Error(BRIDGE_ENCRYPTION_UNCONFIGURED_ERROR);
  }
  const aesKey = crypto.createHash('sha256').update(secretSource).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', aesKey, iv);
  const encBuf = Buffer.concat([cipher.update(investorPassword, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encBuf.toString('hex')}`;
}

export function decryptInvestorPassword(encryptedPayload: string): string | null {
  const secretSource = getBridgeEncryptionSecret();
  if (!secretSource || !encryptedPayload) return null;
  const parts = encryptedPayload.split(':');
  if (parts.length !== 3) return null;
  try {
    const [ivHex, tagHex, encHex] = parts;
    const aesKey = crypto.createHash('sha256').update(secretSource).digest();
    const decipher = crypto.createDecipheriv('aes-256-gcm', aesKey, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decBuf = Buffer.concat([decipher.update(Buffer.from(encHex, 'hex')), decipher.final()]);
    return decBuf.toString('utf8');
  } catch {
    return null;
  }
}

export interface MetaApiAccountInfo {
  balance?: number;
  currency?: string;
}

export interface PairedMetaApiTrade {
  ticket: string;
  symbol: string;
  direction: 'BUY' | 'SELL';
  lots: number;
  open_price: number;
  close_price: number;
  stop_loss: number | null;
  take_profit: number | null;
  pnl: number;
  profit: number;
  commission: number;
  swap: number;
  open_time: string;
  close_time: string;
  notes: string;
  account_currency?: string;
}

const normalizeMetaApiDealTime = (rawTime: unknown): { iso: string; ms: number } | null => {
  if (typeof rawTime === 'number' && Number.isFinite(rawTime) && rawTime > 0) {
    const ms = rawTime < 1e12 ? rawTime * 1000 : rawTime;
    const dt = new Date(ms);
    if (Number.isFinite(dt.getTime())) {
      return { iso: dt.toISOString(), ms: dt.getTime() };
    }
    return null;
  }
  if (typeof rawTime === 'string' && rawTime.trim()) {
    const dt = new Date(rawTime.trim());
    if (Number.isFinite(dt.getTime())) {
      return { iso: dt.toISOString(), ms: dt.getTime() };
    }
  }
  return null;
};

const resolveDealSide = (rawType: unknown): 'BUY' | 'SELL' | null => {
  if (rawType === 0 || rawType === 'DEAL_TYPE_BUY') return 'BUY';
  if (rawType === 1 || rawType === 'DEAL_TYPE_SELL') return 'SELL';
  return null;
};

const resolveDealEntryKind = (rawEntry: unknown): 'IN' | 'OUT' | 'INOUT' | 'OUT_BY' | 'UNKNOWN' => {
  if (rawEntry === 0 || rawEntry === 'DEAL_ENTRY_IN') return 'IN';
  if (rawEntry === 1 || rawEntry === 'DEAL_ENTRY_OUT') return 'OUT';
  if (rawEntry === 2 || rawEntry === 'DEAL_ENTRY_INOUT') return 'INOUT';
  if (rawEntry === 3 || rawEntry === 'DEAL_ENTRY_OUT_BY') return 'OUT_BY';
  return 'UNKNOWN';
};

/**
 * Pairs MetaApi (or MT5 terminal) historical deals sharing a positionId into
 * consolidated closed trades with true opening/closing prices, timestamps,
 * resolved trade direction, and summed commission/swap/profit.
 */
export function pairMetaApiDealsToTrades(
  deals: any[],
  accountInfo?: MetaApiAccountInfo
): PairedMetaApiTrade[] {
  if (!Array.isArray(deals) || deals.length === 0) return [];

  const accountCurrency =
    typeof accountInfo?.currency === 'string' && /^[A-Z]{3}$/.test(accountInfo.currency.trim().toUpperCase())
      ? accountInfo.currency.trim().toUpperCase()
      : undefined;

  interface NormalizedDeal {
    raw: any;
    posKey: string;
    symbol: string;
    side: 'BUY' | 'SELL';
    entryKind: 'IN' | 'OUT' | 'INOUT' | 'OUT_BY' | 'UNKNOWN';
    volume: number;
    price: number;
    profit: number;
    commission: number;
    swap: number;
    stopLoss: number | null;
    takeProfit: number | null;
    isoTime: string;
    timeMs: number;
    comment: string;
  }

  const byPosition = new Map<string, NormalizedDeal[]>();

  for (const d of deals) {
    if (!d || typeof d !== 'object') continue;
    const side = resolveDealSide(d.type);
    if (!side) continue;

    const rawSymbol = typeof d.symbol === 'string' ? d.symbol.trim().toUpperCase().replace(/\s+/g, '') : '';
    if (!rawSymbol) continue;

    const volume = Number(d.volume);
    if (!Number.isFinite(volume) || volume <= 0) continue;

    const posKey = String(d.positionId ?? d.position_id ?? d.orderId ?? d.order ?? d.id ?? d.ticket ?? '').trim();
    if (!posKey) continue;

    const entryKind = resolveDealEntryKind(d.entryType ?? d.entry);
    const parsedTime = normalizeMetaApiDealTime(d.time ?? d.brokerTime);
    const price = Number(d.price ?? 0);
    const slRaw = d.stopLoss ?? d.sl;
    const tpRaw = d.takeProfit ?? d.tp;
    const sl = slRaw != null && Number.isFinite(Number(slRaw)) && Number(slRaw) > 0 ? Number(slRaw) : null;
    const tp = tpRaw != null && Number.isFinite(Number(tpRaw)) && Number(tpRaw) > 0 ? Number(tpRaw) : null;

    const entry: NormalizedDeal = {
      raw: d,
      posKey,
      symbol: rawSymbol,
      side,
      entryKind,
      volume,
      price: Number.isFinite(price) ? price : 0,
      profit: Number.isFinite(Number(d.profit)) ? Number(d.profit) : 0,
      commission: Number.isFinite(Number(d.commission)) ? Number(d.commission) : 0,
      swap: Number.isFinite(Number(d.swap)) ? Number(d.swap) : 0,
      stopLoss: sl,
      takeProfit: tp,
      isoTime: parsedTime?.iso || '',
      timeMs: parsedTime?.ms ?? 0,
      comment: String(d.comment ?? d.brokerComment ?? '').trim(),
    };

    const existing = byPosition.get(posKey);
    if (existing) {
      existing.push(entry);
    } else {
      byPosition.set(posKey, [entry]);
    }
  }

  const trades: PairedMetaApiTrade[] = [];

  for (const [posKey, group] of byPosition.entries()) {
    group.sort((a, b) => a.timeMs - b.timeMs);

    const entries = group.filter((g) => g.entryKind === 'IN');
    let exits = group.filter(
      (g) => g.entryKind === 'OUT' || g.entryKind === 'INOUT' || g.entryKind === 'OUT_BY'
    );

    if (exits.length === 0) {
      if (entries.length > 0) {
        continue; // Position is still open (no exit deal yet)
      }
      if (group.every((g) => g.entryKind === 'UNKNOWN' && g.price > 0)) {
        exits = group;
      } else {
        continue;
      }
    }

    const inDeal = entries[0] || null;
    const firstExit = exits[0];
    const lastExit = exits[exits.length - 1];

    const direction: 'BUY' | 'SELL' = inDeal
      ? inDeal.side
      : firstExit.side === 'SELL'
        ? 'BUY'
        : 'SELL';

    const weightedPrice = (list: NormalizedDeal[]): number => {
      let volSum = 0;
      let weightedSum = 0;
      for (const item of list) {
        if (item.price > 0 && item.volume > 0) {
          weightedSum += item.price * item.volume;
          volSum += item.volume;
        }
      }
      if (volSum > 0) return Number((weightedSum / volSum).toFixed(8));
      return 0;
    };

    const rawFallbackOpen = Number(firstExit.raw.openPrice ?? firstExit.raw.open_price ?? 0);
    const closePrice = weightedPrice(exits) || lastExit.price;
    const openPrice =
      inDeal
        ? weightedPrice(entries) || inDeal.price
        : Number.isFinite(rawFallbackOpen) && rawFallbackOpen > 0
          ? rawFallbackOpen
          : closePrice;

    if (!Number.isFinite(openPrice) || openPrice <= 0 || !Number.isFinite(closePrice) || closePrice <= 0) {
      continue;
    }

    const nowIso = new Date().toISOString();
    const closeTime = lastExit.isoTime || inDeal?.isoTime || nowIso;
    let openTime = (inDeal || firstExit).isoTime || closeTime;
    if (new Date(openTime).getTime() > new Date(closeTime).getTime()) {
      openTime = closeTime;
    }

    const inVolume = entries.reduce((sum, item) => sum + item.volume, 0);
    const exitVolume = exits.reduce((sum, item) => sum + item.volume, 0);
    const hasInOut = exits.some((item) => item.entryKind === 'INOUT');
    const lotsRaw = hasInOut && inVolume > 0 && exitVolume > inVolume ? inVolume : exitVolume || inVolume;
    const lots = Number(lotsRaw.toFixed(4));
    if (!Number.isFinite(lots) || lots <= 0) continue;

    const totalCommission = Number(group.reduce((sum, item) => sum + item.commission, 0).toFixed(4));
    const totalSwap = Number(group.reduce((sum, item) => sum + item.swap, 0).toFixed(4));
    const totalProfit = Number(exits.reduce((sum, item) => sum + item.profit, 0).toFixed(4));

    const stopLoss = inDeal?.stopLoss ?? lastExit.stopLoss ?? firstExit.stopLoss ?? null;
    const takeProfit = inDeal?.takeProfit ?? lastExit.takeProfit ?? firstExit.takeProfit ?? null;
    const notes = lastExit.comment || inDeal?.comment || 'MetaApi Read-Only Sync';

    trades.push({
      ticket: posKey,
      symbol: (inDeal || firstExit).symbol,
      direction,
      lots,
      open_price: openPrice,
      close_price: closePrice,
      stop_loss: stopLoss,
      take_profit: takeProfit,
      pnl: totalProfit,
      profit: totalProfit,
      commission: totalCommission,
      swap: totalSwap,
      open_time: openTime,
      close_time: closeTime,
      notes,
      ...(accountCurrency ? { account_currency: accountCurrency } : {}),
    });
  }

  trades.sort((a, b) => new Date(a.close_time).getTime() - new Date(b.close_time).getTime());
  return trades;
}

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

      let rawList: any[] = [];
      let isBatch = false;

      if (Array.isArray(req.body?.trades)) {
        rawList = req.body.trades;
        isBatch = true;
      } else if (Array.isArray(req.body?.deals)) {
        const accountCurrency =
          typeof req.body?.account?.currency === 'string'
            ? req.body.account.currency.trim().toUpperCase()
            : undefined;
        const accountBalance = Number(req.body?.account?.balance);
        rawList = pairMetaApiDealsToTrades(req.body.deals, {
          balance: Number.isFinite(accountBalance) ? accountBalance : undefined,
          currency: accountCurrency,
        });
        isBatch = true;
      } else {
        rawList = [req.body || {}];
      }

      if (rawList.length === 0 && !Array.isArray(req.body?.deals)) {
        res.status(400).json({ success: false, data: null, error: 'At least one trade payload is required', meta: {} });
        return;
      }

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
      if (!initialDbAvailable || !accountId) {
        res.status(503).json({success:false, data:null, error:'Journal storage unavailable. Retry the import.', meta:{persisted:false}});
        return;
      }
      if (isBatch && rawList.length === 0) {
        res.status(200).json({
          success: true,
          data: { inserted: 0, skipped: 0, trades: [] },
          error: null,
          meta: { mode: 'mt4_mt5_batch_sync', persisted: initialDbAvailable && Boolean(accountId) },
        });
        return;
      }
      const { results, skipped, dbPersistenceAvailable } = await JournalSyncController.upsertNormalizedTrades(
        userId,
        accountId,
        rawList,
        initialDbAvailable
      );

      const saved = results.filter(r=>Boolean(r.id)).length;
      if (!dbPersistenceAvailable || saved !== results.length || skipped || !saved) {
        res.status(!dbPersistenceAvailable || saved !== results.length ? 503 : 422).json({
          success:false, data:null, error:'Import incomplete. Check the trade details and retry.',
          meta:{saved, skipped, persisted:false},
        });
        return;
      }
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
    const dbRows: Array<Record<string, unknown>> = [];
    const seenTicketToIdx = new Map<string, number>();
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
        profit,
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
        account_currency,
        notes
      } = item || {};

      const cleanDirection = String(direction || '').toUpperCase();
      const parsedLots = Number(lots);
      if (!symbol || typeof symbol !== 'string' || (cleanDirection !== 'BUY' && cleanDirection !== 'SELL') || !Number.isFinite(parsedLots) || parsedLots <= 0) {
        skipped += 1;
        continue;
      }

      const rawOpenPrice = Number(open_price ?? 0);
      const rawClosePrice = close_price !== undefined ? Number(close_price) : rawOpenPrice;
      const parsedOpenPrice =
        Number.isFinite(rawOpenPrice) && rawOpenPrice > 0
          ? rawOpenPrice
          : Number.isFinite(rawClosePrice) && rawClosePrice > 0
            ? rawClosePrice
            : 0;
      const parsedClosePrice =
        Number.isFinite(rawClosePrice) && rawClosePrice > 0
          ? rawClosePrice
          : parsedOpenPrice;

      if (parsedOpenPrice <= 0 || parsedClosePrice <= 0) {
        skipped += 1;
        continue;
      }

      const parsedPnl = pnl !== undefined ? Number(pnl) : profit !== undefined ? Number(profit) : 0;
      const parsedSl = stop_loss !== undefined && stop_loss !== null && Number(stop_loss) > 0 ? Number(stop_loss) : null;
      const parsedTp = take_profit !== undefined && take_profit !== null && Number(take_profit) > 0 ? Number(take_profit) : null;

      const nowIso = new Date().toISOString();
      const parsedCloseDt = close_time ? new Date(close_time) : new Date(nowIso);
      const tradeCloseTime = Number.isFinite(parsedCloseDt.getTime()) ? parsedCloseDt.toISOString() : nowIso;
      const parsedOpenDt = open_time ? new Date(open_time) : new Date(tradeCloseTime);
      let tradeOpenTime = Number.isFinite(parsedOpenDt.getTime()) ? parsedOpenDt.toISOString() : tradeCloseTime;
      if (new Date(tradeOpenTime).getTime() > new Date(tradeCloseTime).getTime()) {
        tradeOpenTime = tradeCloseTime;
      }

      const cleanTicket = ticket ? String(ticket).trim() : `EA-${Date.now().toString().slice(-6)}`;
      const cleanCurrency =
        typeof account_currency === 'string' && /^[A-Z]{3}$/.test(account_currency.trim().toUpperCase())
          ? account_currency.trim().toUpperCase()
          : 'USD';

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
        pnl: Number.isFinite(parsedPnl) ? parsedPnl : 0,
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
        .createHmac('sha256', getSyncSecret() || getBridgeEncryptionSecret() || 'ifx_sovereign_journal_default_key')
        .update(`${userId}:${cleanTicket}:${tradeInput.symbol}:${tradeInput.direction}:${parsedLots}:${tradeInput.pnl}:${tradeCloseTime}`)
        .digest('hex');

      const dbRow: Record<string, unknown> = {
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
        pnl: tradeInput.pnl,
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
        account_currency: cleanCurrency,
        notes: notes || (forensics.rule_adherence_flags.no_sl_violation ? '[ALERT: Missing SL Violation]' : null)
      };

      const resultEntry: Record<string, unknown> = {
        id: null,
        ticket: cleanTicket,
        symbol: tradeInput.symbol,
        direction: cleanDirection,
        lots: parsedLots,
        pnl: tradeInput.pnl,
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
      };

      const existingIdx = seenTicketToIdx.get(cleanTicket);
      if (existingIdx !== undefined) {
        dbRows[existingIdx] = dbRow;
        results[existingIdx] = resultEntry;
      } else {
        seenTicketToIdx.set(cleanTicket, results.length);
        dbRows.push(dbRow);
        results.push(resultEntry);
      }
    }

    if (accountId && dbRows.length > 0) {
      const CHUNK_SIZE = 100;
      for (let i = 0; i < dbRows.length; i += CHUNK_SIZE) {
        const chunk = dbRows.slice(i, i + CHUNK_SIZE);
        try {
          const { data: upsertedRows, error: chunkErr } = await supabaseAdmin
            .from('journal_trades')
            .upsert(chunk, { onConflict: 'user_id,account_id,ticket_number' })
            .select('id, ticket_number');

          if (!chunkErr && Array.isArray(upsertedRows)) {
            const idByTicket = new Map<string, string>();
            for (const row of upsertedRows) {
              if (row?.ticket_number && row?.id) {
                idByTicket.set(String(row.ticket_number), String(row.id));
              }
            }
            for (let j = i; j < i + chunk.length; j += 1) {
              const t = String(results[j]?.ticket || '');
              if (idByTicket.has(t)) {
                results[j].id = idByTicket.get(t)!;
              }
            }
            continue;
          }

          if (chunkErr) {
            logger.warn({ err: chunkErr.message }, 'JournalSyncController.upsertNormalizedTrades batch chunk warning');
          }
        } catch (chunkEx: any) {
          logger.warn({ err: chunkEx?.message }, 'JournalSyncController.upsertNormalizedTrades batch chunk exception');
        }

        // Single-row fallback if chunk batch failed
        for (let j = i; j < i + chunk.length; j += 1) {
          try {
            const { data: upserted, error: upsertErr } = await supabaseAdmin
              .from('journal_trades')
              .upsert(dbRows[j], { onConflict: 'user_id,account_id,ticket_number' })
              .select('id')
              .single();

            if (upsertErr) {
              dbPersistenceAvailable = false;
              logger.warn({ err: upsertErr.message }, 'JournalSyncController.ingestMt5 trade upsert warning');
            } else {
              results[j].id = upserted?.id || null;
            }
          } catch (upsertEx: any) {
            dbPersistenceAvailable = false;
            logger.warn({ err: upsertEx?.message }, 'JournalSyncController.ingestMt5 trade upsert exception');
          }
        }
      }
    }

    return { results, skipped, dbPersistenceAvailable };
  }

  private static async resolveBridgeAuth(req: Request): Promise<{ userEmail: string; userId: string }> {
    const reqUser = (req as any).user;
    const directUserId = typeof (req as any).userId === 'string' ? (req as any).userId.trim() : '';
    let userEmail = typeof reqUser?.email === 'string' ? reqUser.email.trim().toLowerCase() : '';
    let userId =
      directUserId ||
      (typeof reqUser?.id === 'string' ? reqUser.id : typeof reqUser?.sub === 'string' ? reqUser.sub : '');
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
        user_id TEXT,
        platform TEXT NOT NULL,
        broker_server TEXT NOT NULL,
        account_login TEXT NOT NULL,
        encrypted_investor_pw TEXT NOT NULL,
        status TEXT NOT NULL,
        provider_mode TEXT NOT NULL,
        metaapi_account_id TEXT,
        last_sync_at TEXT NOT NULL,
        last_synced_at TEXT,
        synced_balance REAL,
        synced_currency TEXT,
        last_synced_count INTEGER DEFAULT 0
      )`
    );

    const optionalColumns = [
      'ALTER TABLE journal_mt5_connections ADD COLUMN user_id TEXT',
      'ALTER TABLE journal_mt5_connections ADD COLUMN last_synced_at TEXT',
      'ALTER TABLE journal_mt5_connections ADD COLUMN synced_balance REAL',
      'ALTER TABLE journal_mt5_connections ADD COLUMN synced_currency TEXT',
      'ALTER TABLE journal_mt5_connections ADD COLUMN last_synced_count INTEGER DEFAULT 0',
    ];
    for (const sql of optionalColumns) {
      try {
        await client.execute(sql);
      } catch {
        // Column already exists on pre-migrated tables
      }
    }
  }

  private static async provisionMetaApiAccount(params: {
    metaApiToken: string;
    accountLogin: string;
    investorPassword: string;
    brokerServer: string;
    platform: string;
  }): Promise<{ ok: boolean; metaApiAccountId: string | null; error?: string }> {
    try {
      const provisionRes = await fetch('https://mt-provisioning-api-v1.agiliumtrade.ai/users/current/accounts', {
        method: 'POST',
        headers: {
          'auth-token': params.metaApiToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: `IFXTrades ReadOnly ${params.accountLogin}`,
          type: 'cloud-g2',
          login: params.accountLogin,
          password: params.investorPassword,
          server: params.brokerServer,
          platform: params.platform.toLowerCase(),
          magic: 0,
          manualTrades: false,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!provisionRes.ok) {
        const errBody: any = await provisionRes.json().catch(() => null);
        return {
          ok: false,
          metaApiAccountId: null,
          error: errBody?.message || `MetaApi provisioning HTTP ${provisionRes.status}`,
        };
      }
      const pj: any = await provisionRes.json().catch(() => null);
      const id = pj?.id ? String(pj.id) : null;
      return { ok: Boolean(id), metaApiAccountId: id };
    } catch (err: any) {
      return { ok: false, metaApiAccountId: null, error: err?.message || 'MetaApi provisioning error' };
    }
  }

  static async pullMetaApiHistory(
    metaApiToken: string,
    metaApiAccountId: string,
    userId: string
  ): Promise<{
    ok: boolean;
    syncedCount: number;
    dealsFetched: number;
    pairedTrades: number;
    balance?: number;
    currency?: string;
    connectionStatus?: string;
    error?: string;
  }> {
    try {
      const encodedId = encodeURIComponent(metaApiAccountId);
      const provisioningBase = 'https://mt-provisioning-api-v1.agiliumtrade.ai/users/current/accounts';
      let region = 'new-york';

      // 1. Ensure MetaApi account is deployed & wait up to ~12s for terminal connection if needed
      let state = '';
      let connectionStatus = '';
      try {
        const checkState = async () => {
          const stRes = await fetch(`${provisioningBase}/${encodedId}`, {
            headers: { 'auth-token': metaApiToken, Accept: 'application/json' },
            signal: AbortSignal.timeout(4000),
          });
          if (!stRes.ok) return null;
          return (await stRes.json().catch(() => null)) as Record<string, unknown> | null;
        };

        const initial = await checkState();
        if (initial) {
          if (typeof initial.region === 'string' && /^[a-z][a-z0-9-]{1,40}$/.test(initial.region)) region = initial.region;
          state = String(initial.state || '');
          connectionStatus = String(initial.connectionStatus || '');
          if (state && state !== 'DEPLOYED' && state !== 'DEPLOYING') {
            await fetch(`${provisioningBase}/${encodedId}/deploy`, {
              method: 'POST',
              headers: { 'auth-token': metaApiToken },
              signal: AbortSignal.timeout(4000),
            }).catch(() => {});
          }

          const deadline = Date.now() + 12000;
          while (
            Date.now() < deadline &&
            connectionStatus !== 'CONNECTED' &&
            state !== 'DEPLOY_FAILED'
          ) {
            const remaining = deadline - Date.now();
            if (remaining <= 0) break;
            await new Promise((resolve) => setTimeout(resolve, Math.min(1500, remaining)));
            const polled = await checkState();
            if (!polled) break;
            state = String(polled.state || state);
            connectionStatus = String(polled.connectionStatus || connectionStatus);
          }
        }
      } catch {
        // Proceed to client API probe even if provisioning status endpoint timed out
      }

      if (!userId || connectionStatus !== 'CONNECTED') throw Error('Account connection pending');
      const clientBase = `https://mt-client-api-v1.${region}.agiliumtrade.ai/users/current/accounts`;

      // 2. Fetch live account information (balance & currency)
      let balance: number | undefined;
      let currency: string | undefined;
      try {
        const infoRes = await fetch(`${clientBase}/${encodedId}/account-information`, {
          headers: { 'auth-token': metaApiToken, Accept: 'application/json' },
          signal: AbortSignal.timeout(6000),
        });
        if (infoRes.ok) {
          const infoJson: any = await infoRes.json().catch(() => null);
          const parsedBalance = Number(infoJson?.balance);
          if (Number.isFinite(parsedBalance)) {
            balance = parsedBalance;
          }
          if (typeof infoJson?.currency === 'string' && /^[A-Z]{3}$/.test(infoJson.currency.trim().toUpperCase())) {
            currency = infoJson.currency.trim().toUpperCase();
          }
        }
      } catch {
        // Non-fatal: deals can still be fetched independently
      }

      // Keep one fixed range across pages. Pair only after all entries and exits are available.
      const endIso = new Date().toISOString();
      const startIso = new Date(0).toISOString();
      const url = `${clientBase}/${encodedId}/history-deals/time/${encodeURIComponent(startIso)}/${encodeURIComponent(endIso)}`;
      const rawDeals: any[] = [];
      const timeout = AbortSignal.timeout(25000);
      for (let offset = 0; ; offset += 1000) {
        if (offset >= 100000) throw Error('History too large for one sync');
        const response = await fetch(`${url}?limit=1000&offset=${offset}`, {
          headers: { 'auth-token': metaApiToken, Accept:'application/json' }, signal:timeout,
        });
        if (!response.ok) throw Error(`History HTTP ${response.status}`);
        const payload = await response.json();
        const page = Array.isArray(payload) ? payload : payload?.deals;
        if (!Array.isArray(page) || page.length>1000 || page.some(d=>!d || typeof d.type !== 'string')) {
          throw Error('Invalid history response');
        }
        rawDeals.push(...page);
        if (page.length < 1000) break;
      }

      const pairedTrades = pairMetaApiDealsToTrades(rawDeals, { balance, currency });
      if (pairedTrades.length === 0) {
        return {
          ok: true,
          syncedCount: 0,
          dealsFetched: rawDeals.length,
          pairedTrades: pairedTrades.length,
          balance,
          currency,
          connectionStatus: connectionStatus || undefined,
        };
      }

      const { accountId, dbAvailable } = await JournalSyncController.resolveOrCreateJournalAccount(userId);
      if (!accountId || !dbAvailable) throw Error('Journal storage unavailable');
      const { results, skipped, dbPersistenceAvailable } = await JournalSyncController.upsertNormalizedTrades(userId, accountId, pairedTrades, dbAvailable);
      const syncedCount = results.filter((r) => Boolean(r.id)).length;
      if (!dbPersistenceAvailable || skipped || syncedCount !== pairedTrades.length) {
        return {ok:false, syncedCount, dealsFetched:rawDeals.length, pairedTrades:pairedTrades.length, error:'Incomplete journal write'};
      }

      return {
        ok: true,
        syncedCount,
        dealsFetched: rawDeals.length,
        pairedTrades: pairedTrades.length,
        balance,
        currency,
        connectionStatus: connectionStatus || undefined,
      };
    } catch (err: any) {
      return {
        ok: false,
        syncedCount: 0,
        dealsFetched: 0,
        pairedTrades: 0,
        error: err?.message || 'MetaApi history pull failed',
      };
    }
  }

  private static async pullInitialMetaApiDeals(
    metaApiToken: string,
    metaApiAccountId: string,
    userId: string
  ): Promise<number> {
    const result = await JournalSyncController.pullMetaApiHistory(metaApiToken, metaApiAccountId, userId);
    return result.syncedCount;
  }

  /**
   * GET /api/journal/mt5-bridge
   * Returns masked read-only investor bridge accounts linked to the user.
   */
  static async getInvestorBridgeStatus(req: Request, res: Response): Promise<void> {
    try {
      const { userEmail, userId } = await JournalSyncController.resolveBridgeAuth(req);
      if (!userEmail && !userId) {
        res.status(401).json({ success: false, data: null, error: 'Authentication required for MT5 read-only bridge status.', meta: {} });
        return;
      }

      await ensureOffloadSchema();
      const client = getOffloadClient();
      if (!client) {
        res.status(503).json({success:false,data:null,error:'Bridge storage unavailable',meta:{}});
        return;
      }
      await JournalSyncController.ensureBridgeTable(client);
      const whereClause =
        userEmail && userId
          ? `(lower(email) = ? OR user_id = ?)`
          : userEmail
            ? `lower(email) = ?`
            : `user_id = ?`;
      const args = userEmail && userId ? [userEmail, userId] : [userEmail || userId];
      const rs = await client.execute({
        sql: `SELECT id, platform, broker_server, account_login, status, provider_mode, metaapi_account_id, last_sync_at, last_synced_at, synced_balance, synced_currency, last_synced_count FROM journal_mt5_connections WHERE ${whereClause} ORDER BY COALESCE(last_synced_at, last_sync_at) DESC LIMIT 20`,
        args,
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
        lastSyncAt: r.last_synced_at || null,
        ...(r.synced_balance != null && Number.isFinite(Number(r.synced_balance))
          ? { balance: Number(r.synced_balance) }
          : {}),
        ...(r.synced_currency ? { currency: String(r.synced_currency) } : {}),
        ...(r.last_synced_count != null ? { lastSyncedCount: Number(r.last_synced_count) } : {}),
      }));
      res.status(200).json({ success: true, data: rows, error: null, meta: {cloudReady:Boolean(process.env.METAAPI_TOKEN?.trim() && getBridgeEncryptionSecret() && userId)} });
    } catch (err: any) {
      res.status(503).json({success:false,data:null,error:'Bridge status unavailable',meta:{}});
    }
  }

  /**
   * POST /api/journal/mt5-bridge
   * Encrypts read-only investor credentials with AES-256-GCM (fail-closed if unconfigured)
   * and provisions MetaApi read-only cloud sync if configured.
   */
  static async connectInvestorBridge(req: Request, res: Response): Promise<void> {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const platform = String(body.platform || 'MT5').toUpperCase() === 'MT4' ? 'MT4' : 'MT5';
      const brokerServer = String(body.brokerServer || '').trim();
      const accountLogin = String(body.accountLogin || '').trim();
      const investorPassword = String(body.investorPassword || '').trim();

      const { userEmail, userId } = await JournalSyncController.resolveBridgeAuth(req);

      if ((!userEmail || !userEmail.includes('@')) && !userId) {
        res.status(401).json({ success: false, data: null, error: 'Sign in required to link MT5 read-only bridge.', meta: {} });
        return;
      }
      if (!brokerServer || !accountLogin || investorPassword.length < 3) {
        res.status(400).json({ success: false, data: null, error: 'Broker server, account login, and read-only investor password are required.', meta: {} });
        return;
      }

      if (!getBridgeEncryptionSecret()) {
        res.status(503).json({
          success: false,
          data: null,
          error: BRIDGE_ENCRYPTION_UNCONFIGURED_ERROR,
          meta: {},
        });
        return;
      }

      if (!process.env.METAAPI_TOKEN?.trim() || !userId || !getOffloadClient()) {
        res.status(503).json({success:false,data:null,error:'Cloud bridge unavailable. Use the EA or statement import.',meta:{}});
        return;
      }
      let synced = false;
      const encryptedPayload = encryptInvestorPassword(investorPassword);

      let metaApiConnected = false;
      let metaApiAccountId: string | null = null;
      let syncedDealsCount = 0;
      let syncedBalance: number | null = null;
      let syncedCurrency: string | null = null;
      const metaApiToken = (process.env.METAAPI_TOKEN || '').trim();
      if (metaApiToken) {
        const provisioned = await JournalSyncController.provisionMetaApiAccount({
          metaApiToken,
          accountLogin,
          investorPassword,
          brokerServer,
          platform,
        });
        if (provisioned.ok && provisioned.metaApiAccountId) {
          metaApiAccountId = provisioned.metaApiAccountId;
          metaApiConnected = true;
        }
      }

      if (metaApiConnected && metaApiAccountId && metaApiToken) {
        const pull = await JournalSyncController.pullMetaApiHistory(metaApiToken, metaApiAccountId, userId);
        synced = pull.ok;
        syncedDealsCount = pull.syncedCount;
        if (typeof pull.balance === 'number' && Number.isFinite(pull.balance)) {
          syncedBalance = pull.balance;
        }
        if (pull.currency) {
          syncedCurrency = pull.currency;
        }
      }

      const id = `mt5_${crypto.randomUUID()}`;
      const nowIso = new Date().toISOString();
      if (!metaApiConnected) {
        res.status(502).json({success:false,data:null,error:'Could not link account. Check investor login and server.',meta:{}});
        return;
      }
      const providerMode = 'metaapi_cloud_readonly';
      const status = synced ? 'connected' : 'metaapi_connecting';
      const requiresFreeBridge = false;
      const storedEmail = userEmail || `${userId}@local.invalid`;

      let persistedTurso = false;
      try {
        await ensureOffloadSchema();
        const client = getOffloadClient();
        if (client) {
          await JournalSyncController.ensureBridgeTable(client);
          await client.batch([{
            sql: `DELETE FROM journal_mt5_connections WHERE (lower(email) = ? OR (user_id IS NOT NULL AND user_id = ?)) AND lower(platform) = ? AND account_login = ? AND lower(broker_server) = ?`,
            args: [storedEmail, userId || '', platform.toLowerCase(), accountLogin, brokerServer.toLowerCase()],
          }, {
            sql: `INSERT INTO journal_mt5_connections (id, email, user_id, platform, broker_server, account_login, encrypted_investor_pw, status, provider_mode, metaapi_account_id, last_sync_at, last_synced_at, synced_balance, synced_currency, last_synced_count)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            args: [
              id,
              storedEmail,
              userId || null,
              platform,
              brokerServer,
              accountLogin,
              encryptedPayload,
              status,
              providerMode,
              metaApiAccountId,
              nowIso,
              synced ? nowIso : null,
              syncedBalance,
              syncedCurrency,
              syncedDealsCount,
            ],
          }], 'write');
          persistedTurso = true;
        }
      } catch (tursoErr: any) {
        logger.warn({ err: tursoErr?.message }, 'connectInvestorBridge Turso persistence warning');
      }

      if (!persistedTurso) {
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
          balance: syncedBalance,
          currency: syncedCurrency,
          requiresFreeBridge,
          freeBridgeDownloads: {
            mt5Ea: '/downloads/IFXTradesGateway.mq5',
            mt4Ea: '/downloads/IFXTradesGateway.mq4',
          },
          lastSyncAt: synced ? nowIso : null,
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
   * POST /api/journal/mt5-bridge/:id/sync
   * Manually triggers historical deal pairing & account balance refresh for an owned bridge connection.
   */
  static async syncInvestorBridge(req: Request, res: Response): Promise<void> {
    try {
      const { userEmail, userId } = await JournalSyncController.resolveBridgeAuth(req);
      if (!userId && !userEmail) {
        res.status(401).json({ success: false, data: null, error: 'Authentication required to sync MT4/MT5 bridge.', meta: {} });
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
      const rs = await client.execute({
        sql: `SELECT * FROM journal_mt5_connections WHERE id = ? LIMIT 1`,
        args: [id],
      });
      const row: any = rs.rows?.[0];
      if (!row) {
        res.status(404).json({ success: false, data: null, error: 'Connected bridge account not found.', meta: {} });
        return;
      }

      const rowUserId = row.user_id ? String(row.user_id) : '';
      const rowEmail = row.email ? String(row.email).trim().toLowerCase() : '';
      const ownsByUserId = Boolean(userId && rowUserId && rowUserId === userId);
      const ownsByEmail = Boolean(userEmail && rowEmail && rowEmail === userEmail && (!rowUserId || !userId || rowUserId === userId));
      if (!ownsByUserId && !ownsByEmail) {
        res.status(404).json({ success: false, data: null, error: 'Connected bridge account not found.', meta: {} });
        return;
      }

      const metaApiToken = (process.env.METAAPI_TOKEN || '').trim();
      if (!metaApiToken) {
        res.status(503).json({success:false,data:null,error:'Cloud bridge unavailable. Use the EA or statement import.',meta:{}});
        return;
      }

      let metaApiAccountId = row.metaapi_account_id ? String(row.metaapi_account_id).trim() : '';
      if (!metaApiAccountId) {
        if (!getBridgeEncryptionSecret()) {
          res.status(503).json({
            success: false,
            data: null,
            error: BRIDGE_ENCRYPTION_UNCONFIGURED_ERROR,
            meta: {},
          });
          return;
        }
        const investorPassword = decryptInvestorPassword(String(row.encrypted_investor_pw || ''));
        if (!investorPassword) {
          res.status(422).json({
            success: false,
            data: null,
            error: 'Stored investor credentials could not be decrypted. Remove and re-link this account.',
            meta: {},
          });
          return;
        }
        const provisioned = await JournalSyncController.provisionMetaApiAccount({
          metaApiToken,
          accountLogin: String(row.account_login || ''),
          investorPassword,
          brokerServer: String(row.broker_server || ''),
          platform: String(row.platform || 'MT5'),
        });
        if (!provisioned.ok || !provisioned.metaApiAccountId) {
          res.status(502).json({
            success: false,
            data: null,
            error: provisioned.error || 'Unable to provision MetaApi cloud reader for this account.',
            meta: {},
          });
          return;
        }
        metaApiAccountId = provisioned.metaApiAccountId;
      }

      const effectiveUserId = userId || rowUserId;
      const pull = await JournalSyncController.pullMetaApiHistory(metaApiToken, metaApiAccountId, effectiveUserId);
      const nowIso = new Date().toISOString();
      if (!pull.ok) {
        await client.execute({sql:"UPDATE journal_mt5_connections SET status = 'sync_failed', metaapi_account_id = ? WHERE id = ?", args:[metaApiAccountId,id]});
        res.status(502).json({success:false,data:null,error:'History sync incomplete. Verify the terminal connection and retry.',meta:{saved:pull.syncedCount}});
        return;
      }
      const nextStatus = 'connected';
      const nextBalance =
        typeof pull.balance === 'number' && Number.isFinite(pull.balance)
          ? pull.balance
          : row.synced_balance != null
            ? Number(row.synced_balance)
            : null;
      const nextCurrency = pull.currency || (row.synced_currency ? String(row.synced_currency) : null);

      await client.execute({
        sql: `UPDATE journal_mt5_connections
              SET metaapi_account_id = ?,
                  provider_mode = ?,
                  status = ?,
                  user_id = COALESCE(user_id, ?),
                  last_sync_at = ?,
                  last_synced_at = ?,
                  synced_balance = ?,
                  synced_currency = ?,
                  last_synced_count = ?
              WHERE id = ?`,
        args: [
          metaApiAccountId,
          'metaapi_cloud_readonly',
          nextStatus,
          effectiveUserId || null,
          nowIso,
          nowIso,
          nextBalance,
          nextCurrency,
          pull.syncedCount,
          id,
        ],
      });

      res.status(200).json({
        success: true,
        data: {
          id,
          mode: 'metaapi_cloud_readonly',
          status: nextStatus,
          synced_count: pull.syncedCount,
          deals_fetched: pull.dealsFetched,
          paired_trades: pull.pairedTrades,
          balance: nextBalance,
          currency: nextCurrency,
          lastSyncAt: nowIso,
          message:
            pull.syncedCount > 0
              ? `Synced ${pull.syncedCount} closed trade(s) from MetaApi.`
              : 'Sync complete. No new closed trades found in the past 365 days.',
        },
        error: null,
        meta: {
          mode: 'metaapi_cloud_readonly',
          deals_fetched: pull.dealsFetched,
          paired_trades: pull.pairedTrades,
        },
      });
    } catch (err: any) {
      logger.error({ err: err?.message }, 'syncInvestorBridge failed');
      res.status(503).json({ success: false, data: null, error: 'Failed syncing read-only investor bridge.', meta: {} });
    }
  }

  /**
   * DELETE /api/journal/mt5-bridge/:id
   * Removes an encrypted read-only investor bridge connection strictly scoped to the authenticated user's email/id.
   */
  static async deleteInvestorBridge(req: Request, res: Response): Promise<void> {
    try {
      const { userEmail, userId } = await JournalSyncController.resolveBridgeAuth(req);
      if (!userEmail && !userId) {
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
      const ownerWhere =
        userEmail && userId
          ? `(lower(email) = ? OR user_id = ?)`
          : userEmail
            ? `lower(email) = ?`
            : `user_id = ?`;
      const ownerArgs = userEmail && userId ? [id, userEmail, userId] : [id, userEmail || userId];
      const result = await client.execute({
        sql: `DELETE FROM journal_mt5_connections WHERE id = ? AND ${ownerWhere}`,
        args: ownerArgs,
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
