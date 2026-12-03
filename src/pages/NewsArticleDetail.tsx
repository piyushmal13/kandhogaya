import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { motion } from "motion/react";
import ReactMarkdown from "react-markdown";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Clock,
  Flame,
  HelpCircle,
  Minus,
  Share2,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Zap,
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { breadcrumbSchema, faqSchema, newsArticleSchema } from "../utils/structuredData";
import { ExplainWithAiButton } from "../components/intelligence/AiEventExplainerModal";
import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";
import { BlogComments } from "../components/blog/BlogComments";
import type { MacroNewsArticle, NewsCategory } from "./Intelligence";
import { getCategoryCoverImage, proxyNewsImage } from "../utils/newsImageProxy";
import { getAttribution } from "../lib/attribution";

function buildNewsOgFallback(
  _headline: string,
  category: string,
  _symbol = "MACRO",
  _source = "IFXTrades Desk"
): string {
  return getCategoryCoverImage(category, _headline);
}

interface LocationState {
  article?: MacroNewsArticle;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(obj: Record<string, unknown>, keys: readonly string[], fallback = ""): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string" && val.trim().length > 0) return val.trim();
  }
  return fallback;
}

function readStringArray(obj: Record<string, unknown>, keys: readonly string[]): string[] {
  for (const key of keys) {
    const val = obj[key];
    if (Array.isArray(val)) {
      return val.filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0);
    }
  }
  return [];
}

function normalizeCategory(raw: string): NewsCategory {
  const lower = raw.toLowerCase();
  if (lower.includes("gold") || lower.includes("xau")) return "gold";
  if (lower.includes("indic") || lower.includes("spx") || lower.includes("equit")) return "indices";
  if (lower.includes("commodit") || lower.includes("oil") || lower.includes("energy")) return "commodities";
  if (lower.includes("crypto") || lower.includes("btc")) return "crypto";
  if (lower.includes("central_bank") || lower.includes("central bank") || lower.includes("fed") || lower.includes("ecb")) {
    return "central_banks";
  }
  if (lower.includes("regulat")) return "regulation";
  if (lower.includes("major") || lower.includes("forex") || lower.includes("fx")) return "majors";
  return "macro";
}

function toChartSymbol(symbol: string): string {
  const clean = symbol.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (clean.includes("XAU") || clean.includes("GOLD")) return "XAUUSD";
  if (clean.includes("EURUSD")) return "EURUSD";
  if (clean.includes("GBPUSD")) return "GBPUSD";
  if (clean.includes("USDJPY")) return "USDJPY";
  if (clean.includes("BTC")) return "BTCUSD";
  if (clean.includes("SP500") || clean.includes("SPX") || clean.includes("US500")) return "SPX";
  return clean || "XAUUSD";
}

