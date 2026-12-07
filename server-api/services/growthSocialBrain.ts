/**
 * IFXTrades Finance, Quantitative & Organic Growth Social Brain
 * Location: server-api/services/growthSocialBrain.ts
 *
 * Powers human-grade, unslop institutional messaging across:
 * 1. WhatsApp Community: 100% zero company/brand mentions ("no IFX/IFXTrades sign-off"),
 *    written as a sharp human macro & quant desk peer who sparks organic discussion.
 * 2. Telegram Desk Team: crisp HTML cards without repetitive company signature spam.
 * 3. LinkedIn Thought-Leadership Engine: combines live macro wire, economic calendar,
 *    and peer fintech/quant research benchmarks across 5 rotating B2B/Trader pillars.
 */

import { applyHumanizerPass } from "../utils/humanizerPass";
import { refreshFreeNewsWire } from "./freeNewsWireService";
import { getLiveEconomicCalendar } from "./liveCalendarService";
import { getLiveMultiAssetBoard } from "./liveOhlcvService";
import { runFreeAiWaterfall } from "./freeAiWaterfall";
import { containsForbiddenBranding, sanitizeEditorialText } from "./validationPipeline";

export type LinkedInContentPillar =
  | "macro_regime"
  | "quant_risk_math"
  | "execution_telemetry"
  | "algo_engineering"
  | "b2b_fintech_growth";

export interface LinkedInResearchDraft {
  pillar: LinkedInContentPillar;
  pillar_label: string;
  headline: string;
  post_text: string;
  hashtags: string[];
  research_basis: string;
  cta_url: string;
  model_used: string;
}

