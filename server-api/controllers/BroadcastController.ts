import { Request, Response } from "express";
import crypto from "node:crypto";
import { supabaseAdmin as supabase } from "../utils/supabase";
import { BRANDING } from "../../src/constants/branding";
import { generateHumanDeskBrief } from "../services/humanDeskBrain";
import { verifyCrmEndpointAccess } from "../utils/crmAccess";
import { ensureOffloadSchema, getOffloadClient } from "../../src/lib/db/client";
import { refreshFreeNewsWire, readWireArchiveItems } from "../services/freeNewsWireService";
import { getLiveEconomicCalendar } from "../services/liveCalendarService";
import { getLiveMultiAssetBoard } from "../services/liveOhlcvService";
import { containsForbiddenBranding, sanitizeEditorialText } from "../services/validationPipeline";
import {
  readSocialMemory,
  isDuplicateSocialHeadline,
  selectAdaptiveHookStrategy,
  appendSocialDispatchRecord,
  type SocialHookStyle,
  type SocialDispatchMemoryRecord,
} from "../services/socialMemoryService";

export interface BroadcastPayload {
  channel: "ALL" | "TELEGRAM" | "WHATSAPP" | "LINKEDIN" | "SOCIAL" | "POSTIZ";
  type: "daily_brief" | "macro_alert" | "calendar_alert" | "webinar_alert" | "tradebook_spotlight" | "custom";
  headline?: string;
  body?: string;
  target_override?: string;
  cta_url?: string;
  priority?: "HIGH" | "MEDIUM" | "LOW";
}

async function publishToLinkedIn(commentary: string): Promise<{ sent: boolean; post_id?: string; error?: string }> {
  const token = (process.env.LINKEDIN_ACCESS_TOKEN || "").trim();
  if (!token) {
    return { sent: false, error: "LINKEDIN_ACCESS_TOKEN not configured." };
  }

  try {
    let authorUrn = (process.env.LINKEDIN_AUTHOR_URN || "").trim();
    if (!authorUrn) {
      const meRes = await fetch("https://api.linkedin.com/v2/userinfo", {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(4000),
      });
      if (meRes.ok) {
        const meJson: any = await meRes.json();
        if (meJson?.sub) authorUrn = `urn:li:person:${meJson.sub}`;
      }
    }

    if (!authorUrn) {
      return { sent: false, error: "Set LINKEDIN_AUTHOR_URN or grant openid profile scope." };
    }

    const liRes = await fetch("https://api.linkedin.com/rest/posts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
        "LinkedIn-Version": "202411",
      },
      body: JSON.stringify({
        author: authorUrn,
        commentary: commentary.slice(0, 2900),
        visibility: "PUBLIC",
        distribution: {
          feedDistribution: "MAIN_FEED",
          targetEntities: [],
          thirdPartyDistributionChannels: [],
        },
        lifecycleState: "PUBLISHED",
        isReshareDisabledByAuthor: false,
      }),
      signal: AbortSignal.timeout(6500),
    });

    if (liRes.ok || liRes.status === 201) {
      const postId = liRes.headers.get("x-restli-id") || `li_${Date.now()}`;
      return { sent: true, post_id: postId };
    }
    const errText = await liRes.text();
    return { sent: false, error: `LinkedIn API (${liRes.status}): ${errText.slice(0, 160)}` };
  } catch (err: any) {
    return { sent: false, error: err?.message || "LinkedIn request failed" };
  }
}

async function authorizeAdmin(req: Request, res: Response): Promise<boolean> {
  const verdict = await verifyCrmEndpointAccess(req, { permission: "broadcast" });
  if (!verdict.ok) {
    res.status(verdict.status).json({
      success: false,
      error: verdict.error || "Unauthorized",
      data: null,
    });
    return false;
  }
  return true;
}

export type TelegramTeamRole =
  | "auto"
  | "news_wire_editor"
  | "market_forecast"
  | "calendar_risk_officer"
  | "multi_market_pulse"
  | "commercial_desk_director";

function escapeTgHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function ensureTelegramTeamTable() {
  try {
    await ensureOffloadSchema();
    const client = getOffloadClient();
    if (!client) return null;
    await client.execute(`
      CREATE TABLE IF NOT EXISTS crm_telegram_team_logs (
        dedup_key TEXT PRIMARY KEY,
        role TEXT NOT NULL,
        asset_scope TEXT NOT NULL DEFAULT 'ALL',
        headline TEXT NOT NULL,
        message_id TEXT,
        status TEXT NOT NULL DEFAULT 'sent',
        sent_at TEXT NOT NULL
      )
    `);
    return client;
  } catch {
    return null;
  }
}

const TELEGRAM_SETTINGS_KEY = "ifx_telegram_settings_v1";
const TELEGRAM_PROMOS_KEY = "ifx_telegram_promo_queue_v1";
export const CANONICAL_TELEGRAM_GROUP_ID = "-1001650734043";

export interface SavedTelegramSettings {
  target_chat_id: string;
  target_title: string | null;
  auto_live: boolean;
  updated_at: string | null;
}

export interface ScheduledTelegramPromo {
  id: string;
  headline: string;
  body: string;
  link_url: string;
  cta_label: string;
  scheduled_at: string | null;
  status: "queued" | "sent" | "failed";
  sent_at?: string | null;
  message_id?: string | null;
  created_at: string;
}

let memoryPromoQueue: ScheduledTelegramPromo[] = [];

async function readPromoQueue(): Promise<ScheduledTelegramPromo[]> {
  try {
    const client = await ensureTelegramSettingsTable();
    if (client) {
      const rs = await client.execute({
        sql: `SELECT value_json FROM admin_settings WHERE key = ? LIMIT 1`,
        args: [TELEGRAM_PROMOS_KEY],
      });
      const raw = rs.rows?.[0]?.value_json ? String(rs.rows[0].value_json) : "";
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          memoryPromoQueue = parsed as ScheduledTelegramPromo[];
          return memoryPromoQueue;
        }
      }
    }
  } catch {
    // fallback
  }
  if (supabase) {
    try {
      const { data } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", TELEGRAM_PROMOS_KEY)
        .maybeSingle();
      if (Array.isArray(data?.value)) {
        memoryPromoQueue = data.value as ScheduledTelegramPromo[];
        return memoryPromoQueue;
      }
    } catch {
      // non-fatal
    }
  }
  return memoryPromoQueue;
}

async function writePromoQueue(items: ScheduledTelegramPromo[]): Promise<void> {
  const capped = items.slice(0, 60);
  memoryPromoQueue = capped;
  try {
    const client = await ensureTelegramSettingsTable();
    if (client) {
      await client.execute({
        sql: `INSERT OR REPLACE INTO admin_settings (key, value_json, updated_at) VALUES (?, ?, ?)`,
        args: [TELEGRAM_PROMOS_KEY, JSON.stringify(capped), new Date().toISOString()],
      });
    }
  } catch {
    // non-fatal
  }
  if (supabase) {
    try {
      await supabase
        .from("site_settings")
        .upsert({ key: TELEGRAM_PROMOS_KEY, value: capped }, { onConflict: "key" });
    } catch {
      // non-fatal
    }
  }
}

let cachedTgSettings: { expiresAt: number; value: SavedTelegramSettings } | null = null;

/**
 * Accepts numeric IDs (-100...), @handles, t.me/c/<group>/<msg> links,
 * Telegram Web hashes (#-100...), or public t.me/<username> links.
 * Rejects private invite links (t.me/+...) which Telegram Bot API cannot target directly.
 */
