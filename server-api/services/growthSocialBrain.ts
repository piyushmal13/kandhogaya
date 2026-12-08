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

import fs from "node:fs";
import path from "node:path";
import { applyHumanizerPass } from "../utils/humanizerPass";
import { listPublishedSeoNewsArticles } from "./seoEditorialService";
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

export interface WebsiteNewsletterSourceItem {
  id: string;
  slug: string;
  source_type: "seo_briefing" | "mdx_playbook" | "calendar_digest";
  title: string;
  summary: string;
  category: string;
  url: string;
  published_at: string;
}

export interface LinkedInResearchDraft {
  pillar: LinkedInContentPillar;
  pillar_label: string;
  headline: string;
  post_text: string;
  hashtags: string[];
  research_basis: string;
  cta_url: string;
  website_source_slug: string;
  website_source_type: WebsiteNewsletterSourceItem["source_type"];
  website_source_title: string;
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

export function escapeLinkedInRestText(raw: string): string {
  // LinkedIn /rest/posts commentary treats unescaped (), [], {}, <>, |, ~, *, _, @ as Little-Text markup,
  // which can strip or truncate text right at the first parenthesis. Escape outside URLs & hashtags.
  const held: string[] = [];
  const tokenized = String(raw || "")
    .replace(/https?:\/\/\S+/gi, (m) => {
      const key = `ZZLIURL${held.length}ZZ`;
      held.push(m);
      return key;
    })
    .replace(/(^|\s)(#[A-Za-z0-9_]+)/g, (_m, lead, tag) => {
      const key = `ZZLIHASH${held.length}ZZ`;
      held.push(tag);
      return `${lead}${key}`;
    });

  const escaped = tokenized.replace(/([\\|{}@[\]()<>#*~_])/g, "\\$1");
  return escaped
    .replace(/ZZLIURL(\d+)ZZ/g, (_m, idx) => held[Number(idx)] || "")
    .replace(/ZZLIHASH(\d+)ZZ/g, (_m, idx) => held[Number(idx)] || "");
}

function readNodeMdxNewsletters(): WebsiteNewsletterSourceItem[] {
  const dirs = [
    path.resolve(process.cwd(), "content", "blogs"),
    path.resolve(process.cwd(), "src", "content", "blogs"),
  ];
  const blogDir = dirs.find((d) => fs.existsSync(d));
  if (!blogDir) return [];
  try {
    const files = fs.readdirSync(blogDir).filter((f) => f.endsWith(".mdx"));
    const items: WebsiteNewsletterSourceItem[] = [];
    for (const file of files) {
      const raw = fs.readFileSync(path.join(blogDir, file), "utf8");
      const trimmed = raw.trimStart();
      if (!trimmed.startsWith("---")) continue;
      const endIdx = trimmed.indexOf("\n---", 3);
      if (endIdx < 0) continue;
      const fm = trimmed.slice(3, endIdx);
      const body = trimmed.slice(endIdx + 4);
      const readField = (name: string): string => {
        const m = fm.match(new RegExp(`^${name}:\\s*["']?([^"'\\r\\n]+)["']?`, "m"));
        return m ? m[1].trim() : "";
      };
      const slug = readField("slug") || file.replace(/\.mdx$/i, "");
      const title = readField("title") || slug;
      const category = readField("category") || "Institutional Research";
      const excerpt =
        readField("excerpt") ||
        body
          .replace(/[#>*`_\[\]\(\)]/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 320);
      const publishedAt = readField("published_at") || new Date().toISOString();
      if (!title || containsForbiddenBranding(`${title} ${excerpt}`)) continue;
      items.push({
        id: `mdx:${slug}`,
        slug,
        source_type: "mdx_playbook",
        title: sanitizeEditorialText(title, 150),
        summary: sanitizeEditorialText(excerpt, 360),
        category,
        url: `https://www.ifxtrades.com/blog/${encodeURIComponent(slug)}`,
        published_at: publishedAt,
      });
    }
    return items.sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at));
  } catch {
    return [];
  }
}

const NON_FX_EQUITY_NOISE_RE =
  /\b(spacex|tesla|nvidia|apple|microsoft|alphabet|amazon|meta|netflix|charter|comcast|thyssenkrupp|stock market|wall street|value stocks|growth stocks|earnings beat|share price|nasdaq|s&p 500|dow jones)\b/i;

export async function listWebsiteNewsletterSources(limit = 24): Promise<WebsiteNewsletterSourceItem[]> {
  const [seoArticles, mdxBlogs] = await Promise.all([
    listPublishedSeoNewsArticles(24).catch(() => []),
    Promise.resolve(readNodeMdxNewsletters()),
  ]);

  const seen = new Set<string>();
  const combined: WebsiteNewsletterSourceItem[] = [];

  // 1. Always surface first-party IFXTrades Research Playbooks & Blogs first
  for (const post of mdxBlogs) {
    const key = post.slug.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    combined.push(post);
  }

  // 2. Include FX / Gold / Central Bank / Macro published briefings (exclude noisy third-party equities)
  for (const art of seoArticles) {
    if (!art.slug || !art.title || containsForbiddenBranding(`${art.title} ${art.summary}`)) continue;
    if (NON_FX_EQUITY_NOISE_RE.test(`${art.title} ${art.summary}`)) continue;
    const key = art.slug.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    combined.push({
      id: `seo:${art.slug}`,
      slug: art.slug,
      source_type: "seo_briefing",
      title: sanitizeEditorialText(art.title, 150),
      summary: sanitizeEditorialText(art.summary, 360),
      category: art.category || "macro",
      url: `https://www.ifxtrades.com/intelligence/${encodeURIComponent(art.slug)}`,
      published_at: art.published_at || new Date().toISOString(),
    });
  }

  return combined.slice(0, limit);
}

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
  newsletterTitle?: string;
  sourceItem: WebsiteNewsletterSourceItem;
}): LinkedInResearchDraft {
  const meta = PILLAR_METADATA[opts.pillar];
  const masthead = opts.newsletterTitle || "IFXTrades Institutional Desk Newsletter";
  const readUrl = opts.sourceItem.url || meta.ctaUrl;
  let body = "";

  if (opts.pillar === "quant_risk_math") {
    body = [
      `${masthead} · Risk & Drawdown Note`,
      `${opts.sourceItem.title}`,
      ``,
      `Most funded accounts fail for a simple mathematical reason: traders size positions assuming Gaussian outcomes, while live FX and Gold returns arrive in fat-tailed streaks.`,
      ``,
      `A 7-loss streak under 1.0% static risk pushes a portfolio close to a -6.8% compounded drawdown. Under a strict 4.5% daily equity guardrail, one oversized volatility session around ${opts.calendarLine} ends the account before the edge plays out.`,
      ``,
      `Cutting risk per trade to 0.35% - 0.45% and normalizing size against live equity keeps 95th-percentile Monte Carlo drawdowns survivable across changing volatility regimes.`,
      ``,
      `Read the full edition on IFXTrades: ${readUrl}`,
      ``,
      `${meta.defaultHashtags.join(" ")} #IFXTrades`,
    ].join("\n");
  } else if (opts.pillar === "execution_telemetry") {
    body = [
      `${masthead} · Execution Telemetry`,
      `${opts.sourceItem.title}`,
      ``,
      `Backtests assume flat spreads. Live accounts do not.`,
      ``,
      `Across current desk monitoring, ${opts.quoteLine}, the largest hidden drag on intraday FX and Gold systems is entering market orders into bank rollover or 90 seconds before tier-one prints when top-of-book depth thins.`,
      ``,
      `Measuring slippage in basis points alongside MAE/MFE turns execution quality into an inspectable engineering input instead of a guess.`,
      ``,
      `Read the full briefing & diagnostics: ${readUrl}`,
      ``,
      `${meta.defaultHashtags.join(" ")} #IFXTrades`,
    ].join("\n");
  } else if (opts.pillar === "algo_engineering") {
    body = [
      `${masthead} · Quantitative Engineering`,
      `${opts.sourceItem.title}`,
      ``,
      `Reliable algorithmic systems spend more code on risk gates than on entry triggers.`,
      ``,
      `Before an MQL5 or Python execution engine transmits an order, three checks prevent most live breaches: live spread vs 20-period ATR ceiling, margin-free buffer verification, and an automated lock window around ${opts.calendarLine}.`,
      ``,
      `White-box specifications keep every parameter inspectable from backtest to funded deployment.`,
      ``,
      `Full white-box playbook on IFXTrades: ${readUrl}`,
      ``,
      `${meta.defaultHashtags.join(" ")} #IFXTrades`,
    ].join("\n");
  } else if (opts.pillar === "b2b_fintech_growth") {
    body = [
      `${masthead} · Broker & Prop Infrastructure`,
      `${opts.sourceItem.title}`,
      ``,
      `Brokerages and prop desks rarely have a lead-generation problem. They have a 60-day retention problem.`,
      ``,
      `Cohorts onboarded through noisy signal hype burn equity inside two weeks. Traders equipped with structured risk guardrails, transparent spread analytics, and scheduled macro calendars stay active for quarters.`,
      ``,
      `Aligning trader survivability with execution telemetry compounds durable institutional volume.`,
      ``,
      `Explore IFXTrades B2B infrastructure: ${readUrl}`,
      ``,
      `${meta.defaultHashtags.join(" ")} #IFXTrades`,
    ].join("\n");
  } else {
    body = [
      `${masthead} · ${opts.headline}`,
      ``,
      `${opts.summary}`,
      ``,
      `Session Positioning & Liquidity Watch: ${opts.quoteLine}. Next scheduled volatility catalyst on the desk calendar: ${opts.calendarLine}. Discipline around spread widening and daily drawdown thresholds remains primary ahead of London and New York overlap.`,
      ``,
      `Read the complete website newsletter briefing: ${readUrl}`,
      ``,
      `${meta.defaultHashtags.join(" ")} #IFXTrades`,
    ].join("\n");
  }

  return {
    pillar: opts.pillar,
    pillar_label: meta.label,
    headline: unslopSocialCopy(opts.headline).slice(0, 120),
    post_text: unslopSocialCopy(body),
    hashtags: [...meta.defaultHashtags, "#IFXTrades"],
    research_basis: meta.benchmarkAngle,
    cta_url: readUrl,
    website_source_slug: opts.sourceItem.slug,
    website_source_type: opts.sourceItem.source_type,
    website_source_title: opts.sourceItem.title,
    model_used: "deterministic_website_newsletter",
  };
}

export async function generateLinkedInResearchPost(options?: {
  pillar?: LinkedInContentPillar;
  topicHint?: string;
  sourceSlug?: string;
  newsletterTitle?: string;
}): Promise<LinkedInResearchDraft> {
  const pillar = options?.pillar || selectDailyLinkedInPillar();
  const meta = PILLAR_METADATA[pillar];

  const [websiteSources, calendar, quotes] = await Promise.all([
    listWebsiteNewsletterSources(16).catch(() => []),
    getLiveEconomicCalendar(false).catch(() => []),
    getLiveMultiAssetBoard().catch(() => []),
  ]);

  const fallbackSource: WebsiteNewsletterSourceItem = {
    id: `website:${pillar}`,
    slug: pillar,
    source_type: "calendar_digest",
    title: `${meta.label} — IFXTrades Website Briefing`,
    summary: meta.benchmarkAngle,
    category: pillar,
    url: meta.ctaUrl,
    published_at: new Date().toISOString(),
  };

  const selectedSource =
    (options?.sourceSlug
      ? websiteSources.find((s) => s.slug === options.sourceSlug || s.id === options.sourceSlug)
      : undefined) ||
    websiteSources[0] ||
    fallbackSource;

  const highEvent = calendar.find((e) => String(e.impact).toUpperCase() === "HIGH") || calendar[0];
  const quoteLine =
    quotes.length > 0
      ? quotes
          .slice(0, 3)
          .map(
            (q) =>
              `${q.symbol} ${q.price >= 100 ? q.price.toFixed(2) : q.price.toFixed(4)} ${q.changePct >= 0 ? "+" : ""}${q.changePct.toFixed(2)}%`
          )
          .join(" · ")
      : "XAUUSD, EURUSD & BTCUSD tracking G10 yields";

  const calendarLine = highEvent
    ? `${highEvent.currency} ${highEvent.title}`
    : "upcoming CPI / central bank rate windows";

  const headline = options?.topicHint?.trim() || selectedSource.title || `${meta.label}: Desk Edition`;
  const summary = selectedSource.summary || meta.benchmarkAngle;
  const newsletterHeader = options?.newsletterTitle?.trim() || "IFXTrades Institutional Desk Newsletter";
  const targetUrl = selectedSource.url || meta.ctaUrl;

  const fallback = deterministicLinkedInDraft({
    pillar,
    headline,
    summary,
    quoteLine,
    calendarLine,
    newsletterTitle: newsletterHeader,
    sourceItem: selectedSource,
  });

  const prompt = `You are the Chief Editor writing an official company LinkedIn Newsletter edition exclusively for IFXTrades (${newsletterHeader}).

STRICT SOURCE CONSTRAINT:
- Publish ONLY first-party content from IFXTrades' own website (${targetUrl}), NEVER third-party stock news or personal stories.
- PILLAR: ${meta.label}
- WEBSITE EDITION TITLE: ${headline}
- WEBSITE EDITION SUMMARY: ${summary}
- LIVE DESK LEVELS: ${quoteLine}
- UPCOMING CALENDAR RISK WINDOW: ${calendarLine}
- OFFICIAL WEBSITE NEWSLETTER URL: ${targetUrl}

WRITING & UNSLOP RULES (STRICT):
- Sound like an authoritative institutional desk newsletter — crisp, structured, technical, zero hype or signal selling.
- Avoid parentheses () and pipe | symbols inside prose sentences so LinkedIn formatting renders every word cleanly; use clean periods, colons, or bullet dashes instead.
- Open with 1 sharp headline line + 3 tight structured paragraphs (190-260 words total) covering thesis, key levels/risk math (<4.5% prop drawdown buffer), and actionable trader preparation.
- BANNED PHRASES: "It's not X, it's Y", "Not just X, but Y", "delve", "pivotal", "game-changer", "crucial", "tapestry", "landscape", "seamless", "robust", "unlock the power", "Read that again", "Let that sink in", "Bottom line", forced 3-item lists, or multiple em-dashes.
- Never promise guaranteed returns or mention personal founder names.
- Include ${targetUrl} cleanly near the bottom, followed by 3-5 hashtags including #IFXTrades.

Return ONLY valid JSON:
{
  "headline": "concise newsletter edition title under 95 characters",
  "post_text": "full LinkedIn Company Newsletter post text ready to publish"
}`;

  const aiRes = await runFreeAiWaterfall({
    systemPrompt: "You write official institutional finance LinkedIn Newsletter editions for IFXTrades. Return strict valid JSON only.",
    userPrompt: prompt,
    temperature: 0.3,
    maxTokens: 1000,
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
        const finalPost = cleanPost.includes(targetUrl)
          ? cleanPost
          : `${cleanPost}\n\nRead the full edition: ${targetUrl}\n\n${meta.defaultHashtags.join(" ")} #IFXTrades`;
        return {
          pillar,
          pillar_label: meta.label,
          headline: unslopSocialCopy(String(parsed?.headline || headline)).slice(0, 120),
          post_text: finalPost,
          hashtags: [...meta.defaultHashtags, "#IFXTrades"],
          research_basis: meta.benchmarkAngle,
          cta_url: targetUrl,
          website_source_slug: selectedSource.slug,
          website_source_type: selectedSource.source_type,
          website_source_title: selectedSource.title,
          model_used: aiRes.provider,
        };
      }
    } catch {
      // fall back cleanly to deterministic website newsletter draft
    }
  }

  return fallback;
}
