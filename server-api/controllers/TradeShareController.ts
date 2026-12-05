/**
 * TradeShareController
 * POST /api/journal/share-card  → creates a shareable verified trade record → returns { hash, shareUrl }
 * GET  /api/journal/share/:hash → returns the shared trade data for the public preview page
 *
 * Trade cards are stored in the `shared_trade_cards` Supabase table (created on first use).
 * They contain only public-safe fields: symbol, direction, lots, pnl, win_rate, profit_factor.
 * Zero PII is ever stored.
 */

import crypto from "node:crypto";
import { Request, Response } from "express";
import { ensureOffloadSchema, getOffloadClient, isTursoConfigured } from "../../src/lib/db/client";
import { supabaseAdmin } from "../utils/supabase";
import { logger } from "../config";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || process.env.VITE_PUBLIC_SITE_URL || "https://www.ifxtrades.com";

async function ensureSharedCardsTable(): Promise<void> {
  // Best-effort table check via query
  try {
    await supabaseAdmin.from("shared_trade_cards").select("hash").limit(1);
  } catch {
    // Ignore if not created yet
  }
}

export class TradeShareController {
  /**
   * POST /api/journal/share-card
   * Body: { symbol, direction, lots, entryPrice, exitPrice, pnl, pnlPct, winRate, profitFactor, totalTrades }
   * Auth: Bearer token (Supabase user) — only the authenticated user can create a card
   */
  static async createShareCard(req: Request, res: Response): Promise<void> {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith("Bearer ")) {
        res.status(401).json({ success: false, error: "Authentication required" });
        return;
      }
      const token = authHeader.slice(7);
      const { data: { user }, error: authErr } = await supabaseAdmin.auth.getUser(token);
      if (authErr || !user) {
        res.status(401).json({ success: false, error: "Invalid session" });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const requestedTradeId =
        typeof body.tradeId === "string" && body.tradeId.trim() ? body.tradeId.trim() : null;
      const requestedSymbol =
        typeof body.symbol === "string" && body.symbol.trim()
          ? body.symbol.trim().toUpperCase()
          : null;
      const requestedDirection =
        typeof body.direction === "string" && body.direction.trim()
          ? body.direction.trim().toUpperCase()
          : null;

      let dbTrades: Array<Record<string, unknown>> = [];
      let tradesErr: { message?: string } | null = null;

      if (isTursoConfigured()) {
        try {
          await ensureOffloadSchema();
          const client = getOffloadClient();
          if (client) {
            const rs = await client.execute({
              sql: `SELECT id, ticket_number, symbol, direction, lots, open_price, close_price, pnl, close_time
                    FROM journal_trades
                    WHERE user_id = ?
                    ORDER BY close_time DESC
                    LIMIT 2000`,
              args: [user.id],
            });
            if (rs.rows?.length) {
              dbTrades = rs.rows as unknown as Array<Record<string, unknown>>;
            }
          }
        } catch {
          // fall back to Supabase below
        }
      }

      if (dbTrades.length === 0) {
        const resTrades = await supabaseAdmin
          .from("journal_trades")
          .select("id, ticket_number, symbol, direction, lots, open_price, close_price, pnl, close_time")
          .eq("user_id", user.id)
          .order("close_time", { ascending: false })
          .limit(2000);
        dbTrades = (resTrades.data || []) as Array<Record<string, unknown>>;
        tradesErr = resTrades.error;
      }

      if (tradesErr && dbTrades.length === 0) {
        logger.error(`[TradeShare] query trades error: ${tradesErr.message}`);
        res.status(503).json({ success: false, error: "Unable to verify journal trades right now." });
        return;
      }

      const trades = (dbTrades || []) as Array<Record<string, unknown>>;
      if (trades.length === 0) {
        res.status(400).json({
          success: false,
          error: "At least one recorded trade in your Tradebook is required before generating a verified share card.",
        });
        return;
      }

      let targetTrade: Record<string, unknown> | undefined;
      if (requestedTradeId) {
        targetTrade = trades.find((t) => String(t.id) === requestedTradeId);
        if (!targetTrade) {
          res.status(404).json({
            success: false,
            error: "Trade not found in your authenticated Tradebook ledger.",
          });
          return;
        }
      } else if (requestedSymbol) {
        targetTrade =
          trades.find(
            (t) =>
              String(t.symbol || "").toUpperCase() === requestedSymbol &&
              (!requestedDirection || String(t.direction || "").toUpperCase() === requestedDirection)
          ) || trades[0];
      } else {
        targetTrade = trades[0];
      }

      // Compute track-record KPIs strictly server-side from verified journal_trades rows
      let wins = 0;
      let grossProfit = 0;
      let grossLoss = 0;
      for (const t of trades) {
        const val = Number(t.pnl ?? 0);
        if (!Number.isFinite(val)) continue;
        if (val > 0) {
          wins += 1;
          grossProfit += val;
        } else if (val < 0) {
          grossLoss += Math.abs(val);
        }
      }
      const computedTotalTrades = trades.length;
      const computedWinRate = Number(((wins / computedTotalTrades) * 100).toFixed(2));
      const computedProfitFactor =
        grossLoss > 0
          ? Number((grossProfit / grossLoss).toFixed(2))
          : grossProfit > 0
            ? 99.9
            : 0;

      const symbol = String(targetTrade.symbol || "XAUUSD").toUpperCase();
      const direction = String(targetTrade.direction || "BUY").toUpperCase();
      const lots = targetTrade.lots != null ? Number(targetTrade.lots) : null;
      const entryPrice = targetTrade.open_price != null ? Number(targetTrade.open_price) : null;
      const exitPrice = targetTrade.close_price != null ? Number(targetTrade.close_price) : null;
      const pnlNum = Number(targetTrade.pnl ?? 0);

      // Generate a URL-safe 14-char cryptographic hash anchored to server-verified values
      const payload = `${user.id}:${String(targetTrade.id || "")}:${symbol}:${direction}:${pnlNum}:${computedWinRate}:${computedTotalTrades}:${Date.now()}`;
      const hash = crypto.createHash("sha256").update(payload).digest("base64url").slice(0, 14);

      const badge =
        pnlNum >= 500 ? "Tier-1 Execution" :
        pnlNum >= 200 ? "Pro Desk" :
        pnlNum >= 50  ? "Precision Entry" :
        pnlNum > 0    ? "Verified Win" :
        "Logged & Verified";

      const createdAt = new Date().toISOString();
      const expiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();
      let tursoSaved = false;

      if (isTursoConfigured()) {
        try {
          await ensureOffloadSchema();
          const client = getOffloadClient();
          if (client) {
            await client.execute({
              sql: `INSERT INTO shared_trade_cards_offload (
                      hash, symbol, direction, lots, entry_price, exit_price, pnl, pnl_pct,
                      win_rate, profit_factor, total_trades, badge, expires_at, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(hash) DO UPDATE SET badge = excluded.badge`,
              args: [
                hash,
                symbol,
                direction,
                lots,
                entryPrice,
                exitPrice,
                pnlNum,
                computedWinRate,
                computedProfitFactor,
                computedTotalTrades,
                badge,
                expiresAt,
                createdAt,
              ],
            });
            tursoSaved = true;
          }
        } catch {
          // non-fatal if Supabase succeeds
        }
      }

      await ensureSharedCardsTable();

      let insertErr: { message?: string } | null = null;
      if (!tursoSaved || process.env.TURSO_PRIMARY !== "true") {
        const sbRes = await supabaseAdmin
          .from("shared_trade_cards")
          .upsert({
            hash,
            symbol,
            direction,
            lots,
            entry_price: entryPrice,
            exit_price: exitPrice,
            pnl: pnlNum,
            pnl_pct: null,
            win_rate: computedWinRate,
            profit_factor: computedProfitFactor,
            total_trades: computedTotalTrades,
            badge,
          }, { onConflict: "hash" });
        insertErr = sbRes.error;
      }

      if (!tursoSaved && insertErr) {
        logger.error(`[TradeShare] insert error: ${insertErr.message}`);
        res.status(500).json({ success: false, error: "Failed to create share card" });
        return;
      }

      const shareUrl = `${BASE_URL}/journal/verified/${hash}`;
      res.json({ success: true, data: { hash, shareUrl, badge } });
    } catch (err: any) {
      logger.error(`[TradeShare] createShareCard: ${err.message}`);
      res.status(500).json({ success: false, error: "Internal error" });
    }
  }

  /**
   * GET /api/journal/share/:hash
   * Public — no auth needed
   */
  static async getShareCard(req: Request, res: Response): Promise<void> {
    try {
      const { hash } = req.params;
      if (!hash || !/^[A-Za-z0-9_-]{10,20}$/.test(hash)) {
        res.status(400).json({ success: false, error: "Invalid hash" });
        return;
      }

      if (isTursoConfigured()) {
        try {
          await ensureOffloadSchema();
          const client = getOffloadClient();
          if (client) {
            const rs = await client.execute({
              sql: `SELECT * FROM shared_trade_cards_offload WHERE hash = ? AND expires_at > ? LIMIT 1`,
              args: [hash, new Date().toISOString()],
            });
            if (rs.rows?.[0]) {
              res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=900");
              res.json({ success: true, data: rs.rows[0] });
              return;
            }
          }
        } catch {
          // fallback below
        }
      }

      const { data, error } = await supabaseAdmin
        .from("shared_trade_cards")
        .select("*")
        .eq("hash", hash)
        .gt("expires_at", new Date().toISOString())
        .maybeSingle();

      if (error || !data) {
        res.status(404).json({ success: false, error: "Trade card not found or expired" });
        return;
      }

      res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=900");
      res.json({ success: true, data });
    } catch (err: any) {
      logger.error(`[TradeShare] getShareCard: ${err.message}`);
      res.status(500).json({ success: false, error: "Internal error" });
    }
  }
}
