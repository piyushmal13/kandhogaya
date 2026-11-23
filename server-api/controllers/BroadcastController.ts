import { Request, Response } from "express";
import { supabase } from "../../src/lib/supabase";
import { BRANDING } from "../../src/constants/branding";

export interface BroadcastPayload {
  channel: "ALL" | "TELEGRAM" | "WHATSAPP";
  type: "daily_brief" | "macro_alert" | "calendar_alert" | "webinar_alert" | "custom";
  headline?: string;
  body?: string;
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

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };
    return entities[character] || character;
  });
}

export function isBroadcastDispatchEnabled(): boolean {
  return process.env.BROADCASTS_ENABLED === "true";
}

export function normalizeWhatsAppRecipient(value: string | undefined): string {
  const digits = (value || "").replace(/\D/g, "");
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : "";
}

function safeCtaUrl(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  try {
    const url = new URL(value);
    if (
      url.protocol === "https:" &&
      ["ifxtrades.com", "www.ifxtrades.com"].includes(url.hostname.toLowerCase())
    ) {
      return url.toString();
    }
  } catch {
    // Fall through to the verified IFXTrades URL.
  }
  return fallback;
}

export function validateBroadcastPayload(payload: Record<string, unknown>): string | null {
  const validChannels = ["ALL", "TELEGRAM", "WHATSAPP"];
  const validTypes = ["daily_brief", "macro_alert", "calendar_alert", "webinar_alert", "custom"];
  const validPriorities = ["HIGH", "MEDIUM", "LOW"];
  if (!validChannels.includes(String(payload.channel))) return "Select a valid broadcast channel.";
  if (!validTypes.includes(String(payload.type))) return "Select a valid message template.";
  if (payload.priority !== undefined && !validPriorities.includes(String(payload.priority))) {
    return "Select a valid message priority.";
  }
  if (payload.target_override !== undefined) {
    return "Recipient overrides are disabled. Configure approved channel recipients on the server.";
  }
  if (typeof payload.body !== "string" || !payload.body.trim()) {
    return "A source-checked message body is required. No sample prices or default commentary will be sent.";
  }
  if (payload.body.length > 5000) return "Message body exceeds the 5,000 character limit.";
  if (payload.headline !== undefined && (typeof payload.headline !== "string" || payload.headline.length > 180)) {
    return "Headline must be text and no longer than 180 characters.";
  }
  if (payload.cta_url !== undefined) {
    if (typeof payload.cta_url !== "string" || safeCtaUrl(payload.cta_url, "") === "") {
      return "CTA links must use the verified IFXTrades HTTPS domain.";
    }
  }
  return null;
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
    const todayStr = new Date().toISOString().slice(0, 10);
    const riskNotice = "Trading involves risk. This material is informational only and is not investment advice.";
    const placeholder = "[Preview only: add source-checked content before dispatch.]";
    const headline = options.headline?.trim() || "IFXTRADES MARKET UPDATE";
    const body = options.body?.trim() || placeholder;
    const cta = safeCtaUrl(options.cta_url, "https://ifxtrades.com/intelligence");
    const safeHeadline = escapeHtml(headline);
    const safeBody = escapeHtml(body);
    const safeCta = escapeHtml(cta);

    if (type === "daily_brief") {
      const telegram = `📈 <b>${safeHeadline}</b>\n<i>${todayStr} | IFXTrades</i>\n\n${safeBody}\n\nℹ️ ${escapeHtml(riskNotice)}\n\n🔗 <a href="${safeCta}">Open IFXTrades market intelligence</a>`;
      const whatsapp = `📈 *${headline}*\n_${todayStr} | IFXTrades_\n\n${body}\n\nℹ️ ${riskNotice}\n\n👉 ${cta}`;
      return { headline, telegram, whatsapp };
    }

    if (type === "macro_alert") {
      const macroItem = options.macroItem || {};
      const biasValue = String(macroItem.bias || "").toUpperCase();
      const bias = ["BULLISH", "BEARISH", "NEUTRAL"].includes(biasValue) ? biasValue : "";
      const relatedSymbols = Array.isArray(macroItem.relatedSymbols)
        ? macroItem.relatedSymbols
            .filter((symbol: unknown): symbol is string => typeof symbol === "string" && /^[A-Z0-9/._-]{2,24}$/i.test(symbol.trim()))
            .slice(0, 12)
            .join(", ")
        : "";
      const metaLines = [
        relatedSymbols ? `<b>Related instruments:</b> <code>${escapeHtml(relatedSymbols)}</code>` : "",
        bias ? `<b>Published bias:</b> <b>${escapeHtml(bias)}</b>` : ""
      ].filter(Boolean).join("\n");
      const telegram = `🚨 <b>${safeHeadline}</b>\n\n${metaLines ? metaLines + "\n\n" : ""}${safeBody}\n\nℹ️ ${escapeHtml(riskNotice)}\n\n🔗 <a href="${safeCta}">Read IFXTrades research</a>`;
      const whatsapp = `🚨 *${headline}*\n\n${relatedSymbols ? `*Related instruments:* ${relatedSymbols}\n` : ""}${bias ? `*Published bias:* ${bias}\n` : ""}\n${body}\n\nℹ️ ${riskNotice}\n\n👉 ${cta}`;
      return { headline, telegram, whatsapp };
    }

    if (type === "calendar_alert") {
      const calendarCta = safeCtaUrl(options.cta_url, "https://ifxtrades.com/calendar");
      const telegram = `📅 <b>${safeHeadline}</b>\n<i>Source-checked event information</i>\n\n${safeBody}\n\nℹ️ Check the release source, timezone and timestamp before acting.\n\n🔗 <a href="${escapeHtml(calendarCta)}">Open IFXTrades calendar</a>`;
      const whatsapp = `📅 *${headline}*\n_Source-checked event information_\n\n${body}\n\nℹ️ Check the release source, timezone and timestamp before acting.\n\n👉 ${calendarCta}`;
      return { headline, telegram, whatsapp };
    }

    if (type === "webinar_alert") {
      const webinarCta = safeCtaUrl(options.cta_url, "https://ifxtrades.com/academy");
      const telegram = `🎓 <b>${safeHeadline}</b>\n\n${safeBody}\n\nPlease check the event page for confirmed host, date, time, availability and registration terms.\n\n🔗 <a href="${escapeHtml(webinarCta)}">View IFXTrades events</a>`;
      const whatsapp = `🎓 *${headline}*\n\n${body}\n\nPlease check the event page for confirmed host, date, time, availability and registration terms.\n\n👉 ${webinarCta}`;
      return { headline, telegram, whatsapp };
    }

    const telegram = `📢 <b>${safeHeadline}</b>\n\n${safeBody}\n\n🔗 <a href="${safeCta}">Visit IFXTrades</a>`;
    const whatsapp = `📢 *${headline}*\n\n${body}\n\n👉 ${cta}`;
    return { headline, telegram, whatsapp };
  }

  /**
   * GET /api/broadcast/status
   * Returns live status of Telegram bot token, channel target, WhatsApp webhook/API readiness.
   */
  static async getStatus(req: Request, res: Response): Promise<void> {
    try {
      const tgToken = process.env.TELEGRAM_BOT_TOKEN;
      const tgChannel = process.env.TELEGRAM_CHANNEL_ID || BRANDING.telegramChannelUrl.replace("https://t.me/", "@");
      const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
      const waToken = process.env.WHATSAPP_ACCESS_TOKEN;
      const waRecipient = normalizeWhatsAppRecipient(process.env.WHATSAPP_DEFAULT_RECIPIENT);
      const n8nWebhook = process.env.N8N_WEBHOOK_URL;
      const metaWhatsAppReady = Boolean(waPhoneId && waToken && waRecipient);

      let telegramBotValid = false;
      let telegramBotUsername = "";

      if (tgToken && tgToken.includes(":")) {
        try {
          const checkRes = await fetch(`https://api.telegram.org/bot${tgToken}/getMe`, { signal: AbortSignal.timeout(3000) });
          const json: any = await checkRes.json();
          if (json.ok && json.result?.username) {
            telegramBotValid = true;
            telegramBotUsername = json.result.username;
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
          dispatch_enabled: isBroadcastDispatchEnabled(),
          telegram: {
            configured: !!tgToken,
            connected: telegramBotValid,
            bot_username: telegramBotUsername ? `@${telegramBotUsername}` : null,
            target_channel: tgChannel,
            status: tgToken ? (telegramBotValid ? "ONLINE" : "CONFIGURED_TOKEN_CHECK_PENDING") : "MISSING_BOT_TOKEN"
          },
          whatsapp: {
            configured: metaWhatsAppReady || !!n8nWebhook,
            mode: metaWhatsAppReady ? "META_CLOUD_API" : n8nWebhook ? "N8N_AUTOMATION_BRIDGE" : "MANUAL_LINK_ONLY",
            target_community: BRANDING.whatsappCommunityUrl,
            status: (metaWhatsAppReady || n8nWebhook) ? "CONFIGURED" : "MANUAL_LINK_ONLY"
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
    if (!isBroadcastDispatchEnabled()) {
      res.status(503).json({
        success: false,
        data: null,
        error: "Broadcast dispatch is disabled. Enable BROADCASTS_ENABLED only after the channel, recipient and message approvals are verified.",
        meta: { code: "BROADCASTS_DISABLED" }
      });
      return;
    }

    try {
      const rawPayload = req.body && typeof req.body === "object"
        ? req.body as Record<string, unknown>
        : {};
      const validationError = validateBroadcastPayload(rawPayload);
      if (validationError) {
        res.status(400).json({ success: false, data: null, error: validationError, meta: {} });
        return;
      }

      const payload = rawPayload as unknown as BroadcastPayload;
      const {
        channel,
        type,
        headline,
        body,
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

      const tgToken = process.env.TELEGRAM_BOT_TOKEN;
      const tgChannel = process.env.TELEGRAM_CHANNEL_ID || BRANDING.telegramChannelUrl.replace("https://t.me/", "@");
      const n8nWebhook = process.env.N8N_WEBHOOK_URL;
      const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
      const waToken = process.env.WHATSAPP_ACCESS_TOKEN;
      const waRecipient = normalizeWhatsAppRecipient(process.env.WHATSAPP_DEFAULT_RECIPIENT);

      // ── 1. TELEGRAM DISPATCH ───────────────────────────────────────────────
      if (channel === "ALL" || channel === "TELEGRAM") {
        if (tgToken && tgToken.includes(":")) {
          try {
            const tgRes = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                chat_id: tgChannel,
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
                target: tgChannel
              };
            } else {
              results.telegram = {
                sent: false,
                error: tgJson.description || "Telegram API rejected message",
                target: tgChannel
              };
            }
          } catch (err: any) {
            results.telegram = {
              sent: false,
              error: err.message || "Telegram network dispatch failed",
              target: tgChannel
            };
          }
        } else if (n8nWebhook) {
          // Dispatch via n8n automation webhook bridge
          try {
            const n8nRes = await fetch(n8nWebhook, {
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
            if (!n8nRes.ok) throw new Error(`n8n returned HTTP ${n8nRes.status}`);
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

        if (waPhoneId && waToken && waRecipient) {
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
                to: waRecipient,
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
            const n8nRes = await fetch(n8nWebhook, {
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
            if (!n8nRes.ok) throw new Error(`n8n returned HTTP ${n8nRes.status}`);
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
          // A manual link is not a dispatched message.
          results.whatsapp = {
            sent: false,
            mode: "MANUAL_LINK_ONLY",
            direct_link: directLink,
            error: "No WhatsApp provider and approved recipient are configured. A manual link is available; no message was sent."
          };
        }
      }

      // ── 3. RECORD DELIVERY TRUTH IN THE AUDIT TABLE ──────────────────────────
      const requestedChannels = channel === "ALL"
        ? ["telegram", "whatsapp"] as const
        : [channel === "TELEGRAM" ? "telegram" : "whatsapp"] as const;
      const sentCount = requestedChannels.filter((key) => results[key]?.sent === true).length;
      const allSent = sentCount === requestedChannels.length;
      const anySent = sentCount > 0;
      const deliveryStatus = allSent
        ? "SENT"
        : anySent
          ? "PARTIAL"
          : results.whatsapp?.mode === "MANUAL_LINK_ONLY"
            ? "MANUAL_LINK_READY"
            : "FAILED";
      const attemptedAt = new Date().toISOString();

      try {
        await supabase.from("notification_queue").insert([{
          recipient: channel === "TELEGRAM" ? tgChannel : (BRANDING.whatsappCommunityUrl || "whatsapp"),
          channel,
          priority,
          payload: {
            type,
            headline: formatted.headline,
            telegram_snippet: formatted.telegram.slice(0, 150),
            whatsapp_snippet: formatted.whatsapp.slice(0, 150),
            results
          },
          status: deliveryStatus,
          attempts: 1,
          sent_at: allSent ? attemptedAt : null
        }]);
      } catch {
        // Table logging is non-fatal; delivery status remains in the response.
      }

      res.status(200).json({
        success: anySent,
        data: {
          broadcast_id: `bc_${Date.now()}`,
          channel,
          type,
          headline: formatted.headline,
          delivery_status: deliveryStatus,
          results,
          preview: {
            telegram_html: formatted.telegram,
            whatsapp_text: formatted.whatsapp,
            whatsapp_direct_link: `https://api.whatsapp.com/send?text=${encodeURIComponent(formatted.whatsapp)}`
          }
        },
        error: anySent ? null : "No message was delivered. Use the manual link or configure an approved delivery provider and recipient.",
        meta: {
          attempted_at: attemptedAt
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
