/**
 * IFXTrades Human-Brain Market Desk Synthesizer (100% Free-Tier LLM -> Deterministic Fallback)
 * Combines live RSS macro wire + economic calendar + market reference quotes into authentic,
 * non-robotic institutional briefings for Telegram, WhatsApp Groups, and LinkedIn.
 */

import { refreshFreeNewsWire } from "./freeNewsWireService";
import { websiteIntelligenceAdapter } from "../../ifx-os/website/adapters/websiteAdapter";
import { runFreeAiWaterfall } from "./freeAiWaterfall";
import { applyHumanizerPass } from "../utils/humanizerPass";
import { escapeTgHtml, sanitizeTelegramHtml } from "./telegramFormatter";
import {
  buildHumanWhatsAppUpdate,
  sanitizeWhatsAppCommunityText,
  unslopSocialCopy,
} from "./growthSocialBrain";

export interface SynthesizedDeskBrief {
  headline: string;
  telegram_lead: string;
  telegram_scenario: string;
  telegram_risk_note: string;
  telegram_html: string;
  whatsapp_text: string;
  linkedin_text: string;
  model_used: string;
  source_urls: string[];
}

type DeskDomain = "gold" | "crypto" | "jpy" | "eur_gbp" | "macro_usd";

function trimToBoundary(raw: string, maxLen: number): string {
  const clean = raw.replace(/\s+/g, " ").trim();
  if (!clean) return "";
  if (clean.length <= maxLen) return clean;

  const sliced = clean.slice(0, maxLen);
  const sentenceEnd = Math.max(
    sliced.lastIndexOf(". "),
    sliced.lastIndexOf("! "),
    sliced.lastIndexOf("? ")
  );
  if (sentenceEnd >= Math.floor(maxLen * 0.55)) {
    return sliced.slice(0, sentenceEnd + 1).trim();
  }

  if (/\s/.test(clean.charAt(maxLen))) {
    return sliced.trim();
  }

  const lastSpace = sliced.lastIndexOf(" ");
  if (lastSpace >= Math.floor(maxLen * 0.45)) {
    return `${sliced.slice(0, lastSpace).trim()}.`;
  }
  return sliced.trim();
}

function stableHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function pickVariant<T>(seed: string, salt: string, options: readonly T[]): T {
  const idx = stableHash(`${seed}:${salt}`) % options.length;
  return options[idx];
}

function inferDeskDomain(text: string): DeskDomain {
  if (/\b(gold|xau|xauusd|bullion|silver|xag|tips|real yield)\b/i.test(text)) {
    return "gold";
  }
  if (/\b(btc|bitcoin|eth|ethereum|crypto|perp|funding rate|etf)\b/i.test(text)) {
    return "crypto";
  }
  if (/\b(jpy|usdjpy|eurjpy|gbpjpy|boj|bank of japan|yen|tokyo)\b/i.test(text)) {
    return "jpy";
  }
  if (/\b(eur|eurusd|ecb|lagarde|gbp|gbpusd|boe|bailey|bund|gilt)\b/i.test(text)) {
    return "eur_gbp";
  }
  return "macro_usd";
}

function buildDomainLeadFallback(domain: DeskDomain, upcomingEvent?: string): string {
  const suffix = upcomingEvent ? ` ahead of ${upcomingEvent}` : " during active session hours";
  switch (domain) {
    case "gold":
      return `Spot gold continues to track US real-yield moves and dollar funding flows${suffix}.`;
    case "crypto":
      return `Bitcoin and major perpetual contracts are trading in tight correlation with front-end dollar liquidity${suffix}.`;
    case "jpy":
      return `Yen crosses remain sensitive to US-Japan 10-year yield differentials and Tokyo fixing flows${suffix}.`;
    case "eur_gbp":
      return `European FX pairs are adjusting to transatlantic rate spreads and London benchmark fixing demand${suffix}.`;
    case "macro_usd":
    default:
      return `G10 currency pricing remains anchored to front-end SOFR rate expectations and Treasury yield moves${suffix}.`;
  }
}