function normalizeArticle(raw: unknown, fallbackId: string): MacroNewsArticle | null {
  if (!isRecord(raw)) return null;
  const headline = readString(raw, ["headline", "title", "editorial_headline", "original_title"]);
  if (!headline) return null;

  const category = normalizeCategory(readString(raw, ["category"], "macro"));
  const rawImpact = readString(raw, ["impact", "impact_tier"], "MEDIUM").toUpperCase();
  const impact: MacroNewsArticle["impact"] =
    rawImpact === "HIGH" || rawImpact === "EXTREME"
      ? "HIGH"
      : rawImpact === "LOW"
      ? "LOW"
      : "MEDIUM";
  const rawBias = readString(raw, ["bias", "sentiment"], "NEUTRAL").toUpperCase();
  const bias: MacroNewsArticle["bias"] =
    rawBias === "BULLISH" || rawBias === "BEARISH" ? rawBias : "NEUTRAL";

  const relatedSymbols = readStringArray(raw, [
    "relatedSymbols",
    "related_symbols",
    "affected_pairs",
    "currencies",
    "instruments",
    "symbols",
  ]);
  const paragraphs = readStringArray(raw, ["paragraphs", "bodyParagraphs"]);
  const fullBody = readString(raw, ["fullBody", "full_body", "content", "body"]);
  const summary = readString(raw, ["summary", "description", "editorial_summary"], headline);
  const rawImg = readString(raw, ["imageUrl", "image_url", "thumbnailUrl", "thumbnail_url", "coverImage"]);
  const primarySymbol =
    readString(raw, ["primarySymbol", "primary_symbol"]) ||
    toChartSymbol(relatedSymbols[0] || (category === "gold" ? "XAUUSD" : "EURUSD"));
  const sourceName = "IFXTrades Market Desk";
  const imageUrl =
    rawImg &&
    (rawImg.startsWith("http://") || rawImg.startsWith("https://") || rawImg.startsWith("/"))
      ? proxyNewsImage(rawImg, category, headline)
      : getCategoryCoverImage(category, headline);

  const faqsRaw = Array.isArray(raw.faqs)
    ? raw.faqs.filter(
        (f): f is { question: string; answer: string } =>
          isRecord(f) && typeof f.question === "string" && typeof f.answer === "string"
      )
    : undefined;
  const wordCount =
    typeof raw.wordCount === "number"
      ? raw.wordCount
      : typeof raw.word_count === "number"
      ? raw.word_count
      : undefined;
  const seoSlug = readString(raw, ["seoSlug", "seo_slug", "slug"]) || undefined;

  return {
    id: readString(raw, ["id", "external_id"], fallbackId),
    seoSlug,
    headline,
    summary,
    fullBody: fullBody || undefined,
    paragraphs: paragraphs.length > 0 ? paragraphs : undefined,
    category,
    impact,
    source: sourceName,
    sourceUrl: readString(raw, ["sourceUrl", "source_url", "url"]) || undefined,
    imageUrl,
    imageAttribution: readString(raw, ["imageAttribution", "image_attribution", "photoCredit"]) || undefined,
    timestamp: readString(raw, ["timestamp", "published_at", "created_at"], new Date().toISOString()),
    relatedSymbols,
    primarySymbol,
    bias,
    faqs: faqsRaw && faqsRaw.length > 0 ? faqsRaw : undefined,
    wordCount,
  };
}

function isValidHttpUrl(url: string | undefined): url is string {
  return Boolean(url && /^https?:\/\//i.test(url));
}

function parseMarkdownTable(block: string): { headers: string[]; rows: string[][] } | null {
  const lines = block
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.startsWith("|") && l.includes("|"));
  if (lines.length < 3) return null;
  if (!/^\|[\s:|-]+\|$/.test(lines[1].replace(/\s+/g, ""))) return null;
  const splitRow = (line: string) =>
    line
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((cell) => cell.trim());
  const headers = splitRow(lines[0]);
  const rows = lines.slice(2).map(splitRow);
  return headers.length > 0 ? { headers, rows } : null;
}

