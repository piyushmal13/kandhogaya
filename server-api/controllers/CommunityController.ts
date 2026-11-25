/**
 * IFXTrades Community Chat & Persistent Forum Thread Controller
 * Supports live chat rooms AND persistent PostgreSQL / LibSQL (Turso) threads + replies + upvotes.
 */

import { Request, Response } from "express";
import crypto from "node:crypto";
import { supabaseAdmin } from "../utils/supabase";
import { logger } from "../config";
import { getOffloadClient, ensureOffloadSchema } from "../../src/lib/db/client";

interface CommunityMessage {
  id: string;
  room_slug: "general" | "xauusd" | "crypto" | "macro";
  user_id: string | null;
  display_name: string;
  badge_role: "trader" | "analyst" | "desk_lead" | "partner";
  message_text: string;
  created_at: string;
}

export interface ForumThread {
  id: string;
  category: "macro_discussion" | "prop_firms" | "algo_trading" | "broker_audits" | "execution_notes";
  title: string;
  snippet: string;
  author: string;
  upvotes: number;
  replies: number;
  tags: string[];
  created_at: string;
  reply_list?: Array<{ id: string; author: string; text: string; created_at: string }>;
}

const DEFAULT_FORUM_THREADS: ForumThread[] = [
  {
    id: "t-fomc-eurusd",
    category: "macro_discussion",
    title: "FOMC Dot Plot Repricing: EURUSD & DXY Yield Spread Watching Ahead of Thursday",
    snippet: "With US 2Y yields holding firm ahead of central bank commentary, intraday spread sensitivity on EUR/USD peaks during the first 15 minutes of NY overlap.",
    author: "IFX_MacroDesk",
    upvotes: 18,
    replies: 2,
    tags: ["EURUSD", "FOMC", "Yields"],
    created_at: "2026-11-24T10:00:00Z",
    reply_list: [
      { id: "r-1", author: "RiskArchitect", text: "Cut base position risk by 50% if executing within 30 minutes of FOMC release.", created_at: "2026-11-24T11:10:00Z" },
      { id: "r-2", author: "SystematicFX", text: "Spread filter set to 1.8 pips max on MQL5 bridge ahead of 14:00 EST.", created_at: "2026-11-24T12:05:00Z" },
    ],
  },
  {
    id: "t-prop-drawdown",
    category: "prop_firms",
    title: "Enforcing Hard Daily Drawdown Limits Below 4.5% During NFP Releases",
    snippet: "Best practice: pause all intraday grid or breakout Expert Advisors 15 minutes before US payrolls. Negative slippage alone can eat 1.5% on thin books.",
    author: "RiskArchitect",
    upvotes: 27,
    replies: 1,
    tags: ["PropFirms", "NFP", "Drawdown"],
    created_at: "2026-11-23T14:30:00Z",
    reply_list: [
      { id: "r-3", author: "QuantDesk_LDN", text: "Agreed. Also tracking post-loss cooldown inside Tradebook eliminates revenge sizing.", created_at: "2026-11-23T15:20:00Z" },
    ],
  },
  {
    id: "t-xauusd-liquidity",
    category: "execution_notes",
    title: "XAUUSD Raw Spread Audits Across Major ECN Brokers During London Open",
    snippet: "Comparing all-in round-turn cost (quoted raw spread + $6-$7 commission + average market order fill slippage) for gold scalping EAs.",
    author: "ExecutionAudit",
    upvotes: 15,
    replies: 0,
    tags: ["XAUUSD", "ECN", "Slippage"],
    created_at: "2026-11-22T09:15:00Z",
    reply_list: [],
  },
];

const FALLBACK_MESSAGES: Record<string, CommunityMessage[]> = {
  general: [
    {
      id: "cm-gen-1",
      room_slug: "general",
      user_id: null,
      display_name: "IFX_DeskLead",
      badge_role: "desk_lead",
      message_text: "Welcome to the IFXTrades Quantitative Discussion Floor. All strategy notes require clear risk rules; zero signal-selling or external promo links.",
      created_at: new Date(Date.now() - 3600000).toISOString(),
    },
  ],
  xauusd: [
    {
      id: "cm-xau-1",
      room_slug: "xauusd",
      user_id: null,
      display_name: "IFX_GoldDesk",
      badge_role: "analyst",
      message_text: "Monitoring London AM fix liquidity and US10Y real yields around XAUUSD key intraday levels.",
      created_at: new Date(Date.now() - 3200000).toISOString(),
    },
  ],
  crypto: [
    {
      id: "cm-btc-1",
      room_slug: "crypto",
      user_id: null,
      display_name: "IFX_CryptoDesk",
      badge_role: "analyst",
      message_text: "Tracking spot ETF net flows and perp funding basis divergence across BTCUSD and ETHUSD.",
      created_at: new Date(Date.now() - 2800000).toISOString(),
    },
  ],
  macro: [
    {
      id: "cm-mac-1",
      room_slug: "macro",
      user_id: null,
      display_name: "IFX_MacroDesk",
      badge_role: "desk_lead",
      message_text: "Review upcoming central bank rate paths and Tier-1 CPI/NFP release calendars before sizing positions.",
      created_at: new Date(Date.now() - 2400000).toISOString(),
    },
  ],
};