function buildVariedScenarioNote(domain: DeskDomain, seed: string, upcomingEvent?: string): string {
  if (upcomingEvent) {
    const eventVariants: Record<DeskDomain, readonly string[]> = {
      gold: [
        `Watch US 10Y TIPS real yields and DXY reaction around ${upcomingEvent}; sustained bullion directional breaks usually follow bond market confirmation.`,
        `Gold sensitivity centers on real-rate repricing once ${upcomingEvent} hits the wire, with DXY direction setting intraday follow-through.`,
        `Compare spot XAUUSD reaction against 10-year real yields after ${upcomingEvent} settles past the initial two-minute spread spike.`,
      ],
      crypto: [
        `Track BTC perpetual funding and CME basis into ${upcomingEvent}, as sudden dollar yield shifts frequently spill into leveraged crypto books.`,
        `Spot ETF flow alignment and US front-end yields around ${upcomingEvent} will clarify whether intraday crypto moves hold beyond the initial impulse.`,
        `Watch order-book depth across BTC and ETH venues around ${upcomingEvent} before sizing into breakout levels.`,
      ],
      jpy: [
        `Monitor the US-Japan 10-year spread into ${upcomingEvent}; USDJPY tends to hold direction only when Treasury yields confirm the move.`,
        `Tokyo fix demand and front-end Treasury repricing around ${upcomingEvent} remain the primary drivers for yen crosses.`,
        `Check 15-minute USDJPY closes against 2-year US yields after ${upcomingEvent} rather than chasing the first headline print.`,
      ],
      eur_gbp: [
        `Bund-Treasury and Gilt-Treasury yield spreads around ${upcomingEvent} should dictate whether EURUSD and GBPUSD hold intraday ranges.`,
        `Watch European rate swap pricing and London close fixing flows as ${upcomingEvent} reprices front-end policy expectations.`,
        `Track EURUSD and GBPUSD relative to DXY reaction once ${upcomingEvent} clears the initial post-release spread widening.`,
      ],
      macro_usd: [
        `Monitor SOFR futures and 2-year Treasury yields into ${upcomingEvent}; currency pairs rarely sustain breaks without rate-curve confirmation.`,
        `DXY direction around ${upcomingEvent} depends on how front-end rate pricing shifts relative to consensus estimates.`,
        `Compare immediate FX reactions after ${upcomingEvent} with 10-year yield moves once top-of-book quotes normalize.`,
      ],
    };
    return pickVariant(seed, "scenario_event", eventVariants[domain]);
  }

  const quietVariants: Record<DeskDomain, readonly string[]> = {
    gold: [
      "Track US 10Y real yields alongside London-NY overlap liquidity before adding spot XAUUSD exposure.",
      "Bullion ranges often hinge on whether DXY holds prior session highs once New York bond desks open.",
      "Compare spot gold swings against 20-day ATR and Treasury yield direction before adjusting stop distances.",
    ],
    crypto: [
      "Check perpetual funding rates and CME open interest for signs of crowded positioning ahead of US cash equity open.",
      "Watch spot-to-perp basis and dollar liquidity during the US afternoon window before sizing directional positions.",
      "BTC and ETH intraday sweeps frequently clear thin weekend or Asia liquidity before settling near US equity open ranges.",
    ],
    jpy: [
      "Watch US 2-year yields and Tokyo benchmark flows for confirmation on any USDJPY extension past recent session highs.",
      "Yen pairs tend to track Treasury yield shifts closely during London and early New York handover hours.",
      "Monitor option-barrier clustering and US-Japan yield differentials before sizing yen cross exposure.",
    ],
    eur_gbp: [
      "Track Bund and Gilt spreads against US Treasuries alongside London 16:00 fix flows for directional clarity.",
      "EURUSD and GBPUSD session breaks hold more reliably when supported by front-end rate spread movement.",
      "Watch prior London session highs and lows against DXY momentum as New York liquidity enters.",
    ],
    macro_usd: [
      "Cross-check DXY momentum against US 2-year and 10-year yields during the London-New York overlap.",
      "Track front-end rate expectations and session high-low structure before committing full risk size.",
      "Evaluate top-of-book spread stability around equity cash opens before placing resting orders.",
    ],
  };
  return pickVariant(seed, "scenario_quiet", quietVariants[domain]);
}

