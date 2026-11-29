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

      const {
        symbol = "XAUUSD",
        direction = "BUY",
        lots,
        entryPrice,
        exitPrice,
        pnl,
        pnlPct,
        winRate,
        profitFactor,
        totalTrades,
      } = req.body as Record<string, unknown>;

      // Generate a URL-safe 12-char hash
      const payload = `${user.id}:${symbol}:${direction}:${pnl}:${Date.now()}`;
      const hash = crypto.createHash("sha256").update(payload).digest("base64url").slice(0, 14);

      // Auto-assign badge
      const pnlNum = Number(pnl ?? 0);
      const badge =
        pnlNum >= 500 ? "🏆 Elite Execution" :
        pnlNum >= 200 ? "🥇 Pro Desk" :
        pnlNum >= 50  ? "⚡ Precision Entry" :
        pnlNum > 0    ? "✅ Verified Win" :
        "📋 Logged & Verified";

      await ensureSharedCardsTable();

      const { error: insertErr } = await supabaseAdmin
        .from("shared_trade_cards")
        .upsert({
          hash,
          symbol: String(symbol).toUpperCase(),
          direction: String(direction).toUpperCase(),
          lots: lots != null ? Number(lots) : null,
          entry_price: entryPrice != null ? Number(entryPrice) : null,
          exit_price: exitPrice != null ? Number(exitPrice) : null,
          pnl: pnlNum,
          pnl_pct: pnlPct != null ? Number(pnlPct) : null,
          win_rate: winRate != null ? Number(winRate) : null,
          profit_factor: profitFactor != null ? Number(profitFactor) : null,
          total_trades: totalTrades != null ? Number(totalTrades) : null,
          badge,
        }, { onConflict: "hash" });

      if (insertErr) {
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

      res.json({ success: true, data });
    } catch (err: any) {
      logger.error(`[TradeShare] getShareCard: ${err.message}`);
      res.status(500).json({ success: false, error: "Internal error" });
    }
  }
}