export function normalizeTelegramTargetInput(raw: string): string {
  const clean = (raw || "").trim();
  if (!clean) return "";
  if (/^-?\d+$/.test(clean)) return clean;
  if (/^@[A-Za-z0-9_]{4,}$/.test(clean)) return clean;

  const webHash = clean.match(/#(-?\d{6,})/);
  if (webHash?.[1]) return webHash[1];

  const privatePost = clean.match(/t\.me\/c\/(\d+)(?:\/\d+)?/i);
  if (privatePost?.[1]) return `-100${privatePost[1]}`;

  if (/t\.me\/(?:\+|joinchat\/)/i.test(clean)) {
    return "";
  }

  const publicUrl = clean.match(/^(?:https?:\/\/)?(?:t\.me|telegram\.me)\/([A-Za-z0-9_]{4,})(?:[/?#].*)?$/i);
  if (publicUrl?.[1] && publicUrl[1].toLowerCase() !== "c") {
    return `@${publicUrl[1]}`;
  }
  return "";
}

async function ensureTelegramSettingsTable() {
  try {
    await ensureOffloadSchema();
    const client = getOffloadClient();
    if (!client) return null;
    await client.execute(
      `CREATE TABLE IF NOT EXISTS admin_settings (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`
    );
    return client;
  } catch {
    return null;
  }
}

async function readSavedTelegramSettings(forceRefresh = false): Promise<SavedTelegramSettings> {
  if (!forceRefresh && cachedTgSettings && Date.now() < cachedTgSettings.expiresAt) {
    return cachedTgSettings.value;
  }
  const fallback: SavedTelegramSettings = {
    target_chat_id: "",
    target_title: null,
    auto_live: process.env.BROADCAST_AUTO_LIVE !== "false",
    updated_at: null,
  };

  try {
    const client = await ensureTelegramSettingsTable();
    if (client) {
      const rs = await client.execute({
        sql: `SELECT value_json FROM admin_settings WHERE key = ? LIMIT 1`,
        args: [TELEGRAM_SETTINGS_KEY],
      });
      const raw = rs.rows?.[0]?.value_json ? String(rs.rows[0].value_json) : "";
      if (raw) {
        const val = JSON.parse(raw) as Record<string, unknown>;
        const tid = normalizeTelegramTargetInput(String(val.target_chat_id || ""));
        if (tid || typeof val.auto_live === "boolean") {
          const resolved: SavedTelegramSettings = {
            target_chat_id: tid,
            target_title: typeof val.target_title === "string" ? val.target_title : null,
            auto_live: typeof val.auto_live === "boolean" ? val.auto_live : fallback.auto_live,
            updated_at: typeof val.updated_at === "string" ? val.updated_at : null,
          };
          cachedTgSettings = { expiresAt: Date.now() + 15_000, value: resolved };
          return resolved;
        }
      }
    }
  } catch {
    // fallback to Supabase
  }

  if (!supabase) return fallback;
  try {
    const { data, error } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", TELEGRAM_SETTINGS_KEY)
      .maybeSingle();
    if (!error && data?.value && typeof data.value === "object") {
      const val = data.value as Record<string, unknown>;
      const resolved: SavedTelegramSettings = {
        target_chat_id: normalizeTelegramTargetInput(String(val.target_chat_id || "")),
        target_title: typeof val.target_title === "string" ? val.target_title : null,
        auto_live: typeof val.auto_live === "boolean" ? val.auto_live : fallback.auto_live,
        updated_at: typeof val.updated_at === "string" ? val.updated_at : null,
      };
      cachedTgSettings = { expiresAt: Date.now() + 15_000, value: resolved };
      return resolved;
    }
  } catch {
    // Non-fatal read fallback
  }
  return fallback;
}

async function saveTelegramSettings(
  partial: Partial<SavedTelegramSettings>
): Promise<SavedTelegramSettings> {
  const prev = await readSavedTelegramSettings(true);
  const next: SavedTelegramSettings = {
    target_chat_id:
      partial.target_chat_id !== undefined
        ? normalizeTelegramTargetInput(partial.target_chat_id)
        : prev.target_chat_id,
    target_title: partial.target_title !== undefined ? partial.target_title : prev.target_title,
    auto_live: partial.auto_live !== undefined ? partial.auto_live : prev.auto_live,
    updated_at: new Date().toISOString(),
  };
  cachedTgSettings = { expiresAt: Date.now() + 15_000, value: next };

  try {
    const client = await ensureTelegramSettingsTable();
    if (client) {
      await client.execute({
        sql: `INSERT OR REPLACE INTO admin_settings (key, value_json, updated_at) VALUES (?, ?, ?)`,
        args: [TELEGRAM_SETTINGS_KEY, JSON.stringify(next), next.updated_at || new Date().toISOString()],
      });
    }
  } catch {
    // non-fatal Turso persist
  }

  if (supabase) {
    try {
      await supabase
        .from("site_settings")
        .upsert({ key: TELEGRAM_SETTINGS_KEY, value: next }, { onConflict: "key" });
    } catch {
      // Non-fatal persistence
    }
  }
  return next;
}

function toSingleLineSeriousHeadline(raw: string, maxLen = 120): string {
  const cleaned = sanitizeEditorialText(raw || "", maxLen + 40)
    .replace(/\s+/g, " ")
    .replace(/^(breaking|urgent|alert|news)\s*[:\-–—|]+\s*/i, "")
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  const sliced = cleaned.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(" ");
  return `${(lastSpace > 45 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

/**
 * Resolves the numerical chat ID or public @handle.
 * Checks explicit target, CRM-persisted target in site_settings, valid env target,
 * and auto-discovers + persists group/channel chats via Telegram getUpdates.
 */
async function resolveTelegramChatId(
  token: string,
  requestedTarget?: string,
  options?: { forceDiscover?: boolean }
): Promise<{ chatId: string; title?: string; source: "override" | "crm_saved" | "env" | "get_updates" | "unresolved" }> {
  const normalizedRequest = normalizeTelegramTargetInput(requestedTarget || "");
  if (!options?.forceDiscover && normalizedRequest) {
    return { chatId: normalizedRequest, source: "override" };
  }

  const saved = await readSavedTelegramSettings();
  const normalizedEnv = normalizeTelegramTargetInput(process.env.TELEGRAM_CHANNEL_ID || "");

  if (!options?.forceDiscover && saved.target_chat_id) {
    return {
      chatId: saved.target_chat_id,
      title: saved.target_title || undefined,
      source: "crm_saved",
    };
  }

  if (!options?.forceDiscover && normalizedEnv) {
    return { chatId: normalizedEnv, source: "env" };
  }

  if (token && token.includes(":")) {
    try {
      const res = await fetch(
        `https://api.telegram.org/bot${token}/getUpdates?limit=30&allowed_updates=${encodeURIComponent(JSON.stringify(["message", "channel_post", "my_chat_member", "chat_member"]))}`,
        { signal: AbortSignal.timeout(4000) }
      );
      const json: any = await res.json();
      if (json.ok && Array.isArray(json.result) && json.result.length > 0) {
        let fallbackPrivate: { chatId: string; title?: string } | null = null;
        for (let i = json.result.length - 1; i >= 0; i--) {
          const u = json.result[i];
          const chat =
            u.message?.forward_from_chat ||
            u.message?.forward_origin?.chat ||
            u.channel_post?.chat ||
            u.my_chat_member?.chat ||
            u.chat_member?.chat ||
            u.message?.chat;
          if (!chat?.id) continue;
          const chatType = String(chat.type || "").toLowerCase();
          const chatTitle = String(chat.title || chat.username || "").trim() || undefined;
          if (chatType === "supergroup" || chatType === "channel" || chatType === "group") {
            await saveTelegramSettings({
              target_chat_id: String(chat.id),
              target_title: chatTitle || null,
            });
            return { chatId: String(chat.id), title: chatTitle, source: "get_updates" };
          }
          if (!fallbackPrivate) {
            fallbackPrivate = { chatId: String(chat.id), title: chatTitle };
          }
        }
        if (fallbackPrivate && options?.forceDiscover) {
          return { chatId: fallbackPrivate.chatId, title: fallbackPrivate.title, source: "get_updates" };
        }
      }
    } catch {
      // Non-blocking
    }
  }

  if (saved.target_chat_id) {
    return { chatId: saved.target_chat_id, title: saved.target_title || undefined, source: "crm_saved" };
  }
  if (normalizedEnv) {
    return { chatId: normalizedEnv, source: "env" };
  }

  return {
    chatId: CANONICAL_TELEGRAM_GROUP_ID,
    title: "IFXTrades Desk Community (-1001650734043)",
    source: "crm_saved",
  };
}

export class BroadcastController {
  /**
   * Generates formatted message strings for Telegram (HTML) and WhatsApp (Markdown)
   */
  static formatMessageContent(type: string, options: {
    headline?: string;
    body?: string;
    cta_url?: string;
    macroItem?: any;
    calendarEvents?: any[];
  }) {
    const todayStr = new Date().toLocaleDateString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
      year: "numeric"
    });

    if (type === "daily_brief") {
      const headline = options.headline || "IFX DESK — INSTITUTIONAL MARKET BRIEFING";
      const customBody = options.body || "Focus on scheduled central bank policy releases, G10 yield differentials, and spread hygiene across London and New York session overlaps.";

      const telegram = `<b>${headline}</b>\n<i>${todayStr} | IFXTrades Market Desk</i>\n\n${customBody}\n\n<b>Risk Note:</b> Maintain hard stop-losses and check high-impact economic release times before sizing.\n\n<a href="https://www.ifxtrades.com/intelligence">Live Macro Intelligence</a> | <a href="https://www.ifxtrades.com/calendar">Economic Calendar</a>`;

      const whatsapp = `*${headline}*\n_${todayStr} | IFXTrades Market Desk_\n\n${customBody}\n\n*Risk Note:* Verify economic calendar releases and preserve hard daily drawdown limits.\n\n*Macro Intelligence:* https://www.ifxtrades.com/intelligence\n*Tradebook:* https://www.ifxtrades.com/journal`;

      const social = `${headline}\n\n${customBody}\n\nRead Macro Intelligence + Desk Scenario Briefs: https://www.ifxtrades.com/intelligence\n#Forex #XAUUSD #Trading #IFXTrades`;

      return { headline, telegram, whatsapp, social };
    }

    if (type === "tradebook_spotlight") {
      const headline = options.headline || "STOP LOSING $1,000+ TO REPEAT NO-SL & TILT MISTAKES";
      const customBody =
        options.body ||
        "IFX Tradebook Pro gives you thumb-fast MT5-style execution logging, Read-Only MT5 Investor Bridge & Gateway EA sync, automated stop-loss guardrails, monthly performance tear-sheets, and WhatsApp/Telegram alerts — $10 per 30 days (2-ticket demo preview included).";

      const telegram = `<b>[TRADEBOOK BRIEF] ${headline}</b>\n\n${customBody}\n\n- Encrypted MT5 Sync\n- Pre-News WhatsApp/Telegram Alerts\n- Prop-Firm Drawdown Guardrails\n\nLink: <a href="https://www.ifxtrades.com/journal">Explore Tradebook Pro Now</a>`;

      const whatsapp = `*[TRADEBOOK BRIEF] ${headline}*\n\n${customBody}\n\n- Read-Only MT5 Sync + 2-Ticket Demo\n- Pre-News Catalyst Alerts (15m early)\n- $10/30d Pro Pass\n\n*Open Tradebook Pro:* https://www.ifxtrades.com/journal`;

      const social = `${headline}\n\n${customBody}\n\nUnlock Tradebook Pro ($10/mo): https://www.ifxtrades.com/journal\n#TradingJournal #MT5 #ForexTraders #RiskManagement`;

      return { headline, telegram, whatsapp, social };
    }

    if (type === "macro_alert") {
      const headline = options.headline || options.macroItem?.headline || "HIGH-IMPACT MACRO INTELLIGENCE ALERT";
      const body = options.body || options.macroItem?.summary || "Central bank rate policy divergence and yield curve shifts prompt elevated volatility across G10 currencies and XAUUSD.";
      const bias = options.macroItem?.bias || "NEUTRAL";
      const symbols = options.macroItem?.relatedSymbols ? options.macroItem.relatedSymbols.join(", ") : "XAU/USD, EUR/USD, DXY";

      const telegram = `<b>[MACRO BRIEF] ${headline}</b>\n\n<b>Asset Impact:</b> <code>${symbols}</code>\n<b>Bias:</b> <b>${bias}</b>\n\n${body}\n\n<b>Execution Buffer:</b> Volatility spikes expected around upcoming release windows. Widen slippage tolerance or stay flat during the event.\n\nLink: <a href="https://www.ifxtrades.com/intelligence">Open Desk Scenario Brief</a>`;

      const whatsapp = `*[MACRO BRIEF] ${headline}*\n\n*Impacted Assets:* ${symbols}\n*Desk Bias:* *${bias}*\n\n${body}\n\n*Trading Buffer:* Elevated tick volume anticipated. Observe strict risk protocol.\n\n*Open Macro Intelligence:* https://www.ifxtrades.com/intelligence`;

      const social = `[MACRO BRIEF] ${headline}\n\nImpacted: ${symbols} (${bias})\n${body}\n\nFull Desk Scenario Brief: https://www.ifxtrades.com/intelligence`;

      return { headline, telegram, whatsapp, social };
    }

    if (type === "calendar_alert") {
      const headline = options.headline || "TODAY'S TIER-1 ECONOMIC CATALYSTS";
      const body = options.body || "• 13:30 UTC: US Non-Farm Payrolls & Unemployment Rate (USD)\n• 14:45 UTC: Global S&P Services PMI (USD, EUR)\n• 18:00 UTC: FOMC Member Speech & Policy Guidance";

      const telegram = `<b>[CALENDAR MATRIX] ${headline}</b>\n<i>Economic Calendar Risk Matrix</i>\n\n${body}\n\n<b>Prop Firm Warning:</b> News-trading restrictions may apply during Tier-1 events. Check challenge rules before executing within 2 minutes of the release.\n\nLink: <a href="https://www.ifxtrades.com/calendar">View Live Economic Calendar & Countdowns</a>`;

      const whatsapp = `*[CALENDAR MATRIX] ${headline}*\n_Economic Calendar Risk Matrix_\n\n${body}\n\n*Prop Firm Warning:* News slippage buffers active. Avoid holding naked positions into releases.\n\n*Full Live Calendar:* https://www.ifxtrades.com/calendar`;

      return {
        headline,
        telegram,
        whatsapp,
        social: `${headline}\n\n${body}\n\nLive calendar: https://www.ifxtrades.com/calendar`,
      };
    }

    if (type === "webinar_alert") {
      const headline = options.headline || "LIVE SUNDAY MASTERCLASS & SPONSORED WEBINAR";
      const body = options.body || "Join the IFXTrades desk alongside our vetted institutional broker partners for a 60-minute deep-dive into Liquidity Sweeps, Central Bank Policy Sentiment, and Systematic Risk Architecture.";

      const telegram = `<b>[WEBINAR BRIEF] ${headline}</b>\n\n${body}\n\n<b>Free Trader Access:</b> 100% Free sponsored session.\n\nLink: <a href="https://www.ifxtrades.com/webinars">Reserve Your Free Seat Now</a>`;

      const whatsapp = `*[WEBINAR BRIEF] ${headline}*\n\n${body}\n\n*Free Trader Access:* Sponsored by Tier-1 Broker Partners.\n\n*1-Click Free Registration:* https://www.ifxtrades.com/webinars`;

      return {
        headline,
        telegram,
        whatsapp,
        social: `${headline}\n\n${body}\n\nReserve Free Seat: https://www.ifxtrades.com/webinars`,
      };
    }

    // Default: Custom
    const headline = options.headline || "IFXTRADES COMMUNITY ANNOUNCEMENT";
    const body = options.body || "Important desk update from the IFXTrades quantitative trading group.";
    const cta = options.cta_url || "https://www.ifxtrades.com";

    const telegram = `<b>[DESK NOTICE] ${headline}</b>\n\n${body}\n\nLink: <a href="${cta}">Access IFXTrades Workspace</a>`;
    const whatsapp = `*[DESK NOTICE] ${headline}*\n\n${body}\n\n*Learn More:* ${cta}`;

    return {
      headline,
      telegram,
      whatsapp,
      social: `${headline}\n\n${body}\n\n${cta}`,
    };
  }

  /**
   * GET /api/broadcast/status
   * Returns live status of Telegram bot token, channel target, WhatsApp webhook/API readiness.
   */
  static async getStatus(req: Request, res: Response): Promise<void> {
    try {
      const cleanToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
      const hasValidTokenFormat = Boolean(cleanToken && cleanToken.includes(":"));
      const requestedTarget = (req.query.target_override as string) || "";
      const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
      const waToken = process.env.WHATSAPP_ACCESS_TOKEN;
      const n8nWebhook = process.env.N8N_WEBHOOK_URL;

      let telegramBotValid = false;
      let telegramBotUsername = "";
      let savedSettings: SavedTelegramSettings = {
        target_chat_id: "",
        target_title: null,
        auto_live: process.env.BROADCAST_AUTO_LIVE !== "false",
        updated_at: null,
      };
      let resolvedTarget: {
        chatId: string;
        title?: string;
        source: "override" | "crm_saved" | "env" | "get_updates" | "unresolved";
      } = {
        chatId: (requestedTarget || process.env.TELEGRAM_CHANNEL_ID || BRANDING.telegramChannelUrl || "").trim(),
        source: "unresolved",
      };

      if (hasValidTokenFormat) {
        savedSettings = await readSavedTelegramSettings();
        try {
          const checkRes = await fetch(`https://api.telegram.org/bot${cleanToken}/getMe`, { signal: AbortSignal.timeout(3000) });
          const json: any = await checkRes.json();
          if (json.ok && json.result?.username) {
            telegramBotValid = true;
            telegramBotUsername = json.result.username;
          }
        } catch {
          // Non-blocking connectivity test
        }
        resolvedTarget = await resolveTelegramChatId(cleanToken, requestedTarget || undefined);
      }

      const fallbackDisplay = (savedSettings.target_chat_id || process.env.TELEGRAM_CHANNEL_ID || BRANDING.telegramChannelUrl || "https://t.me/+rg9COtEYk2k3MTll").trim();

      const resolvedIsPostable = Boolean(
        resolvedTarget.chatId &&
          !resolvedTarget.chatId.startsWith("http") &&
          (/^-?\d+$/.test(resolvedTarget.chatId) || /^@[A-Za-z0-9_]{4,}$/.test(resolvedTarget.chatId))
      );
      const displayTarget = resolvedIsPostable
        ? resolvedTarget.title
          ? `${resolvedTarget.title} (${resolvedTarget.chatId})`
          : resolvedTarget.chatId
        : fallbackDisplay;

      // Check last dispatched broadcast from notification_queue
      let lastBroadcast: any = null;
      try {
        const { supabase: readSupabase } = await import("../../src/lib/supabase");
        const { data } = await readSupabase
          .from("notification_queue")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(1)
          .single();
        if (data) lastBroadcast = data;
      } catch {
        // Table fallback
      }

      res.status(200).json({
        success: true,
        data: {
          telegram: {
            configured: !!cleanToken,
            connected: telegramBotValid && resolvedIsPostable,
            bot_online: telegramBotValid,
            bot_username: telegramBotUsername ? `@${telegramBotUsername}` : null,
            target_channel: displayTarget,
            raw_target_id: resolvedIsPostable ? resolvedTarget.chatId : null,
            target_title: resolvedTarget.title || savedSettings.target_title || null,
            source: resolvedTarget.source,
            needs_chat_id_resolution: !resolvedIsPostable,
            auto_live: savedSettings.auto_live && process.env.BROADCAST_AUTO_LIVE !== "false",
            status: !cleanToken
              ? "MISSING_BOT_TOKEN"
              : !resolvedIsPostable
                ? "GROUP_ID_REQUIRED"
                : telegramBotValid
                  ? "ONLINE"
                  : "CONFIGURED_TOKEN_CHECK_PENDING",
          },
          whatsapp: {
            configured: !!(waPhoneId && waToken) || !!n8nWebhook,
            mode: (waPhoneId && waToken) ? "META_CLOUD_API" : n8nWebhook ? "N8N_AUTOMATION_BRIDGE" : "1_CLICK_COMMUNITY_BLAST",
            target_community: BRANDING.whatsappCommunityUrl,
            status: ((waPhoneId && waToken) || n8nWebhook) ? "ONLINE" : "READY_FOR_1_CLICK_BLAST"
          },
          n8n_bridge: {
            configured: !!n8nWebhook,
            status: n8nWebhook ? "ONLINE" : "NOT_CONFIGURED"
          },
          linkedin: {
            configured: Boolean(process.env.LINKEDIN_ACCESS_TOKEN),
            status: process.env.LINKEDIN_ACCESS_TOKEN ? "CONFIGURED" : "MISSING_LINKEDIN_TOKEN"
          },
          ai_brain: {
            configured: Boolean(process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY),
            provider: process.env.GEMINI_API_KEY ? "gemini-2.5-flash" : process.env.GROQ_API_KEY ? "groq-llama-3.3-70b" : "deterministic"
          },
          last_broadcast: lastBroadcast
        },
        error: null,
        meta: {
          timestamp: new Date().toISOString()
        }
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        data: null,
        error: err.message || "Failed to retrieve broadcast status",
        meta: {}
      });
    }
  }

  /**
   * GET /api/broadcast/preview
   * Generates live preview for selected preset or custom input.
   */
  static async getPreview(req: Request, res: Response): Promise<void> {
    try {
      const type = (req.query.type as string) || "daily_brief";
      const headline = req.query.headline as string | undefined;
      const body = req.query.body as string | undefined;
      const cta_url = req.query.cta_url as string | undefined;

      const formatted = BroadcastController.formatMessageContent(type, {
        headline,
        body,
        cta_url
      });

      const whatsappDirectLink = `https://api.whatsapp.com/send?text=${encodeURIComponent(formatted.whatsapp)}`;

      res.status(200).json({
        success: true,
        data: {
          type,
          headline: formatted.headline,
          telegram_html: formatted.telegram,
          whatsapp_text: formatted.whatsapp,
          social_post: formatted.social,
          whatsapp_direct_link: whatsappDirectLink,
          x_intent_link: `https://twitter.com/intent/tweet?text=${encodeURIComponent(formatted.social.slice(0, 275))}`,
          linkedin_share_link: `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(formatted.social)}`
        },
        error: null,
        meta: {}
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        data: null,
        error: err.message || "Failed to generate broadcast preview",
        meta: {}
      });
    }
  }

  /**
   * GET /api/broadcast/history
   * Fetches recent dispatch log from notification_queue.
   */
  static async getHistory(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;
    try {
      const { data, error } = await supabase
        .from("notification_queue")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(30);

      if (error) {
        res.status(200).json({
          success: true,
          data: [],
          warning: error.message,
          error: null
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: data || [],
        error: null
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        data: [],
        error: err.message,
        meta: {}
      });
    }
  }

  /**
   * POST /api/broadcast/dispatch
   * Dispatches the update to Telegram Bot, WhatsApp API/Webhook, and logs audit record.
   */
  static async dispatch(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;

    try {
      const payload: BroadcastPayload = req.body || {};
      const {
        channel = "ALL",
        type = "daily_brief",
        headline,
        body,
        target_override,
        cta_url,
        priority = "HIGH"
      } = payload;

      const formatted = BroadcastController.formatMessageContent(type, {
        headline,
        body,
        cta_url
      });

      const results: {
        telegram?: { sent: boolean; message_id?: string; error?: string; target?: string };
        whatsapp?: { sent: boolean; request_id?: string; mode?: string; direct_link?: string; error?: string };
        linkedin?: { sent: boolean; post_id?: string; error?: string };
        social?: { sent: boolean; provider?: string; error?: string; x_intent?: string };
      } = {};

      const cleanToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
      const tgChannel = (target_override || "").trim();
      const n8nWebhook = process.env.N8N_WEBHOOK_URL;
      const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
      const waToken = process.env.WHATSAPP_ACCESS_TOKEN;

      // ── 1. TELEGRAM DISPATCH ───────────────────────────────────────────────
      if (channel === "ALL" || channel === "TELEGRAM") {
        if (cleanToken && cleanToken.includes(":")) {
          const resolved = await resolveTelegramChatId(cleanToken, tgChannel || undefined);
          const finalChatId = resolved.chatId;
          if (!finalChatId || finalChatId.startsWith("http")) {
            results.telegram = {
              sent: false,
              error:
                "Invite links (t.me/+...) cannot receive Bot API posts directly. Open the Autonomous Telegram setup box to save your numeric group ID (-100...), @channel handle, or message link (t.me/c/...).",
              target: finalChatId,
            };
          } else {

          try {
            const tgRes = await fetch(`https://api.telegram.org/bot${cleanToken}/sendMessage`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                chat_id: finalChatId,
                text: formatted.telegram,
                parse_mode: "HTML",
                disable_web_page_preview: false
              }),
              signal: AbortSignal.timeout(6000)
            });
            const tgJson: any = await tgRes.json();
            if (tgJson.ok) {
              results.telegram = {
                sent: true,
                message_id: String(tgJson.result?.message_id),
                target: finalChatId
              };
            } else {
              results.telegram = {
                sent: false,
                error: `${tgJson.description || "Telegram API rejected message"}. (Target: ${finalChatId}). If targeting a group, ensure @Ifxreal_bot is added as Administrator to your group with 'Post Messages' permission.`,
                target: finalChatId
              };
            }
          } catch (err: any) {
            results.telegram = {
              sent: false,
              error: err.message || "Telegram network dispatch failed",
              target: finalChatId
            };
          }
          }
        } else if (n8nWebhook) {
          // Dispatch via n8n automation webhook bridge
          try {
            await fetch(n8nWebhook, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                event: "broadcast.dispatch",
                channel: "TELEGRAM",
                target: tgChannel || process.env.TELEGRAM_CHANNEL_ID || BRANDING.telegramChannelUrl,
                text: formatted.telegram,
                type,
                timestamp: new Date().toISOString()
              }),
              signal: AbortSignal.timeout(5000)
            });
            results.telegram = {
              sent: true,
              message_id: `n8n_queued_${Date.now()}`,
              target: tgChannel
            };
          } catch (err: any) {
            results.telegram = {
              sent: false,
              error: `n8n webhook dispatch failed: ${err.message}`,
              target: tgChannel
            };
          }
        } else {
          results.telegram = {
            sent: false,
            error: "TELEGRAM_BOT_TOKEN not configured. Provide TELEGRAM_BOT_TOKEN to execute live bot dispatch.",
            target: tgChannel
          };
        }
      }

      // ── 2. WHATSAPP DISPATCH (Meta Cloud API -> Third-Party Group/Channel Bridge -> n8n) ──
      if (channel === "ALL" || channel === "WHATSAPP") {
        const directLink = `https://api.whatsapp.com/send?text=${encodeURIComponent(formatted.whatsapp)}`;
        const waBridgeUrl = (process.env.WHATSAPP_BRIDGE_WEBHOOK_URL || "").trim();
        const waBridgeSecret = (process.env.WHATSAPP_BRIDGE_SECRET || "").trim();
        const recipientTarget = (target_override || process.env.WHATSAPP_DEFAULT_RECIPIENT || "").trim();

        if (waBridgeUrl) {
          try {
            const bridgeRes = await fetch(waBridgeUrl, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                ...(waBridgeSecret ? { "x-ifx-bridge-secret": waBridgeSecret } : {}),
              },
              body: JSON.stringify({
                event: "whatsapp.group.broadcast",
                type,
                headline: formatted.headline,
                text: formatted.whatsapp,
                group_id: recipientTarget || process.env.WHATSAPP_GROUP_ID || undefined,
                timestamp: new Date().toISOString(),
              }),
              signal: AbortSignal.timeout(6000),
            });
            results.whatsapp = {
              sent: bridgeRes.ok,
              request_id: `bridge_${Date.now()}`,
              mode: "WHATSAPP_GROUP_BRIDGE",
              direct_link: directLink,
              ...(bridgeRes.ok ? {} : { error: `WhatsApp bridge returned HTTP ${bridgeRes.status}` }),
            };
          } catch (err: any) {
            results.whatsapp = {
              sent: false,
              mode: "WHATSAPP_GROUP_BRIDGE",
              error: `WhatsApp bridge dispatch failed: ${err.message}`,
              direct_link: directLink,
            };
          }
        } else if (waPhoneId && waToken && recipientTarget) {
          try {
            const waRes = await fetch(`https://graph.facebook.com/v19.0/${waPhoneId}/messages`, {
              method: "POST",
              headers: {
                "Authorization": `Bearer ${waToken}`,
                "Content-Type": "application/json"
              },
              body: JSON.stringify({
                messaging_product: "whatsapp",
                recipient_type: "individual",
                to: recipientTarget,
                type: "text",
                text: { body: formatted.whatsapp }
              }),
              signal: AbortSignal.timeout(6000)
            });
            const waJson: any = await waRes.json();
            if (waRes.ok && waJson.messages?.[0]?.id) {
              results.whatsapp = {
                sent: true,
                request_id: waJson.messages[0].id,
                mode: "META_CLOUD_API",
                direct_link: directLink
              };
            } else {
              results.whatsapp = {
                sent: false,
                error: waJson.error?.message || "WhatsApp Cloud API error",
                direct_link: directLink
              };
            }
          } catch (err: any) {
            results.whatsapp = {
              sent: false,
              error: err.message,
              direct_link: directLink
            };
          }
        } else if (n8nWebhook) {
          try {
            await fetch(n8nWebhook, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                event: "broadcast.dispatch",
                channel: "WHATSAPP",
                text: formatted.whatsapp,
                type,
                timestamp: new Date().toISOString()
              }),
              signal: AbortSignal.timeout(5000)
            });
            results.whatsapp = {
              sent: true,
              request_id: `n8n_queued_${Date.now()}`,
              mode: "N8N_AUTOMATION_BRIDGE",
              direct_link: directLink
            };
          } catch (err: any) {
            results.whatsapp = {
              sent: false,
              error: `n8n webhook dispatch failed: ${err.message}`,
              direct_link: directLink
            };
          }
        } else {
          results.whatsapp = {
            sent: false,
            mode: "UNCONFIGURED",
            direct_link: directLink,
            error: "Configure WHATSAPP_BRIDGE_WEBHOOK_URL or WHATSAPP_PHONE_NUMBER_ID + WHATSAPP_DEFAULT_RECIPIENT for automated WhatsApp dispatch."
          };
        }
      }

      // ── 2b. LINKEDIN DISPATCH ────────────────────────────────────────────────
      if (channel === "ALL" || channel === "LINKEDIN") {
        const liText = `${formatted.headline}\n\n${body || formatted.whatsapp.replace(/[*_]/g, "")}`;
        results.linkedin = await publishToLinkedIn(liText);
      }

      // ── 2c. POSTIZ / X / OMNICHANNEL WEBHOOK DISPATCH ───────────────────────
      if (channel === "ALL" || channel === "SOCIAL" || channel === "POSTIZ") {
        const postizWebhook = (process.env.POSTIZ_WEBHOOK_URL || process.env.X_WEBHOOK_URL || "").trim();
        const xIntent = `https://twitter.com/intent/tweet?text=${encodeURIComponent(formatted.social.slice(0, 275))}`;
        if (postizWebhook) {
          try {
            const pRes = await fetch(postizWebhook, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                event: "ifxtrades.social.post",
                type,
                headline: formatted.headline,
                text: formatted.social,
                cta_url: cta_url || "https://www.ifxtrades.com/journal",
                timestamp: new Date().toISOString(),
              }),
              signal: AbortSignal.timeout(5000),
            });
            results.social = {
              sent: pRes.ok,
              provider: process.env.POSTIZ_WEBHOOK_URL ? "POSTIZ_OPEN_SOURCE" : "X_WEBHOOK",
              x_intent: xIntent,
              ...(pRes.ok ? {} : { error: `Social webhook HTTP ${pRes.status}` }),
            };
          } catch (err: any) {
            results.social = { sent: false, provider: "WEBHOOK", error: err.message, x_intent: xIntent };
          }
        } else {
          results.social = {
            sent: false,
            provider: "1_CLICK_INTENT_READY",
            x_intent: xIntent,
            error: "Configure POSTIZ_WEBHOOK_URL or X_WEBHOOK_URL for zero-click auto-posting.",
          };
        }
      }

      // ── 3. RECORD IN NOTIFICATION QUEUE AUDIT TABLE ─────────────────────────
      try {
        await supabase.from("notification_queue").insert([{
          recipient: channel === "TELEGRAM" ? (tgChannel || "telegram") : channel === "LINKEDIN" ? "linkedin" : (BRANDING.whatsappCommunityUrl || "whatsapp"),
          channel,
          priority,
          payload: {
            type,
            headline: formatted.headline,
            telegram_snippet: formatted.telegram.slice(0, 150),
            whatsapp_snippet: formatted.whatsapp.slice(0, 150),
            results
          },
          status: (results.telegram?.sent || results.whatsapp?.sent || results.linkedin?.sent) ? "SENT" : "PENDING_CONFIGURATION",
          attempts: 1,
          sent_at: (results.telegram?.sent || results.whatsapp?.sent || results.linkedin?.sent) ? new Date().toISOString() : null
        }]);
      } catch {
        // Table logging is non-fatal
      }

      res.status(200).json({
        success: true,
        data: {
          broadcast_id: `bc_${Date.now()}`,
          channel,
          type,
          headline: formatted.headline,
          results,
          preview: {
            telegram_html: formatted.telegram,
            whatsapp_text: formatted.whatsapp,
            whatsapp_direct_link: `https://api.whatsapp.com/send?text=${encodeURIComponent(formatted.whatsapp)}`
          }
        },
        error: null,
        meta: {
          dispatched_at: new Date().toISOString()
        }
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        data: null,
        error: err.message || "Failed to dispatch broadcast",
        meta: {}
      });
    }
  }

  /**
   * POST /api/broadcast/generate-ai-brief
   * Synthesizes a fresh human-voice briefing from live RSS wire & economic calendar via free LLM.
   */
  static async generateAiBrief(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;
    try {
      const topicHint = typeof req.body?.topic === "string" ? req.body.topic : undefined;
      const brief = await generateHumanDeskBrief(topicHint);
      res.status(200).json({ success: true, data: brief, error: null, meta: {} });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Failed generating desk brief", meta: {} });
    }
  }

  /**
   * GET /api/broadcast/telegram-team
   * Lists recent dispatches from the autonomous Telegram Management Team.
   */
  static async getTeamHistory(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;
    try {
      const [client, socialMemory] = await Promise.all([
        ensureTelegramTeamTable(),
        readSocialMemory(),
      ]);
      const adaptiveStrategy = selectAdaptiveHookStrategy(socialMemory);
      let tursoLogs: Array<{
        dedup_key: string;
        role: string;
        asset_scope: string;
        headline: string;
        message_id: string | null;
        status: string;
        sent_at: string;
      }> = [];
      if (client) {
        try {
          const rows = await client.execute(
            `SELECT dedup_key, role, asset_scope, headline, message_id, status, sent_at
             FROM crm_telegram_team_logs ORDER BY sent_at DESC LIMIT 30`
          );
          tursoLogs = (rows.rows || []).map((r: any) => ({
            dedup_key: String(r.dedup_key),
            role: String(r.role),
            asset_scope: String(r.asset_scope || "ALL"),
            headline: String(r.headline),
            message_id: r.message_id ? String(r.message_id) : null,
            status: String(r.status || "sent"),
            sent_at: String(r.sent_at),
          }));
        } catch {
          // continue with social memory
        }
      }

      const combinedLogs =
        socialMemory.length > 0
          ? socialMemory.slice(0, 30).map((m) => ({
              dedup_key: m.dedup_key,
              role: m.role,
              asset_scope: m.asset_scope,
              headline: m.headline,
              message_id: m.telegram_message_id,
              status: m.telegram_sent || m.whatsapp_sent ? "sent" : "staged",
              sent_at: m.sent_at,
              views: m.views,
              clicks: m.clicks,
              quality_score: m.quality_score,
              hook_style: m.hook_style,
              escalated: m.escalated,
              whatsapp_sent: m.whatsapp_sent,
            }))
          : tursoLogs;

      res.status(200).json({
        success: true,
        data: {
          logs: combinedLogs,
          memory: socialMemory.slice(0, 50),
          adaptive_strategy: adaptiveStrategy,
          turso_connected: Boolean(client),
        },
        error: null,
        meta: {},
      });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Failed loading Telegram team history", meta: {} });
    }
  }

  /**
   * Executes one scheduled or manual Autonomous Telegram Management Team cycle
   * across Forex, Gold, Crypto Majors, Tier-1 Economic Calendar alerts, and
   * Tradebook Pro / Custom Algo desk spotlights.
   */
  static async executeTelegramTeamCycle(options: {
    role?: TelegramTeamRole;
    force?: boolean;
    dryRun?: boolean;
    respectAutoSetting?: boolean;
  } = {}): Promise<{
    role: Exclude<TelegramTeamRole, "auto">;
    dedup_key: string;
    asset_scope: string;
    headline: string;
    telegram_html: string;
    dispatched: boolean;
    skipped_duplicate: boolean;
    telegram: Record<string, unknown>;
    n8n_relay?: Record<string, unknown>;
    linkedin?: Record<string, unknown>;
    whatsapp_bridge?: Record<string, unknown>;
  }> {
    const requestedRole = options.role || "auto";
    const force = Boolean(options.force);
    const dryRun = Boolean(options.dryRun);

    if (options.respectAutoSetting && !force) {
      const savedSettings = await readSavedTelegramSettings();
      if (process.env.BROADCAST_AUTO_LIVE === "false" || !savedSettings.auto_live) {
        return {
          role: requestedRole === "auto" ? "news_wire_editor" : requestedRole,
          dedup_key: `paused:${new Date().toISOString().slice(0, 13)}`,
          asset_scope: "ALL",
          headline: "Auto-Pilot paused by CRM setting",
          telegram_html: "",
          dispatched: false,
          skipped_duplicate: false,
          telegram: { skipped: "auto_pilot_paused" },
        };
      }
    }

    const client = await ensureTelegramTeamTable();

    const recentKeys = new Set<string>();
    let lastRole: string | null = null;
    const [socialMemory, memberCountSnapshot] = await Promise.all([
      readSocialMemory(),
      fetchTelegramMemberCount(),
    ]);
    for (const item of socialMemory) {
      if (item.dedup_key && (item.telegram_sent || item.whatsapp_sent)) {
        recentKeys.add(item.dedup_key);
      }
      if (!lastRole && item.role && (item.telegram_sent || item.whatsapp_sent)) {
        lastRole = item.role;
      }
    }
    if (client) {
      try {
        const prev = await client.execute(
          `SELECT dedup_key, role FROM crm_telegram_team_logs WHERE status = 'sent' ORDER BY sent_at DESC LIMIT 60`
        );
        for (const r of prev.rows || []) {
          if (r.dedup_key) recentKeys.add(String(r.dedup_key));
          if (!lastRole && r.role) lastRole = String(r.role);
        }
      } catch {
        // continue gracefully
      }
    }
    const adaptiveStrategy = selectAdaptiveHookStrategy(socialMemory);
    const dispatchId = crypto.randomBytes(6).toString("hex");
    const campaignTag = `soc_${dispatchId}`;
    const withSocialUtm = (baseUrl: string, platform: "telegram" | "whatsapp" | "linkedin") => {
      const sep = baseUrl.includes("?") ? "&" : "?";
      return `${baseUrl}${sep}utm_source=${platform}&utm_medium=community&utm_campaign=${campaignTag}`;
    };

    const nowMs = Date.now();
    const todayKey = new Date().toISOString().slice(0, 10);

    // 1. Gather upcoming Tier-1 calendar events
    let urgentCalendarEvent: {
      id: string;
      title: string;
      currency: string;
      country: string;
      impact: string;
      scheduled_at: string;
      forecast: string | null;
      previous: string | null;
      minsAway: number;
    } | null = null;

    try {
      const calEvents = await getLiveEconomicCalendar(false);
      const candidates = calEvents
        .filter((ev) => ev.impact === "high" || ev.impact === "medium")
        .map((ev) => {
          const ts = Date.parse(ev.scheduled_at);
          const minsAway = Number.isFinite(ts) ? Math.round((ts - nowMs) / 60000) : 9999;
          return { ...ev, minsAway };
        })
        .filter((ev) => ev.minsAway >= -15 && ev.minsAway <= 180)
        .sort((a, b) => a.minsAway - b.minsAway);

      const urgent = candidates.find((c) => c.impact === "high" && !recentKeys.has(`cal:${c.id}:${todayKey}`));
      if (urgent) {
        urgentCalendarEvent = urgent;
      } else if (requestedRole === "calendar_risk_officer") {
        const anyHigh = calEvents
          .filter((ev) => ev.impact === "high")
          .map((ev) => ({
            ...ev,
            minsAway: Number.isFinite(Date.parse(ev.scheduled_at))
              ? Math.round((Date.parse(ev.scheduled_at) - nowMs) / 60000)
              : 0,
          }))[0];
        if (anyHigh) urgentCalendarEvent = anyHigh;
      }
    } catch {
      // non-blocking calendar read
    }

    // 2. Gather live Forex/Gold/Crypto/Macro news wire
    const wireCandidates = await (async () => {
      try {
        const fresh = await refreshFreeNewsWire(false);
        if (fresh.length > 0) return fresh;
      } catch {
        // fallback below
      }
      return readWireArchiveItems({ limit: 20 })
        .then((res) => res.items)
        .catch(() => []);
    })();

    const cleanWire = wireCandidates.filter((item) => {
      if (!item.headline || containsForbiddenBranding(`${item.headline} ${item.summary}`)) {
        return false;
      }
      if (force) return true;
      const dupCheck = isDuplicateSocialHeadline(socialMemory, `wire:${item.id}`, item.headline, 48);
      return !recentKeys.has(`wire:${item.id}`) && !dupCheck.duplicate;
    });

    // 3. Determine role (includes dedicated Market Forecast + News + Multi-Market Pulse + Promos)
    let selectedRole: Exclude<TelegramTeamRole, "auto"> = "news_wire_editor";
    if (requestedRole !== "auto") {
      selectedRole = requestedRole;
    } else if (urgentCalendarEvent && urgentCalendarEvent.minsAway <= 45) {
      selectedRole = "calendar_risk_officer";
    } else if (cleanWire.length > 0 && (cleanWire[0].impact === "high" || lastRole !== "news_wire_editor")) {
      selectedRole = "news_wire_editor";
    } else if (lastRole === "news_wire_editor") {
      selectedRole = "market_forecast";
    } else if (lastRole === "market_forecast") {
      selectedRole = "multi_market_pulse";
    } else if (lastRole === "multi_market_pulse") {
      selectedRole = "commercial_desk_director";
    } else {
      selectedRole = cleanWire.length > 0 ? "news_wire_editor" : "market_forecast";
    }

    const promoPool = [
      {
        id: "tradebook_pro",
        line: `Journal live FX, Gold & Crypto execution automatically with IFX Tradebook Pro ($10/mo): https://www.ifxtrades.com/journal`,
      },
      {
        id: "bespoke_algo",
        line: `Need custom MQL4, MQL5, Python, or PineScript execution logic built cleanly to your rules? Request an engineering scope: https://www.ifxtrades.com/algorithms`,
      },
      {
        id: "risk_auditor",
        line: `Audit strategy drawdown, news exposure, and slippage stress before funding live capital: https://www.ifxtrades.com/auditor`,
      },
    ];
    const promo = promoPool[Math.floor(Date.now() / (1000 * 60 * 30)) % promoPool.length];

    let dedupKey = `${selectedRole}:${todayKey}:${Math.floor(Date.now() / (1000 * 60 * 60))}`;
    let assetScope = "FX_CRYPTO_MACRO";
    let headline = "Global Macro & Cross-Asset Desk Update";
    let htmlBody = "";
    let linkedinText = "";
    let whatsappText = "";

    if (selectedRole === "calendar_risk_officer" && urgentCalendarEvent) {
      dedupKey = `cal:${urgentCalendarEvent.id}:${todayKey}`;
      assetScope = urgentCalendarEvent.currency || "USD";
      headline = `${urgentCalendarEvent.currency} Volatility Alert: ${urgentCalendarEvent.title}`;
      const timeLabel =
        urgentCalendarEvent.minsAway <= 0
          ? "RELEASING NOW"
          : `T-${urgentCalendarEvent.minsAway}m`;
      htmlBody = [
        `<b>MACRO CALENDAR ALERT · ${escapeTgHtml(urgentCalendarEvent.currency)} (${escapeTgHtml(timeLabel)})</b>`,
        ``,
        `<b>Event:</b> ${escapeTgHtml(urgentCalendarEvent.title)} (${escapeTgHtml(urgentCalendarEvent.country)})`,
        `<b>Consensus:</b> ${escapeTgHtml(urgentCalendarEvent.forecast || "Pending")} | <b>Prior:</b> ${escapeTgHtml(urgentCalendarEvent.previous || "N/A")}`,
        ``,
        `Spread widening and stop-sweep risk elevated across USD crosses, XAUUSD, and BTCUSD during the release window. Audit open lot sizing and hard drawdown buffers before execution.`,
        ``,
        `Live Event Monitor: ${withSocialUtm("https://www.ifxtrades.com/calendar", "telegram")}`,
        `Tradebook Risk Guardrails ($10/mo): ${withSocialUtm("https://www.ifxtrades.com/journal", "telegram")}`,
      ].join("\n");
      linkedinText = `${headline} (${timeLabel}). Forecast: ${urgentCalendarEvent.forecast || "N/A"} vs Prior: ${urgentCalendarEvent.previous || "N/A"}. Live calendar: ${withSocialUtm("https://www.ifxtrades.com/calendar", "linkedin")}`;
      whatsappText = `*${headline} (${timeLabel})*\nForecast: ${urgentCalendarEvent.forecast || "N/A"} | Prior: ${urgentCalendarEvent.previous || "N/A"}\nCalendar: ${withSocialUtm("https://www.ifxtrades.com/calendar", "whatsapp")}`;
    } else if (selectedRole === "market_forecast") {
      const [board, forecastBrief] = await Promise.all([
        getLiveMultiAssetBoard().catch(() => []),
        generateHumanDeskBrief(
          adaptiveStrategy.escalateIntensity
            ? "High-conviction FX Majors, XAUUSD Gold & BTCUSD directional liquidity scenarios and invalidation levels"
            : "Session Market Forecast for EURUSD, XAUUSD, GBPUSD, USDJPY & BTCUSD"
        ),
      ]);
      const bucket = `${todayKey}:${Math.floor(Date.now() / (1000 * 60 * 120))}`;
      dedupKey = `forecast:${bucket}`;
      assetScope = "FX_GOLD_MACRO_FORECAST";
      headline = sanitizeEditorialText(forecastBrief.headline || "Session Market Forecast: EURUSD, XAUUSD & DXY Scenario Levels", 180);
      const boardSummary = board.slice(0, 4).map((s) => {
        const px = s.price >= 100 ? s.price.toFixed(2) : s.price.toFixed(4);
        const sign = s.changePct >= 0 ? "+" : "";
        return `• <b>${escapeTgHtml(s.symbol)}</b>: ${px} (${sign}${s.changePct.toFixed(2)}%)`;
      });
      const tgUrl = withSocialUtm("https://www.ifxtrades.com/intelligence", "telegram");
      const waUrl = withSocialUtm("https://www.ifxtrades.com/intelligence", "whatsapp");
      const hookPrefix = adaptiveStrategy.escalateIntensity
        ? "HIGH-CONVICTION SESSION FORECAST"
        : "INSTITUTIONAL MARKET FORECAST";
      htmlBody = [
        `<b>${hookPrefix} · ${escapeTgHtml(headline)}</b>`,
        ``,
        ...(boardSummary.length > 0 ? boardSummary : []),
        ``,
        forecastBrief.telegram_html,
        ``,
        `Full Desk Scenario Brief: ${tgUrl}`,
        `${escapeTgHtml(promo.line)}`,
      ]
        .filter(Boolean)
        .join("\n");
      linkedinText = `${headline}\n\n${forecastBrief.linkedin_text}`;
      whatsappText = `*${hookPrefix}*\n*${headline}*\n${forecastBrief.whatsapp_text}\n\nRead levels: ${waUrl}`;
    } else if (selectedRole === "multi_market_pulse") {
      const board = await getLiveMultiAssetBoard().catch(() => []);
      const hourBucket = new Date().toISOString().slice(0, 13);
      dedupKey = `pulse:${hourBucket}`;
      assetScope = "FX_XAU_CRYPTO";
      headline = "Forex, Gold & Crypto Majors Session Tape";
      const rows = board.slice(0, 6).map((s) => {
        const sign = s.changePct >= 0 ? "+" : "";
        const formattedPrice = s.price >= 100 ? s.price.toFixed(2) : s.price.toFixed(4);
        return `• <b>${escapeTgHtml(s.symbol)}</b>: ${formattedPrice} (${sign}${s.changePct.toFixed(2)}%)`;
      });
      const tapeLines =
        rows.length > 0
          ? rows
          : [
              "• <b>EURUSD / GBPUSD / USDJPY</b>: Live London-NY liquidity tracking DXY & Treasury yields.",
              "• <b>XAUUSD (Gold)</b>: Tracking real-yield momentum and central bank demand.",
              "• <b>BTCUSD / ETHUSD</b>: Watching institutional spot inflows and macro dollar sensitivity.",
            ];
      htmlBody = [
        `<b>CROSS-ASSET DESK TAPE · FOREX, GOLD &amp; CRYPTO</b>`,
        ``,
        ...tapeLines,
        ``,
        `Review full macro headlines &amp; live charts: ${withSocialUtm("https://www.ifxtrades.com/intelligence", "telegram")}`,
        `Mid-Session Tooling: ${escapeTgHtml(promo.line)}`,
      ].join("\n");
      linkedinText = `IFXTrades Cross-Asset Desk Tape: Tracking Forex Majors, XAUUSD, and BTCUSD/ETHUSD session flows at ${withSocialUtm("https://www.ifxtrades.com/intelligence", "linkedin")}`;
      whatsappText = `*Cross-Asset Desk Tape*\n${board.slice(0, 4).map((s) => `${s.symbol}: ${s.price} (${s.changePct >= 0 ? "+" : ""}${s.changePct.toFixed(2)}%)`).join(" | ")}\n${withSocialUtm("https://www.ifxtrades.com/intelligence", "whatsapp")}`;
    } else if (selectedRole === "commercial_desk_director") {
      const halfDayBucket = `${todayKey}:${new Date().getUTCHours() < 12 ? "AM" : "PM"}:${promo.id}`;
      dedupKey = `promo:${halfDayBucket}`;
      assetScope = "TRADEBOOK_AND_ALGO";
      if (promo.id === "tradebook_pro") {
        headline = "Desk Discipline: Automated MT5 Tradebook Pro ($10/mo)";
        htmlBody = [
          `<b>DESK INFRASTRUCTURE · IFX TRADEBOOK PRO ($10/mo)</b>`,
          ``,
          `Connect your MT5 account via encrypted Read-Only Investor Bridge and eliminate emotional sizing errors across Forex, Gold, and Crypto accounts:`,
          `• Live expectancy, Sharpe &amp; drawdown diagnostics`,
          `• Session heatmaps &amp; macro event correlation filters`,
          `• Downloadable MT5 risk guardrail tools`,
          ``,
          `Activate your Tradebook workspace: ${withSocialUtm("https://www.ifxtrades.com/journal", "telegram")}`,
        ].join("\n");
      } else if (promo.id === "bespoke_algo") {
        headline = "Custom Execution Engineering: MQL4, MQL5, Python & PineScript";
        htmlBody = [
          `<b>CUSTOM ALGO &amp; EA ENGINEERING · WHITE-BOX DELIVERY</b>`,
          ``,
          `Turn your verified discretionary or systematic playbook into clean, inspectable production code with full source ownership:`,
          `• MQL4 / MQL5 Expert Advisors with strict spread &amp; news filters`,
          `• Python &amp; FIX execution bridges + TradingView PineScript alerts`,
          `• Zero locked black boxes — full mathematical transparency`,
          ``,
          `Submit your technical specification: ${withSocialUtm("https://www.ifxtrades.com/algorithms", "telegram")}`,
        ].join("\n");
      } else {
        headline = "Pre-Deployment Stress Check: Strategy Risk Auditor";
        htmlBody = [
          `<b>STRATEGY RISK AUDITOR · PRE-FUNDING CHECKLIST</b>`,
          ``,
          `Before deploying any Expert Advisor or automated script onto live capital, audit slippage sensitivity, hidden grid/martingale exposure, and event-window drawdown thresholds.`,
          ``,
          `Run a diagnostic audit free: ${withSocialUtm("https://www.ifxtrades.com/auditor", "telegram")}`,
        ].join("\n");
      }
      linkedinText = `${headline} — Explore IFXTrades institutional trader infrastructure at https://www.ifxtrades.com`;
      whatsappText = `*${headline}*\n${promo.line}`;
    } else {
      const topWire = cleanWire[0];
      if (topWire) {
        dedupKey = `wire:${topWire.id}`;
        assetScope = topWire.primary_symbol || "MACRO";
        headline = toSingleLineSeriousHeadline(topWire.headline, 122);
        const impactTag = (topWire.impact || "high").toUpperCase();
        const briefSummary = sanitizeEditorialText(
          topWire.summary && topWire.summary.trim().length > 32
            ? topWire.summary
            : `${topWire.headline}. Desk tracking liquidity sensitivity and yield spillover across ${assetScope}.`,
          340
        );
        const articleBaseUrl = `https://www.ifxtrades.com/intelligence/${encodeURIComponent(topWire.id)}`;
        const tgUrl = withSocialUtm(articleBaseUrl, "telegram");
        const waUrl = withSocialUtm(articleBaseUrl, "whatsapp");
        const urgentPrefix =
          impactTag === "HIGH" || adaptiveStrategy.escalateIntensity ? "🚨" : "⚡";
        htmlBody = [
          `${urgentPrefix} <b>${escapeTgHtml(assetScope)} | ${escapeTgHtml(impactTag)}: ${escapeTgHtml(headline)}</b>`,
          ``,
          `${escapeTgHtml(briefSummary)}`,
          ``,
          `<i>${escapeTgHtml(topWire.source_name || "IFX Macro Wire")}</i> · <a href="${tgUrl}">Full Desk Brief &rarr;</a>`,
        ].join("\n");
        linkedinText = `${headline}\n\n${briefSummary}\n\nRead briefing: ${articleBaseUrl}`;
        whatsappText = `*${assetScope} [${impactTag}]: ${headline}*\n\n${briefSummary}\n\nFull Brief: ${waUrl}`;
      } else {
        const brief = await generateHumanDeskBrief("Forex Majors, XAUUSD Gold & Crypto BTC/ETH Market Briefing");
        dedupKey = `brief:${todayKey}:${Math.floor(Date.now() / (1000 * 60 * 90))}`;
        headline = sanitizeEditorialText(brief.headline, 180);
        htmlBody = `${brief.telegram_html}\n\n${escapeTgHtml(promo.line)}`;
        linkedinText = brief.linkedin_text;
        whatsappText = brief.whatsapp_text;
      }
    }

    if (containsForbiddenBranding(htmlBody)) {
      htmlBody = "<b>IFXTRADES MARKET DESK</b>\n\nLive macroeconomic headlines, economic calendar alerts, and Tradebook diagnostics: https://www.ifxtrades.com/intelligence";
    }

    const dupMemoryCheck = isDuplicateSocialHeadline(socialMemory, dedupKey, headline, 48);
    const alreadyPosted = !force && (recentKeys.has(dedupKey) || dupMemoryCheck.duplicate);
    if (alreadyPosted || dryRun) {
      return {
        role: selectedRole,
        dedup_key: dedupKey,
        asset_scope: assetScope,
        headline,
        telegram_html: htmlBody,
        dispatched: false,
        skipped_duplicate: alreadyPosted,
        telegram: { skipped: alreadyPosted ? "already_dispatched" : "dry_run" },
      };
    }

    const tgResult = await sendDirectTelegramHtml(htmlBody);
    const n8nWebhook = (process.env.N8N_WEBHOOK_URL || "").trim();
    let n8nRelay: Record<string, unknown> | undefined;
    if (n8nWebhook) {
      try {
        const relayRes = await fetch(n8nWebhook, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            event: "telegram.team.dispatch",
            role: selectedRole,
            asset_scope: assetScope,
            headline,
            telegram_html: htmlBody,
            whatsapp_text: whatsappText,
            linkedin_text: linkedinText,
            timestamp: new Date().toISOString(),
          }),
          signal: AbortSignal.timeout(5000),
        });
        n8nRelay = { sent: relayRes.ok, status: relayRes.status };
      } catch (err: any) {
        n8nRelay = { sent: false, error: err?.message };
      }
    }

    let linkedinResult: Record<string, unknown> | undefined;
    if (process.env.LINKEDIN_ACCESS_TOKEN && selectedRole !== "commercial_desk_director") {
      linkedinResult = await publishToLinkedIn(linkedinText);
    }

    const whatsappBridgeResult = await dispatchWhatsAppCommunity(whatsappText, headline, campaignTag);

    const sentAt = new Date().toISOString();
    await appendSocialDispatchRecord({
      id: dispatchId,
      campaign_tag: campaignTag,
      dedup_key: dedupKey,
      headline: headline.slice(0, 220),
      excerpt: htmlBody.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 220),
      role: selectedRole,
      asset_scope: assetScope,
      hook_style: adaptiveStrategy.hookStyle,
      promo_id: promo.id,
      telegram_sent: Boolean(tgResult.sent),
      telegram_message_id: tgResult.message_id ? String(tgResult.message_id) : null,
      whatsapp_sent: Boolean(whatsappBridgeResult?.sent),
      member_count_snapshot: memberCountSnapshot,
      escalated: adaptiveStrategy.escalateIntensity,
      sent_at: sentAt,
    }).catch(() => null);
    if (client) {
      try {
        await client.execute({
          sql: `INSERT INTO crm_telegram_team_logs (dedup_key, role, asset_scope, headline, message_id, status, sent_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(dedup_key) DO UPDATE SET
                  message_id = excluded.message_id,
                  status = excluded.status,
                  sent_at = excluded.sent_at`,
          args: [
            dedupKey,
            selectedRole,
            assetScope,
            headline.slice(0, 220),
            tgResult.message_id ? String(tgResult.message_id) : null,
            tgResult.sent ? "sent" : "failed",
            sentAt,
          ],
        });
      } catch {
        // non-blocking
      }
    }

    try {
      await supabase.from("notification_queue").insert([{
        channel: "TELEGRAM",
        recipient_id: tgResult.target || process.env.TELEGRAM_CHANNEL_ID || "@Ifxreal_bot",
        payload: {
          type: `team_${selectedRole}`,
          headline,
          asset_scope: assetScope,
          message: htmlBody.slice(0, 500),
          dispatched_channels: ["TELEGRAM", ...(linkedinResult?.sent ? ["LINKEDIN"] : [])],
          results: { telegram: tgResult, n8n_relay: n8nRelay, linkedin: linkedinResult },
        },
        status: tgResult.sent ? "sent" : "failed",
        sent_at: tgResult.sent ? sentAt : null,
      }]);
    } catch {
      // non-blocking log mirror
    }

    return {
      role: selectedRole,
      dedup_key: dedupKey,
      asset_scope: assetScope,
      headline,
      telegram_html: htmlBody,
      dispatched: Boolean(tgResult.sent),
      skipped_duplicate: false,
      telegram: tgResult,
      n8n_relay: n8nRelay,
      linkedin: linkedinResult,
      whatsapp_bridge: whatsappBridgeResult,
    };
  }

  /**
   * POST /api/broadcast/telegram-team
   * Triggers a specific role or autonomous rotation of the Telegram Management Team from the CRM.
   */
  static async dispatchTeamUpdate(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;
    try {
      const rawRole = String(req.body?.role || req.query?.role || "auto").trim();
      const allowedRoles: TelegramTeamRole[] = [
        "auto",
        "news_wire_editor",
        "market_forecast",
        "calendar_risk_officer",
        "multi_market_pulse",
        "commercial_desk_director",
      ];
      const role: TelegramTeamRole = allowedRoles.includes(rawRole as TelegramTeamRole)
        ? (rawRole as TelegramTeamRole)
        : "auto";
      const force = req.body?.force !== false;
      const dryRun = Boolean(req.body?.dry_run);

      const outcome = await BroadcastController.executeTelegramTeamCycle({ role, force, dryRun });
      res.status(200).json({
        success: true,
        data: outcome,
        error: null,
        meta: { timestamp: new Date().toISOString() },
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        data: null,
        error: err?.message || "Telegram management team dispatch failed",
        meta: {},
      });
    }
  }

  /**
   * GET /api/cron/live-broadcaster
   * Automated broadcaster cron deploying the multi-role Telegram Management Team + Social bridges.
   */
  static async cronAutoBroadcast(req: Request, res: Response): Promise<void> {
    const cronSecret = (process.env.CRON_SECRET || "").trim();
    const adminSecret = (process.env.ADMIN_SECRET_KEY || "").trim();
    const rawAuth = req.headers["authorization"];
    const headerAuth = (Array.isArray(rawAuth) ? rawAuth[0] : rawAuth || "").trim();
    const rawAdmin = req.headers["x-admin-key"];
    const adminHeader = (Array.isArray(rawAdmin) ? rawAdmin[0] : rawAdmin || "").trim();
    const querySecret = String(req.query.secret || "").trim();
    const crmVerdict = await verifyCrmEndpointAccess(req, { permission: "broadcast" }).catch(() => ({ ok: false }));

    const isCronMatch = Boolean(cronSecret && (headerAuth === `Bearer ${cronSecret}` || querySecret === cronSecret));
    const isAdminMatch = Boolean(adminSecret && adminHeader === adminSecret);
    if (!isCronMatch && !isAdminMatch && !crmVerdict.ok && (cronSecret || adminSecret)) {
      res.status(401).json({ success: false, data: null, error: "Unauthorized cron secret", meta: {} });
      return;
    }

    try {
      const savedTgSettings = await readSavedTelegramSettings();
      const explicitDisabled =
        process.env.BROADCAST_AUTO_LIVE === "false" || !savedTgSettings.auto_live;
      const hasTelegramToken = Boolean((process.env.TELEGRAM_BOT_TOKEN || "").trim());
      const forceLive = process.env.BROADCAST_AUTO_LIVE === "true" || req.query.live === "true";

      if ((!forceLive && explicitDisabled) || (!hasTelegramToken && !forceLive)) {
        const brief = await generateHumanDeskBrief();
        res.status(200).json({
          success: true,
          data: {
            mode: "APPROVAL_QUEUE_SHADOW",
            brief,
            note: explicitDisabled
              ? "BROADCAST_AUTO_LIVE is paused (false)."
              : "Configure TELEGRAM_BOT_TOKEN (or set BROADCAST_AUTO_LIVE=true) to dispatch automatically.",
          },
          error: null,
          meta: {},
        });
        return;
      }

      const rawRole = String(req.query?.role || req.body?.role || "auto").trim();
      const role: TelegramTeamRole = [
        "auto",
        "news_wire_editor",
        "market_forecast",
        "calendar_risk_officer",
        "multi_market_pulse",
        "commercial_desk_director",
      ].includes(rawRole)
        ? (rawRole as TelegramTeamRole)
        : "auto";

      const teamOutcome = await BroadcastController.executeTelegramTeamCycle({
        role,
        force: req.query.force === "true",
        dryRun: req.query.dry_run === "true",
      });

      // Also dispatch any due scheduled custom link promotions cleanly
      const promoQueue = await readPromoQueue();
      const nowMs = Date.now();
      let promosDispatched = 0;
      const updatedQueue = await Promise.all(
        promoQueue.map(async (promo) => {
          if (promo.status !== "queued") return promo;
          const schedMs = promo.scheduled_at ? Date.parse(promo.scheduled_at) : 0;
          if (schedMs && Number.isFinite(schedMs) && schedMs > nowMs) return promo;
          const html = buildPromoTelegramHtml(promo);
          const sendRes = await sendDirectTelegramHtml(html);
          if (sendRes.sent) promosDispatched += 1;
          return {
            ...promo,
            status: sendRes.sent ? ("sent" as const) : ("failed" as const),
            sent_at: sendRes.sent ? new Date().toISOString() : null,
            message_id: sendRes.message_id || null,
          };
        })
      );
      if (promosDispatched > 0) {
        await writePromoQueue(updatedQueue);
      }

      res.status(200).json({
        success: true,
        data: {
          mode: "AUTO_LIVE_TELEGRAM_TEAM",
          promos_dispatched: promosDispatched,
          ...teamOutcome,
        },
        error: null,
        meta: {},
      });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Auto broadcaster error", meta: {} });
    }
  }

  /**
   * POST /api/broadcast/telegram-config
   * Persists the Telegram target group/channel ID and 24/7 auto-live switch into Supabase site_settings,
   * auto-detects group IDs from recent bot updates, and optionally sends a verification card.
   */
  static async saveTelegramConfig(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;
    try {
      const action = String(req.body?.action || "save").trim().toLowerCase();
      const rawTarget = String(req.body?.target_channel || "").trim();
      const autoLiveBody = typeof req.body?.auto_live === "boolean" ? req.body.auto_live : undefined;
      const token = (process.env.TELEGRAM_BOT_TOKEN || "").trim();

      if (action === "detect") {
        const discovered = await resolveTelegramChatId(token, undefined, { forceDiscover: true });
        if (autoLiveBody !== undefined) {
          await saveTelegramSettings({ auto_live: autoLiveBody });
        }
        const ok =
          Boolean(discovered.chatId) &&
          !discovered.chatId.startsWith("http") &&
          (/^-?\d+$/.test(discovered.chatId) || /^@[A-Za-z0-9_]{4,}$/.test(discovered.chatId));

        res.status(200).json({
          success: true,
          data: {
            discovered: ok,
            target_chat_id: ok ? discovered.chatId : null,
            target_title: discovered.title || null,
            source: discovered.source,
            message: ok
              ? `Detected & saved group ${discovered.title || discovered.chatId}.`
              : "No recent group message seen by @Ifxreal_bot yet. Make @Ifxreal_bot an Admin in your Telegram group and send one message inside the group (e.g. hi), then click Detect again — or paste a copied message link (t.me/c/...) directly.",
          },
          error: null,
          meta: {},
        });
        return;
      }

      const normalized = rawTarget ? normalizeTelegramTargetInput(rawTarget) : undefined;
      if (rawTarget && !normalized) {
        res.status(400).json({
          success: false,
          data: null,
          error:
            "Invite links (t.me/+...) cannot be targeted directly by bots. Paste your group's message link (t.me/c/...), numeric group ID (-100...), or public @channel username.",
          meta: {},
        });
        return;
      }

      const saved = await saveTelegramSettings({
        ...(normalized !== undefined ? { target_chat_id: normalized, target_title: normalized } : {}),
        ...(autoLiveBody !== undefined ? { auto_live: autoLiveBody } : {}),
      });

      let testResult: Record<string, unknown> | null = null;
      if (action === "test" || req.body?.send_test === true) {
        testResult = await sendDirectTelegramHtml(
          [
            `✅ <b>IFXTRADES AUTO-PILOT CONNECTED</b>`,
            ``,
            `Telegram Management Team is live. Breaking macro headlines (1-line alerts + brief), session forecasts, and T-15m economic warnings will publish here automatically.`,
            ``,
            `<a href="https://www.ifxtrades.com/intelligence">Open Institutional Wire &rarr;</a>`,
          ].join("\n")
        );
      }

      res.status(200).json({
        success: true,
        data: {
          settings: saved,
          test_result: testResult,
        },
        error: null,
        meta: {},
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        data: null,
        error: err?.message || "Failed saving Telegram configuration",
        meta: {},
      });
    }
  }

  static async listPromos(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;
    try {
      const promos = await readPromoQueue();
      res.status(200).json({ success: true, data: promos, error: null, meta: { count: promos.length } });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Failed loading promos", meta: {} });
    }
  }

  static async createPromo(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;
    try {
      const headline = String(req.body?.headline || "").trim();
      const body = String(req.body?.body || "").trim();
      const linkUrl = String(req.body?.link_url || "").trim();
      const ctaLabel = String(req.body?.cta_label || "Open Link").trim();
      const scheduledAt = req.body?.scheduled_at ? String(req.body.scheduled_at).trim() : null;
      const sendNow = Boolean(req.body?.send_now);

      if (!headline || !body || !/^https?:\/\//i.test(linkUrl)) {
        res.status(400).json({
          success: false,
          data: null,
          error: "Headline, body, and valid https:// link_url are required.",
          meta: {},
        });
        return;
      }

      const promo: ScheduledTelegramPromo = {
        id: `promo_${crypto.randomUUID()}`,
        headline: sanitizeEditorialText(headline, 160),
        body: sanitizeEditorialText(body, 600),
        link_url: linkUrl,
        cta_label: ctaLabel.slice(0, 60),
        scheduled_at: sendNow ? null : scheduledAt,
        status: "queued",
        created_at: new Date().toISOString(),
      };

      if (sendNow) {
        const resTg = await sendDirectTelegramHtml(buildPromoTelegramHtml(promo));
        promo.status = resTg.sent ? "sent" : "failed";
        promo.sent_at = resTg.sent ? new Date().toISOString() : null;
        promo.message_id = resTg.message_id || null;
      }

      const existing = await readPromoQueue();
      await writePromoQueue([promo, ...existing]);
      res.status(201).json({ success: true, data: promo, error: null, meta: {} });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Failed saving promo", meta: {} });
    }
  }

  static async deletePromo(req: Request, res: Response): Promise<void> {
    if (!(await authorizeAdmin(req, res))) return;
    try {
      const id = String(req.params?.id || "").trim();
      const existing = await readPromoQueue();
      await writePromoQueue(existing.filter((p) => p.id !== id));
      res.status(200).json({ success: true, data: { id, deleted: true }, error: null, meta: {} });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Failed deleting promo", meta: {} });
    }
  }
}