const userLastPostMap = new Map<string, number>();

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
  /\bdouble\s+your\s+(btc|crypto|money)\b/i,
];

function containsSpam(text: string): boolean {
  return SPAM_PATTERNS.some((p) => p.test(text));
}

async function ensureForumTable(): Promise<boolean> {
  const client = getOffloadClient();
  if (!client) return false;
  try {
    await client.execute(
      `CREATE TABLE IF NOT EXISTS community_forum_threads (
        id TEXT PRIMARY KEY,
        category TEXT NOT NULL,
        title TEXT NOT NULL,
        snippet TEXT NOT NULL,
        author TEXT NOT NULL,
        upvotes INTEGER NOT NULL DEFAULT 1,
        replies INTEGER NOT NULL DEFAULT 0,
        tags_json TEXT NOT NULL DEFAULT '[]',
        reply_list_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL
      )`
    );
    return true;
  } catch {
    return false;
  }
}

export class CommunityController {
  static async getThreads(_req: Request, res: Response): Promise<void> {
    try {
      await ensureOffloadSchema();
      const client = getOffloadClient();
      const hasTable = await ensureForumTable();

      let dbThreads: ForumThread[] = [];
      if (client && hasTable) {
        const result = await client.execute(
          `SELECT * FROM community_forum_threads ORDER BY created_at DESC LIMIT 60`
        );
        dbThreads = (result.rows || []).map((row: any) => ({
          id: String(row.id),
          category: row.category as ForumThread["category"],
          title: String(row.title),
          snippet: String(row.snippet),
          author: String(row.author),
          upvotes: Number(row.upvotes || 1),
          replies: Number(row.replies || 0),
          tags: JSON.parse(String(row.tags_json || "[]")),
          reply_list: JSON.parse(String(row.reply_list_json || "[]")),
          created_at: String(row.created_at),
        }));
      }

      const merged = [...dbThreads, ...DEFAULT_FORUM_THREADS];
      res.status(200).json({
        success: true,
        data: merged,
        error: null,
        meta: { count: merged.length, persistent: Boolean(client && hasTable) },
      });
    } catch (err: any) {
      res.status(200).json({
        success: true,
        data: DEFAULT_FORUM_THREADS,
        error: null,
        meta: { fallback: true },
      });
    }
  }

