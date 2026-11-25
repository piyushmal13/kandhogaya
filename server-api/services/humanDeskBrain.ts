/**
 * IFXTrades Human-Brain Market Desk Synthesizer (100% Free-Tier LLM -> Deterministic Fallback)
 * Combines live RSS macro wire + economic calendar + market reference quotes into authentic,
 * non-robotic institutional briefings for Telegram, WhatsApp Groups, and LinkedIn.
 */

import { refreshFreeNewsWire } from "./freeNewsWireService";
import { websiteIntelligenceAdapter } from "../../ifx-os/website/adapters/websiteAdapter";

export interface SynthesizedDeskBrief {
  headline: string;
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
  const cleanSummary = opts.summary.slice(0, 220);
  const calendarNote = opts.upcomingEvent
    ? `Calendar Watch: ${opts.upcomingEvent} ahead — expect wider spreads and slippage around publication.`
    : "Monitor London-NY overlap top-of-book depth and avoid chasing initial spread spikes.";

  return {
    headline: opts.topHeadline,
    telegram_html: [
      `<b>IFX Desk Briefing</b>`,
      ``,
      `<b>${opts.topHeadline}</b>`,
      cleanSummary,
      ``,
      `<i>Risk Protocol:</i> ${calendarNote}`,
      `Source: <a href="${opts.sourceUrl}">${opts.sourceName}</a>`,
      `<i>Informational research only. Not investment advice.</i>`,
    ].join("\n"),
    whatsapp_text: [
      `*IFX Desk Briefing*`,
      ``,
      `*${opts.topHeadline}*`,
      cleanSummary,
      ``,
      `*Risk Note:* ${calendarNote}`,
      `Ref: ${opts.sourceName} (${opts.sourceUrl})`,
      `Archive: https://www.ifxtrades.com/intelligence`,
    ].join("\n"),
    linkedin_text: [
      `${opts.topHeadline}`,
      ``,
      `${cleanSummary}`,
      ``,
      `Desk Perspective: ${calendarNote} Consistent execution depends more on sizing discipline around macro policy windows than predicting headline ticks.`,
      ``,
      `Source: ${opts.sourceName}`,
      `Full macro desk wire & economic calendar: https://www.ifxtrades.com/intelligence`,
      ``,
      `#Forex #Macroeconomics #AlgorithmicTrading #RiskManagement #QuantitativeFinance`,
    ].join("\n"),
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

  const prompt = `You are a senior institutional FX & macro desk editor writing brief market updates for professional traders.
STRICT RULES:
- Sound like an experienced human macro strategist (Bloomberg / FT desk tone), NEVER like an AI bot or marketer.
- NO emojis overload, NO "delve", NO "game-changer", NO "guaranteed profits", NO buy/sell signal commands.
- Always state one concrete execution risk principle (spread widening, drawdown cap, or sizing around event time).
- Preserve source attribution verbatim.

DATA CONTEXT:
Topic Focus: ${topicHint?.trim() || leadItem.headline}
Source: ${leadItem.source_name} (${leadItem.source_url})
Summary: ${leadItem.summary}
Upcoming High-Impact Release: ${upcomingLabel || "Standard London/NY session flow"}

Return ONLY valid JSON:
{
  "headline": "concise factual headline under 95 chars",
  "whatsapp_text": "short concise update for trader WhatsApp group (max 500 chars)",
  "linkedin_text": "thoughtful 3-paragraph institutional LinkedIn post with source URL & 4 hashtags",
  "telegram_summary": "concise 2-sentence macro summary for Telegram"
}`;

  const geminiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_KEY || "").trim();
  if (geminiKey) {
    try {
      const gRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.35, maxOutputTokens: 900 },
          }),
          signal: AbortSignal.timeout(7000),
        }
      );
      if (gRes.ok) {
        const gJson: any = await gRes.json();
        const rawText = gJson?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
        const parsed = JSON.parse(cleaned);
        if (parsed?.headline && parsed?.whatsapp_text && parsed?.linkedin_text) {
          return {
            headline: parsed.headline,
            telegram_html: `<b>${parsed.headline}</b>\n\n${parsed.telegram_summary || leadItem.summary}\n\nSource: <a href="${leadItem.source_url}">${leadItem.source_name}</a>\n<i>Informational research only.</i>`,
            whatsapp_text: parsed.whatsapp_text,
            linkedin_text: parsed.linkedin_text,
            model_used: "gemini-2.5-flash",
            source_urls: [leadItem.source_url],
          };
        }
      }
    } catch {
      // Fall through cleanly to Groq or deterministic template
    }
  }

  const groqKey = (process.env.GROQ_API_KEY || "").trim();
  if (groqKey) {
    try {
      const qRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${groqKey}`,
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages: [{ role: "user", content: prompt }],
          temperature: 0.3,
          max_tokens: 800,
        }),
        signal: AbortSignal.timeout(7000),
      });
      if (qRes.ok) {
        const qJson: any = await qRes.json();
        const rawText = qJson?.choices?.[0]?.message?.content || "";
        const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
        const parsed = JSON.parse(cleaned);
        if (parsed?.headline && parsed?.whatsapp_text && parsed?.linkedin_text) {
          return {
            headline: parsed.headline,
            telegram_html: `<b>${parsed.headline}</b>\n\n${parsed.telegram_summary || leadItem.summary}\n\nSource: <a href="${leadItem.source_url}">${leadItem.source_name}</a>\n<i>Informational research only.</i>`,
            whatsapp_text: parsed.whatsapp_text,
            linkedin_text: parsed.linkedin_text,
            model_used: "groq-llama-3.3-70b",
            source_urls: [leadItem.source_url],
          };
        }
      }
    } catch {
      // Use deterministic human brief
    }
  }

  return fallback;
}
