import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import { motion, useScroll } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Share2,
  ShieldCheck,
  User,
} from "lucide-react";

import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";
import { PageMeta } from "../components/site/PageMeta";
import { WebinarPromoInline } from "../components/webinars/WebinarPromoInline";
import { getBlogPostBySlug, getBlogPosts } from "../services/apiHandlers";
import { Blog } from "../types";
import { KeyInsightsCard } from "../components/blog/KeyInsightsCard";
import { BlogComments } from "../components/blog/BlogComments";
import { ViralShareBar } from "../components/ui/ViralShareBar";
import { resolveBlogImage } from "../utils/blogUtils";
import { articleSchema, breadcrumbSchema } from "../utils/structuredData";
import { pickHqCategoryPhoto } from "../utils/hqEditorialPhotos";

const DEFAULT_FALLBACK_IMAGE = pickHqCategoryPhoto("macro", "IFXTrades Institutional Brief", undefined, 1400, "webp");

// ── Sticky TOC extracted from markdown headings ─────────────────────────────
interface TocEntry {
  id: string;
  text: string;
  level: number;
}

function buildToc(body: string): TocEntry[] {
  const toc: TocEntry[] = [];
  const lines = body.split("\n");
  for (const line of lines) {
    const m = /^(#{2,3})\s+(.+)$/.exec(line.trim());
    if (m) {
      const level = m[1].length;
      const text = m[2].trim();
      const id = text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      toc.push({ id, text, level });
    }
  }
  return toc;
}

export const BlogDetail: React.FC = () => {
  const { pathname } = useLocation();
  const { slug: routeSlug } = useParams<{ slug?: string }>();
  const slug = decodeURIComponent(
    routeSlug || pathname.replace(/\/+$/, "").split("/").pop() || ""
  );
  const [post, setPost] = useState<Blog | null>(null);
  const [relatedPosts, setRelatedPosts] = useState<Blog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);
  const [activeId, setActiveId] = useState<string>("");
  const contentRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll();

  useEffect(() => {
    let active = true;
    const loadPost = async () => {
      if (!slug) {
        if (active) setLoading(false);
        return;
      }
      setLoading(true);
      try {
        let postData = await getBlogPostBySlug(slug);

        if (!postData) {
          const { websiteIntelligenceAdapter } = await import(
            "../../ifx-os/website/adapters/websiteAdapter"
          );
          const editorial = await websiteIntelligenceAdapter.getResearchArticleBySlug(slug);
          if (editorial) {
            postData = {
              id: editorial.editorial_id,
              title: editorial.headline,
              bold_headline: editorial.subheadline,
              slug: editorial.slug,
              category: "Macro Research",
              status: "published",
              content_type: "article",
              created_at: editorial.published_at,
              body: `## Executive Summary\n\n${editorial.summary}\n\n## Why It Matters\n\n${editorial.why_it_matters}\n\n## Key Facts\n\n${editorial.key_facts
                .map((f) => `- ${f.text}`)
                .join("\n")}\n\n## Analyst Takeaways\n\n${editorial.analyst_takeaways
                .map((t) => `- ${t}`)
                .join("\n")}\n\n## Scenarios & Conditional Biases\n\n${editorial.scenarios
                .map(
                  (s) =>
                    `### Condition: ${s.condition}\n- **Direction**: ${s.expected_direction}\n- **Rationale**: ${s.rationale}\n- **Confidence**: ${s.confidence}\n- **Invalidation Trigger**: ${s.invalidation_condition}`
                )
                .join("\n\n")}\n\n## Source Provenance & References\n\n${editorial.source_references
                .map((s) => `- [${s.source_name}: ${s.title}](${s.url})`)
                .join("\n")}\n\n---\n*Disclaimer: ${editorial.disclaimer}*`,
              content: editorial.summary,
              author_name: "IFXTrades Market Desk",
              author_bio: "Quantitative market research and execution infrastructure desk (Est. 2018).",
              metadata: {
                key_insights: editorial.analyst_takeaways,
                tags: ["macro", "monetary policy", "quantitative research"],
              },
            };
          }
        }
        if (active) setPost(postData);
        if (active) {
          void getBlogPosts(0, 12, "")
            .then((all) => {
              if (!active || !Array.isArray(all)) return;
              const siblings = all
                .filter((item) => item.slug && item.slug !== slug)
                .sort((a, b) => {
                  const aMatch = a.category === postData?.category ? 1 : 0;
                  const bMatch = b.category === postData?.category ? 1 : 0;
                  return bMatch - aMatch;
                })
                .slice(0, 4);
              setRelatedPosts(siblings);
            })
            .catch(() => {});
        }
      } catch {
        if (active) setPost(null);
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadPost();
    window.scrollTo(0, 0);
    return () => {
      active = false;
    };
  }, [slug]);

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  // ── Build TOC from markdown body ──────────────────────────────────────────
  const toc = useMemo<TocEntry[]>(() => {
    if (!post) return [];
    return buildToc(String(post.body || post.content || ""));
  }, [post]);

  // ── Intersection Observer: track active heading ───────────────────────────
  useEffect(() => {
    if (!contentRef.current || toc.length === 0) return;
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) setActiveId(visible[0].target.id);
      },
      { rootMargin: "-20% 0% -60% 0%", threshold: 0 }
    );
    const container = contentRef.current;
    const headings = container.querySelectorAll("h2[id], h3[id]");
    headings.forEach((h) => obs.observe(h));
    return () => obs.disconnect();
  }, [toc]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#06080D] pt-16 text-center text-[#F8FAFC]">
        <PageMeta
          title="Market Research | IFXTrades"
          description="Loading IFXTrades quantitative market research."
          path={pathname}
        />
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#D4AF37] border-t-transparent" />
        <p className="mt-6 font-mono text-xs text-[#9CA3AF]">
          Loading research study
        </p>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-screen bg-[#06080D] pt-16 text-center text-[#F8FAFC]">
        <PageMeta
          title="Research Not Found | IFXTrades"
          description="The requested IFXTrades research article could not be found."
          path={pathname}
          robots="noindex,follow"
        />
        <h1 className="mb-4 text-2xl font-semibold text-[#F8FAFC]">Research Study Not Found</h1>
        <Link
          to="/blog"
          className="fi-btn-gold inline-flex items-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-xs font-semibold text-[#06080D] transition-colors duration-150 hover:bg-[#e6c86e]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Return to research hub
        </Link>
      </div>
    );
  }

  const meta = post.metadata || {};
  const metaRecord = meta as Record<string, unknown>;
  const boldHeadline = meta.bold_headline || post.bold_headline;
  const authorName =
    meta.author_name || post.author?.full_name || post.author_name || "IFXTrades Market Desk";
  const authorAvatar = meta.author_profile_url || post.author?.avatar_url || post.author_profile_url;
  const authorBio =
    meta.author_bio ||
    post.author_bio ||
    "Quantitative market structure, macro liquidity, and risk engineering coverage from the IFXTrades Market Desk (Est. 2018).";
  const videoUrl = meta.video_url || post.video_url;
  const coverImage = resolveBlogImage(post);
  const keyInsights =
    Array.isArray(meta.key_insights) && meta.key_insights.length > 0
      ? meta.key_insights
      : [
          "Institutional liquidity mechanics around scheduled macro catalysts.",
          "Mathematical risk normalization and drawdown survival thresholds.",
          "Transparent execution spread and slippage benchmarking.",
        ];
  const readingTime =
    typeof metaRecord.reading_time === "string" && metaRecord.reading_time
      ? metaRecord.reading_time
      : post.category === "Trader Gym"
      ? "8 min read"
      : "5 min read";
  const subtitle =
    typeof metaRecord.subtitle === "string" && metaRecord.subtitle
      ? metaRecord.subtitle
      : `IFXTrades Market Desk | ${post.category || "Quantitative Research"}`;

  return (
    <div className="min-h-screen overflow-hidden bg-[#06080D] text-[#F8FAFC] selection:bg-[#D4AF37]/30 selection:text-white">
      <PageMeta
        title={`${post.title} | Research Hub`}
        description={boldHeadline || (post.content || "").slice(0, 160)}
        path={pathname}
        type="article"
        keywords={["market insight", post.category || "market analysis", "forex research"]}
        structuredData={[
          articleSchema(post),
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Research Hub", path: "/blog" },
            { name: post.title, path: pathname },
          ]),
        ]}
      />

      {/* Reading Progress Bar */}
      <motion.div
        className="fixed top-0 right-0 left-0 z-[100] h-1 origin-left bg-[#D4AF37] [[data-theme=pearl]_&]:bg-[#9A6F0C]"
        style={{ scaleX: scrollYProgress }}
      />

      {/* Hero Header */}
      <header className="relative border-b border-white/[0.08] bg-transparent pt-6 pb-12 sm:pt-8">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-6 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <Link
                to="/blog"
                className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#0D121D] px-3.5 py-2 text-xs font-medium text-[#CBD5E1] transition-colors duration-150 hover:border-[#D4AF37]/40 hover:text-[#F8FAFC]"
              >
                <ArrowLeft className="h-4 w-4 text-[#D4AF37]" strokeWidth={1.5} /> Back to research hub
              </Link>
              <span className="font-mono text-xs text-[#9CA3AF]">
                IFXTrades Market Desk · Est. 2018
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-md bg-[#D4AF37]/15 px-2.5 py-1 font-mono text-xs font-medium text-[#D4AF37]">
                {post.category || "Research study"}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#9CA3AF]">
                <Calendar className="h-4 w-4 text-[#D4AF37]" strokeWidth={1.5} />
                {(() => {
                  const rec = post as unknown as Record<string, unknown>;
                  const d = new Date(String(rec.created_at || rec.published_at || ""));
                  return Number.isNaN(d.getTime())
                    ? "Desk release"
                    : d.toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      });
                })()}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#38BDF8]">
                <Clock className="h-4 w-4" strokeWidth={1.5} /> {readingTime}
              </span>
            </div>

            <motion.h1
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="text-3xl font-semibold leading-tight tracking-tight text-[#F8FAFC] sm:text-5xl"
            >
              {post.title}
            </motion.h1>

            <p className="text-base font-medium text-[#38BDF8] sm:text-lg">{subtitle}</p>

            {boldHeadline && (
              <p className="max-w-3xl border-l-2 border-[#D4AF37] pl-5 text-base leading-relaxed text-[#CBD5E1] sm:text-lg">
                {boldHeadline}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
              <div className="flex items-center gap-3.5">
                {authorAvatar ? (
                  <img
                    src={authorAvatar}
                    alt={authorName}
                    className="h-11 w-11 rounded-xl border border-white/10 object-cover"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = DEFAULT_FALLBACK_IMAGE;
                    }}
                  />
                ) : (
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#D4AF37]/30 bg-[#0D121D] font-mono text-sm font-semibold text-[#D4AF37]">
                    {authorName.charAt(0)}
                  </div>
                )}
                <div>
                  <div className="text-sm font-semibold text-[#F8FAFC]">{authorName}</div>
                  <div className="text-xs text-[#9CA3AF]">IFXTrades Market Desk</div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleShare()}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-[#0D121D] px-4 py-2 text-xs font-medium text-[#CBD5E1] transition-colors duration-150 hover:border-[#D4AF37]/40 hover:text-[#F8FAFC]"
              >
                {copied ? <Check className="h-4 w-4 text-[#10B981]" strokeWidth={1.5} /> : <Share2 className="h-4 w-4" strokeWidth={1.5} />}
                {copied ? "Link copied" : "Share study"}
              </button>
            </div>
          </div>

          <aside className="hidden lg:col-span-4 lg:block">
            <KeyInsightsCard insights={keyInsights} />
          </aside>
        </div>
      </header>

      {/* Media Hero Block */}
      <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
        <figure className="group relative aspect-video overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0D121D] [[data-theme=pearl]_&]:shadow-[var(--shadow-card)]">
          {videoUrl ? (
            <iframe
              src={videoUrl.includes("youtube.com") ? videoUrl.replace("watch?v=", "embed/") : videoUrl}
              className="h-full w-full"
              title={`${post.title} video briefing`}
              allowFullScreen
            />
          ) : (
            <img
              src={coverImage}
              alt={post.title}
              className="h-full w-full object-cover"
              onError={(e) => {
                const target = e.currentTarget;
                target.onerror = null;
                target.src = DEFAULT_FALLBACK_IMAGE;
              }}
            />
          )}
          <figcaption className="absolute right-3 bottom-2.5 rounded-md bg-[#06080D]/80 px-2.5 py-1 text-xs text-[#9CA3AF] backdrop-blur-sm transition-colors duration-150 group-hover:text-[#D1D5DB]">
            IFXTrades Market Desk
          </figcaption>
        </figure>
      </div>

      {/* Main Content + Right Rail */}
      <div className="mx-auto max-w-7xl px-4 pt-12 pb-24 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          <main className="min-w-0 lg:col-span-8">
            <div className="max-w-3xl min-w-0 space-y-8" ref={contentRef}>
              <div className="prose ifx-prose max-w-none min-w-0 overflow-x-hidden space-y-4 leading-7 selection:bg-[#D4AF37]/30">
                {/<[a-z][\s\S]*>/i.test(String(post.body || post.content || "")) ? (
                  <div className="max-w-none whitespace-pre-line text-base leading-relaxed text-[#CBD5E1]">
                    {String(post.body || post.content || "")
                      .replace(/<[^>]+>/g, " ")
                      .replace(/\s+\n/g, "\n")}
                  </div>
                ) : (
                  <ReactMarkdown
                    remarkPlugins={[remarkMath]}
                    rehypePlugins={[rehypeKatex]}
                    components={{
                      h2: ({ children }) => {
                        const text = String(children ?? "");
                        const id = text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
                        return (
                          <h2 id={id} className="mt-8 mb-3 border-b border-white/10 pb-2 text-2xl font-bold text-[#F8FAFC] scroll-mt-28">
                            {children}
                          </h2>
                        );
                      },
                      h3: ({ children }) => {
                        const text = String(children ?? "");
                        const id = text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
                        return (
                          <h3 id={id} className="mt-6 mb-2 text-lg font-semibold text-[#D4AF37] scroll-mt-28">
                            {children}
                          </h3>
                        );
                      },
                      p: ({ children }) => (
                        <p className="text-base leading-7 text-[#CBD5E1]">{children}</p>
                      ),
                      ul: ({ children }) => (
                        <ul className="list-disc space-y-2 pl-5 text-base text-[#CBD5E1]">{children}</ul>
                      ),
                      ol: ({ children }) => (
                        <ol className="list-decimal space-y-2 pl-5 text-base text-[#CBD5E1]">{children}</ol>
                      ),
                      code: ({ children }) => (
                        <code className="rounded border border-white/10 bg-[#0D121D] px-1.5 py-0.5 font-mono text-xs text-[#38BDF8]">
                          {children}
                        </code>
                      ),
                      pre: ({ children }) => (
                        <pre className="overflow-x-auto rounded-xl border border-white/10 bg-[#0D121D] p-4 font-mono text-xs text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-900 [[data-theme=pearl]_&]:text-slate-100">
                          {children}
                        </pre>
                      ),
                      table: ({ children }) => (
                        <div className="my-5 overflow-x-auto rounded-xl border border-white/10 [[data-theme=pearl]_&]:border-slate-200">
                          <table className="w-full text-left font-mono text-xs tabular-nums">{children}</table>
                        </div>
                      ),
                      th: ({ children }) => (
                        <th className="bg-[#0D121D] px-4 py-2.5 font-medium text-[#D4AF37]">{children}</th>
                      ),
                      td: ({ children }) => (
                        <td className="border-t border-white/10 px-4 py-2.5 text-[#CBD5E1]">{children}</td>
                      ),
                    }}
                  >
                    {String(post.body || post.content || "")}
                  </ReactMarkdown>
                )}
              </div>

              {/* Viral Share & Desk Attribution Bar */}
              <ViralShareBar
                badgeLabel="Share Research Study"
                title={post.title}
                summary={boldHeadline || (post.content || "").slice(0, 160)}
                path={pathname}
              />

              {/* Inline Broker Sponsor */}
              <BrokerSponsorSlot placement="blog_inline_sponsor" />

              {/* Additional Gallery */}
              {Array.isArray(meta.additional_images) && meta.additional_images.length > 0 && (
                <div className="space-y-4 pt-4">
                  <h4 className="font-mono text-xs font-semibold text-[#F8FAFC]">
                    Supporting charts and exhibits
                  </h4>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {meta.additional_images.map((img, idx) => (
                      <div
                        key={`${img}-${idx}`}
                        className="aspect-video overflow-hidden rounded-xl border border-white/10 bg-[#0D121D]"
                      >
                        <img
                          src={img}
                          alt={`${post.title} chart ${idx + 1}`}
                          className="h-full w-full object-cover"
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = DEFAULT_FALLBACK_IMAGE;
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Author Desk Attribution & Compliance */}
              <div className="rounded-2xl border border-white/10 bg-[#0D121D] p-6 sm:p-8">
                <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-[#06080D]">
                    {authorAvatar ? (
                      <img
                        src={authorAvatar}
                        alt={authorName}
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = DEFAULT_FALLBACK_IMAGE;
                        }}
                      />
                    ) : (
                      <User className="h-5 w-5 text-[#D4AF37]" strokeWidth={1.5} />
                    )}
                  </div>
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-base font-semibold text-[#F8FAFC]">{authorName}</h3>
                      <span className="rounded-md border border-[#10B981]/30 bg-[#10B981]/10 px-2 py-0.5 font-mono text-xs font-medium text-[#10B981]">
                        IFXTrades Market Desk
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-[#CBD5E1]">{authorBio}</p>
                    <p className="flex items-start gap-1.5 pt-1 text-xs text-[#9CA3AF]">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" strokeWidth={1.5} />
                      <span>
                        IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.
                      </span>
                    </p>
                  </div>
                </div>
              </div>

              <BlogComments postSlug={post.slug} />

              {/* Related Quantitative Research & Calculators (Eliminates Zero-View / Orphan Studies) */}
              {relatedPosts.length > 0 && (
                <section className="rounded-2xl border border-white/10 bg-[#0D121D] p-6 sm:p-8 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-mono text-xs font-medium text-[#D4AF37]">
                        Related research
                      </div>
                      <h2 className="mt-1 text-lg font-semibold text-[#F8FAFC]">
                        Continue reading desk briefings
                      </h2>
                    </div>
                    <Link
                      to="/calculators/lot/xauusd"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-3 py-1.5 font-mono text-xs font-medium text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#06080D] transition-colors duration-150"
                    >
                      <span>Open risk calculators</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                    </Link>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {relatedPosts.map((rel) => (
                      <Link
                        key={rel.slug}
                        to={`/blog/${encodeURIComponent(rel.slug)}`}
                        className="group rounded-xl border border-white/10 bg-[#06080D] p-4 transition-colors duration-150 hover:border-[#D4AF37]/45"
                      >
                        <div className="font-mono text-xs text-[#38BDF8]">
                          {rel.category || "Quantitative Research"}
                        </div>
                        <div className="mt-1 line-clamp-2 text-sm font-semibold text-[#F8FAFC] group-hover:text-[#D4AF37] transition-colors duration-150">
                          {rel.title}
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </main>

          {/* Sticky Right Rail */}
          <aside className="space-y-8 lg:col-span-4">
            <div className="lg:hidden">
              <KeyInsightsCard insights={keyInsights} />
            </div>

            <div className="sticky top-24 space-y-6">
              {/* Sticky Table of Contents */}
              {toc.length > 0 && (
                <nav
                  aria-label="Table of Contents"
                  className="rounded-2xl border border-white/10 bg-[#0D121D] p-5"
                >
                  <div className="mb-3 flex items-center gap-2 font-mono text-xs font-medium text-[#D4AF37]">
                    <BookOpen className="h-4 w-4" strokeWidth={1.5} />
                    In this study
                  </div>
                  <ol className="space-y-1">
                    {toc.map((entry) => (
                      <li key={entry.id}>
                        <a
                          href={`#${entry.id}`}
                          onClick={(e) => {
                            e.preventDefault();
                            const el = document.getElementById(entry.id);
                            if (el) {
                              el.scrollIntoView({ behavior: "smooth", block: "start" });
                              setActiveId(entry.id);
                            }
                          }}
                          className={[
                            "block truncate rounded px-2 py-1 text-xs font-medium leading-snug transition-colors duration-150",
                            entry.level === 3 ? "pl-4 text-[11px]" : "",
                            activeId === entry.id
                              ? "bg-[#D4AF37]/15 text-[#D4AF37]"
                              : "text-[#CBD5E1] hover:bg-white/5 hover:text-[#F8FAFC]",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                        >
                          {entry.text}
                        </a>
                      </li>
                    ))}
                  </ol>
                </nav>
              )}

              <BrokerSponsorSlot placement="blog_sidebar_sponsor" />
            </div>
          </aside>
        </div>
      </div>

      {/* Footer Webinar Promo */}
      <div className="border-t border-white/10 bg-[#0D121D]/60 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <WebinarPromoInline />
        </div>
      </div>
    </div>
  );
};

export default BlogDetail;
