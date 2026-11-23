import { Request, Response } from "express";
import { supabase } from "../../src/lib/supabase";
import { BRANDING } from "../../src/constants/branding";

export interface BroadcastPayload {
  channel: "ALL" | "TELEGRAM" | "WHATSAPP";
  type: "daily_brief" | "macro_alert" | "calendar_alert" | "webinar_alert" | "custom";
  headline?: string;
  body?: string;
  target_override?: string;
  cta_url?: string;
  priority?: "HIGH" | "MEDIUM" | "LOW";
}

function authorizeAdmin(req: Request, res: Response): boolean {
  const adminKey = process.env.ADMIN_SECRET_KEY;
  if (!adminKey) {
    res.status(503).json({ success: false, error: "Admin facility not configured on this node.", data: null });
    return false;
  }
  const provided = req.headers["x-admin-key"] as string | undefined;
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
      const headline = options.headline || "SOVEREIGN DESK — MORNING MARKET BRIEF";
      const customBody = options.body || "Spot Gold (XAU/USD) holds firm above $3,600/oz amid continued sovereign reserve demand and dollar consolidation. Major FX pairs trade within tight Asian-range bands ahead of London fixings.";

      const telegram = `🏛️ <b>${headline}</b>\n<i>${todayStr} | Macro Desk Telemetry</i>\n\n📊 <b>Key Rates Snapshot:</b>\n• <b>XAU/USD:</b> $3,625.10 (Gold Trend: Structural Bullish)\n• <b>EUR/USD:</b> 1.0975 | <b>GBP/USD:</b> 1.3096\n• <b>USD/JPY:</b> 158.70 | <b>BTC/USD:</b> $61,812\n\n⚡ <b>Desk Focus:</b>\n${customBody}\n\n🛡️ <b>Desk Risk Reminder:</b>\nAll traders operating prop or personal capital: adhere strictly to maximum drawdown thresholds (<4.5%). Maintain hard Stop-Loss parameters on all entries.\n\n🔗 <a href="https://www.ifxtrades.com/intelligence">Open Live Macro Wire</a> | <a href="https://www.ifxtrades.com/tradebook">Log Trades in Free Tradebook</a>`;

      const whatsapp = `🏛️ *${headline}*\n_${todayStr} | Macro Desk Telemetry_\n\n📊 *Key Rates Snapshot:*\n• *XAU/USD (Gold):* $3,625.10\n• *EUR/USD:* 1.0975 | *GBP/USD:* 1.3096\n• *USD/JPY:* 158.70 | *BTC/USD:* $61,812\n\n⚡ *Desk Focus:*\n${customBody}\n\n🛡️ *Risk Reminder:* Keep hard Stop-Losses active. Verify daily drawdown before London/NY session overlap.\n\n👉 *Live Desk Telemetry:* https://www.ifxtrades.com/intelligence\n👉 *Free Sovereign Tradebook:* https://www.ifxtrades.com/tradebook`;

      return { headline, telegram, whatsapp };
    }

    if (type === "macro_alert") {
      const headline = options.headline || options.macroItem?.headline || "HIGH-IMPACT MACRO WIRE ALERT";
      const body = options.body || options.macroItem?.summary || "Federal Reserve signals data-dependent policy trajectory as core inflation readings dictate interest rate expectations. Yield curve shifts prompt volatility across G10 currencies.";
      const bias = options.macroItem?.bias || "NEUTRAL";
      const symbols = options.macroItem?.relatedSymbols ? options.macroItem.relatedSymbols.join(", ") : "XAU/USD, EUR/USD, DXY";

      const telegram = `🚨 <b>BREAKING MACRO WIRE: ${headline}</b>\n\n<b>Asset Impact:</b> <code>${symbols}</code>\n<b>Bias:</b> <b>${bias}</b>\n\n${body}\n\n⚠️ <b>Execution Buffer:</b> Volatility spikes expected around upcoming release windows. Widen slippage tolerance or stay flat during the event.\n\n🔗 <a href="https://www.ifxtrades.com/intelligence">Read Full Desk Wire</a>`;

      const whatsapp = `🚨 *BREAKING MACRO WIRE: ${headline}*\n\n*Impacted Assets:* ${symbols}\n*Desk Bias:* *${bias}*\n\n${body}\n\n⚠️ *Trading Buffer:* Elevated tick volume anticipated. Observe strict risk protocol.\n\n👉 *Read Full Wire:* https://www.ifxtrades.com/intelligence`;

      return { headline, telegram, whatsapp };
    }

    if (type === "calendar_alert") {
      const headline = options.headline || "TODAY'S TIER-1 ECONOMIC CATALYSTS";
      const body = options.body || "• 13:30 UTC: US Non-Farm Payrolls & Unemployment Rate (USD)\n• 14:45 UTC: Global S&P Services PMI (USD, EUR)\n• 18:00 UTC: FOMC Member Speech & Policy Guidance";

      const telegram = `📅 <b>${headline}</b>\n<i>Economic Calendar Risk Matrix</i>\n\n${body}\n\n🛡️ <b>Prop Firm Warning:</b> News-trading restrictions may apply during Tier-1 events. Check challenge rules before executing within 2 minutes of the release.\n\n🔗 <a href="https://www.ifxtrades.com/calendar">View Live Economic Calendar & Countdowns</a>`;

      const whatsapp = `📅 *${headline}*\n_Economic Calendar Risk Matrix_\n\n${body}\n\n🛡️ *Prop Firm Warning:* News slippage buffers active. Avoid holding naked positions into releases.\n\n👉 *Full Live Calendar:* https://www.ifxtrades.com/calendar`;

      return { headline, telegram, whatsapp };
    }

    if (type === "webinar_alert") {
      const headline = options.headline || "LIVE SUNDAY MASTERCLASS & SPONSORED WEBINAR";
      const body = options.body || "Join the IFXTrades desk alongside our vetted institutional broker partners for a 60-minute deep-dive into Liquidity Sweeps, Central Bank Policy Sentiment, and Systematic Risk Architecture.";

      const telegram = `🎓 <b>${headline}</b>\n\n${body}\n\n🎟️ <b>Free Trader Access:</b> 100% Free sponsored session.\n\n🔗 <a href="https://www.ifxtrades.com/academy">Reserve Your Free Seat Now</a>`;

      const whatsapp = `🎓 *${headline}*\n\n${body}\n\n🎟️ *Free Trader Access:* Sponsored by Tier-1 Broker Partners.\n\n👉 *1-Click Free Registration:* https://www.ifxtrades.com/academy`;

      return { headline, telegram, whatsapp };
    }

    // Default: Custom
    const headline = options.headline || "IFXTRADES COMMUNITY ANNOUNCEMENT";
    const body = options.body || "Important desk update from the IFXTrades quantitative trading group.";
    const cta = options.cta_url || "https://www.ifxtrades.com";

    const telegram = `📢 <b>${headline}</b>\n\n${body}\n\n🔗 <a href="${cta}">Access IFXTrades Workspace</a>`;
    const whatsapp = `📢 *${headline}*\n\n${body}\n\n👉 *Learn More:* ${cta}`;

    return { headline, telegram, whatsapp };
  }

  /**
   * GET /api/broadcast/status
   * Returns live status of Telegram bot token, channel target, WhatsApp webhook/API readiness.
   */
  static async getStatus(req: Request, res: Response): Promise<void> {
    try {
      const cleanToken = (process.env.TELEGRAM_BOT_TOKEN || "9023338904:AAGz00D6Q40a8NzjSebhjPaV9G9dM5oRHyQ").trim();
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
        const { data } = await supabase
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
          whatsapp_direct_link: whatsappDirectLink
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
      } = {};

      const cleanToken = (process.env.TELEGRAM_BOT_TOKEN || "9023338904:AAGz00D6Q40a8NzjSebhjPaV9G9dM5oRHyQ").trim();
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

      // ── 2. WHATSAPP DISPATCH ───────────────────────────────────────────────
      if (channel === "ALL" || channel === "WHATSAPP") {
        const directLink = `https://api.whatsapp.com/send?text=${encodeURIComponent(formatted.whatsapp)}`;

        if (waPhoneId && waToken) {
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
                to: target_override || process.env.WHATSAPP_DEFAULT_RECIPIENT || "917709583224",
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
          // Provide instant 1-click community blast link
          results.whatsapp = {
            sent: true,
            mode: "1_CLICK_COMMUNITY_BLAST",
            direct_link: directLink,
            error: "Direct Meta Cloud API not configured. Generated 1-Click WhatsApp Community Broadcast link."
          };
        }
      }

      // ── 3. RECORD IN NOTIFICATION QUEUE AUDIT TABLE ─────────────────────────
      try {
        await supabase.from("notification_queue").insert([{
          recipient: channel === "TELEGRAM" ? (tgChannel || "telegram") : (BRANDING.whatsappCommunityUrl || "whatsapp"),
          channel,
          priority,
          payload: {
            type,
            headline: formatted.headline,
            telegram_snippet: formatted.telegram.slice(0, 150),
            whatsapp_snippet: formatted.whatsapp.slice(0, 150),
            results
          },
          status: (results.telegram?.sent || results.whatsapp?.sent) ? "SENT" : "PENDING_CONFIGURATION",
          attempts: 1,
          sent_at: (results.telegram?.sent || results.whatsapp?.sent) ? new Date().toISOString() : null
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
}