function buildVariedRiskNote(domain: DeskDomain, seed: string, upcomingEvent?: string): string {
  if (upcomingEvent) {
    const notes = [
      `Liquidity thins ahead of ${upcomingEvent}, widening spreads across ${domain === "crypto" ? "major perpetuals" : "FX majors and XAUUSD"} and increasing slippage on market orders.`,
      `Expect wider bid-ask quotes for several minutes around ${upcomingEvent}; limit order execution and reduced size help limit fill variance.`,
      `Stop orders can gap through levels during the ${upcomingEvent} release window, so verify daily drawdown buffers before entering.`,
    ] as const;
    return pickVariant(seed, "risk_event", notes);
  }

  const quietRiskNotes = [
    "Compare active spread width against 20-day ATR before sizing positions during session handovers.",
    "Avoid clustering correlated exposure across pairs driven by the same dollar or yield factor.",
    "Check scheduled central bank speakers and regional fixes so resting stops are not left exposed to thin order books.",
    "Keep initial position size conservative until top-of-book depth stabilizes after the cash open.",
  ] as const;
  return pickVariant(seed, "risk_quiet", quietRiskNotes);
}

function buildVariedWhatsAppPrompt(domain: DeskDomain, seed: string, upcomingEvent?: string): string {
  if (upcomingEvent) {
    const prompts = [
      `Are you staying flat into ${upcomingEvent} or running smaller size with wider stops?`,
      `How are spreads looking on your feed ahead of ${upcomingEvent}?`,
      `Waiting for the post-${upcomingEvent} 15-minute close or working limit orders around prior highs and lows?`,
    ] as const;
    return pickVariant(seed, "wa_event", prompts);
  }

  const domainPrompts: Record<DeskDomain, readonly string[]> = {
    gold: [
      "Watching real yields or spot DXY more closely on XAUUSD today?",
      "Are gold spreads holding steady on your feed heading into the NY handover?",
    ],
    crypto: [
      "Are perp funding rates and spot flows lining up on your tape today?",
      "Keeping leverage light ahead of the US equity open or trading the range?",
    ],
    jpy: [
      "Watching Treasury yields or Tokyo fix levels for direction on yen crosses?",
      "Running tighter size on USDJPY today or waiting for clearer rate-spread confirmation?",
    ],
    eur_gbp: [
      "Seeing cleaner follow-through on EURUSD or GBPUSD during London hours?",
      "Waiting for the London close fix before taking fresh directional risk?",
    ],
    macro_usd: [
      "Which pair is showing the cleanest rate-spread alignment on your desk today?",
      "Keeping risk scaled down until US yields break out of the morning range?",
    ],
  };
  return pickVariant(seed, "wa_quiet", domainPrompts[domain]);
}

function buildVariedLinkedInContext(domain: DeskDomain, seed: string, upcomingEvent?: string): {
  note: string;
  hashtags: string[];
} {
  const eventNotes = upcomingEvent
    ? [
        `Scheduled prints like ${upcomingEvent} routinely compress top-of-book depth right before release, turning nominal stop levels into wider realized fills.`,
        `Around releases such as ${upcomingEvent}, matching position size to live spread width and realized volatility keeps single-event variance contained.`,
        `When ${upcomingEvent} reprices front-end rates, second-wave confirmation after spreads normalize usually carries cleaner institutional participation.`,
      ]
    : [
        "Comparing active bid-ask depth against recent ATR helps separate structural rate moves from routine session liquidity sweeps.",
        "Cross-checking currency swings against front-end yield spreads keeps execution tied to measurable macro drivers rather than intraday noise.",
        "Sizing positions relative to prevailing spread width and correlation exposure reduces avoidable slippage during session handovers.",
      ];

  const hashtagsByDomain: Record<DeskDomain, string[]> = {
    gold: ["#Gold", "#XAUUSD", "#Macroeconomics", "#RiskManagement"],
    crypto: ["#Bitcoin", "#CryptoMarkets", "#QuantitativeFinance", "#RiskManagement"],
    jpy: ["#USDJPY", "#Forex", "#CentralBanks", "#Macroeconomics"],
    eur_gbp: ["#Forex", "#EURUSD", "#Macroeconomics", "#ExecutionQuality"],
    macro_usd: ["#Forex", "#Macroeconomics", "#QuantitativeFinance", "#RiskManagement"],
  };

  return {
    note: pickVariant(seed, "li_context", eventNotes),
    hashtags: hashtagsByDomain[domain],
  };
}

