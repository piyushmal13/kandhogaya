/**
 * IFXTrades Institutional Telegram Formatting & Delivery Engine
 * Supports validated Bot API HTML (`<b>`, `<i>`, `<code>`, `<pre>`, `<blockquote expandable>`, `<a>`),
 * native Inline Keyboards (`reply_markup`), photo cards (`sendPhoto` with automatic text fallback),
 * interactive session polls (`sendPoll`), and pinned Desk Hub notices (`pinChatMessage`).
 */

export interface TelegramInlineButton {
  text: string;
  url: string;
}

export interface RichTelegramDispatchOptions {
  botToken: string;
  chatId: string;
  html: string;
  photoUrl?: string | null;
  buttons?: TelegramInlineButton[][];
  disableWebPagePreview?: boolean;
  disableNotification?: boolean;
}

export interface TelegramDispatchOutcome {
  sent: boolean;
  message_id?: string;
  target: string;
  mode: "photo" | "message" | "poll" | "pinned";
  error?: string;
}

export interface TelegramPollOptions {
  botToken: string;
  chatId: string;
  question: string;
  options: string[];
  isAnonymous?: boolean;
  allowsMultipleAnswers?: boolean;
  disableNotification?: boolean;
}

export function escapeTgHtml(raw: string): string {
  return String(raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function isValidHttpUrl(url: string | undefined | null): url is string {
  if (!url) return false;
  try {
    const u = new URL(url.trim());
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export function attachUtm(
  baseUrl: string,
  campaignTag: string,
  medium = "group_team"
): string {
  if (!isValidHttpUrl(baseUrl)) return "https://www.ifxtrades.com";
  if (baseUrl.includes("t.me/") || baseUrl.includes("utm_source=")) return baseUrl;
  const sep = baseUrl.includes("?") ? "&" : "?";
  return `${baseUrl}${sep}utm_source=telegram&utm_medium=${encodeURIComponent(medium)}&utm_campaign=${encodeURIComponent(campaignTag)}`;
}

/**
 * Ensures any HTML sent to Telegram only contains supported Bot API tags
 * (`b`, `strong`, `i`, `em`, `u`, `ins`, `s`, `strike`, `del`, `code`, `pre`, `a`, `blockquote`)
 * and strips empty/malformed tags safely so entity parsing never rejects a message.
 */
export function sanitizeTelegramHtml(raw: string): string {
  const input = String(raw || "").trim();
  if (!input) return "";

  const placeholders: string[] = [];
  const hold = (tag: string): string => {
    const token = `\u0000TG${placeholders.length}\u0000`;
    placeholders.push(tag);
    return token;
  };

  let protectedText = input
    // Preserve valid anchor tags cleanly
    .replace(/<a\s+href=(["'])(https?:\/\/[^"'\s<>]+)\1\s*>/gi, (_m, _q, href) =>
      hold(`<a href="${href.replace(/&amp;/g, "&").replace(/&/g, "&amp;")}">`)
    )
    // Preserve <blockquote expandable> and <blockquote>
    .replace(/<blockquote(\s+expandable)?\s*>/gi, (_m, exp) =>
      hold(exp ? "<blockquote expandable>" : "<blockquote>")
    )
    // Preserve allowed formatting tags
    .replace(/<\/?(b|strong|i|em|u|ins|s|strike|del|code|pre|a|blockquote)>/gi, (m, tag) =>
      hold(m.startsWith("</") ? `</${tag.toLowerCase()}>` : `<${tag.toLowerCase()}>`)
    );

  // Escape any stray angle brackets outside allowed tags
  protectedText = protectedText.replace(/</g, "&lt;").replace(/>/g, "&gt;");

  // Restore placeholders
  let restored = protectedText.replace(/\u0000TG(\d+)\u0000/g, (_m, idxStr) => {
    return placeholders[Number(idxStr)] || "";
  });

  // Verify stack balance for paired tags; close any dangling open tags
  const stack: string[] = [];
  const tagRe = /<\/?(b|strong|i|em|u|ins|s|strike|del|code|pre|a|blockquote)(?:\s+[^>]*)?>/gi;
  let match: RegExpExecArray | null;
  while ((match = tagRe.exec(restored)) !== null) {
    const full = match[0];
    const name = match[1].toLowerCase();
    if (full.startsWith("</")) {
      const idx = stack.lastIndexOf(name);
      if (idx !== -1) stack.splice(idx, 1);
    } else {
      stack.push(name);
    }
  }
  while (stack.length > 0) {
    const unclosed = stack.pop();
    if (unclosed) restored += `</${unclosed}>`;
  }

  return restored.replace(/\n{3,}/g, "\n\n").trim();
}

export function buildTelegramInlineKeyboard(
  rows?: TelegramInlineButton[][]
): { inline_keyboard: Array<Array<{ text: string; url: string }>> } | undefined {
  if (!Array.isArray(rows) || rows.length === 0) return undefined;
  const cleanRows = rows
    .map((row) =>
      row
        .filter((btn) => btn && typeof btn.text === "string" && btn.text.trim() && isValidHttpUrl(btn.url))
        .slice(0, 3)
        .map((btn) => ({ text: btn.text.trim().slice(0, 48), url: btn.url.trim() }))
    )
    .filter((row) => row.length > 0)
    .slice(0, 3);

  if (cleanRows.length === 0) return undefined;
  return { inline_keyboard: cleanRows };
}

export function formatNewsWireTelegramHtml(input: {
  assetScope: string;
  impact: string;
  headline: string;
  summary: string;
  takeaways?: string[];
  riskBuffer?: string;
  articleUrl: string;
  calendarUrl: string;
}): { html: string; buttons: TelegramInlineButton[][] } {
  const impactTag = (input.impact || "HIGH").toUpperCase();
  const urgentIcon = impactTag === "HIGH" || impactTag === "EXTREME" ? "🚨" : "📊";
  const bullets = (input.takeaways || [])
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 2);

  const expandLines = [
    ...bullets.map((b) => `• ${escapeTgHtml(b)}`),
    input.riskBuffer ? `• <b>Desk Risk Note:</b> ${escapeTgHtml(input.riskBuffer)}` : "",
  ].filter(Boolean);

  const lines = [
    `${urgentIcon} <b>${escapeTgHtml(input.assetScope)} · ${escapeTgHtml(impactTag)}: ${escapeTgHtml(input.headline)}</b>`,
    ``,
    escapeTgHtml(input.summary),
    expandLines.length > 0 ? `` : "",
    expandLines.length > 0 ? `<blockquote expandable>${expandLines.join("\n")}</blockquote>` : "",
    ``,
    `<i>IFXTrades Macro Wire · Verified desk analysis · Tap below for full levels &amp; chart</i>`,
  ].filter((l, i, arr) => l !== "" || (i > 0 && arr[i - 1] !== ""));

  return {
    html: sanitizeTelegramHtml(lines.join("\n")),
    buttons: [
      [
        { text: "Read Full Desk Brief", url: input.articleUrl },
        { text: "Macro Calendar", url: input.calendarUrl },
      ],
    ],
  };
}

export function formatSessionForecastTelegramHtml(input: {
  sessionLabel: string;
  headline: string;
  leadCommentary: string;
  scenarioWatch?: string;
  quotes: Array<{ symbol: string; price: number; changePct: number }>;
  intelligenceUrl: string;
  calculatorUrl: string;
}): { html: string; buttons: TelegramInlineButton[][] } {
  const quoteRows = input.quotes.slice(0, 5).map((q) => {
    const px = q.price >= 100 ? q.price.toFixed(2) : q.price.toFixed(4);
    const sign = q.changePct >= 0 ? "+" : "";
    const arrow = q.changePct >= 0 ? "▲" : "▼";
    return `${arrow} <b>${escapeTgHtml(q.symbol.padEnd(7, " "))}</b> <code>${px}</code>  <code>${sign}${q.changePct.toFixed(2)}%</code>`;
  });

  const lines = [
    `📈 <b>${escapeTgHtml(input.sessionLabel.toUpperCase())} BRIEF · ${escapeTgHtml(input.headline)}</b>`,
    ``,
    escapeTgHtml(input.leadCommentary),
    quoteRows.length > 0 ? `` : "",
    ...quoteRows,
    input.scenarioWatch ? `` : "",
    input.scenarioWatch ? `<blockquote expandable><b>Session Scenarios &amp; Risk Levels</b>\n${escapeTgHtml(input.scenarioWatch)}</blockquote>` : "",
    ``,
    `<i>IFX Quantitative Research · Informational only, manage sizing strictly.</i>`,
  ].filter((l, i, arr) => l !== "" || (i > 0 && arr[i - 1] !== ""));

  return {
    html: sanitizeTelegramHtml(lines.join("\n")),
    buttons: [
      [
        { text: "Live Macro & Scenarios", url: input.intelligenceUrl },
        { text: "Lot & ATR Calculator", url: input.calculatorUrl },
      ],
    ],
  };
}

export function formatCalendarAlertTelegramHtml(input: {
  currency: string;
  country: string;
  title: string;
  timeLabel: string;
  forecast: string | null;
  previous: string | null;
  calendarUrl: string;
  journalUrl: string;
}): { html: string; buttons: TelegramInlineButton[][] } {
  const lines = [
    `⏱️ <b>CALENDAR RISK · ${escapeTgHtml(input.currency)} (${escapeTgHtml(input.timeLabel)})</b>`,
    ``,
    `<b>Release:</b> ${escapeTgHtml(input.title)} (${escapeTgHtml(input.country)})`,
    `<b>Consensus:</b> <code>${escapeTgHtml(input.forecast || "Pending")}</code>  |  <b>Prior:</b> <code>${escapeTgHtml(input.previous || "N/A")}</code>`,
    ``,
    `<blockquote>Liquidity thins across <b>XAUUSD</b>, <b>${escapeTgHtml(input.currency)} crosses</b>, and <b>BTCUSD</b> inside the release window. Check prop-firm news rules and widen stop buffers before committing size.</blockquote>`,
    ``,
    `<i>IFX Risk Officer · Stay disciplined around Tier-1 prints.</i>`,
  ];

  return {
    html: sanitizeTelegramHtml(lines.join("\n")),
    buttons: [
      [
        { text: "Open Live Calendar", url: input.calendarUrl },
        { text: "Protect Account in Tradebook", url: input.journalUrl },
      ],
    ],
  };
}

export function formatCrossAssetPulseTelegramHtml(input: {
  sessionLabel: string;
  quotes: Array<{ symbol: string; price: number; changePct: number }>;
  intelligenceUrl: string;
  journalUrl: string;
}): { html: string; buttons: TelegramInlineButton[][] } {
  const rows = input.quotes.slice(0, 6).map((q) => {
    const px = q.price >= 100 ? q.price.toFixed(2) : q.price.toFixed(4);
    const sign = q.changePct >= 0 ? "+" : "";
    const marker = q.changePct >= 0 ? "🟢" : "🔴";
    return `${marker} <b>${escapeTgHtml(q.symbol)}</b>: <code>${px}</code> (<code>${sign}${q.changePct.toFixed(2)}%</code>)`;
  });

  const fallbackRows = [
    `• <b>EURUSD / GBPUSD / USDJPY</b>: Tracking G10 rate spreads across London–NY overlap.`,
    `• <b>XAUUSD (Gold)</b>: Real yields and dollar flow remain primary intraday drivers.`,
    `• <b>BTCUSD / ETHUSD</b>: Watching spot depth and perp funding divergence.`,
  ];

  const lines = [
    `⚡ <b>CROSS-ASSET DESK TAPE · ${escapeTgHtml(input.sessionLabel.toUpperCase())}</b>`,
    ``,
    ...(rows.length > 0 ? rows : fallbackRows),
    ``,
    `<blockquote expandable><b>Execution Hygiene Checklist</b>\n• Verify spread width vs. 20-period ATR before market orders\n• Log entry reason, stop distance, and post-session slippage in Tradebook</blockquote>`,
    ``,
    `<i>IFXTrades Multi-Asset Desk · Tap below for live charts &amp; tradebook sync</i>`,
  ];

  return {
    html: sanitizeTelegramHtml(lines.join("\n")),
    buttons: [
      [
        { text: "Live Charts & Catalysts", url: input.intelligenceUrl },
        { text: "Log Setup in Tradebook", url: input.journalUrl },
      ],
    ],
  };
}

export function formatCommercialSpotlightTelegramHtml(input: {
  tag: string;
  headline: string;
  hookLine: string;
  bullets: string[];
  ctaText: string;
  ctaUrl: string;
  secondaryCtaText?: string;
  secondaryCtaUrl?: string;
}): { html: string; buttons: TelegramInlineButton[][] } {
  const lines = [
    `🏛️ <b>${escapeTgHtml(input.tag)} · ${escapeTgHtml(input.headline)}</b>`,
    ``,
    escapeTgHtml(input.hookLine),
    ``,
    `<blockquote expandable>${input.bullets.map((b) => `• ${escapeTgHtml(b)}`).join("\n")}</blockquote>`,
    ``,
    `<i>IFXTrades (Est. 2018) · Transparent trading software &amp; risk tooling. Non-custodial.</i>`,
  ];

  const row: TelegramInlineButton[] = [{ text: input.ctaText, url: input.ctaUrl }];
  if (input.secondaryCtaText && input.secondaryCtaUrl) {
    row.push({ text: input.secondaryCtaText, url: input.secondaryCtaUrl });
  }

  return {
    html: sanitizeTelegramHtml(lines.join("\n")),
    buttons: [row],
  };
}

export function buildWelcomeHubPost(baseUrl = "https://www.ifxtrades.com"): {
  html: string;
  buttons: TelegramInlineButton[][];
} {
  const clean = baseUrl.replace(/\/+$/, "");
  const html = sanitizeTelegramHtml(
    [
      `🏛️ <b>IFX PRIME EXECUTION DESK · DESK DIRECTORY</b>`,
      ``,
      `Welcome to the official <b>IFXTrades (Est. 2018)</b> macro wire and execution desk. Every post here focuses on verified macro catalysts, calendar volatility risk, cross-asset levels, and disciplined execution.`,
      ``,
      `<blockquote><b>What You Receive Daily</b>\n• <b>Macro Wire Alerts</b>: Central banks, Gold (<code>XAUUSD</code>), G10 FX &amp; Crypto catalysts\n• <b>Calendar Risk Warnings</b>: <code>T-15m</code>/<code>T-45m</code> CPI, FOMC &amp; NFP countdowns\n• <b>Session Forecasts</b>: London &amp; New York liquidity structure + key invalidations\n• <b>Desk Tools</b>: Free Strategy Risk Auditor, Lot/ATR Calculators &amp; Free Track 01 Courses</blockquote>`,
      ``,
      `<i>Non-custodial institutional research &amp; quantitative software platform. We do not sell signals or manage client funds. Share the desk link with disciplined FX, Gold &amp; Crypto traders.</i>`,
    ].join("\n")
  );

  return {
    html,
    buttons: [
      [
        { text: "Open Tradebook ($10/mo)", url: `${clean}/journal` },
        { text: "Live Macro Wire", url: `${clean}/intelligence` },
      ],
      [
        { text: "Economic Calendar", url: `${clean}/calendar` },
        { text: "Free Risk Auditor", url: `${clean}/auditor` },
      ],
    ],
  };
}

export interface EngagementPollTemplate {
  key: string;
  question: string;
  options: string[];
  headline: string;
}

const POLL_TEMPLATES: ReadonlyArray<EngagementPollTemplate> = [
  {
    key: "session_focus",
    headline: "Desk Poll: Primary Liquidity Focus This Session",
    question: "Which market liquidity pool is your primary focus over the next 4 hours?",
    options: [
      "XAUUSD (Gold)",
      "EURUSD / DXY",
      "GBPUSD / USDJPY Crosses",
      "BTCUSD / ETH Perps",
      "Sitting flat ahead of news",
    ],
  },
  {
    key: "prop_leak_audit",
    headline: "Desk Poll: Largest Drawdown Leak Traders Are Fixing",
    question: "What cost your account the most drawdown over the last 30 days?",
    options: [
      "Revenge trading after a stop",
      "Moving / removing Hard Stop-Loss",
      "Over-sizing into CPI / NFP",
      "Holding losing counter-trend adds",
      "Clean execution — staying within <4.5% DD",
    ],
  },
  {
    key: "session_window",
    headline: "Desk Poll: Highest-Expectancy Execution Window",
    question: "Which session delivers your cleanest R-multiple follow-through?",
    options: [
      "London Open (07:00-10:00 UTC)",
      "London / NY Overlap (12:00-16:00 UTC)",
      "New York Afternoon / Metals Fix",
      "Tokyo / APAC Range Fade",
    ],
  },
  {
    key: "macro_catalyst_watch",
    headline: "Desk Poll: Top Macro Driver On Your Radar",
    question: "Which macro catalyst moves XAUUSD & G10 FX most cleanly this week?",
    options: [
      "US Real Yields & Treasury Auctions",
      "CPI / PCE Inflation Prints",
      "Central Bank Rate Path (Fed / ECB / BoJ)",
      "Geopolitical Energy & Safe-Haven Flows",
    ],
  },
];

export function selectRotationPoll(recentKeys: Set<string>, dayBucket: string): EngagementPollTemplate {
  const unseen = POLL_TEMPLATES.find((p) => !recentKeys.has(`poll:${p.key}:${dayBucket}`));
  if (unseen) return unseen;
  const idx = Math.floor(Date.now() / (1000 * 60 * 60)) % POLL_TEMPLATES.length;
  return POLL_TEMPLATES[idx];
}

export async function dispatchRichTelegram(opts: RichTelegramDispatchOptions): Promise<TelegramDispatchOutcome> {
  const { botToken, chatId, disableWebPagePreview = true, disableNotification = false } = opts;
  if (!botToken || !botToken.includes(":")) {
    return { sent: false, target: chatId, mode: "message", error: "TELEGRAM_BOT_TOKEN not configured" };
  }
  if (!chatId || chatId.startsWith("http")) {
    return { sent: false, target: chatId, mode: "message", error: "Invalid non-postable Telegram target chat ID" };
  }

  const sanitizedHtml = sanitizeTelegramHtml(opts.html);
  const replyMarkup = buildTelegramInlineKeyboard(opts.buttons);

  // Try rich photo card if valid public HTTPS photo exists and caption fits Telegram's 1024-char limit
  if (isValidHttpUrl(opts.photoUrl) && sanitizedHtml.length > 0 && sanitizedHtml.length <= 980) {
    try {
      const photoRes = await fetch(`https://api.telegram.org/bot${botToken}/sendPhoto`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          photo: opts.photoUrl.trim(),
          caption: sanitizedHtml,
          parse_mode: "HTML",
          ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
          ...(disableNotification ? { disable_notification: true } : {}),
        }),
        signal: AbortSignal.timeout(7000),
      });
      const photoJson: any = await photoRes.json().catch(() => ({}));
      if (photoJson?.ok) {
        return {
          sent: true,
          message_id: String(photoJson.result?.message_id || ""),
          target: chatId,
          mode: "photo",
        };
      }
      // Fall through silently to sendMessage if Telegram couldn't fetch remote image URL
    } catch {
      // Fall through cleanly to text sendMessage
    }
  }

  const textPayload = sanitizedHtml.slice(0, 4050);
  let lastError = "Telegram network dispatch failed";
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: textPayload,
          parse_mode: "HTML",
          link_preview_options: disableWebPagePreview
            ? { is_disabled: true }
            : { is_disabled: false, prefer_small_media: true, show_above_text: false },
          ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
          ...(disableNotification ? { disable_notification: true } : {}),
        }),
        signal: AbortSignal.timeout(8500),
      });
      const json: any = await res.json().catch(() => ({}));
      if (json?.ok) {
        return {
          sent: true,
          message_id: String(json.result?.message_id || ""),
          target: chatId,
          mode: "message",
        };
      }
      return {
        sent: false,
        target: chatId,
        mode: "message",
        error: `${json?.description || "Telegram API rejected message"} (Target: ${chatId})`,
      };
    } catch (err: any) {
      lastError = err?.message || "Telegram network dispatch failed";
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 800));
      }
    }
  }
  return {
    sent: false,
    target: chatId,
    mode: "message",
    error: lastError,
  };
}