function buildPromoTelegramHtml(promo: ScheduledTelegramPromo): string {
  const safeHref = promo.link_url.includes("t.me/")
    ? promo.link_url
    : `${promo.link_url}${promo.link_url.includes("?") ? "&" : "?"}utm_source=telegram&utm_medium=community&utm_campaign=custom_promo`;
  return [
    `<b>${escapeTgHtml(promo.headline)}</b>`,
    ``,
    `${escapeTgHtml(promo.body)}`,
    ``,
    `<a href="${safeHref}">${escapeTgHtml(promo.cta_label || "Open Link")} &rarr;</a>`,
  ].join("\n");
}

async function sendDirectTelegramHtml(html: string): Promise<{
  sent: boolean;
  message_id?: string;
  target?: string;
  error?: string;
}> {
  const tgToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  if (!tgToken) {
    return { sent: false, error: "TELEGRAM_BOT_TOKEN is not configured" };
  }
  const resolved = await resolveTelegramChatId(tgToken);
  const finalChatId = resolved.chatId;
  if (!finalChatId || finalChatId.startsWith("http")) {
    return {
      sent: false,
      target: finalChatId,
      error: "Telegram group ID not resolved yet. Use Autonomous Telegram setup in CRM to Detect Group or paste a t.me/c/... message link.",
    };
  }
  try {
    const tgRes = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: finalChatId,
        text: html,
        parse_mode: "HTML",
        disable_web_page_preview: false,
      }),
      signal: AbortSignal.timeout(7000),
    });
    const tgJson: any = await tgRes.json();
    if (tgJson.ok) {
      return {
        sent: true,
        message_id: String(tgJson.result?.message_id || ""),
        target: finalChatId,
      };
    }
    return {
      sent: false,
      target: finalChatId,
      error: `${tgJson.description || "Telegram API rejected message"} (Target: ${finalChatId})`,
    };
  } catch (err: any) {
    return {
      sent: false,
      target: finalChatId,
      error: err?.message || "Telegram network dispatch failed",
    };
  }
}

