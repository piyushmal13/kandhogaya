/**
 * IFXTrades — Community Chat Controller
 * Location: server-api/controllers/CommunityController.ts
 * 
 * Handles multi-room trader network messaging (general, xauusd, crypto, macro)
 * with strict validation, standard response envelopes, and resilient fallbacks.
 */

import { Request, Response } from "express";
import { supabaseAdmin } from "../utils/supabase";
import { logger } from "../config";

interface CommunityMessage {
  id: string;
  room_slug: "general" | "xauusd" | "crypto" | "macro";
  user_id: string | null;
  display_name: string;
  badge_role: "trader" | "analyst" | "desk_lead" | "partner";
  message_text: string;
  created_at: string;
}

// Anti-Spam timestamp cache per user
const userLastPostMap = new Map<string, number>();

// Prohibited spam and phishing regexes
const SPAM_PATTERNS = [
  /t\.me\//i,
  /telegram\.me/i,
  /wa\.me/i,
  /whatsapp/i,
  /\bdm\s+me\b/i,
  /\bguaranteed\s+returns?\b/i,
  /\bguaranteed\s+profits?\b/i,
  /\bfree\s+signals?\b/i,
  /\binvestment\s+scheme\b/i,
  /\bdouble\s+your\s+(btc|crypto|money)\b/i
];

export class CommunityController {
  static async getMessages(req: Request, res: Response): Promise<void> {
    try {
      const requestedRoom = String(req.query.room_slug || "general").toLowerCase();
      const validRooms = ["general", "xauusd", "crypto", "macro"];
      if (!validRooms.includes(requestedRoom)) {
        res.status(400).json({
          success: false,
          data: [],
          error: "Invalid room_slug. Must be one of: general, xauusd, crypto, macro",
          meta: {}
        });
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
        logger.error({ error: error.message, room: requestedRoom }, "Could not load community chat messages");
        res.status(503).json({
          success: false,
          data: [],
          error: "Community messages are temporarily unavailable.",
          meta: { room: requestedRoom, count: 0 }
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: data || [],
        error: null,
        meta: { room: requestedRoom, count: data?.length || 0 }
      });
    } catch (err) {
      logger.error({ err }, "Unhandled error in CommunityController.getMessages");
      res.status(500).json({
        success: false,
        data: [],
        error: "Unable to load community messages.",
        meta: {}
      });
    }
  }

  static async postMessage(req: Request, res: Response): Promise<void> {
    try {
      const user = (req as any).user;
      const userId = user?.id || user?.sub || null;
      if (!userId) {
        res.status(401).json({
          success: false,
          data: null,
          error: "Authentication is required to post a community message.",
          meta: {}
        });
        return;
      }

      const { room_slug, message_text, display_name } = req.body || {};
      const validRooms = ["general", "xauusd", "crypto", "macro"];
      const room = typeof room_slug === "string" ? room_slug.toLowerCase() : "";

      if (!validRooms.includes(room)) {
        res.status(400).json({
          success: false,
          data: null,
          error: "Invalid room_slug. Must be one of: general, xauusd, crypto, macro",
          meta: {}
        });
        return;
      }

      const trimmedText = typeof message_text === "string" ? message_text.trim() : "";
      if (trimmedText.length < 1 || trimmedText.length > 1000) {
        res.status(400).json({
          success: false,
          data: null,
          error: "Message must be between 1 and 1000 characters",
          meta: {}
        });
        return;
      }

      const lastPostTime = userLastPostMap.get(userId);
      if (lastPostTime && Date.now() - lastPostTime < 3000) {
        res.status(429).json({
          success: false,
          data: null,
          error: "Please wait 3 seconds before posting another message.",
          meta: {}
        });
        return;
      }

      for (const pattern of SPAM_PATTERNS) {
        if (pattern.test(trimmedText)) {
          res.status(400).json({
            success: false,
            data: null,
            error: "External contact links, signal selling and solicitations are not permitted in community rooms.",
            meta: {}
          });
          return;
        }
      }

      const name = typeof display_name === "string" && display_name.trim()
        ? display_name.trim().slice(0, 50)
        : (user?.email ? user.email.split("@")[0] : "Trader");

      // A caller cannot award themselves an analyst, partner or desk-lead badge.
      const role = user?.role === "admin"
        ? "desk_lead"
        : user?.role === "analyst"
          ? "analyst"
          : user?.role === "partner"
            ? "partner"
            : "trader";

      const record = {
        room_slug: room,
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
        logger.error({ error: error?.message, room }, "Community message was not persisted");
        res.status(503).json({
          success: false,
          data: null,
          error: "Your message could not be saved. Please try again.",
          meta: {}
        });
        return;
      }

      userLastPostMap.set(userId, Date.now());

      // Engagement activity is supplementary and does not affect message persistence.
      void (async () => {
        try {
          await supabaseAdmin.from("crm_activities").insert([{
            owner_id: userId,
            activity_type: "community_message_posted",
            summary: `Posted in #${room}: "${trimmedText.slice(0, 60)}..."`,
            metadata_json: { room, message_length: trimmedText.length }
          }]);
        } catch (activityError) {
          logger.warn({ err: activityError }, "Community engagement activity sync skipped");
        }
      })();

      res.status(201).json({
        success: true,
        data,
        error: null,
        meta: { persisted: true }
      });
    } catch (err) {
      logger.error({ err }, "Unhandled error in CommunityController.postMessage");
      res.status(503).json({
        success: false,
        data: null,
        error: "Your message could not be saved. Please try again.",
        meta: {}
      });
    }
  }

}
