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

function deterministicHumanBrief(opts: {
  topHeadline: string;
  sourceName: string;
  sourceUrl: string;
  summary: string;
  upcomingEvent?: string;
}): SynthesizedDeskBrief {
  const leadRaw = opts.summary.replace(/\s+/g, " ").trim().slice(0, 260);
  const telegramLead = applyHumanizerPass(leadRaw || opts.topHeadline).cleanedText || opts.topHeadline;
  const calendarNote = opts.upcomingEvent
    ? `Next scheduled catalyst: ${opts.upcomingEvent}. Liquidity thins ahead of the print and widens XAUUSD and G10 spreads.`
    : "Watch London-NY overlap top-of-book depth and avoid market orders into initial spread expansion.";
  const scenarioText = opts.upcomingEvent
    ? `Monitor DXY and US 10Y yields into ${opts.upcomingEvent}; fade initial stop-sweeps only after 15m close confirms direction.`
    : `Track XAUUSD and EURUSD session highs/lows alongside US Treasury yield direction before scaling size.`;

  const html = sanitizeTelegramHtml(
    [
      `📈 <b>${escapeTgHtml(opts.topHeadline)}</b>`,
      ``,
      escapeTgHtml(telegramLead),
      ``,
      `<blockquote expandable><b>Session Scenarios &amp; Risk</b>\n• ${escapeTgHtml(scenarioText)}\n• ${escapeTgHtml(calendarNote)}</blockquote>`,
      ``,
      `<i>Informational research only · Watch spread depth before sizing.</i>`,
    ].join("\n")
  );

  return {
    headline: opts.topHeadline,
    telegram_lead: telegramLead,
    telegram_scenario: scenarioText,
    telegram_risk_note: calendarNote,
    telegram_html: html,
    whatsapp_text: buildHumanWhatsAppUpdate({
      topic: opts.topHeadline,
      summary: telegramLead,
      keyNumbers: [calendarNote],
      questionPrompt: "How are you managing exposure heading into this session?",
      linkUrl: "https://www.ifxtrades.com/intelligence",
    }),
    linkedin_text: unslopSocialCopy(
      [
        `${opts.topHeadline}`,
        ``,
        `${telegramLead}`,
        ``,
        `${calendarNote} Sizing around scheduled macro windows matters more than guessing the first headline tick.`,
        ``,
        `https://www.ifxtrades.com/intelligence`,
        ``,
        `#Forex #Macroeconomics #AlgorithmicTrading #RiskManagement #QuantitativeFinance`,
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
- BANNED PATTERNS: Never write "It's not X, it's Y", "Not just X, but Y", "This is not X", "In reality", "That is the real win", "delve", "game-changer", "crucial", "navigate", "pivotal", forced 3-item lists, excessive em-dashes, or buy/sell trade signals.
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
        const headline = (applyHumanizerPass(String(parsed.headline)).cleanedText || String(parsed.headline)).slice(0, 96);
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
            `<i>Informational research only · Watch spread depth before sizing.</i>`,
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