const EXTRA_AI_SLOP_RE: Array<[RegExp, string]> = [
  [/\bIn an era of\b[^,.;]*[,;]\s*/gi, ""],
  [/\bHere is why that matters:?\s*/gi, ""],
  [/\bHere's why that matters:?\s*/gi, ""],
  [/\bThe takeaway is simple:?\s*/gi, ""],
  [/\bBottom line:?\s*/gi, ""],
  [/\bThink about it\.?\s*/gi, ""],
  [/\bFast forward to today,?\s*/gi, "Now "],
  [/\bMore than ever,?\s*/gi, ""],
  [/\bIn conclusion,?\s*/gi, ""],
  [/\bOverall,?\s+/gi, ""],
  [/\bUltimately,?\s+/gi, ""],
  [/\bSignificantly\b/gi, "notably"],
  [/\bRobust\b/gi, "durable"],
  [/\bSeamless(?:ly)?\b/gi, "cleanly"],
  [/\bLeverage\b(?=\s+(?:this|these|our|the|your|data|ai|technology))/gi, "use"],
  [/\bUnlock(?:ing)?\s+(?:the\s+)?(?:power|potential)\s+of\b/gi, "using"],
];

/**
 * Applies full humanizer + extra social unslop normalization while preserving
 * factual numbers, symbols, and line breaks.
 */
export function unslopSocialCopy(raw: string): string {
  if (!raw || typeof raw !== "string") return "";
  let text = applyHumanizerPass(raw).cleanedText;
  for (const [re, rep] of EXTRA_AI_SLOP_RE) {
    text = text.replace(re, rep);
  }
  return text
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Strips any explicit IFX / IFXTrades / corporate attribution phrasing from
 * WhatsApp Community posts so every update reads like a peer macro/quant trader
 * sharing live desk perspective rather than a company broadcast bot.
 */
export function sanitizeWhatsAppCommunityText(raw: string): string {
  // Preserve URLs intact before stripping brand words from prose
  const heldUrls: string[] = [];
  const withUrlPlaceholders = String(raw || "").replace(/https?:\/\/\S+/gi, (match) => {
    const token = `__WAURL_${heldUrls.length}__`;
    heldUrls.push(match);
    return token;
  });

  let cleaned = unslopSocialCopy(withUrlPlaceholders);
  cleaned = cleaned
    // Remove bracketed corporate prefixes like *[MACRO BRIEF]* or *[DESK NOTICE]*
    .replace(/\*\[(?:MACRO BRIEF|CALENDAR MATRIX|WEBINAR BRIEF|DESK NOTICE|TRADEBOOK BRIEF)\]\s*/gi, "*")
    // Remove explicit brand headers/footers
    .replace(/^\*?(?:IFXTrades|IFX\s+Desk\s+Briefing|IFX\s+Market\s+Desk|IFX\s+Prime\s+Desk)[^*\n]*\*?\s*\n*/gim, "")
    .replace(/\n*_[^_\n]*IFXTrades[^_\n]*_\s*/gi, "\n")
    .replace(/\bIFXTrades\s*(?:\(Est\.\s*2018\))?/gi, "our desk")
    .replace(/\bIFX\s+Tradebook\b/gi, "Tradebook")
    .replace(/\bIFX\s+(?:Desk|Market Desk|Quantitative Research|Risk Officer|Academy)\b/gi, "the desk")
    .replace(/\bIFX\b/gi, "desk")
    // Normalize accidental whitespace / double newlines
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  cleaned = cleaned.replace(/__WAURL_(\d+)__/g, (_m, idxStr) => heldUrls[Number(idxStr)] || "");

  if (containsForbiddenBranding(cleaned)) {
    cleaned = sanitizeEditorialText(cleaned, 1200);
  }
  return cleaned;
}

export function buildHumanWhatsAppUpdate(input: {
  topic: string;
  summary: string;
  keyNumbers?: string[];
  questionPrompt?: string;
  linkUrl?: string;
}): string {
  const cleanTopic = sanitizeWhatsAppCommunityText(input.topic).slice(0, 110);
  const cleanSummary = sanitizeWhatsAppCommunityText(input.summary).slice(0, 360);
  const metrics = (input.keyNumbers || [])
    .map((m) => sanitizeWhatsAppCommunityText(m))
    .filter(Boolean)
    .slice(0, 3);

  const lines: string[] = [`*${cleanTopic}*`];
  if (cleanSummary) {
    lines.push("", cleanSummary);
  }
  if (metrics.length > 0) {
    lines.push("", ...metrics.map((m) => `- ${m}`));
  }
  if (input.questionPrompt) {
    lines.push("", sanitizeWhatsAppCommunityText(input.questionPrompt));
  }
  if (input.linkUrl) {
    lines.push("", input.linkUrl.trim());
  }

  return sanitizeWhatsAppCommunityText(lines.join("\n"));
}

const PILLAR_METADATA: Readonly<
  Record<
    LinkedInContentPillar,
    {
      label: string;
      benchmarkAngle: string;
      defaultHashtags: string[];
      ctaUrl: string;
    }
  >
> = {
  macro_regime: {
    label: "Macro Regimes & Cross-Asset Liquidity",
    benchmarkAngle:
      "Institutional macro research desks tie spot FX and Gold direction directly to US 10Y TIPS real yields, SOFR forward pricing, and cross-currency basis rather than headline noise.",
    defaultHashtags: ["#Macroeconomics", "#Forex", "#Gold", "#FixedIncome"],
    ctaUrl: "https://www.ifxtrades.com/intelligence",
  },
  quant_risk_math: {
    label: "Quantitative Risk & Prop Drawdown Calculus",
    benchmarkAngle:
      "Quant funds and serious prop risk desks focus on fat-tailed drawdown clusters, 0.25x fractional Kelly sizing, and MAE/MFE variance instead of win-rate bragging.",
    defaultHashtags: ["#QuantitativeFinance", "#RiskManagement", "#TradingSystems", "#PropTrading"],
    ctaUrl: "https://www.ifxtrades.com/auditor",
  },
  execution_telemetry: {
    label: "Execution Quality & ECN Microstructure",
    benchmarkAngle:
      "Top fintech execution teams benchmark raw spread widening around bank rollover (22:00 GMT), negative slippage asymmetry, and fill latency instead of marketing zero-spread claims.",
    defaultHashtags: ["#MarketMicrostructure", "#ExecutionQuality", "#FXTrading", "#FinTech"],
    ctaUrl: "https://www.ifxtrades.com/journal",
  },
  algo_engineering: {
    label: "White-Box MQL5 / Python Systems Engineering",
    benchmarkAngle:
      "Institutional algo teams emphasize deterministic spec verification, T-15m economic release kill-switches, and read-only zero-custody execution telemetry.",
    defaultHashtags: ["#AlgorithmicTrading", "#MQL5", "#PythonFinance", "#QuantEngineering"],
    ctaUrl: "https://www.ifxtrades.com/algorithms",
  },
  b2b_fintech_growth: {
    label: "B2B Broker Infrastructure & Trader Retention",
    benchmarkAngle:
      "Leading B2B liquidity and brokerage operators measure trader cohort longevity, cost-per-funded-account, and compliant regional education rather than short-lived bonus churn.",
    defaultHashtags: ["#B2BFinTech", "#FXLiquidity", "#InstitutionalFX", "#BrokerTech"],
    ctaUrl: "https://www.ifxtrades.com/brokers",
  },
};

export function selectDailyLinkedInPillar(dayOffset = 0): LinkedInContentPillar {
  const pillars: LinkedInContentPillar[] = [
    "macro_regime",
    "quant_risk_math",
    "execution_telemetry",
    "algo_engineering",
    "b2b_fintech_growth",
  ];
  const dayIndex = Math.floor(Date.now() / (1000 * 60 * 60 * 24)) + dayOffset;
  return pillars[Math.abs(dayIndex) % pillars.length];
}

function deterministicLinkedInDraft(opts: {
  pillar: LinkedInContentPillar;
  headline: string;
  summary: string;
  quoteLine: string;
  calendarLine: string;
}): LinkedInResearchDraft {
  const meta = PILLAR_METADATA[opts.pillar];
  let body = "";

  if (opts.pillar === "quant_risk_math") {
    body = [
      `Most funded accounts fail for a simple mathematical reason: traders size positions assuming Gaussian outcomes, while live FX and Gold returns arrive in fat-tailed streaks.`,
      ``,
      `A 7-loss streak under 1.0% static risk pushes a portfolio close to a -6.8% compounded drawdown. Under a strict 4.5% daily equity guardrail, one oversized volatility session around ${opts.calendarLine} ends the account before the edge even plays out.`,
      ``,
      `Cutting risk per idea to 0.35%-0.45% and normalizing size to current equity keeps 95th-percentile Monte Carlo drawdowns survivable without relying on predictions.`,
      ``,
      `Full risk diagnostic checklist & free strategy auditor: ${meta.ctaUrl}`,
      ``,
      meta.defaultHashtags.join(" "),
    ].join("\n");
  } else if (opts.pillar === "execution_telemetry") {
    body = [
      `Backtests assume flat spreads. Live accounts do not.`,
      ``,
      `Across recent session monitoring (${opts.quoteLine}), the biggest hidden drag on intraday FX and XAUUSD systems is entering market orders right inside rollover or 90 seconds before tier-one prints when top-of-book depth thins out.`,
      ``,
      `Tracking entry slippage in basis points alongside R-multiples turns execution quality into a measurable input instead of a blind spot.`,
      ``,
      `Tradebook diagnostics & session telemetry: ${meta.ctaUrl}`,
      ``,
      meta.defaultHashtags.join(" "),
    ].join("\n");
  } else if (opts.pillar === "algo_engineering") {
    body = [
      `Clean algorithmic systems spend more code on risk gates than on entry signals.`,
      ``,
      `Before an MQL5 or Python execution script transmits an order, three checks eliminate most live blowups: current spread vs 20-period ATR ceiling, margin-free buffer verification, and an automated pause window around ${opts.calendarLine}.`,
      ``,
      `Deterministic rules are easy to audit when every tick filter and stop invalidation stays visible in code.`,
      ``,
      `White-box engineering specs: ${meta.ctaUrl}`,
      ``,
      meta.defaultHashtags.join(" "),
    ].join("\n");
  } else if (opts.pillar === "b2b_fintech_growth") {
    body = [
      `Brokerages and prop desks rarely have an acquisition problem. They have a 60-day retention problem.`,
      ``,
      `Cohorts onboarded through noisy signal hype burn equity in week two. Traders given structured risk guardrails, transparent spread math, and pre-event calendars stay active for quarters and generate steadier institutional flow.`,
      ``,
      `Aligning trader survival with infrastructure telemetry compounds volume across every active corridor.`,
      ``,
      `Broker growth & liquidity infrastructure: ${meta.ctaUrl}`,
      ``,
      meta.defaultHashtags.join(" "),
    ].join("\n");
  } else {
    body = [
      `${opts.headline}`,
      ``,
      `${opts.summary}`,
      ``,
      `Desk tape check (${opts.quoteLine}) keeps real-yield sensitivity and ${opts.calendarLine} front and center over headline noise. Managing position size into thin liquidity windows matters more than chasing the first impulse candle.`,
      ``,
      `Live macro wire & scenario levels: ${meta.ctaUrl}`,
      ``,
      meta.defaultHashtags.join(" "),
    ].join("\n");
  }

  return {
    pillar: opts.pillar,
    pillar_label: meta.label,
    headline: unslopSocialCopy(opts.headline).slice(0, 120),
    post_text: unslopSocialCopy(body),
    hashtags: meta.defaultHashtags,
    research_basis: meta.benchmarkAngle,
    cta_url: meta.ctaUrl,
    model_used: "deterministic_quant_research",
  };
}

export async function generateLinkedInResearchPost(options?: {
  pillar?: LinkedInContentPillar;
  topicHint?: string;
}): Promise<LinkedInResearchDraft> {
  const pillar = options?.pillar || selectDailyLinkedInPillar();
  const meta = PILLAR_METADATA[pillar];

  const [wire, calendar, quotes] = await Promise.all([
    refreshFreeNewsWire(false).catch(() => []),
    getLiveEconomicCalendar(false).catch(() => []),
    getLiveMultiAssetBoard().catch(() => []),
  ]);

  const leadWire = wire[0];
  const highEvent = calendar.find((e) => String(e.impact).toUpperCase() === "HIGH") || calendar[0];
  const quoteLine =
    quotes.length > 0
      ? quotes
          .slice(0, 3)
          .map((q) => `${q.symbol} ${q.price >= 100 ? q.price.toFixed(2) : q.price.toFixed(4)} (${q.changePct >= 0 ? "+" : ""}${q.changePct.toFixed(2)}%)`)
          .join(" | ")
      : "XAUUSD, EURUSD & BTCUSD tracking G10 yields";

  const calendarLine = highEvent
    ? `${highEvent.currency} ${highEvent.title}`
    : "upcoming CPI / central bank windows";

  const headline =
    options?.topicHint?.trim() ||
    leadWire?.headline ||
    `${meta.label}: Session Liquidity & Risk Notes`;
  const summary =
    leadWire?.summary ||
    "Institutional flows remain focused on sovereign yield spreads, Gold liquidity depth, and disciplined drawdown control.";

  const fallback = deterministicLinkedInDraft({
    pillar,
    headline,
    summary,
    quoteLine,
    calendarLine,
  });

  const prompt = `You are a Principal Quantitative Strategist & B2B Growth Editor writing a high-signal LinkedIn post for institutional FX traders, prop risk managers, and fintech/broker leaders.

PILLAR: ${meta.label}
INDUSTRY RESEARCH BENCHMARK: ${meta.benchmarkAngle}
LIVE MARKET CONTEXT:
- Lead Catalyst: ${headline}
- Catalyst Summary: ${summary}
- Live Tape: ${quoteLine}
- Next Risk Window: ${calendarLine}
- Target Link: ${meta.ctaUrl}

WRITING & UNSLOP RULES (STRICT):
- Sound like an experienced portfolio risk lead or fintech builder — direct, specific, zero fluff.
- Open with 1 sharp factual insight, contrarian observation, or concrete risk number.
- 3 to 4 tight readable paragraphs (180–240 words total). NO single-line "broetry" spacing gimmicks.
- BANNED PHRASES: "It's not X, it's Y", "Not just X, but Y", "delve", "pivotal", "game-changer", "crucial", "tapestry", "landscape", "seamless", "robust", "unlock the power", "Read that again", "Let that sink in", "Bottom line", forced 3-item lists, or multiple em-dashes.
- Never promise guaranteed returns or give financial advice / retail signals.
- Include ${meta.ctaUrl} naturally once near the bottom, followed by 3-4 focused hashtags.

Return ONLY valid JSON:
{
  "headline": "concise post title/hook under 95 characters",
  "post_text": "full LinkedIn post text ready to publish"
}`;

  const aiRes = await runFreeAiWaterfall({
    systemPrompt: "You write crisp, unslop LinkedIn research posts for quant finance & B2B fintech leaders. Return strict valid JSON only.",
    userPrompt: prompt,
    temperature: 0.35,
    maxTokens: 900,
    jsonMode: true,
    agentRole: "news_wire_editor",
  }).catch(() => null);

  if (aiRes?.text) {
    try {
      const cleanedJson = aiRes.text.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
      const parsed = JSON.parse(cleanedJson);
      const rawText = String(parsed?.post_text || "").trim();
      if (rawText.length >= 120 && !containsForbiddenBranding(rawText)) {
        const cleanPost = unslopSocialCopy(rawText);
        const finalPost = cleanPost.includes(meta.ctaUrl)
          ? cleanPost
          : `${cleanPost}\n\n${meta.ctaUrl}\n\n${meta.defaultHashtags.join(" ")}`;
        return {
          pillar,
          pillar_label: meta.label,
          headline: unslopSocialCopy(String(parsed?.headline || headline)).slice(0, 120),
          post_text: finalPost,
          hashtags: meta.defaultHashtags,
          research_basis: meta.benchmarkAngle,
          cta_url: meta.ctaUrl,
          model_used: aiRes.provider,
        };
      }
    } catch {
      // fall back cleanly to deterministic quant draft
    }
  }

  return fallback;
}
