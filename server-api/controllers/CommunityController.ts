/**
 * IFXTrades — Community Chat Controller
 * Public reads are database-backed; authenticated writes are moderated server-side.
 */

import { Request, Response } from "express";
import { supabaseAdmin } from "../utils/supabase";
import { logger } from "../config";
import { evaluateCommunityMessage } from "../../src/utils/communityModeration";

export class CommunityController {
  static async getMessages(req: Request, res: Response): Promise<void> {
    try {
      const requestedRoom = String(req.query.room_slug || "general").toLowerCase();
      const validRooms = ["general", "xauusd", "crypto", "macro"];
      if (!validRooms.includes(requestedRoom)) {
        res.status(400).json({ success: false, data: [], error: "Invalid community room.", meta: {} });
        return;
      }
      const limit = Math.min(Math.max(parseInt(String(req.query.limit || "50"), 10) || 50, 1), 100);
      const { data, error } = await supabaseAdmin
        .from("community_chat_messages")
        .select("*")
        .eq("room_slug", requestedRoom)
        .order("created_at", { ascending: true })
        .limit(limit);

      if (error) {
        logger.error({ error: error.message, requestedRoom }, "Community preview could not be loaded from storage");
        res.status(503).json({
          success: false,
          data: [],
          error: "Community preview is temporarily unavailable. No sample messages are substituted.",
          meta: { room: requestedRoom, available: false }
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: data || [],
        error: null,
        meta: { room: requestedRoom, count: (data || []).length, source: "database" }
      });
    } catch (err) {
      logger.error({ err }, "Unhandled error in CommunityController.getMessages");
      res.status(503).json({ success: false, data: [], error: "Community preview is temporarily unavailable.", meta: {} });
    }
  }

  static async postMessage(req: Request, res: Response): Promise<void> {
    try {
      const user = (req as any).user;
      const userId = user?.id || user?.sub;
      if (!userId) {
        res.status(401).json({ success: false, data: null, error: "Authentication required to post in trader chat", meta: {} });
        return;
      }

      const { room_slug } = req.body || {};
      const validRooms = ["general", "xauusd", "crypto", "macro"];
      if (!room_slug || !validRooms.includes(String(room_slug).toLowerCase())) {
        res.status(400).json({ success: false, data: null, error: "Invalid room_slug. Must be one of: general, xauusd, crypto, macro", meta: {} });
        return;
      }

      const trimmedText = typeof req.body?.message_text === "string" ? req.body.message_text.trim() : "";
      if (!trimmedText || trimmedText.length > 1000) {
        res.status(400).json({ success: false, data: null, error: "Message must be between 1 and 1000 characters", meta: {} });
        return;
      }

      const [moderationResult, historyResult] = await Promise.all([
        supabaseAdmin.from("community_user_moderation")
          .select("is_banned,muted_until")
          .eq("user_id", userId)
          .maybeSingle(),
        supabaseAdmin.from("community_chat_messages")
          .select("user_id,message_text,created_at")
          .eq("user_id", userId)
          .gte("created_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
          .order("created_at", { ascending: false })
          .limit(25)
      ]);

      if (moderationResult.error || historyResult.error) {
        logger.error({
          moderationError: moderationResult.error?.message,
          historyError: historyResult.error?.message
        }, "Community moderation state could not be verified");
        res.status(503).json({
          success: false,
          data: null,
          error: "Community safeguards are temporarily unavailable. Posting is paused; please retry shortly.",
          meta: {}
        });
        return;
      }

      const decision = evaluateCommunityMessage({
        messageText: trimmedText,
        userId: String(userId),
        recentMessages: historyResult.data || [],
        now: new Date(),
        isBanned: Boolean(moderationResult.data?.is_banned),
        mutedUntil: moderationResult.data?.muted_until || null
      });

      if (!decision.allowed) {
        const status = decision.code === "banned" ? 403
          : decision.code === "muted" || decision.code === "cooldown" ? 429
            : decision.code === "duplicate_message" ? 409
              : 422;
        res.status(status).json({
          success: false,
          data: null,
          error: decision.message || "Message rejected by community moderation.",
          code: decision.code,
          retry_after_ms: decision.retryAfterMs || null,
          meta: {}
        });
        return;
      }

      // Identity and role are derived from verified server-side auth, never request body fields.
      const name = String(user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Verified_Trader").trim().slice(0, 50);
      const role = user?.role === "admin" ? "desk_lead" : user?.role === "analyst" ? "analyst" : "trader";
      const record = {
        room_slug: String(room_slug).toLowerCase(),
        user_id: userId,
        display_name: name,
        badge_role: role,
        message_text: trimmedText,
        created_at: new Date().toISOString()
      };

      const { data, error } = await supabaseAdmin
        .from("community_chat_messages")
        .insert([record])
        .select()
        .single();

      if (error || !data) {
        const dbMessage = String(error?.message || "");
        logger.warn({ error: dbMessage, userId }, "Community chat persistence rejected");
        const status = dbMessage.includes("COMMUNITY_BANNED") ? 403
          : dbMessage.includes("COMMUNITY_MUTED") || dbMessage.includes("COMMUNITY_COOLDOWN") ? 429
            : dbMessage.includes("COMMUNITY_DUPLICATE") ? 409
              : 503;
        res.status(status).json({
          success: false,
          data: null,
          error: status === 503 ? "Message could not be saved. Nothing was posted; please retry." : "Community moderation rejected this message.",
          meta: {}
        });
        return;
      }

      void (async () => {
        try {
          await supabaseAdmin.from("crm_activities").insert([{
            owner_id: userId,
            activity_type: "community_message_posted",
            summary: "Posted in #" + record.room_slug + ": " + trimmedText.slice(0, 60),
            metadata_json: { room: record.room_slug, message_length: trimmedText.length }
          }]);
        } catch {
          // Community message persistence does not depend on CRM activity logging.
        }
      })();

      res.status(201).json({ success: true, data, error: null, meta: {} });
    } catch (err) {
      logger.error({ err }, "Unhandled error in CommunityController.postMessage");
      res.status(500).json({ success: false, data: null, error: "Internal server error posting community messages", meta: {} });
    }
  }

  static async moderate(req: Request, res: Response): Promise<void> {
    try {
      const user = (req as any).user;
      const actorId = user?.id || user?.sub;
      if (!actorId || !["admin", "moderator"].includes(String(user?.role || ""))) {
        res.status(403).json({ success: false, error: "Only community administrators and moderators may perform this action." });
        return;
      }

      const action = String(req.body?.action || "");
      const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 500) : "Community policy violation";
      const validUuid = (value: unknown): value is string =>
        typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

      if (action === "delete_message") {
        const messageId = req.body?.message_id;
        if (!validUuid(messageId)) {
          res.status(400).json({ success: false, error: "A valid message_id is required." });
          return;
        }
        const { data, error } = await supabaseAdmin.from("community_chat_messages")
          .delete().eq("id", messageId).select("id").maybeSingle();
        if (error) {
          logger.error({ error: error.message }, "Moderator message deletion failed");
          res.status(503).json({ success: false, error: "Message deletion could not be completed." });
          return;
        }
        if (!data) {
          res.status(404).json({ success: false, error: "Community message not found." });
          return;
        }
        res.status(200).json({ success: true, action, message_id: data.id });
        return;
      }

      const targetUserId = req.body?.user_id;
      if (!validUuid(targetUserId)) {
        res.status(400).json({ success: false, error: "A valid user_id is required." });
        return;
      }
      if (targetUserId === actorId) {
        res.status(400).json({ success: false, error: "Moderators cannot apply community sanctions to their own account." });
        return;
      }

      const { data: current, error: readError } = await supabaseAdmin.from("community_user_moderation")
        .select("is_banned,muted_until").eq("user_id", targetUserId).maybeSingle();
      if (readError) {
        logger.error({ error: readError.message }, "Moderation record read failed");
        res.status(503).json({ success: false, error: "Moderation status could not be read." });
        return;
      }

      let isBanned = Boolean(current?.is_banned);
      let mutedUntil: string | null = current?.muted_until || null;
      if (action === "ban_user") {
        isBanned = true;
        mutedUntil = null;
      } else if (action === "unban_user") {
        isBanned = false;
      } else if (action === "mute_user") {
        const duration = Number(req.body?.duration_minutes);
        if (!Number.isInteger(duration) || duration < 1 || duration > 10_080) {
          res.status(400).json({ success: false, error: "duration_minutes must be between 1 and 10080." });
          return;
        }
        mutedUntil = new Date(Date.now() + duration * 60_000).toISOString();
      } else if (action === "unmute_user") {
        mutedUntil = null;
      } else {
        res.status(400).json({ success: false, error: "Unsupported moderation action." });
        return;
      }

      const { data, error } = await supabaseAdmin.from("community_user_moderation").upsert({
        user_id: targetUserId,
        is_banned: isBanned,
        muted_until: mutedUntil,
        reason: reason || null,
        moderated_by: actorId,
        updated_at: new Date().toISOString()
      }, { onConflict: "user_id" }).select("user_id,is_banned,muted_until").single();

      if (error || !data) {
        logger.error({ error: error?.message, targetUserId, action }, "Community moderation update failed");
        res.status(503).json({ success: false, error: "Moderation status could not be saved." });
        return;
      }
      res.status(200).json({ success: true, action, data });
    } catch (err) {
      logger.error({ err }, "Unhandled error in CommunityController.moderate");
      res.status(500).json({ success: false, error: "Internal server error applying moderation action." });
    }
  }

}
