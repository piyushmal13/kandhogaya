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
  HelpCircle,
  Share2,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { breadcrumbSchema, faqSchema, newsArticleSchema } from "../utils/structuredData";
import { ExplainWithAiButton } from "../components/intelligence/AiEventExplainerModal";
import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";
import { BlogComments } from "../components/blog/BlogComments";
import { ViralShareBar } from "../components/ui/ViralShareBar";
import { ResponsivePicture } from "../components/ui/ResponsivePicture";
import type { MacroNewsArticle, NewsCategory } from "./Intelligence";
import { getCategoryCoverImage, proxyNewsImage, buildNewsImageSrcSet } from "../utils/newsImageProxy";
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

function safeDecodeParam(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function toSafeIsoTimestamp(raw: string): string {
  if (!raw) return new Date().toISOString();
  const parsed = Date.parse(raw);
  return Number.isNaN(parsed) ? new Date().toISOString() : new Date(parsed).toISOString();
}

function formatPublishedDate(ts: unknown): string {
  if (typeof ts !== "string" || !ts.trim()) return "Recent update";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "Recent update";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatRelatedDate(ts: unknown): string {
  if (typeof ts !== "string" || !ts.trim()) return "Recent";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "Recent";
  return d.toLocaleDateString();
}

class SafeWidgetBoundary extends React.Component<
  { children: React.ReactNode; fallback?: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; fallback?: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  componentDidCatch() {
    // Non-critical widget isolated from article reader
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback ?? null;
    }
    return this.props.children;
  }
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

  const relatedSymbols = Array.from(
    new Set(
      readStringArray(raw, [
        "relatedSymbols",
        "related_symbols",
        "affected_pairs",
        "currencies",
        "instruments",
        "symbols",
      ])
    )
  );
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
    ? raw.faqs
        .filter(
          (f): f is { question: string; answer: string } =>
            isRecord(f) &&
            typeof f.question === "string" &&
            f.question.trim().length > 0 &&
            typeof f.answer === "string" &&
            f.answer.trim().length > 0
        )
        .map((f) => ({ question: f.question.trim(), answer: f.answer.trim() }))
    : undefined;
  const wordCount =
    typeof raw.wordCount === "number" && Number.isFinite(raw.wordCount)
      ? raw.wordCount
      : typeof raw.word_count === "number" && Number.isFinite(raw.word_count)
      ? raw.word_count
      : undefined;
  const seoSlug = readString(raw, ["seoSlug", "seo_slug", "slug"]) || undefined;
  const timestamp = toSafeIsoTimestamp(readString(raw, ["timestamp", "published_at", "created_at"], ""));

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
    timestamp,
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
  try {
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
  } catch {
    return null;
  }
}

const StructuredDeskBody: React.FC<{ body: string; paragraphs: string[]; articleId: string }> = ({
  body,
  paragraphs,
  articleId,
}) => {
  const safeBody = typeof body === "string" ? body : "";
  const safeParagraphs = Array.isArray(paragraphs)
    ? paragraphs.filter((p): p is string => typeof p === "string" && p.trim().length > 0)
    : [];
  const hasMarkdownSyntax = /(^|\n)#{2,3}\s+|(^|\n)\|.+\|\s*\n\|[-:\s|]+\|/.test(safeBody);
  if (!hasMarkdownSyntax) {
    return (
      <div className="min-w-0 space-y-4 overflow-x-hidden">
        {safeParagraphs.map((paragraph, index) => (
          <p
            key={`${articleId}-p-${index}`}
            className="text-sm leading-[1.78] text-[#CBD5E1] sm:text-base [[data-theme=pearl]_&]:text-slate-700"
          >
            {paragraph}
          </p>
        ))}
      </div>
    );
  }

  const blocks = safeBody
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return (
    <div className="min-w-0 space-y-5 overflow-x-hidden">
      {blocks.map((block, idx) => {
        const table = parseMarkdownTable(block);
        if (table) {
          return (
            <div
              key={`${articleId}-tbl-${idx}`}
              className="my-4 overflow-x-auto rounded-xl border border-[#D4AF37]/25 bg-[#06080D] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50"
            >
              <table className="w-full text-left font-mono text-xs tabular-nums">
                <thead className="border-b border-white/[0.08] bg-[#0B101B] text-[10px] uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-[#7C5806]">
                  <tr>
                    {table.headers.map((h, i) => (
                      <th key={i} className="whitespace-nowrap px-4 py-3 font-semibold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.08] text-[#CBD5E1] [[data-theme=pearl]_&]:divide-slate-200 [[data-theme=pearl]_&]:text-slate-700">
                  {table.rows.map((row, rIdx) => (
                    <tr key={rIdx} className="transition-colors hover:bg-white/[0.02] [[data-theme=pearl]_&]:hover:bg-slate-100/70">
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className={`px-4 py-3 ${cIdx === 0 ? "font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900" : ""}`}
                        >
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
          <SafeWidgetBoundary
            key={`${articleId}-md-${idx}`}
            fallback={
              <p className="text-sm leading-[1.78] text-[#CBD5E1] sm:text-base [[data-theme=pearl]_&]:text-slate-700">
                {block.replace(/^#{1,6}\s*/gm, "")}
              </p>
            }
          >
            <ReactMarkdown
              components={{
                h2: ({ children }) => (
                  <h2 className="mt-6 border-b border-white/[0.08] pb-2 text-lg font-bold tracking-tight text-[#F8FAFC] sm:text-xl [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:text-slate-900">
                    {children}
                  </h2>
                ),
                h3: ({ children }) => (
                  <h3 className="mt-4 text-base font-bold text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                    {children}
                  </h3>
                ),
                p: ({ children }) => (
                  <p className="text-sm leading-[1.78] text-[#CBD5E1] sm:text-base [[data-theme=pearl]_&]:text-slate-700">
                    {children}
                  </p>
                ),
                ul: ({ children }) => (
                  <ul className="list-disc space-y-2 pl-5 text-sm text-[#CBD5E1] sm:text-base [[data-theme=pearl]_&]:text-slate-700">
                    {children}
                  </ul>
                ),
                ol: ({ children }) => (
                  <ol className="list-decimal space-y-2 pl-5 text-sm text-[#CBD5E1] sm:text-base [[data-theme=pearl]_&]:text-slate-700">
                    {children}
                  </ol>
                ),
                strong: ({ children }) => (
                  <strong className="font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                    {children}
                  </strong>
                ),
                blockquote: ({ children }) => (
                  <blockquote className="rounded-xl border border-[#D4AF37]/30 bg-[#06080D] px-4 py-3 text-sm italic text-[#CBD5E1] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50/50 [[data-theme=pearl]_&]:text-slate-700">
                    {children}
                  </blockquote>
                ),
                pre: ({ children }) => (
                  <pre className="overflow-x-auto rounded-xl border border-white/10 bg-[#06080D] p-4 font-mono text-xs text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-900 [[data-theme=pearl]_&]:text-slate-100">
                    {children}
                  </pre>
                ),
                table: ({ children }) => (
                  <div className="my-4 overflow-x-auto rounded-xl border border-[#D4AF37]/25 bg-[#06080D] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                    <table className="w-full text-left font-mono text-xs tabular-nums">{children}</table>
                  </div>
                ),
              }}
            >
              {block}
            </ReactMarkdown>
          </SafeWidgetBoundary>
        );
      })}
    </div>
  );
};

export const NewsArticleDetail: React.FC = () => {
  const { id = "" } = useParams<{ id: string }>();
  const location = useLocation();
  const decodedId = useMemo(() => {
    const paramId = safeDecodeParam(id).replace(/\/+$/, "").trim();
    if (paramId) return paramId;
    const cleanPath = location.pathname.replace(/\/+$/, "");
    const lastSegment = cleanPath.split("/").pop() || "";
    if (!lastSegment || lastSegment === "intelligence" || lastSegment === "news") {
      return "";
    }
    return safeDecodeParam(lastSegment).trim();
  }, [id, location.pathname]);
  const state = (location.state as LocationState | null) ?? null;

  const [article, setArticle] = useState<MacroNewsArticle | null>(() =>
    state?.article ? normalizeArticle(state.article, decodedId || "article") : null
  );
  const [relatedStories, setRelatedStories] = useState<MacroNewsArticle[]>([]);
  const [loading, setLoading] = useState<boolean>(() =>
    !(state?.article && normalizeArticle(state.article, decodedId || "article"))
  );
  const [copied, setCopied] = useState<boolean>(false);
  const [enrichedParagraphs, setEnrichedParagraphs] = useState<string[] | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    setEnrichedParagraphs(null);
  }, [decodedId]);

  useEffect(() => {
    if (state?.article) {
      const normalized = normalizeArticle(state.article, decodedId || "article");
      if (normalized && (normalized.id === decodedId || normalized.seoSlug === decodedId || !decodedId)) {
        setArticle(normalized);
        setLoading(false);
        return;
      }
    }
    if (!state?.article) {
      setArticle(null);
    }
  }, [decodedId, state]);

  useEffect(() => {
    let active = true;

    const fetchDetail = async () => {
      const normalizedFromState = state?.article
        ? normalizeArticle(state.article, decodedId || "article")
        : null;
      if (!normalizedFromState) setLoading(true);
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
            if (!normalizedFromState) {
              const matched = normalized.find(
                (item) => item.id === decodedId || item.seoSlug === decodedId
              );
              if (matched) {
                setArticle((prev) => prev ?? matched);
              }
            }
            setRelatedStories(
              normalized
                .filter((item) => item.id !== decodedId && item.seoSlug !== decodedId)
                .slice(0, 4)
            );
          }
        }
      } catch {
        // Preserve normalized state.article if present
      } finally {
        if (active) setLoading(false);
      }
    };

    if (decodedId) {
      void fetchDetail();
    } else {
      setLoading(false);
    }

    return () => {
      active = false;
    };
  }, [decodedId, state]);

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
    if (Array.isArray(article.paragraphs) && article.paragraphs.length > 0) {
      return article.paragraphs;
    }
    if (typeof article.fullBody === "string" && article.fullBody.trim()) {
      const cleaned = article.fullBody.replace(/<[^>]+>/g, " ").replace(/[ \t]+/g, " ").trim();
      const blocks = cleaned
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean);
      if (blocks.length > 0) return blocks;
    }
    return [article.summary || article.headline];
  }, [article, enrichedParagraphs]);

  const safeRelatedSymbols = useMemo(
    () => (article && Array.isArray(article.relatedSymbols) ? article.relatedSymbols : []),
    [article]
  );
  const safeCategory = article ? article.category || "macro" : "macro";
  const safeSummary = article ? article.summary || article.headline : "";
  const chartSymbol = article
    ? article.primarySymbol || toChartSymbol(safeRelatedSymbols[0] || "XAUUSD")
    : "XAUUSD";
  const primaryCurrency = article ? safeRelatedSymbols[0] || chartSymbol : "USD";

  const structuredSchemas = useMemo(() => {
    if (!article) return [];
    try {
      const publishedAt = toSafeIsoTimestamp(article.timestamp || "");
      const schemas: Record<string, unknown>[] = [
        newsArticleSchema({
          id: decodedId || article.id,
          headline: article.headline,
          summary: safeSummary,
          url: `https://www.ifxtrades.com/intelligence/${encodeURIComponent(
            article.seoSlug || decodedId || article.id
          )}`,
          imageUrl:
            article.imageUrl ||
            buildNewsOgFallback(article.headline, safeCategory, chartSymbol, article.source),
          publishedAt,
          category: safeCategory,
        }),
        breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Markets", path: "/intelligence" },
          {
            name: article.headline.slice(0, 60),
            path: `/intelligence/${article.seoSlug || decodedId || article.id}`,
          },
        ]),
      ];
      if (Array.isArray(article.faqs) && article.faqs.length > 0) {
        const validFaqs = article.faqs.filter(
          (f) => f && typeof f.question === "string" && typeof f.answer === "string"
        );
        if (validFaqs.length > 0) {
          schemas.push(faqSchema(validFaqs));
        }
      }
      return schemas;
    } catch {
      return [];
    }
  }, [article, chartSymbol, decodedId, safeCategory, safeSummary]);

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
      <div className="min-h-screen overflow-x-clip bg-[#05070B] pt-8 pb-20 text-[#F8FAFC] [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-900">
        <PageMeta
          title="Loading Market Briefing | IFXTrades"
          description="Loading market briefing from the IFXTrades research desk."
          path={`/intelligence/${decodedId || id.replace(/\/+$/, "")}`}
        />
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8" aria-busy="true" aria-label="Loading market briefing">
          <div className="max-w-3xl space-y-5">
            <div className="skeleton h-5 w-40 rounded" />
            <div className="skeleton h-10 w-full rounded" />
            <div className="skeleton aspect-[16/9] w-full rounded-2xl" />
            <div className="skeleton h-24 w-full rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!article) {
    return (
      <div className="min-h-screen overflow-x-clip bg-[#05070B] pt-10 pb-20 text-[#F8FAFC] [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-900">
        <PageMeta
          title="Briefing Not Found | IFXTrades"
          description="This market briefing could not be found. Browse live IFXTrades Market Desk coverage."
          path={`/intelligence/${decodedId || id.replace(/\/+$/, "")}`}
          robots="noindex,follow"
        />
        <div className="mx-auto max-w-4xl px-4">
          <div className="mx-auto max-w-2xl rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 text-center sm:p-8 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
            <h1 className="text-2xl font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
              Briefing Moved Off Live Tape
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
              This flash headline has rotated off the short-term wire. Open the latest Market Desk briefings below or view the full Macro Intelligence terminal.
            </p>
            <Link
              to="/intelligence"
              className="mt-5 inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2 text-xs font-bold text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
            >
              <ArrowLeft className="h-4 w-4 text-[#05070B]" aria-hidden="true" /> Back to Markets
            </Link>
          </div>

          {relatedStories.length > 0 && (
            <section className="mt-8 space-y-4">
              <h2 className="font-mono text-sm font-bold uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                Latest Live Desk Briefings
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {relatedStories.map((story) => (
                  <Link
                    key={story.id}
                    to={`/intelligence/${encodeURIComponent(story.seoSlug || story.id)}`}
                    state={{ article: story }}
                    className="group overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B101B] transition-colors hover:border-[#D4AF37]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:hover:border-[#9A6F0C]"
                  >
                    <ResponsivePicture
                      src={story.imageUrl}
                      fallbackSrc={buildNewsOgFallback(story.headline, story.category)}
                      srcSet={buildNewsImageSrcSet(story.imageUrl)}
                      sizes="(max-width: 640px) 100vw, 420px"
                      alt={story.headline}
                      width={640}
                      height={360}
                      aspectClassName="aspect-[16/9]"
                      loading="eager"
                      className="bg-[#05070B] [[data-theme=pearl]_&]:bg-slate-100"
                      imgClassName="transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="space-y-2 p-4">
                      <div className="font-mono text-[10px] font-semibold uppercase text-[#38BDF8] [[data-theme=pearl]_&]:text-sky-700">
                        {(story.category || "macro").replace(/_/g, " ")} · {story.impact}
                      </div>
                      <h3 className="text-sm font-bold leading-snug text-[#F8FAFC] transition-colors group-hover:text-[#D4AF37] [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:group-hover:text-[#7C5806]">
                        {story.headline}
                      </h3>
                      <p className="line-clamp-2 text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
                        {story.summary}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    );
  }

  const resolvedHeroSrc =
    proxyNewsImage(article.imageUrl, safeCategory, article.headline) ||
    buildNewsOgFallback(article.headline, safeCategory, chartSymbol, article.source);

  return (
    <>
      <PageMeta
        title={`${article.headline} | IFXTrades Market Desk`}
        description={safeSummary.slice(0, 155)}
        path={`/intelligence/${article.seoSlug || decodedId || article.id}`}
        image={resolvedHeroSrc}
        type="article"
        keywords={[safeCategory, ...safeRelatedSymbols, "IFXTrades Market Desk"]}
        structuredData={structuredSchemas}
      />

      <div className="min-h-screen overflow-x-clip bg-transparent pt-4 pb-20 text-[#F8FAFC] sm:pt-6 [[data-theme=pearl]_&]:text-slate-900">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Compact Breadcrumb */}
          <div className="mb-4">
            <Link
              to="/intelligence"
              className="inline-flex items-center gap-2 rounded-md px-1 py-1 font-mono text-xs font-semibold text-[#D4AF37] transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Markets
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Main Editorial Reader Column */}
            <main className="min-w-0 lg:col-span-8">
              <motion.article
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className="max-w-3xl space-y-5"
              >
                {/* Clean Inline Editorial Metadata */}
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                  <span className="font-bold uppercase text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                    {safeCategory.replace(/_/g, " ")}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      article.impact === "HIGH"
                        ? "font-semibold text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                        : "text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700"
                    }
                  >
                    {article.impact || "MEDIUM"} Impact
                  </span>
                  {article.bias && article.bias !== "NEUTRAL" && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          article.bias === "BULLISH"
                            ? "font-semibold text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                            : "font-semibold text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                        }
                      >
                        {article.bias} Bias
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{formatPublishedDate(article.timestamp)}</span>
                </div>

                {/* Headline */}
                <h1 className="text-balance text-3xl font-bold leading-tight tracking-tight text-[#F8FAFC] sm:text-4xl [[data-theme=pearl]_&]:text-slate-900">
                  {article.headline}
                </h1>

                {/* Action Strip */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-y border-white/[0.08] py-3 [[data-theme=pearl]_&]:border-slate-200">
                  <div className="flex flex-wrap items-center gap-2">
                    <SafeWidgetBoundary fallback={null}>
                      <ExplainWithAiButton
                        title={article.headline}
                        headline={article.headline}
                        summary={safeSummary}
                        category={safeCategory}
                        currency={primaryCurrency}
                        impact={article.impact || "MEDIUM"}
                        publishedAt={article.timestamp}
                        sourceName="IFXTrades Market Desk"
                        label="Desk Scenario Brief"
                        size="sm"
                      />
                    </SafeWidgetBoundary>
                    <button
                      type="button"
                      onClick={() => void handleCopyLink()}
                      className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-lg border border-white/[0.12] bg-[#0B101B] px-3 py-1 text-xs font-semibold text-[#CBD5E1] transition-colors hover:border-[#D4AF37]/60 hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:border-[#9A6F0C] [[data-theme=pearl]_&]:hover:text-slate-900"
                    >
                      {copied ? (
                        <Check className="h-3.5 w-3.5 text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700" aria-hidden="true" />
                      ) : (
                        <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{copied ? "Link Copied" : "Share Briefing"}</span>
                    </button>
                  </div>

                  {safeRelatedSymbols.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      {safeRelatedSymbols.map((sym) => (
                        <span
                          key={sym}
                          className="rounded border border-white/[0.08] bg-[#0B101B] px-2 py-1 font-mono text-[11px] font-semibold text-[#CBD5E1] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-700"
                        >
                          {sym}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Editorial Hero Cover */}
                <figure>
                  <ResponsivePicture
                    src={resolvedHeroSrc}
                    fallbackSrc={buildNewsOgFallback(
                      article.headline,
                      safeCategory,
                      chartSymbol,
                      article.source
                    )}
                    srcSet={buildNewsImageSrcSet(resolvedHeroSrc)}
                    sizes="(max-width: 1024px) 100vw, 820px"
                    alt={article.headline}
                    width={1280}
                    height={720}
                    aspectClassName="aspect-[16/9]"
                    loading="eager"
                    fetchPriority="high"
                    className="rounded-2xl border border-white/[0.08] bg-[#0B101B] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-100"
                  />
                </figure>

                {/* Structured Market Desk Briefing + Integrated Sponsor Banner */}
                <div className="space-y-5 rounded-2xl border border-[#D4AF37]/25 bg-[#0B101B] p-5 sm:p-8 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3 [[data-theme=pearl]_&]:border-slate-200">
                    <span className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.16em] text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      {article.wordCount && article.wordCount >= 900 ? "Full Research Briefing" : "Market Briefing"}
                    </span>
                    <div className="flex items-center gap-3 font-mono text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                      {article.wordCount && article.wordCount >= 900 && (
                        <span className="rounded bg-[#10B981]/10 px-2 py-0.5 text-[#10B981] tabular-nums [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800">
                          {article.wordCount.toLocaleString()} words · {Math.max(4, Math.ceil(article.wordCount / 220))} min read
                        </span>
                      )}
                      <span>Focus: {primaryCurrency}</span>
                    </div>
                  </div>

                  <SafeWidgetBoundary
                    fallback={
                      <div className="space-y-4">
                        {readableParagraphs.map((paragraph, index) => (
                          <p
                            key={`${article.id}-fb-p-${index}`}
                            className="text-sm leading-[1.78] text-[#CBD5E1] sm:text-base [[data-theme=pearl]_&]:text-slate-700"
                          >
                            {paragraph}
                          </p>
                        ))}
                      </div>
                    }
                  >
                    <StructuredDeskBody
                      body={article.fullBody || readableParagraphs.join("\n\n")}
                      paragraphs={readableParagraphs}
                      articleId={article.id}
                    />
                  </SafeWidgetBoundary>

                  {/* FAQ Schema Accordion */}
                  {Array.isArray(article.faqs) && article.faqs.length > 0 && (
                    <section aria-label="Frequently Asked Questions" className="space-y-3 border-t border-white/[0.08] pt-5 [[data-theme=pearl]_&]:border-slate-200">
                      <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                        <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" /> Frequently Asked Questions ({article.faqs.length})
                      </div>
                      <div className="space-y-2">
                        {article.faqs.map((faq, fIdx) => (
                          <details
                            key={`${article.id}-faq-${fIdx}`}
                            className="group rounded-xl border border-white/[0.08] bg-[#06080D] p-4 open:border-[#D4AF37]/30 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:open:border-amber-300"
                          >
                            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg text-sm font-semibold text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-slate-900">
                              <span>{faq.question}</span>
                              <ChevronDown
                                className="h-4 w-4 shrink-0 text-[#D4AF37] transition-transform group-open:rotate-180 [[data-theme=pearl]_&]:text-[#7C5806]"
                                aria-hidden="true"
                              />
                            </summary>
                            <p className="mt-3 text-xs leading-relaxed text-[#CBD5E1] sm:text-sm [[data-theme=pearl]_&]:text-slate-700">
                              {faq.answer}
                            </p>
                          </details>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Trading Notes & Risk Checklist */}
                  <div className="space-y-2 rounded-xl border border-white/[0.08] bg-[#06080D] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                    <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#38BDF8] [[data-theme=pearl]_&]:text-sky-700">
                      Trading Notes &amp; Risk Checklist
                    </div>
                    <ul className="list-disc space-y-2 pl-4 text-xs text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
                      {/BTC|ETH|SOL|XRP|BNB|CRYPTO|BITCOIN|ETHEREUM|SOLANA/i.test(`${safeCategory} ${article.headline} ${chartSymbol}`) ? (
                        <>
                          <li>Check perpetual funding rates and {primaryCurrency} liquidation clusters before opening leveraged positions.</li>
                          <li>Keep enough isolated margin buffer and account for trading fees around funding resets.</li>
                        </>
                      ) : (
                        <>
                          <li>Watch {primaryCurrency} liquidity around the London and New York session overlap for follow-through.</li>
                          <li>Size positions from your ATR stop distance and cap risk per trade ahead of scheduled data releases.</li>
                        </>
                      )}
                    </ul>
                  </div>

                  {/* Overlapping / Embedded Editorial Partner Banner */}
                  <SafeWidgetBoundary fallback={null}>
                    <BrokerSponsorSlot placement="news_article_inline" className="!my-2" />
                  </SafeWidgetBoundary>

                  {/* Inline Morning Brief & Catalyst Alert Capture */}
                  <InlineArticleSubscribe primarySymbol={chartSymbol} />
                </div>

                {/* Viral Share & Desk Attribution Bar */}
                <ViralShareBar
                  badgeLabel="Share Briefing"
                  title={article.headline}
                  summary={safeSummary}
                  path={`/intelligence/${article.seoSlug || decodedId || article.id}`}
                />

                {/* Editorial Desk Context & Compliance */}
                <footer className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                      Published by IFXTrades Research Desk
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 border-t border-white/[0.08] pt-3 [[data-theme=pearl]_&]:border-slate-200">
                    {/BTC|ETH|SOL|XRP|BNB|CRYPTO|BITCOIN|ETHEREUM|SOLANA/i.test(`${safeCategory} ${article.headline} ${chartSymbol}`) ? (
                      <Link
                        to="/calculators/crypto"
                        className="rounded-lg border border-white/[0.12] bg-[#06080D] px-3 py-2 font-mono text-[11px] font-semibold text-[#38BDF8] transition-colors hover:border-[#38BDF8]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-sky-700"
                      >
                        Calculate {chartSymbol} Perps &amp; Liquidation
                      </Link>
                    ) : (
                      <Link
                        to={`/calculators/lot/${chartSymbol.toLowerCase()}`}
                        className="rounded-lg border border-white/[0.12] bg-[#06080D] px-3 py-2 font-mono text-[11px] font-semibold text-[#38BDF8] transition-colors hover:border-[#38BDF8]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-sky-700"
                      >
                        Calculate {chartSymbol} Lot Size
                      </Link>
                    )}
                    <Link
                      to={`/calendar/${primaryCurrency.slice(0, 3).toLowerCase()}`}
                      className="rounded-lg border border-white/[0.12] bg-[#06080D] px-3 py-2 font-mono text-[11px] font-semibold text-[#F8FAFC] transition-colors hover:border-[#D4AF37]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900"
                    >
                      {primaryCurrency.slice(0, 3)} Macro Calendar
                    </Link>
                    <Link
                      to="/journal"
                      className="rounded-lg border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-3 py-2 font-mono text-[11px] font-semibold text-[#D4AF37] transition-colors hover:bg-[#D4AF37]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]"
                    >
                      Log Trade in Tradebook ($10/mo)
                    </Link>
                  </div>
                  <p className="border-t border-white/[0.08] pt-3 text-[11px] leading-relaxed text-[#9CA3AF] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:text-slate-600">
                    IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.
                  </p>
                </footer>

                {/* Reader Commentary */}
                <SafeWidgetBoundary fallback={null}>
                  <BlogComments postSlug={`news-${decodedId || article.id}`} />
                </SafeWidgetBoundary>
              </motion.article>
            </main>

            {/* Right Rail */}
            <aside className="space-y-6 lg:col-span-4">
              <div className="sticky top-24 space-y-6">
                <SafeWidgetBoundary fallback={null}>
                  <BrokerSponsorSlot placement="news_sidebar_rail" />
                </SafeWidgetBoundary>

                {/* Related Desk Briefings */}
                {relatedStories.length > 0 && (
                  <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                    <h3 className="mb-4 border-b border-white/[0.08] pb-3 text-sm font-bold uppercase tracking-wider text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:text-slate-900">
                      Recent Market Briefings
                    </h3>
                    <div className="divide-y divide-white/[0.08] [[data-theme=pearl]_&]:divide-slate-200">
                      {relatedStories.map((story) => (
                        <Link
                          key={story.id}
                          to={`/intelligence/${encodeURIComponent(story.seoSlug || story.id)}`}
                          state={{ article: story }}
                          className="group block rounded-lg py-3 first:pt-0 last:pb-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
                        >
                          <div className="mb-1 flex items-center justify-between gap-2 font-mono text-[10px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                            <span className="uppercase text-[#38BDF8] [[data-theme=pearl]_&]:text-sky-700">
                              {(story.category || "macro").replace(/_/g, " ")}
                            </span>
                            <span className="tabular-nums">{formatRelatedDate(story.timestamp)}</span>
                          </div>
                          <p className="text-xs font-semibold leading-snug text-[#F8FAFC] transition-colors group-hover:text-[#D4AF37] [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:group-hover:text-[#7C5806]">
                            {story.headline}
                          </p>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {/* Strategy Risk Auditor Callout */}
                <div className="rounded-2xl border border-[#38BDF8]/30 bg-[#0B101B] p-5 [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-white">
                  <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#38BDF8] [[data-theme=pearl]_&]:text-sky-700">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Strategy Risk Check
                  </div>
                  <h3 className="mt-3 text-base font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                    Check Your Strategy Before Major Releases
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
                    Scan MQL5 or Pine Script code for 4.5% drawdown limits and high-impact news pause filters.
                  </p>
                  <Link
                    to="/auditor"
                    className="mt-4 inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-[#38BDF8] px-4 py-2 text-xs font-bold text-[#05070B] transition-colors hover:bg-[#7DD3FC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
                  >
                    <Zap className="h-3.5 w-3.5" aria-hidden="true" /> Check Strategy Risk <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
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
        setFeedback(`Subscribed for ${primarySymbol} and daily market briefings.`);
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
    <div className="rounded-xl border border-[#D4AF37]/30 bg-[#06080D] p-4 sm:p-5 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50/40">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
            Free Daily Morning Brief &amp; Catalyst Alerts
          </div>
          <p className="mt-1 text-xs text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
            Get {primarySymbol}, Gold, and central bank levels in your inbox before London and New York open.
          </p>
        </div>
        {status === "done" ? (
          <div
            role="status"
            className="inline-flex items-center gap-2 rounded-lg border border-[#10B981]/35 bg-[#10B981]/15 px-3 py-2 text-xs font-semibold text-[#10B981] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" /> {feedback}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <label htmlFor="article-inline-email" className="sr-only">
              Email address for daily briefings
            </label>
            <input
              id="article-inline-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="trader@desk.com"
              className="h-10 rounded-lg border border-white/[0.14] bg-[#0B101B] px-3 text-xs text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none sm:w-52 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
            />
            <button
              type="submit"
              disabled={status === "submitting"}
              className="h-10 shrink-0 cursor-pointer rounded-lg bg-[#D4AF37] px-4 text-xs font-bold text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] disabled:opacity-60"
            >
              {status === "submitting" ? "Joining..." : "Subscribe Free"}
            </button>
          </form>
        )}
      </div>
      {status === "error" && feedback && (
        <p role="alert" className="mt-2 text-[11px] text-rose-400 [[data-theme=pearl]_&]:text-rose-700">
          {feedback}
        </p>
      )}
    </div>
  );
}