async function fetchTelegramMemberCount(): Promise<number | null> {
  const tgToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  if (!tgToken) return null;
  try {
    const resolved = await resolveTelegramChatId(tgToken);
    if (!resolved.chatId || resolved.chatId.startsWith("http")) return null;
    const res = await fetch(
      `https://api.telegram.org/bot${tgToken}/getChatMemberCount?chat_id=${encodeURIComponent(resolved.chatId)}`,
      { signal: AbortSignal.timeout(4000) }
    );
    const json: any = await res.json();
    if (json?.ok && typeof json.result === "number") {
      return json.result;
    }
  } catch {
    // non-fatal
  }
  return null;
}

async function dispatchWhatsAppCommunity(
  text: string,
  headline: string,
  campaignTag: string
): Promise<Record<string, unknown>> {
  const webhookUrl = (process.env.WHATSAPP_BRIDGE_WEBHOOK_URL || "").trim();
  if (webhookUrl) {
    try {
      const bRes = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: "whatsapp.group.broadcast",
          text,
          headline,
          campaign_tag: campaignTag,
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (bRes.ok) return { sent: true, mode: "bridge_webhook" };
      return { sent: false, mode: "bridge_webhook", status: bRes.status };
    } catch (e: any) {
      return { sent: false, mode: "bridge_webhook", error: e?.message };
    }
  }

  const cloudToken = (process.env.WHATSAPP_CLOUD_TOKEN || "").trim();
  const phoneId = (process.env.WHATSAPP_PHONE_NUMBER_ID || "").trim();
  const recipient = (process.env.WHATSAPP_COMMUNITY_RECIPIENT || "").trim();
  if (cloudToken && phoneId && recipient) {
    try {
      const res = await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(phoneId)}/messages`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cloudToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: recipient,
          type: "text",
          text: { preview_url: true, body: text.slice(0, 4000) },
        }),
        signal: AbortSignal.timeout(6000),
      });
      const json: any = await res.json().catch(() => ({}));
      return { sent: res.ok, mode: "cloud_api", message_id: json?.messages?.[0]?.id || null };
    } catch (e: any) {
      return { sent: false, mode: "cloud_api", error: e?.message };
    }
  }

  return { sent: false, mode: "not_configured" };
}
