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
import { getOffloadClient } from "../../src/lib/db/client";
import { supabaseAdmin } from "../utils/supabase";
import { applyHumanizerPass } from "../utils/humanizerPass";
import { listPublishedSeoNewsArticles } from "./seoEditorialService";
import { getLiveEconomicCalendar } from "./liveCalendarService";
import { getLiveMultiAssetBoard } from "./liveOhlcvService";
import { runFreeAiWaterfall } from "./freeAiWaterfall";
import { containsForbiddenBranding, sanitizeEditorialText } from "./validationPipeline";

export const IFXTRADES_LINKEDIN_COMPANY_URL = "https://www.linkedin.com/company/ifxtrades/";
const LINKEDIN_COMPANY_CTA = `Follow IFXTrades: ${IFXTRADES_LINKEDIN_COMPANY_URL}`;

export type LinkedInContentPillar =
  | "macro_regime"
  | "quant_risk_math"
  | "execution_telemetry"
  | "algo_engineering"
  | "b2b_fintech_growth";

export type LinkedInPostMode = "blog_article" | "market_post";

export interface WebsiteNewsletterSourceItem {
  id: string;
  slug: string;
  source_type: "daily_blog" | "seo_briefing" | "mdx_playbook" | "calendar_digest";
  title: string;
  summary: string;
  category: string;
  url: string;
  published_at: string;
}

export interface LinkedInResearchDraft {
  mode: LinkedInPostMode;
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
  const heldUrls: string[] = [];
  const withUrlPlaceholders = raw.replace(/https?:\/\/[^\s)<>\]"']+/gi, (match) => {
    const trailingMatch = match.match(/[.,;:!?)]+$/);
    const trailing = trailingMatch ? trailingMatch[0] : "";
    const cleanUrl = trailing ? match.slice(0, match.length - trailing.length) : match;
    if (!cleanUrl) return match;
    const token = `ZZUNSLOPURL${heldUrls.length}ZZ`;
    heldUrls.push(cleanUrl);
    return `${token}${trailing}`;
  });
  let text = applyHumanizerPass(withUrlPlaceholders).cleanedText;
  for (const [re, rep] of EXTRA_AI_SLOP_RE) {
    text = text.replace(re, rep);
  }
  text = text.replace(/ZZUNSLOPURL(\d+)ZZ/g, (_m, idxStr) => heldUrls[Number(idxStr)] || "");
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
  // which can strip or truncate text right at the first parenthesis. Escape outside URLs & hashtags,
  // preserving trailing sentence punctuation [.,;:!?)] OUTSIDE the held URL placeholder.
  const held: string[] = [];
  const tokenized = String(raw || "")
    .replace(/https?:\/\/[^\s)<>\]"']+/gi, (m) => {
      const trailingMatch = m.match(/[.,;:!?)]+$/);
      const trailing = trailingMatch ? trailingMatch[0] : "";
      const cleanUrl = trailing ? m.slice(0, m.length - trailing.length) : m;
      if (!cleanUrl || !/^https?:\/\/[^/]/i.test(cleanUrl)) return m;
      const key = `ZZLIURL${held.length}ZZ`;
      held.push(cleanUrl);
      return `${key}${trailing}`;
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

const NON_FX_EQUITY_NOISE_RE =
  /\b(spacex|tesla|nvidia|apple|microsoft|alphabet|amazon|meta|netflix|charter|comcast|thyssenkrupp|stock market|wall street|value stocks|growth stocks|earnings beat|share price|nasdaq|s&p 500|dow jones)\b/i;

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
      const publishedAt = readField("published_at") || "2026-11-01T00:00:00Z";
      if (!title || containsForbiddenBranding(`${title} ${excerpt}`)) continue;
      if (NON_FX_EQUITY_NOISE_RE.test(`${title} ${excerpt}`)) continue;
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