export async function dispatchTelegramPoll(opts: TelegramPollOptions): Promise<TelegramDispatchOutcome> {
  const { botToken, chatId, question, options, isAnonymous = true, allowsMultipleAnswers = false, disableNotification = false } = opts;
  if (!botToken || !botToken.includes(":")) {
    return { sent: false, target: chatId, mode: "poll", error: "TELEGRAM_BOT_TOKEN not configured" };
  }
  const cleanOpts = options.map((o) => o.trim().slice(0, 98)).filter(Boolean).slice(0, 10);
  if (cleanOpts.length < 2) {
    return { sent: false, target: chatId, mode: "poll", error: "At least 2 poll options required" };
  }

  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendPoll`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        question: question.trim().slice(0, 295),
        options: cleanOpts.map((text) => ({ text })),
        is_anonymous: isAnonymous,
        type: "regular",
        allows_multiple_answers: allowsMultipleAnswers,
        ...(disableNotification ? { disable_notification: true } : {}),
      }),
      signal: AbortSignal.timeout(7500),
    });
    const json: any = await res.json().catch(() => ({}));
    if (json?.ok) {
      return {
        sent: true,
        message_id: String(json.result?.message_id || ""),
        target: chatId,
        mode: "poll",
      };
    }
    return {
      sent: false,
      target: chatId,
      mode: "poll",
      error: `${json?.description || "Telegram sendPoll rejected"} (Target: ${chatId})`,
    };
  } catch (err: any) {
    return {
      sent: false,
      target: chatId,
      mode: "poll",
      error: err?.message || "Telegram sendPoll network failure",
    };
  }
}

export async function pinTelegramMessage(
  botToken: string,
  chatId: string,
  messageId: string
): Promise<boolean> {
  const msgNum = Number.parseInt(messageId, 10);
  if (!botToken || !chatId || !Number.isFinite(msgNum)) return false;
  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/pinChatMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        message_id: msgNum,
        disable_notification: true,
      }),
      signal: AbortSignal.timeout(5000),
    });
    const json: any = await res.json().catch(() => ({}));
    return Boolean(json?.ok);
  } catch {
    return false;
  }
}