function deterministicHumanBrief(opts: {
  topHeadline: string;
  sourceName: string;
  sourceUrl: string;
  summary: string;
  upcomingEvent?: string;
}): SynthesizedDeskBrief {
  const headlineClean =
    applyHumanizerPass(opts.topHeadline.replace(/\s+/g, " ").trim().replace(/\.+$/, "")).cleanedText ||
    opts.topHeadline.trim();
  const domain = inferDeskDomain(`${headlineClean} ${opts.summary} ${opts.upcomingEvent || ""}`);
  const seed = `${headlineClean}|${opts.upcomingEvent || ""}`;

  const rawSummary = trimToBoundary(opts.summary, 260);
  const summaryDuplicatesHeadline =
    !rawSummary ||
    rawSummary.length < 30 ||
    rawSummary.toLowerCase().replace(/[^a-z0-9]/g, "") ===
      headlineClean.toLowerCase().replace(/[^a-z0-9]/g, "");

  const leadSource = summaryDuplicatesHeadline
    ? buildDomainLeadFallback(domain, opts.upcomingEvent)
    : rawSummary;

  const telegramLead = applyHumanizerPass(leadSource).cleanedText || leadSource;
  const scenarioText = buildVariedScenarioNote(domain, seed, opts.upcomingEvent);
  const calendarNote = buildVariedRiskNote(domain, seed, opts.upcomingEvent);
  const waPrompt = buildVariedWhatsAppPrompt(domain, seed, opts.upcomingEvent);
  const liContext = buildVariedLinkedInContext(domain, seed, opts.upcomingEvent);

  const html = sanitizeTelegramHtml(
    [
      `📈 <b>${escapeTgHtml(headlineClean)}</b>`,
      ``,
      escapeTgHtml(telegramLead),
      ``,
      `<blockquote expandable><b>Session Scenarios &amp; Risk</b>\n• ${escapeTgHtml(scenarioText)}\n• ${escapeTgHtml(calendarNote)}</blockquote>`,
      ``,
      `<i>Informational research only.</i>`,
    ].join("\n")
  );

  return {
    headline: headlineClean,
    telegram_lead: telegramLead,
    telegram_scenario: scenarioText,
    telegram_risk_note: calendarNote,
    telegram_html: html,
    whatsapp_text: buildHumanWhatsAppUpdate({
      topic: headlineClean,
      summary: telegramLead,
      keyNumbers: [calendarNote],
      questionPrompt: waPrompt,
      linkUrl: "https://www.ifxtrades.com/intelligence",
    }),
    linkedin_text: unslopSocialCopy(
      [
        `${headlineClean}`,
        ``,
        `${telegramLead}`,
        ``,
        `${calendarNote} ${liContext.note}`,
        ``,
        `https://www.ifxtrades.com/intelligence`,
        ``,
        liContext.hashtags.join(" "),
      ].join("\n")
    ),
    model_used: "deterministic_institutional_desk",
    source_urls: [opts.sourceUrl],
  };
}