function summarizeMarkdown(markdown: string): string {
  return String(markdown || "")
    .replace(/[#>*_`\[\]\(\)]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 340);
}

async function readTursoDailyBlogs(): Promise<Array<WebsiteNewsletterSourceItem & { _priorityBias: number }>> {
  const client = getOffloadClient();
  if (!client) return [];
  try {
    const res = await client.execute(
      `SELECT id, slug, title, category, markdown_body, remotion_props_json, status, created_at
       FROM generated_blog_drafts
       WHERE status = 'published'
       ORDER BY created_at DESC
       LIMIT 24`
    );
    const items: Array<WebsiteNewsletterSourceItem & { _priorityBias: number }> = [];
    for (const row of res.rows || []) {
      const slug = String(row.slug || "").trim();
      const title = String(row.title || "").trim();
      if (!slug || !title) continue;
      let props: Record<string, unknown> = {};
      try {
        props = JSON.parse(String(row.remotion_props_json || "{}"));
      } catch {
        props = {};
      }
      const rawSummary =
        typeof props.summary === "string" && props.summary.trim()
          ? props.summary.trim()
          : summarizeMarkdown(String(row.markdown_body || title));
      if (containsForbiddenBranding(`${title} ${rawSummary}`)) continue;
      if (NON_FX_EQUITY_NOISE_RE.test(`${title} ${rawSummary}`)) continue;
      items.push({
        id: `turso:${String(row.id || slug)}`,
        slug,
        source_type: "daily_blog",
        title: sanitizeEditorialText(title, 150),
        summary: sanitizeEditorialText(rawSummary, 360),
        category: String(row.category || "Macro Research"),
        url: `https://www.ifxtrades.com/blog/${encodeURIComponent(slug)}`,
        published_at: String(row.created_at || new Date().toISOString()),
        _priorityBias: 2,
      });
    }
    return items;
  } catch {
    return [];
  }
}

async function readSupabaseDailyBlogs(): Promise<Array<WebsiteNewsletterSourceItem & { _priorityBias: number }>> {
  if (!supabaseAdmin) return [];
  try {
    const { data, error } = await supabaseAdmin
      .from("content_posts")
      .select("id, slug, title, content_type, content, body, metadata, status, published_at, created_at")
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .limit(24);
    if (error || !Array.isArray(data)) return [];
    const items: Array<WebsiteNewsletterSourceItem & { _priorityBias: number }> = [];
    for (const row of data) {
      const contentType = String(row.content_type || "blog").toLowerCase();
      if (!["blog", "research", "newsletter", "article"].includes(contentType)) continue;
      const slug = String(row.slug || "").trim();
      const title = String(row.title || "").trim();
      if (!slug || !title) continue;
      const meta = (row.metadata && typeof row.metadata === "object" ? row.metadata : {}) as Record<string, unknown>;
      const bodyText = String(row.content || row.body || "");
      const rawSummary =
        (typeof meta.summary === "string" && meta.summary.trim()) ||
        (typeof meta.bold_headline === "string" && meta.bold_headline.trim()) ||
        summarizeMarkdown(bodyText || title);
      if (containsForbiddenBranding(`${title} ${rawSummary}`)) continue;
      if (NON_FX_EQUITY_NOISE_RE.test(`${title} ${rawSummary}`)) continue;
      items.push({
        id: `sb:${String(row.id || slug)}`,
        slug,
        source_type: "daily_blog",
        title: sanitizeEditorialText(title, 150),
        summary: sanitizeEditorialText(rawSummary, 360),
        category: typeof meta.category === "string" ? meta.category : "Institutional Research",
        url: `https://www.ifxtrades.com/blog/${encodeURIComponent(slug)}`,
        published_at: String(row.published_at || row.created_at || new Date().toISOString()),
        _priorityBias: meta.seo_news_mirror ? 1 : 2,
      });
    }
    return items;
  } catch {
    return [];
  }
}

export async function listWebsiteNewsletterSources(limit = 24): Promise<WebsiteNewsletterSourceItem[]> {
  const [tursoBlogs, supabaseBlogs, seoArticles, mdxBlogs] = await Promise.all([
    readTursoDailyBlogs().catch(() => []),
    readSupabaseDailyBlogs().catch(() => []),
    listPublishedSeoNewsArticles(24).catch(() => []),
    Promise.resolve(readNodeMdxNewsletters()),
  ]);

  const seen = new Set<string>();
  const combined: WebsiteNewsletterSourceItem[] = [];

  // 1. Prioritize fresh live daily blog/research posts from Turso generated_blog_drafts & Supabase content_posts
  const liveDailyPosts = [...tursoBlogs, ...supabaseBlogs].sort((a, b) => {
    const tb = Date.parse(b.published_at) || 0;
    const ta = Date.parse(a.published_at) || 0;
    if (tb !== ta) return tb - ta;
    return b._priorityBias - a._priorityBias;
  });

  const blogFeedSlugs = new Set<string>([
    ...liveDailyPosts.map((p) => p.slug.toLowerCase()),
    ...mdxBlogs.map((p) => p.slug.toLowerCase()),
  ]);

  for (const post of liveDailyPosts) {
    const key = post.slug.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const { _priorityBias: _ignored, ...cleanItem } = post;
    combined.push(cleanItem);
  }

  // 2. Include FX / Gold / Central Bank / Macro published SEO briefings (canonical /blog/<slug> when in blog feed)
  const sortedSeoArticles = [...seoArticles].sort(
    (a, b) => (Date.parse(b.published_at || "") || 0) - (Date.parse(a.published_at || "") || 0)
  );
  for (const art of sortedSeoArticles) {
    if (!art.slug || !art.title || containsForbiddenBranding(`${art.title} ${art.summary}`)) continue;
    if (NON_FX_EQUITY_NOISE_RE.test(`${art.title} ${art.summary}`)) continue;
    const key = art.slug.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const canonicalPath = blogFeedSlugs.has(key)
      ? `https://www.ifxtrades.com/blog/${encodeURIComponent(art.slug)}`
      : `https://www.ifxtrades.com/intelligence/${encodeURIComponent(art.slug)}`;
    combined.push({
      id: `seo:${art.slug}`,
      slug: art.slug,
      source_type: "seo_briefing",
      title: sanitizeEditorialText(art.title, 150),
      summary: sanitizeEditorialText(art.summary, 360),
      category: art.category || "macro",
      url: canonicalPath,
      published_at: art.published_at || new Date().toISOString(),
    });
  }

  // 3. Fallback to first-party Git MDX Research Playbooks & Blogs
  for (const post of mdxBlogs) {
    const key = post.slug.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    combined.push(post);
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

function normalizeFirstPartyWebsiteUrl(raw: string, fallbackUrl: string): string {
  const tryParse = (value: string): string => {
    try {
      const parsed = value.startsWith("/")
        ? new URL(value, "https://www.ifxtrades.com")
        : new URL(value);
      const host = parsed.hostname.toLowerCase();
      if (host !== "ifxtrades.com" && host !== "www.ifxtrades.com") return "";
      parsed.protocol = "https:";
      parsed.hostname = "www.ifxtrades.com";
      return parsed.toString();
    } catch {
      return "";
    }
  };
  return tryParse(String(raw || "").trim()) || tryParse(fallbackUrl) || "https://www.ifxtrades.com/blog";
}

function deterministicMarketPostDraft(opts: {
  pillar: LinkedInContentPillar;
  headline: string;
  quoteLine: string;
  calendarLine: string;
  sourceItem: WebsiteNewsletterSourceItem;
}): LinkedInResearchDraft {
  const meta = PILLAR_METADATA[opts.pillar];
  const readUrl = opts.sourceItem.url || "https://www.ifxtrades.com/intelligence";
  const isJournalHub = /\/journal(?:[/?]|$)/i.test(readUrl);
  let body = "";

  if (opts.pillar === "quant_risk_math") {
    body = [
      `IFXTrades Market Desk · Quantitative Risk Discipline`,
      `${opts.headline}`,
      ``,
      `Linear position sizing breaks down when G10 FX and Spot Gold volatility clusters across consecutive sessions.`,
      ``,
      `Desk telemetry: ${opts.quoteLine}. Upcoming Tier-1 catalyst window: ${opts.calendarLine}. Sizing risk per setup at 0.35% to 0.45% of equity keeps a strict 4.5% daily drawdown guardrail intact through fat-tailed losing streaks.`,
      ``,
      `Automated Tradebook risk logs flag missing stop losses and oversized exposure before one liquidity sweep compromises funded capital.`,
      ``,
      `Enforce 4.5% daily drawdown guardrails in Tradebook: ${readUrl}`,
      LINKEDIN_COMPANY_CTA,
      ``,
      `${meta.defaultHashtags.join(" ")} #IFXTrades`,
    ].join("\n");
  } else if (opts.pillar === "execution_telemetry" || isJournalHub) {
    body = [
      `IFXTrades Market Desk · Execution & Risk Telemetry`,
      `${opts.headline}`,
      ``,
      `Most intraday systems lose expectancy during thin bank rollover spreads and unguarded macro print spikes rather than signal error.`,
      ``,
      `Active session pricing: ${opts.quoteLine}. Next calendar catalyst: ${opts.calendarLine}. Tracking negative slippage in basis points alongside a 4.5% daily equity loss cap turns execution quality into measurable risk control.`,
      ``,
      `Review stop-loss compliance, MAE/MFE variance, and pre-news exposure buffers inside Tradebook before session overlap.`,
      ``,
      `Audit Tradebook execution & risk guardrails: ${readUrl}`,
      LINKEDIN_COMPANY_CTA,
      ``,
      `${meta.defaultHashtags.join(" ")} #IFXTrades`,
    ].join("\n");
  } else {
    body = [
      `IFXTrades Market Desk · Macro & Liquidity Watch`,
      `${opts.headline}`,
      ``,
      `Spot Gold and G10 FX liquidity around London and New York overlap tracks US 10Y TIPS real yields and rate-path repricing.`,
      ``,
      `Live desk levels: ${opts.quoteLine}. Scheduled volatility catalyst: ${opts.calendarLine}. Desks widen 20-period ATR stop buffers around top-of-book thinning while capping daily drawdown exposure below 4.5%.`,
      ``,
      `Follow verified macro catalysts and live multi-asset desk briefings as session liquidity shifts.`,
      ``,
      `Open Live Market Intelligence Desk: ${readUrl}`,
      LINKEDIN_COMPANY_CTA,
      ``,
      `${meta.defaultHashtags.join(" ")} #IFXTrades`,
    ].join("\n");
  }

  return {
    mode: "market_post",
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
    model_used: "deterministic_market_post",
  };
}

function deterministicLinkedInDraft(opts: {
  mode?: LinkedInPostMode;
  pillar: LinkedInContentPillar;
  headline: string;
  summary: string;
  quoteLine: string;
  calendarLine: string;
  newsletterTitle?: string;
  sourceItem: WebsiteNewsletterSourceItem;
}): LinkedInResearchDraft {
  if (opts.mode === "market_post") {
    return deterministicMarketPostDraft(opts);
  }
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
      LINKEDIN_COMPANY_CTA,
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
      LINKEDIN_COMPANY_CTA,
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
      LINKEDIN_COMPANY_CTA,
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
      LINKEDIN_COMPANY_CTA,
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
      LINKEDIN_COMPANY_CTA,
      ``,
      `${meta.defaultHashtags.join(" ")} #IFXTrades`,
    ].join("\n");
  }

  return {
    mode: "blog_article",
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
  mode?: LinkedInPostMode;
  pillar?: LinkedInContentPillar;
  topicHint?: string;
  sourceSlug?: string;
  sourceSummary?: string;
  newsletterTitle?: string;
}): Promise<LinkedInResearchDraft> {
  const mode: LinkedInPostMode = options?.mode === "market_post" ? "market_post" : "blog_article";
  const pillar = options?.pillar || selectDailyLinkedInPillar();
  const meta = PILLAR_METADATA[pillar];

  const [websiteSources, calendar, quotes] = await Promise.all([
    listWebsiteNewsletterSources(16).catch(() => []),
    getLiveEconomicCalendar(false).catch(() => []),
    getLiveMultiAssetBoard().catch(() => []),
  ]);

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

  let selectedSource: WebsiteNewsletterSourceItem;
  if (mode === "market_post") {
    const useJournalHub =
      options?.sourceSlug === "journal" ||
      options?.sourceSlug === "/journal" ||
      (!options?.sourceSlug && (pillar === "execution_telemetry" || pillar === "quant_risk_math"));
    const matchedIntel =
      options?.sourceSlug && options.sourceSlug !== "journal" && options.sourceSlug !== "intelligence"
        ? websiteSources.find(
            (s) =>
              (s.slug === options.sourceSlug || s.id === options.sourceSlug) &&
              /\/intelligence\//i.test(s.url)
          )
        : undefined;
    const defaultMarketUrl = useJournalHub
      ? "https://www.ifxtrades.com/journal"
      : "https://www.ifxtrades.com/intelligence";
    const defaultMarketTitle = useJournalHub
      ? pillar === "quant_risk_math"
        ? "Tradebook Risk Discipline: Keeping Daily Drawdown Below 4.5%"
        : "Tradebook Execution Telemetry: Spread & Rollover Discipline"
      : `Macro & Gold Liquidity Desk Watch: ${calendarLine}`;
    const defaultMarketSummary = useJournalHub
      ? "Systematic Tradebook risk logging, stop-loss compliance, and strict <4.5% daily drawdown protection across volatile FX and Gold sessions."
      : `Live desk levels: ${quoteLine}. Upcoming Tier-1 catalyst: ${calendarLine}.`;

    selectedSource = matchedIntel || {
      id: `market:${pillar}`,
      slug: useJournalHub ? "journal" : "intelligence",
      source_type: "calendar_digest",
      title: sanitizeEditorialText(options?.topicHint?.trim() || defaultMarketTitle, 150),
      summary: sanitizeEditorialText(options?.sourceSummary?.trim() || defaultMarketSummary, 360),
      category: pillar,
      url: defaultMarketUrl,
      published_at: new Date().toISOString(),
    };
  } else {
    const fallbackSource: WebsiteNewsletterSourceItem = {
      id: `website:${pillar}`,
      slug: pillar,
      source_type: "calendar_digest",
      title: `${meta.label} — IFXTrades Website Briefing`,
      summary: meta.benchmarkAngle,
      category: pillar,
      url: "https://www.ifxtrades.com/blog",
      published_at: new Date().toISOString(),
    };
    const matchedSource = options?.sourceSlug
      ? websiteSources.find((s) => s.slug === options.sourceSlug || s.id === options.sourceSlug)
      : undefined;
    const explicitBlogSource: WebsiteNewsletterSourceItem | undefined =
      !matchedSource && options?.sourceSlug
        ? {
            id: `daily:${options.sourceSlug}`,
            slug: options.sourceSlug,
            source_type: "daily_blog",
            title: sanitizeEditorialText(
              options.topicHint?.trim() || `${meta.label} — IFXTrades Website Briefing`,
              150
            ),
            summary: sanitizeEditorialText(options.sourceSummary?.trim() || meta.benchmarkAngle, 360),
            category: pillar,
            url: `https://www.ifxtrades.com/blog/${encodeURIComponent(options.sourceSlug)}`,
            published_at: new Date().toISOString(),
          }
        : undefined;
    selectedSource =
      matchedSource ||
      explicitBlogSource ||
      websiteSources.find((s) => /\/blog\//i.test(s.url)) ||
      websiteSources[0] ||
      fallbackSource;
  }

  const headline = options?.topicHint?.trim() || selectedSource.title || `${meta.label}: Desk Edition`;
  const summary = options?.sourceSummary?.trim() || selectedSource.summary || meta.benchmarkAngle;
  const newsletterHeader = options?.newsletterTitle?.trim() || "IFXTrades Institutional Desk Newsletter";
  const utmCampaign = mode === "market_post" ? "daily_market_post" : "daily_blog";
  const rawTargetUrl = normalizeFirstPartyWebsiteUrl(
    selectedSource.url || meta.ctaUrl,
    mode === "market_post" ? "https://www.ifxtrades.com/intelligence" : "https://www.ifxtrades.com/blog"
  );
  const targetUrl = rawTargetUrl.includes("utm_source=")
    ? rawTargetUrl
    : `${rawTargetUrl}${rawTargetUrl.includes("?") ? "&" : "?"}utm_source=linkedin&utm_medium=company_page&utm_campaign=${utmCampaign}`;
  const sourceWithUtm: WebsiteNewsletterSourceItem = {
    ...selectedSource,
    url: targetUrl,
  };

  const fallback = deterministicLinkedInDraft({
    mode,
    pillar,
    headline,
    summary,
    quoteLine,
    calendarLine,
    newsletterTitle: newsletterHeader,
    sourceItem: sourceWithUtm,
  });

  const prompt =
    mode === "market_post"
      ? `You are the Chief Market Strategist writing an official standalone Company LinkedIn Post exclusively for IFXTrades.

STRICT SOURCE & COMPLIANCE CONSTRAINTS:
- Link ONLY to IFXTrades' verified first-party hub (${targetUrl}), NEVER third-party news links or personal stories.
- PILLAR: ${meta.label}
- MARKET DESK ANGLE: ${headline}
- DESK FOCUS: ${summary}
- LIVE DESK LEVELS: ${quoteLine}
- UPCOMING CALENDAR RISK WINDOW: ${calendarLine}
- OFFICIAL VERIFIED URL: ${targetUrl}

WRITING & UNSLOP RULES (STRICT):
- Sound like an authoritative institutional FX & Gold market desk sharing a real-time session insight, NOT a blog summary or signal promo.
- Focus on macro catalysts, Gold XAUUSD and G10 FX liquidity, or Tradebook <4.5% daily drawdown risk discipline.
- Avoid parentheses () and pipe | symbols inside prose sentences so LinkedIn formatting renders every word cleanly; use clean periods, colons, or bullet dashes instead.
- Open with 1 sharp headline line followed by 2-3 tight paragraphs (140-210 words total) covering live catalysts, liquidity/spread behavior, and <4.5% daily drawdown discipline.
- BANNED PHRASES: "It's not X, it's Y", "Not just X, but Y", "delve", "pivotal", "game-changer", "crucial", "tapestry", "landscape", "seamless", "robust", "unlock the power", "Read that again", "Let that sink in", "Bottom line", forced 3-item lists, or multiple em-dashes.
- Never promise guaranteed returns, black-box bots, or mention personal founder names.
- Include ${targetUrl} and "${LINKEDIN_COMPANY_CTA}" cleanly near the bottom, followed by 3-5 hashtags including #IFXTrades.

Return ONLY valid JSON:
{
  "headline": "concise market desk post title under 95 characters",
  "post_text": "full LinkedIn Company Page post text ready to publish"
}`
      : `You are the Chief Editor writing an official company LinkedIn Newsletter edition exclusively for IFXTrades (${newsletterHeader}).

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
- Include ${targetUrl} and "${LINKEDIN_COMPANY_CTA}" cleanly near the bottom, followed by 3-5 hashtags including #IFXTrades.

Return ONLY valid JSON:
{
  "headline": "concise newsletter edition title under 95 characters",
  "post_text": "full LinkedIn Company Newsletter post text ready to publish"
}`;

  const aiRes = await runFreeAiWaterfall({
    systemPrompt:
      mode === "market_post"
        ? "You write official institutional FX and Gold Market Desk posts for the IFXTrades LinkedIn Company Page. Return strict valid JSON only."
        : "You write official institutional finance LinkedIn Newsletter editions for IFXTrades. Return strict valid JSON only.",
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
        let finalPost = cleanPost;
        if (!finalPost.includes(targetUrl)) {
          finalPost = `${finalPost}\n\n${mode === "market_post" ? "Desk & Live Levels" : "Read the full edition"}: ${targetUrl}`;
        }
        if (!/linkedin\.com\/company\/ifxtrades/i.test(finalPost)) {
          finalPost = `${finalPost}\n${LINKEDIN_COMPANY_CTA}`;
        }
        if (!/#IFXTrades\b/i.test(finalPost)) {
          finalPost = `${finalPost}\n\n${meta.defaultHashtags.join(" ")} #IFXTrades`;
        }
        return {
          mode,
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
      // fall back cleanly to deterministic website draft
    }
  }

  return fallback;
}