const StructuredDeskBody: React.FC<{ body: string; paragraphs: string[]; articleId: string }> = ({
  body,
  paragraphs,
  articleId,
}) => {
  const hasMarkdownSyntax = /(^|\n)#{2,3}\s+|(^|\n)\|.+\|\s*\n\|[-:\s|]+\|/.test(body);
  if (!hasMarkdownSyntax) {
    return (
      <div className="space-y-4">
        {paragraphs.map((paragraph, index) => (
          <p key={`${articleId}-p-${index}`} className="text-sm sm:text-base leading-[1.78] text-[#CBD5E1]">
            {paragraph}
          </p>
        ))}
      </div>
    );
  }

  const blocks = body
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return (
    <div className="space-y-5">
      {blocks.map((block, idx) => {
        const table = parseMarkdownTable(block);
        if (table) {
          return (
            <div
              key={`${articleId}-tbl-${idx}`}
              className="my-4 overflow-x-auto rounded-xl border border-[#D4AF37]/25 bg-[#06080D]"
            >
              <table className="w-full text-left font-mono text-xs">
                <thead className="border-b border-white/10 bg-[#0D121D] text-[10px] uppercase tracking-wider text-[#D4AF37]">
                  <tr>
                    {table.headers.map((h, i) => (
                      <th key={i} className="px-4 py-2.5 font-semibold whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-[#CBD5E1]">
                  {table.rows.map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-white/[0.02]">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className={`px-4 py-2.5 ${cIdx === 0 ? "font-semibold text-[#F8FAFC]" : ""}`}>
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        return (
          <ReactMarkdown
            key={`${articleId}-md-${idx}`}
            components={{
              h2: ({ children }) => (
                <h2 className="mt-6 border-b border-white/[0.08] pb-2 text-lg sm:text-xl font-bold tracking-tight text-[#F8FAFC]">
                  {children}
                </h2>
              ),
              h3: ({ children }) => (
                <h3 className="mt-4 text-base font-bold text-[#D4AF37]">{children}</h3>
              ),
              p: ({ children }) => (
                <p className="text-sm sm:text-base leading-[1.78] text-[#CBD5E1]">{children}</p>
              ),
              ul: ({ children }) => (
                <ul className="list-disc space-y-1.5 pl-5 text-sm sm:text-base text-[#CBD5E1]">{children}</ul>
              ),
              ol: ({ children }) => (
                <ol className="list-decimal space-y-1.5 pl-5 text-sm sm:text-base text-[#CBD5E1]">{children}</ol>
              ),
              strong: ({ children }) => <strong className="font-semibold text-[#F8FAFC]">{children}</strong>,
              blockquote: ({ children }) => (
                <blockquote className="rounded-r-xl border-l-2 border-[#D4AF37] bg-[#06080D]/80 px-4 py-3 text-sm italic text-[#CBD5E1]">
                  {children}
                </blockquote>
              ),
            }}
          >
            {block}
          </ReactMarkdown>
        );
      })}
    </div>
  );
};

export const NewsArticleDetail: React.FC = () => {
  const { id = "" } = useParams<{ id: string }>();
  const location = useLocation();
  const state = (location.state as LocationState | null) ?? null;

  const [article, setArticle] = useState<MacroNewsArticle | null>(() => state?.article ?? null);
  const [relatedStories, setRelatedStories] = useState<MacroNewsArticle[]>([]);
  const [loading, setLoading] = useState<boolean>(() => !state?.article);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  useEffect(() => {
    if (state?.article && state.article.id === id) {
      setArticle(state.article);
      setLoading(false);
    }
  }, [id, state]);

  useEffect(() => {
    let active = true;
    const decodedId = decodeURIComponent(id);

    const fetchDetail = async () => {
      if (!state?.article) setLoading(true);
      try {
        // 1. Direct article endpoint
        const res = await fetch(`/api/news/${encodeURIComponent(decodedId)}`, {
          headers: { Accept: "application/json" },
        });
        if (res.ok) {
          const json: unknown = await res.json();
          const candidate = isRecord(json)
            ? json.data ?? json.article ?? json.news ?? json
            : json;
          const parsed = normalizeArticle(candidate, decodedId);
          if (active && parsed) {
            setArticle(parsed);
            setLoading(false);
          }
        }

        // 2. Also fetch recent news list for related rail & fallback hydration
        const listRes = await fetch("/api/news?limit=20", {
          headers: { Accept: "application/json" },
        });
        if (listRes.ok) {
          const listJson: unknown = await listRes.json();
          const rows = isRecord(listJson)
            ? Array.isArray(listJson.news)
              ? listJson.news
              : Array.isArray(listJson.data)
              ? listJson.data
              : []
            : Array.isArray(listJson)
            ? listJson
            : [];
          const normalized = rows
            .map((row, idx) => normalizeArticle(row, `wire-${idx}`))
            .filter((item): item is MacroNewsArticle => item !== null);

          if (active) {
            if (!state?.article) {
              const matched = normalized.find((item) => item.id === decodedId);
              if (matched) {
                setArticle((prev) => prev ?? matched);
              }
            }
            setRelatedStories(normalized.filter((item) => item.id !== decodedId).slice(0, 4));
          }
        }
      } catch {
        // Preserve state.article if present
      } finally {
        if (active) setLoading(false);
      }
    };

    if (id) {
      void fetchDetail();
    } else {
      setLoading(false);
    }

    return () => {
      active = false;
    };
  }, [id, state]);

  const [enrichedParagraphs, setEnrichedParagraphs] = useState<string[] | null>(null);

  useEffect(() => {
    if (!article || !article.sourceUrl) return;
    if ((article.paragraphs && article.paragraphs.length >= 2) || (article.fullBody && article.fullBody.length > 350)) {
      return;
    }
    let active = true;
    fetch("/api/intelligence/enrich", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: article.sourceUrl,
        title: article.headline,
        summary: article.summary,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const paragraphs = json?.data?.paragraphs;
        if (active && Array.isArray(paragraphs) && paragraphs.length > 1) {
          setEnrichedParagraphs(paragraphs);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [article]);

  const readableParagraphs = useMemo(() => {
    if (!article) return [];
    if (enrichedParagraphs && enrichedParagraphs.length > 0) {
      return enrichedParagraphs;
    }
    if (article.paragraphs && article.paragraphs.length > 0) {
      return article.paragraphs;
    }
    if (article.fullBody) {
      const cleaned = article.fullBody.replace(/<[^>]+>/g, " ").replace(/[ \t]+/g, " ").trim();
      const blocks = cleaned
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean);
      if (blocks.length > 0) return blocks;
    }
    return [article.summary];
  }, [article, enrichedParagraphs]);

  const chartSymbol = article ? (article.primarySymbol || toChartSymbol(article.relatedSymbols[0] || "XAUUSD")) : "XAUUSD";
  const primaryCurrency = article ? (article.relatedSymbols[0] || chartSymbol) : "USD";

  const structuredSchemas = useMemo(() => {
    if (!article) return [];
    const schemas: Record<string, unknown>[] = [
      newsArticleSchema({
        id: id || article.id,
        headline: article.headline,
        summary: article.summary,
        url: `https://www.ifxtrades.com/intelligence/${encodeURIComponent(article.seoSlug || id || article.id)}`,
        imageUrl:
          article.imageUrl ||
          buildNewsOgFallback(article.headline, article.category, chartSymbol, article.source),
        publishedAt: article.timestamp,
        category: article.category,
      }),
      breadcrumbSchema([
        { name: "Home", path: "/" },
        { name: "Market Intelligence", path: "/intelligence" },
        { name: article.headline.slice(0, 60), path: `/intelligence/${article.seoSlug || id}` },
      ]),
    ];
    if (article.faqs && article.faqs.length > 0) {
      schemas.push(faqSchema(article.faqs));
    }
    return schemas;
  }, [article, chartSymbol, id]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  if (loading && !article) {
    return (
      <div className="min-h-screen bg-[#06080D] pt-8 pb-20 text-[#F8FAFC]">
        <PageMeta
          title="Loading Market Briefing | IFXTrades"
          description="Loading market intelligence briefing from the IFXTrades Market Desk."
          path={`/intelligence/${id}`}
        />
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-5">
            <div className="h-5 w-40 animate-pulse rounded bg-white/10" />
            <div className="h-10 w-full animate-pulse rounded bg-white/10" />
            <div className="aspect-video w-full animate-pulse rounded-2xl bg-white/5" />
            <div className="h-24 w-full animate-pulse rounded bg-white/5" />
          </div>
        </div>
      </div>
    );
  }

  if (!article) {
    return (
      <div className="min-h-screen bg-[#06080D] pt-12 pb-20 text-[#F8FAFC]">
        <PageMeta
          title="Briefing Unavailable | IFXTrades"
          description="This market briefing could not be found."
          path={`/intelligence/${id}`}
          robots="noindex,follow"
        />
        <div className="mx-auto max-w-2xl px-4 text-center">
          <h1 className="text-2xl font-bold text-[#F8FAFC]">Market Briefing Unavailable</h1>
          <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1]">
            The requested briefing may have expired from the active wire cache. Return to the live market intelligence feed to browse current releases.
          </p>
          <Link
            to="/intelligence"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-xs font-bold text-[#06080D] transition hover:bg-[#e6c86e]"
          >
            <ArrowLeft className="h-4 w-4" /> Return to Market Wire
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <PageMeta
        title={`${article.headline} | IFXTrades Market Desk`}
        description={article.summary.slice(0, 155)}
        path={`/intelligence/${article.seoSlug || id}`}
        image={article.imageUrl}
        type="article"
        keywords={[article.category, ...article.relatedSymbols, "IFXTrades Market Desk"]}
        structuredData={structuredSchemas}
      />

      <div className="min-h-screen bg-transparent pt-4 sm:pt-6 pb-20 text-[#F8FAFC]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Compact Breadcrumb */}
          <div className="mb-4">
            <Link
              to="/intelligence"
              className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#D4AF37] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Market Wire
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Main Editorial Reader Column */}
            <main className="lg:col-span-8">
              <motion.article
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className="max-w-3xl space-y-5"
              >
                {/* Clean Inline Editorial Metadata */}
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-400">
                  <span className="font-bold uppercase text-[#D4AF37]">
                    {article.category.replace("_", " ")}
                  </span>
                  <span> | </span>
                  <span className={article.impact === "HIGH" ? "text-rose-400 font-semibold" : "text-slate-300"}>
                    {article.impact} Volatility
                  </span>
                  {article.bias !== "NEUTRAL" && (
                    <>
                      <span> | </span>
                      <span className={article.bias === "BULLISH" ? "text-emerald-400" : "text-rose-400"}>
                        {article.bias} Skew
                      </span>
                    </>
                  )}
                  <span> | </span>
                  <span>
                    {new Date(article.timestamp).toLocaleString(undefined, {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>

                {/* Headline */}
                <h1 className="text-3xl font-bold leading-tight tracking-tight text-[#F8FAFC] sm:text-4xl">
                  {article.headline}
                </h1>

                {/* Action Strip */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-y border-white/10 py-3.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <ExplainWithAiButton
                      title={article.headline}
                      headline={article.headline}
                      summary={article.summary}
                      category={article.category}
                      currency={primaryCurrency}
                      impact={article.impact}
                      publishedAt={article.timestamp}
                      sourceName="IFXTrades Market Desk"
                      label="Desk Scenario Brief"
                      size="sm"
                    />
                    <button
                      type="button"
                      onClick={() => void handleCopyLink()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0D121D] px-3 py-1.5 text-xs font-semibold text-[#CBD5E1] transition hover:border-[#D4AF37]/40 hover:text-[#F8FAFC]"
                    >
                      {copied ? <Check className="h-3.5 w-3.5 text-[#10B981]" /> : <Share2 className="h-3.5 w-3.5" />}
                      {copied ? "Link Copied" : "Share Briefing"}
                    </button>
                  </div>

                  {article.relatedSymbols.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {article.relatedSymbols.map((sym) => (
                        <span
                          key={sym}
                          className="rounded border border-white/10 bg-[#0D121D] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#CBD5E1]"
                        >
                          {sym}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Editorial Hero Cover */}
                <figure className="fi-terminal-card group relative aspect-[1200/630] w-full overflow-hidden rounded-2xl border border-white/10 bg-[#0D121D]">
                  <img
                    src={proxyNewsImage(article.imageUrl)}
                    alt={article.headline}
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      const target = e.currentTarget;
                      target.onerror = null;
                      target.src = buildNewsOgFallback(
                        article.headline,
                        article.category,
                        chartSymbol,
                        article.source
                      );
                    }}
                  />
                </figure>

                {/* Structured Market Desk Briefing + Integrated Sponsor Banner */}
                <div className="space-y-5 rounded-2xl border border-[#D4AF37]/25 bg-[#0D121D] p-5 sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
                    <span className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.16em] text-[#D4AF37]">
                      <BookOpen className="h-3.5 w-3.5" />
                      {article.wordCount && article.wordCount >= 900 ? "Full Institutional Research Briefing" : "Market Desk Briefing"}
                    </span>
                    <div className="flex items-center gap-3 font-mono text-[10px] text-slate-400">
                      {article.wordCount && article.wordCount >= 900 && (
                        <span className="rounded bg-[#10B981]/10 px-2 py-0.5 text-[#10B981]">
                          {article.wordCount.toLocaleString()} words · {Math.max(4, Math.ceil(article.wordCount / 220))} min read
                        </span>
                      )}
                      <span>Focus: {primaryCurrency}</span>
                    </div>
                  </div>

                  <StructuredDeskBody
                    body={article.fullBody || readableParagraphs.join("\n\n")}
                    paragraphs={readableParagraphs}
                    articleId={article.id}
                  />

                  {/* FAQ Schema Accordion */}
                  {article.faqs && article.faqs.length > 0 && (
                    <section aria-label="Frequently Asked Questions" className="space-y-3 border-t border-white/10 pt-5">
                      <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                        <HelpCircle className="h-3.5 w-3.5" /> Frequently Asked Questions ({article.faqs.length})
                      </div>
                      <div className="space-y-2">
                        {article.faqs.map((faq, fIdx) => (
                          <details
                            key={`${article.id}-faq-${fIdx}`}
                            className="group rounded-xl border border-white/10 bg-[#06080D]/80 p-4 open:border-[#D4AF37]/30"
                          >
                            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-[#F8FAFC]">
                              <span>{faq.question}</span>
                              <ChevronDown className="h-4 w-4 shrink-0 text-[#D4AF37] transition-transform group-open:rotate-180" />
                            </summary>
                            <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-[#CBD5E1]">
                              {faq.answer}
                            </p>
                          </details>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Key Desk Takeaways */}
                  <div className="rounded-xl border border-white/10 bg-[#06080D]/80 p-4 space-y-2">
                    <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#38BDF8]">
                      Desk Implications &amp; Risk Checklist
                    </div>
                    <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-4">
                      {/BTC|ETH|SOL|XRP|BNB|CRYPTO|BITCOIN|ETHEREUM|SOLANA/i.test(`${article.category} ${article.headline} ${chartSymbol}`) ? (
                        <>
                          <li>Track perpetual funding rates and {primaryCurrency} open-interest liquidation bands before entering leveraged trades.</li>
                          <li>Verify isolated margin buffer and fee impact around volatile funding intervals.</li>
                        </>
                      ) : (
                        <>
                          <li>Watch {primaryCurrency} liquidity around London/NY session overlaps for headline follow-through.</li>
                          <li>Size lots strictly against ATR stop distance and cap per-trade equity exposure ahead of scheduled data releases.</li>
                        </>
                      )}
                    </ul>
                  </div>

                  {/* Overlapping / Embedded Editorial Partner Banner */}
                  <BrokerSponsorSlot placement="news_article_inline" className="!my-2" />

                  {/* Inline Morning Brief & Catalyst Alert Capture */}
                  <InlineArticleSubscribe primarySymbol={chartSymbol} />
                </div>

                {/* Editorial Desk Context & Compliance */}
                <footer className="space-y-3 rounded-2xl border border-white/10 bg-[#0D121D] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-[10px] text-slate-400">
                      Editorial Desk: IFXTrades Market Research
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 border-t border-white/10 pt-3">
                    {/BTC|ETH|SOL|XRP|BNB|CRYPTO|BITCOIN|ETHEREUM|SOLANA/i.test(`${article.category} ${article.headline} ${chartSymbol}`) ? (
                      <Link
                        to="/calculators/crypto"
                        className="rounded-lg border border-white/10 bg-[#06080D] px-3 py-1.5 font-mono text-[10px] font-semibold text-[#38BDF8] hover:border-[#38BDF8]/40"
                      >
                        Calculate {chartSymbol} Perps &amp; Liquidation
                      </Link>
                    ) : (
                      <Link
                        to={`/calculators/lot/${chartSymbol.toLowerCase()}`}
                        className="rounded-lg border border-white/10 bg-[#06080D] px-3 py-1.5 font-mono text-[10px] font-semibold text-[#38BDF8] hover:border-[#38BDF8]/40"
                      >
                        Calculate {chartSymbol} Lot Size
                      </Link>
                    )}
                    <Link
                      to={`/calendar/${primaryCurrency.slice(0, 3).toLowerCase()}`}
                      className="rounded-lg border border-white/10 bg-[#06080D] px-3 py-1.5 font-mono text-[10px] font-semibold text-[#F8FAFC] hover:border-[#D4AF37]/40"
                    >
                      {primaryCurrency.slice(0, 3)} Macro Calendar
                    </Link>
                    <Link
                      to="/journal"
                      className="rounded-lg border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-3 py-1.5 font-mono text-[10px] font-semibold text-[#D4AF37] hover:bg-[#D4AF37]/20"
                    >
                      Log Setup in Tradebook Pro ($10/mo)
                    </Link>
                  </div>
                  <p className="border-t border-white/10 pt-3 text-[11px] leading-relaxed text-slate-400">
                    IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.
                  </p>
                </footer>

                {/* Reader Commentary */}
                <BlogComments postSlug={`news-${id}`} />
              </motion.article>
            </main>

            {/* Right Rail */}
            <aside className="space-y-6 lg:col-span-4">
              <div className="sticky top-24 space-y-6">
                <BrokerSponsorSlot placement="news_sidebar_rail" />

                {/* Related Desk Briefings */}
                {relatedStories.length > 0 && (
                  <div className="rounded-2xl border border-white/10 bg-[#0D121D] p-5">
                    <h3 className="mb-4 border-b border-white/10 pb-3 text-sm font-bold uppercase tracking-wider text-[#F8FAFC]">
                      Latest Desk Briefings
                    </h3>
                    <div className="divide-y divide-white/5">
                      {relatedStories.map((story) => (
                        <Link
                          key={story.id}
                          to={`/intelligence/${encodeURIComponent(story.seoSlug || story.id)}`}
                          state={{ article: story }}
                          className="group block py-3 first:pt-0 last:pb-0"
                        >
                          <div className="mb-1 flex items-center justify-between gap-2 font-mono text-[10px] text-slate-400">
                            <span className="uppercase text-[#38BDF8]">{story.category.replace("_", " ")}</span>
                            <span>{new Date(story.timestamp).toLocaleDateString()}</span>
                          </div>
                          <p className="text-xs font-semibold leading-snug text-[#F8FAFC] transition group-hover:text-[#D4AF37]">
                            {story.headline}
                          </p>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {/* Strategy Risk Auditor Callout */}
                <div className="fi-terminal-card rounded-2xl border border-[#38BDF8]/30 bg-[#0D121D] p-5">
                  <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[#38BDF8]">
                    <ShieldCheck className="h-4 w-4" /> Automated Risk Guard
                  </div>
                  <h3 className="mt-2.5 text-base font-bold text-[#F8FAFC]">
                    Protect Strategies Ahead of Releases
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">
                    Audit your MQL5 or Pine Script rules for drawdown caps (&lt;4.5%) and high-impact news pause windows.
                  </p>
                  <Link
                    to="/auditor"
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#38BDF8] px-4 py-2.5 text-xs font-bold text-[#06080D] transition hover:bg-[#F8FAFC]"
                  >
                    <Zap className="h-3.5 w-3.5" /> Run Strategy Audit <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </>
  );
};

export default NewsArticleDetail;

function InlineArticleSubscribe({ primarySymbol }: { primarySymbol: string }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "done" | "error">("idle");
  const [feedback, setFeedback] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus("submitting");
    setFeedback("");
    try {
      const res = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          segment: "FX & Gold Desk",
          source_page: typeof window !== "undefined" ? window.location.pathname : "/intelligence",
          attribution: getAttribution(),
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setStatus("done");
        setFeedback(`Subscribed for ${primarySymbol} & daily macro desk briefings.`);
        setEmail("");
      } else {
        setStatus("error");
        setFeedback(json?.error || "Please enter a valid email address.");
      }
    } catch {
      setStatus("error");
      setFeedback("Unable to connect right now. Please try again.");
    }
  };

  return (
    <div className="rounded-xl border border-[#D4AF37]/30 bg-[#06080D]/85 p-4 sm:p-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
            Daily Morning Brief &amp; Catalyst Alerts — Free
          </div>
          <p className="mt-1 text-xs text-[#CBD5E1]">
            Receive institutional {primarySymbol}, Gold, and central bank scenario levels before London &amp; NY open.
          </p>
        </div>
        {status === "done" ? (
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#10B981]/15 border border-[#10B981]/35 px-3 py-2 text-xs font-semibold text-[#10B981]">
            <Check className="h-3.5 w-3.5" /> {feedback}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="trader@desk.com"
              className="h-9 rounded-lg border border-white/15 bg-[#0D121D] px-3 text-xs text-white placeholder:text-slate-400 focus:border-[#D4AF37] focus:outline-none sm:w-52"
            />
            <button
              type="submit"
              disabled={status === "submitting"}
              className="h-9 shrink-0 rounded-lg bg-[#D4AF37] px-4 text-xs font-bold text-[#06080D] hover:bg-[#e6c86e] transition cursor-pointer disabled:opacity-60"
            >
              {status === "submitting" ? "Joining..." : "Subscribe Free"}
            </button>
          </form>
        )}
      </div>
      {status === "error" && feedback && (
        <p className="mt-2 text-[11px] text-rose-400">{feedback}</p>
      )}
    </div>
  );
}