export async function generateHumanDeskBrief(topicHint?: string): Promise<SynthesizedDeskBrief> {
  const [wire, home] = await Promise.all([
    refreshFreeNewsWire(false).catch(() => []),
    websiteIntelligenceAdapter.getHomepageIntelligence().catch(() => null),
  ]);

  const leadItem = wire[0] || {
    headline: home?.top_driver?.title || "G10 FX & Gold Volatility Regime Update",
    summary: home?.top_driver?.summary || "Institutional liquidity remains concentrated around central bank rate path repricing.",
    source_name: home?.top_driver?.source_name || "Federal Reserve / IFX Desk",
    source_url: home?.top_driver?.source_url || "https://www.ifxtrades.com/intelligence",
  };

  const nextHighRelease = (home?.upcoming_releases || []).find(
    (r: any) => String(r.impact).toLowerCase() === "high" || String(r.impact).toLowerCase() === "extreme"
  );
  const upcomingLabel = nextHighRelease
    ? `${nextHighRelease.currency} ${nextHighRelease.event_name || (nextHighRelease as any).title}`
    : undefined;

  const fallback = deterministicHumanBrief({
    topHeadline: topicHint?.trim() || leadItem.headline,
    sourceName: leadItem.source_name,
    sourceUrl: leadItem.source_url,
    summary: leadItem.summary,
    upcomingEvent: upcomingLabel,
  });

  const prompt = `You are a senior institutional FX, Gold (XAUUSD) & Crypto desk strategist writing a direct trader briefing.
STRICT WRITING & HUMANIZER RULES:
- Plain, concrete, experienced trader-to-trader voice (Reuters / institutional desk style). State what happened and what traders are watching first.
- BANNED PATTERNS: Never write "It's not X, it's Y", "Not just X, but Y", "This is not X", "In reality", "That is the real win", "delve", "game-changer", "crucial", "moreover", "leverage" (as a buzzword verb), "landscape", "robust", "seamless", "testament", "more than ever", "at its core", "additionally", "ultimately", "overall", "navigate", "pivotal", forced 3-item lists, excessive em-dashes, or buy/sell trade signals.
- Do NOT include external publisher attribution names, author names, or bare links inside sentences.

DATA CONTEXT:
Topic Focus: ${topicHint?.trim() || leadItem.headline}
Verified Summary: ${leadItem.summary}
Upcoming High-Impact Release: ${upcomingLabel || "London / New York overlap liquidity window"}

Return ONLY valid JSON matching these keys:
{
  "headline": "sharp factual headline under 92 characters (no trailing period)",
  "telegram_lead": "2 concrete sentences explaining what moved pricing and why it matters right now",
  "telegram_scenario": "1-2 short scenario notes covering key drivers or invalidation levels across FX/Gold/Crypto",
  "telegram_risk_note": "1 specific risk management guardrail on spread width, stop placement, or event timing",
  "whatsapp_text": "human peer-trader WhatsApp note (max 440 chars) with real numbers/catalyst and 1 short discussion question; NEVER mention IFX, IFXTrades, or any company name",
  "linkedin_text": "3 short institutional LinkedIn paragraphs (zero AI tells or broetry) ending with https://www.ifxtrades.com/intelligence and 4 hashtags"
}`;

  const waterfallResult = await runFreeAiWaterfall({
    systemPrompt: "You are an institutional FX & macro desk editor. Output strict valid JSON only with zero AI clichés.",
    userPrompt: prompt,
    temperature: 0.3,
    maxTokens: 1000,
    jsonMode: true,
    agentRole: "news_wire_editor",
  });

  if (waterfallResult?.text) {
    try {
      const cleaned = waterfallResult.text.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
      const parsed = JSON.parse(cleaned);
      if (parsed?.headline && parsed?.telegram_lead) {
        const headline = (
          applyHumanizerPass(String(parsed.headline).replace(/\.+$/, "").trim()).cleanedText ||
          String(parsed.headline).replace(/\.+$/, "").trim()
        ).slice(0, 96);
        const lead = applyHumanizerPass(String(parsed.telegram_lead)).cleanedText || String(parsed.telegram_lead);
        const scenario = applyHumanizerPass(String(parsed.telegram_scenario || fallback.telegram_scenario)).cleanedText || fallback.telegram_scenario;
        const risk = applyHumanizerPass(String(parsed.telegram_risk_note || fallback.telegram_risk_note)).cleanedText || fallback.telegram_risk_note;
        const telegramHtml = sanitizeTelegramHtml(
          [
            `📈 <b>${escapeTgHtml(headline)}</b>`,
            ``,
            escapeTgHtml(lead),
            ``,
            `<blockquote expandable><b>Desk Scenarios &amp; Risk</b>\n• ${escapeTgHtml(scenario)}\n• ${escapeTgHtml(risk)}</blockquote>`,
            ``,
            `<i>Informational research only.</i>`,
          ].join("\n")
        );

        return {
          headline,
          telegram_lead: lead,
          telegram_scenario: scenario,
          telegram_risk_note: risk,
          telegram_html: telegramHtml,
          whatsapp_text:
            sanitizeWhatsAppCommunityText(String(parsed.whatsapp_text || fallback.whatsapp_text)) ||
            fallback.whatsapp_text,
          linkedin_text:
            unslopSocialCopy(String(parsed.linkedin_text || fallback.linkedin_text)) ||
            fallback.linkedin_text,
          model_used: waterfallResult.provider,
          source_urls: [leadItem.source_url],
        };
      }
    } catch {
      // Fall through cleanly to deterministic desk template
    }
  }

  return fallback;
}