  static async createThread(req: Request, res: Response): Promise<void> {
    try {
      const user = (req as any).user;
      const userId = user?.id || user?.sub || null;
      if (!userId) {
        res.status(401).json({ success: false, data: null, error: "Sign in to open a forum discussion.", meta: {} });
        return;
      }

      const { title, snippet, category = "execution_notes" } = req.body || {};
      const cleanTitle = String(title || "").trim();
      const cleanSnippet = String(snippet || "").trim();

      if (cleanTitle.length < 8) {
        res.status(400).json({ success: false, data: null, error: "Discussion title must be at least 8 characters.", meta: {} });
        return;
      }

      if (containsSpam(cleanTitle) || containsSpam(cleanSnippet)) {
        res.status(400).json({
          success: false,
          data: null,
          error: "Anti-Spam Shield: External links, DMs, and signal selling are prohibited.",
          meta: {},
        });
        return;
      }

      const author = user?.email ? String(user.email).split("@")[0] : "Verified_Trader";
      const validCats = ["macro_discussion", "prop_firms", "algo_trading", "broker_audits", "execution_notes"];
      const cat = (validCats.includes(category) ? category : "execution_notes") as ForumThread["category"];

      const thread: ForumThread = {
        id: `thr_${crypto.randomUUID()}`,
        category: cat,
        title: cleanTitle,
        snippet: cleanSnippet || "Discussion opened.",
        author,
        upvotes: 1,
        replies: 0,
        tags: [cat.replace("_", " ").toUpperCase()],
        created_at: new Date().toISOString(),
        reply_list: [],
      };

      const client = getOffloadClient();
      const hasTable = await ensureForumTable();
      if (client && hasTable) {
        await client.execute({
          sql: `INSERT INTO community_forum_threads (id, category, title, snippet, author, upvotes, replies, tags_json, reply_list_json, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            thread.id,
            thread.category,
            thread.title,
            thread.snippet,
            thread.author,
            thread.upvotes,
            0,
            JSON.stringify(thread.tags),
            "[]",
            thread.created_at,
          ],
        });
      }

      res.status(201).json({ success: true, data: thread, error: null, meta: {} });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Failed creating thread", meta: {} });
    }
  }

  static async upvoteThread(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id;
      const client = getOffloadClient();
      const hasTable = await ensureForumTable();
      if (client && hasTable && id) {
        await client.execute({
          sql: `UPDATE community_forum_threads SET upvotes = upvotes + 1 WHERE id = ?`,
          args: [id],
        });
      }
      res.status(200).json({ success: true, data: { id, upvoted: true }, error: null, meta: {} });
    } catch {
      res.status(200).json({ success: true, data: { id: req.params.id, upvoted: true }, error: null, meta: {} });
    }
  }

  static async getMessages(req: Request, res: Response): Promise<void> {
    try {
      const roomSlug = String(req.query.room_slug || "general").toLowerCase() as CommunityMessage["room_slug"];
      const validRooms = ["general", "xauusd", "crypto", "macro"];
      const activeRoom = validRooms.includes(roomSlug) ? roomSlug : "general";
      const limit = Math.min(Math.max(parseInt(String(req.query.limit || "50"), 10) || 50, 1), 100);

      try {
        const { data, error } = await supabaseAdmin
          .from("community_chat_messages")
          .select("*")
          .eq("room_slug", activeRoom)
          .order("created_at", { ascending: true })
          .limit(limit);

        if (error || !data || data.length === 0) {
          const fallback = FALLBACK_MESSAGES[activeRoom] || FALLBACK_MESSAGES.general;
          res.status(200).json({
            success: true,
            data: fallback,
            error: null,
            meta: { room: activeRoom, count: fallback.length, fallback: true },
          });
          return;
        }

        res.status(200).json({
          success: true,
          data,
          error: null,
          meta: { room: activeRoom, count: data.length, fallback: false },
        });
      } catch {
        const fallback = FALLBACK_MESSAGES[activeRoom] || FALLBACK_MESSAGES.general;
        res.status(200).json({
          success: true,
          data: fallback,
          error: null,
          meta: { room: activeRoom, count: fallback.length, fallback: true },
        });
      }
    } catch (err: any) {
      logger.error({ err }, "Unhandled error in CommunityController.getMessages");
      res.status(500).json({
        success: false,
        data: null,
        error: "Internal server error fetching community messages",
        meta: {},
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
          error: "Unauthorized: Authentication required to post in trader chat",
          meta: {},
        });
        return;
      }

      const { room_slug, message_text, display_name, badge_role } = req.body || {};

      const validRooms = ["general", "xauusd", "crypto", "macro"];
      if (!room_slug || !validRooms.includes(String(room_slug).toLowerCase())) {
        res.status(400).json({
          success: false,
          data: null,
          error: "Invalid room_slug. Must be one of: general, xauusd, crypto, macro",
          meta: {},
        });
        return;
      }

      const trimmedText = typeof message_text === "string" ? message_text.trim() : "";
      if (trimmedText.length < 1 || trimmedText.length > 1000) {
        res.status(400).json({
          success: false,
          data: null,
          error: "Message must be between 1 and 1000 characters",
          meta: {},
        });
        return;
      }

      const lastPostTime = userLastPostMap.get(userId);
      if (lastPostTime && Date.now() - lastPostTime < 3000) {
        res.status(429).json({
          success: false,
          data: null,
          error: "Anti-Spam Shield: Please wait 3 seconds before posting another message",
          meta: {},
        });
        return;
      }

      if (containsSpam(trimmedText)) {
        res.status(400).json({
          success: false,
          data: null,
          error: "Anti-Spam Shield: External contact links, signal selling, and solicitations are forbidden in desk rooms",
          meta: {},
        });
        return;
      }

      userLastPostMap.set(userId, Date.now());

      const name =
        typeof display_name === "string" && display_name.trim()
          ? display_name.trim().slice(0, 50)
          : user?.email
          ? user.email.split("@")[0]
          : "Verified_Trader";

      const validBadges = ["trader", "analyst", "desk_lead", "partner"];
      const userRole = user?.role === "admin" ? "desk_lead" : "trader";
      const role = validBadges.includes(badge_role) ? badge_role : userRole;

      const activeRoom = String(room_slug).toLowerCase() as CommunityMessage["room_slug"];
      const record: CommunityMessage = {
        id: `cm_${crypto.randomUUID()}`,
        room_slug: activeRoom,
        user_id: userId,
        display_name: name,
        badge_role: role,
        message_text: trimmedText,
        created_at: new Date().toISOString(),
      };

      try {
        const { data, error } = await supabaseAdmin
          .from("community_chat_messages")
          .insert([{
            room_slug: record.room_slug,
            user_id: record.user_id,
            display_name: record.display_name,
            badge_role: record.badge_role,
            message_text: record.message_text,
            created_at: record.created_at,
          }])
          .select()
          .single();

        if (!error && data) {
          res.status(201).json({ success: true, data, error: null, meta: { persistent: true } });
          return;
        }
      } catch {
        // Fallback to in-memory room buffer / Turso offload when Supabase table unavailable
      }

      if (!FALLBACK_MESSAGES[activeRoom]) FALLBACK_MESSAGES[activeRoom] = [];
      FALLBACK_MESSAGES[activeRoom].push(record);
      res.status(201).json({
        success: true,
        data: record,
        error: null,
        meta: { persistent: false, fallback: true },
      });
    } catch (err: any) {
      logger.error({ err }, "Unhandled error in CommunityController.postMessage");
      res.status(500).json({
        success: false,
        data: null,
        error: "Internal server error posting community message",
        meta: {},
      });
    }
  }
}
