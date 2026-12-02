import { Request, Response } from "express";
import { supabaseAdmin as supabase } from "../utils/supabase";
import { BRANDING } from "../../src/constants/branding";
import { generateHumanDeskBrief } from "../services/humanDeskBrain";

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

function authorizeAdmin(req: Request, res: Response): boolean {
  const adminKey = (process.env.ADMIN_SECRET_KEY || "").trim();
  if (!adminKey) {
    res.status(503).json({ success: false, error: "Admin facility is not configured.", data: null });
    return false;
  }
  const provided = (req.headers["x-admin-key"] as string | undefined)?.trim();
  if (!provided || provided !== adminKey) {
    res.status(401).json({ success: false, error: "Unauthorized — invalid admin key.", data: null });
    return false;
  }
  return true;
}

/**
 * Resolves the numerical chat ID or public handle.
 * If target is an invite link (t.me/+...), automatically queries getUpdates to discover the group ID.
 */
async function resolveTelegramChatId(token: string, requestedTarget?: string): Promise<{ chatId: string; title?: string }> {
  const cleanTarget = (requestedTarget || "").trim();
  // If it's a numeric ID (e.g. -100...) or valid @handle without '+', use it
  if (cleanTarget && (/^-?\d+$/.test(cleanTarget) || (/^@[A-Za-z0-9_]{4,}$/.test(cleanTarget) && !cleanTarget.includes("+")))) {
    return { chatId: cleanTarget };
  }

  // Attempt auto-discovery from getUpdates (when bot is added to group)
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/getUpdates?limit=20`, { signal: AbortSignal.timeout(3500) });
    const json: any = await res.json();
    if (json.ok && Array.isArray(json.result) && json.result.length > 0) {
      for (let i = json.result.length - 1; i >= 0; i--) {
        const u = json.result[i];
        const chat = u.message?.chat || u.channel_post?.chat || u.my_chat_member?.chat;
        if (chat && chat.id) {
          return { chatId: String(chat.id), title: chat.title || chat.username };
        }
      }
    }
  } catch {
    // Non-blocking
  }

  return { chatId: cleanTarget || "@Ifxreal_bot" };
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
      const tgChannel = ((req.query.target_override as string) || process.env.TELEGRAM_CHANNEL_ID || BRANDING.telegramChannelUrl || "https://t.me/+rg9COtEYk2k3MTll").trim();
      const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
      const waToken = process.env.WHATSAPP_ACCESS_TOKEN;
      const n8nWebhook = process.env.N8N_WEBHOOK_URL;

      let telegramBotValid = false;
      let telegramBotUsername = "";
      let autoDiscoveredChat = "";

      if (cleanToken && cleanToken.includes(":")) {
        try {
          const checkRes = await fetch(`https://api.telegram.org/bot${cleanToken}/getMe`, { signal: AbortSignal.timeout(3000) });
          const json: any = await checkRes.json();
          if (json.ok && json.result?.username) {
            telegramBotValid = true;
            telegramBotUsername = json.result.username;
          }

          const resolved = await resolveTelegramChatId(cleanToken, tgChannel);
          if (resolved.chatId && !resolved.chatId.startsWith("http")) {
            autoDiscoveredChat = resolved.title ? `${resolved.title} (${resolved.chatId})` : resolved.chatId;
          }
        } catch {
          // Non-blocking connectivity test
        }
      }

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
            connected: telegramBotValid,
            bot_username: telegramBotUsername ? `@${telegramBotUsername}` : null,
            target_channel: autoDiscoveredChat || tgChannel,
            status: cleanToken ? (telegramBotValid ? "ONLINE" : "CONFIGURED_TOKEN_CHECK_PENDING") : "MISSING_BOT_TOKEN"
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
    if (!authorizeAdmin(req, res)) return;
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
    if (!authorizeAdmin(req, res)) return;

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
      const tgChannel = (target_override || process.env.TELEGRAM_CHANNEL_ID || BRANDING.telegramChannelUrl || "https://t.me/+rg9COtEYk2k3MTll").trim();
      const n8nWebhook = process.env.N8N_WEBHOOK_URL;
      const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
      const waToken = process.env.WHATSAPP_ACCESS_TOKEN;

      // ── 1. TELEGRAM DISPATCH ───────────────────────────────────────────────
      if (channel === "ALL" || channel === "TELEGRAM") {
        if (cleanToken && cleanToken.includes(":")) {
          const resolved = await resolveTelegramChatId(cleanToken, tgChannel);
          const finalChatId = resolved.chatId;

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
        } else if (n8nWebhook) {
          // Dispatch via n8n automation webhook bridge
          try {
            await fetch(n8nWebhook, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                event: "broadcast.dispatch",
                channel: "TELEGRAM",
                target: tgChannel,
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
    if (!authorizeAdmin(req, res)) return;
    try {
      const topicHint = typeof req.body?.topic === "string" ? req.body.topic : undefined;
      const brief = await generateHumanDeskBrief(topicHint);
      res.status(200).json({ success: true, data: brief, error: null, meta: {} });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Failed generating desk brief", meta: {} });
    }
  }

  /**
   * GET /api/cron/live-broadcaster
   * Automated broadcaster cron with global kill-switch / BROADCAST_AUTO_LIVE guard.
   */
  static async cronAutoBroadcast(req: Request, res: Response): Promise<void> {
    const cronSecret = (process.env.CRON_SECRET || "").trim();
    if (cronSecret) {
      const auth = (req.headers["authorization"] || "").trim();
      const querySecret = String(req.query.secret || "").trim();
      if (auth !== `Bearer ${cronSecret}` && querySecret !== cronSecret) {
        res.status(401).json({ success: false, data: null, error: "Unauthorized cron secret", meta: {} });
        return;
      }
    }

    try {
      const brief = await generateHumanDeskBrief();
      const autoLive = process.env.BROADCAST_AUTO_LIVE === "true";

      if (!autoLive) {
        res.status(200).json({
          success: true,
          data: {
            mode: "APPROVAL_QUEUE_SHADOW",
            brief,
            note: "Set BROADCAST_AUTO_LIVE=true in environment to dispatch automatically to configured channels.",
          },
          error: null,
          meta: {},
        });
        return;
      }

      const dispatchResults: Record<string, any> = {};
      if (process.env.LINKEDIN_ACCESS_TOKEN) {
        dispatchResults.linkedin = await publishToLinkedIn(brief.linkedin_text);
      }
      if (process.env.WHATSAPP_BRIDGE_WEBHOOK_URL) {
        try {
          const bRes = await fetch(process.env.WHATSAPP_BRIDGE_WEBHOOK_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ event: "whatsapp.group.broadcast", text: brief.whatsapp_text, headline: brief.headline }),
            signal: AbortSignal.timeout(5000),
          });
          dispatchResults.whatsapp_bridge = { sent: bRes.ok };
        } catch (e: any) {
          dispatchResults.whatsapp_bridge = { sent: false, error: e?.message };
        }
      }

      res.status(200).json({
        success: true,
        data: { mode: "AUTO_LIVE", brief, dispatchResults },
        error: null,
        meta: {},
      });
    } catch (err: any) {
      res.status(500).json({ success: false, data: null, error: err?.message || "Auto broadcaster error", meta: {} });
    }
  }
}
