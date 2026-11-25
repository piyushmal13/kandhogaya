import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Clock,
  Search,
  ShieldCheck,
  Zap,
} from "lucide-react";

import { getBlogPosts } from "../services/apiHandlers";
import { PageMeta } from "../components/site/PageMeta";
import { BlogCardSkeleton } from "../components/ui/Skeleton";
import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";
import { breadcrumbSchema } from "../utils/structuredData";
import { Blog as BlogPost } from "../types";
import { resolveBlogImage, stripHtml } from "../utils/blogUtils";

const DEFAULT_FALLBACK_IMAGE = "/generated/blogs/fomc-liquidity-gold-execution-mechanics.webp";

type EditorialHubFilter =
  | "All"
  | "Macro & Central Banks"
  | "Quant & Risk"
  | "Forex & Gold"
  | "Playbooks & Knowledge Base";

const HUB_CATEGORIES: readonly EditorialHubFilter[] = [
  "All",
  "Macro & Central Banks",
  "Quant & Risk",
  "Forex & Gold",
  "Playbooks & Knowledge Base",
];

function matchesEditorialFilter(post: BlogPost, filter: EditorialHubFilter): boolean {
  if (filter === "All") return true;
  const cat = (post.category || "").toLowerCase();
  const title = (post.title || "").toLowerCase();
  const tags = Array.isArray(post.metadata?.tags)
    ? post.metadata.tags.map((tag) => String(tag).toLowerCase())
    : [];
  const haystack = [cat, title, ...tags].join(" ");

  if (filter === "Macro & Central Banks") {
    return /macro|central|fomc|fed|ecb|boe|rates|econom|monetary|policy|strategy/.test(haystack);
  }
  if (filter === "Quant & Risk") {
    return /quant|risk|algo|mql5|mt5|drawdown|prop|slippage|backtest|fintech|audit/.test(haystack);
  }
  if (filter === "Forex & Gold") {
    return /forex|fx|gold|xau|eurusd|ecn|broker|spread|liquidity|currency|order flow/.test(haystack);
  }
  if (filter === "Playbooks & Knowledge Base") {
    return /playbook|knowledge|guide|discipline|psych|gym|checklist|tutorial|setup/.test(haystack);
  }
  return true;
}

function getReadingTimeLabel(post: BlogPost): string {
  const meta = post.metadata as Record<string, unknown> | undefined;
  const raw = meta && typeof meta.reading_time === "string" ? meta.reading_time : "";
  if (raw) return raw;
  return post.category === "Trader Gym" ? "8 min read" : "5 min read";
}

function getAuthorDisplay(post: BlogPost): string {
  return (
    post.metadata?.author_name ||
    post.author?.full_name ||
    post.author_name ||
    "IFXTrades Market Desk"
  );
}

export const Blog: React.FC = () => {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState<number>(0);
  const [activeSearchQuery, setActiveSearchQuery] = useState<string>("");
  const [page, setPage] = useState<number>(0);
  const [hasMore, setHasMore] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<EditorialHubFilter>("All");

  const observer = useRef<IntersectionObserver | null>(null);
  const PAGE_SIZE = 9;

  const lastPostElementRef = useCallback(
    (node: HTMLElement | null) => {
      if (loading) return;
      if (observer.current) observer.current.disconnect();
      observer.current = new IntersectionObserver((entries) => {
        if (entries[0]?.isIntersecting && hasMore) {
          setPage((prevPage) => prevPage + 1);
        }
      });
      if (node) observer.current.observe(node);
    },
    [loading, hasMore]
  );

  // Hydrate search query state from URL parameters
  useEffect(() => {
    const urlParams = new URLSearchParams(globalThis.location.search);
    const query = urlParams.get("q") || urlParams.get("search");
    if (query) {
      setSearchQuery(query);
      setActiveSearchQuery(query);
    }
  }, []);

  useEffect(() => () => observer.current?.disconnect(), []);

  useEffect(() => {
    let cancelled = false;
    const fetchPosts = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const data = await getBlogPosts(page, PAGE_SIZE, activeSearchQuery);
        if (cancelled) return;
        if (Array.isArray(data)) {
          if (page === 0) setPosts(data);
          else setPosts((prev) => [...prev, ...data]);
          setHasMore(data.length === PAGE_SIZE);
        } else {
          setLoadError("The research feed returned an unexpected response. Please retry.");
        }
      } catch {
        if (!cancelled) {
          setLoadError("The research feed is temporarily unavailable. Please try again.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void fetchPosts();
    return () => {
      cancelled = true;
    };
  }, [page, activeSearchQuery, retryKey]);

  const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPage(0);
    setActiveSearchQuery(searchQuery.trim());
  };

  const filteredPosts = useMemo(
    () => posts.filter((post) => matchesEditorialFilter(post, selectedCategory)),
    [posts, selectedCategory]
  );

  const featuredPost = filteredPosts[0] || null;
  const archivePosts = filteredPosts.length > 1 ? filteredPosts.slice(1) : [];

  return (
    <div className="min-h-screen bg-[#06080D] pt-24 pb-24 text-[#F8FAFC]">
      <PageMeta
        title="Research & Editorial Hub | IFXTrades"
        description="Institutional macro briefings, quantitative risk engineering studies, raw ECN liquidity benchmarks, and systematic execution playbooks from the IFXTrades Market Desk."
        path="/blog"
        keywords={[
          "institutional forex research",
          "macro central bank analysis",
          "gold XAUUSD market structure",
          "MQL5 execution playbooks",
          "quantitative risk research",
        ]}
        structuredData={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Research & Editorial Hub", path: "/blog" },
        ])}
      />

      {/* Editorial Hub Masthead */}
      <section className="border-b border-white/10 bg-[radial-gradient(ellipse_at_top,rgba(212,175,55,0.07),transparent_65%)] pt-6 pb-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-end gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-3.5 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-[#D4AF37]">
                <BookOpen className="h-3.5 w-3.5" /> IFXTrades Research &amp; Editorial Hub · Est. 2018
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-[#F8FAFC] sm:text-5xl">
                Institutional Market Research &amp;{" "}
                <span className="text-[#D4AF37]">Quantitative Playbooks</span>
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-[#CBD5E1] sm:text-base">
                Empirical macro studies, central bank liquidity notes, drawdown mathematics, and execution infrastructure benchmarks curated by the IFXTrades Market Desk.
              </p>
            </div>

            <div className="lg:col-span-5">
              <form onSubmit={handleSearch} className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search research topics, XAUUSD, FOMC, MQL5..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0D121D] py-3 pr-24 pl-11 text-sm text-[#F8FAFC] placeholder-slate-400 outline-none transition focus:border-[#D4AF37]"
                />
                <button
                  type="submit"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg bg-[#D4AF37] px-3.5 py-1.5 text-xs font-bold text-[#06080D] transition hover:bg-[#e6c86e]"
                >
                  Search
                </button>
              </form>
            </div>
          </div>

          {/* Hub Category Filter Bar */}
          <div className="mt-8 flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {HUB_CATEGORIES.map((category) => {
              const isActive = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(category);
                    setPage(0);
                  }}
                  className={`shrink-0 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                    isActive
                      ? "bg-[#D4AF37] font-bold text-[#06080D] shadow-sm shadow-[#D4AF37]/20"
                      : "border border-white/10 bg-[#0D121D] text-[#CBD5E1] hover:border-[#D4AF37]/30 hover:text-[#F8FAFC]"
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Content + Sidebar */}
      <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
        {loadError && (
          <div
            role="alert"
            className="mb-8 flex flex-col justify-between gap-4 rounded-2xl border border-[#D4AF37]/25 bg-[#0D121D] px-5 py-4 sm:flex-row sm:items-center"
          >
            <div>
              <p className="text-sm font-semibold text-[#F8FAFC]">Research feed unavailable</p>
              <p className="mt-1 text-xs text-[#CBD5E1]">{loadError}</p>
            </div>
            <button
              type="button"
              onClick={() => setRetryKey((value) => value + 1)}
              className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/40 px-4 py-2 text-xs font-bold text-[#D4AF37] transition hover:bg-[#D4AF37]/10"
            >
              Retry Feed
            </button>
          </div>
        )}

        {loading && posts.length === 0 ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {["skel-1", "skel-2", "skel-3", "skel-4", "skel-5", "skel-6"].map((key) => (
              <BlogCardSkeleton key={key} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Primary Editorial Column */}
            <div className="space-y-8 lg:col-span-8">
              {/* Featured Lead Research Story */}
              {featuredPost && (
                <motion.article
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className="group overflow-hidden rounded-2xl border border-[#D4AF37]/25 bg-[#0D121D] shadow-xl transition hover:border-[#D4AF37]/50"
                >
                  <Link to={`/blog/${featuredPost.slug}`} className="block">
                    <div className="relative aspect-video w-full overflow-hidden bg-[#06080D]">
                      <img
                        src={resolveBlogImage(featuredPost, "full")}
                        alt={featuredPost.title}
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.02]"
                        referrerPolicy="no-referrer"
                        onError={(event) => {
                          const image = event.currentTarget;
                          image.onerror = null;
                          image.src = DEFAULT_FALLBACK_IMAGE;
                        }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0D121D] via-[#0D121D]/25 to-transparent" />
                      <div className="absolute top-4 left-4 flex items-center gap-2">
                        <span className="rounded-md bg-[#D4AF37] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#06080D]">
                          Featured Study
                        </span>
                        <span className="rounded-md border border-white/15 bg-[#06080D]/80 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#38BDF8] backdrop-blur-sm">
                          {featuredPost.category || "Research"}
                        </span>
                      </div>
                    </div>

                    <div className="p-6 sm:p-8">
                      <div className="mb-3 flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-[#D4AF37]" />
                          {new Date(featuredPost.created_at).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1.5 text-[#38BDF8]">
                          <Clock className="h-3.5 w-3.5" />
                          {getReadingTimeLabel(featuredPost)}
                        </span>
                      </div>

                      <h2 className="text-2xl font-bold leading-snug text-[#F8FAFC] transition group-hover:text-[#D4AF37] sm:text-3xl">
                        {featuredPost.title}
                      </h2>

                      <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1] sm:text-base">
                        {featuredPost.metadata?.bold_headline ||
                          featuredPost.bold_headline ||
                          stripHtml(featuredPost.content)}
                      </p>

                      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                        <span className="text-[10px] text-slate-500">
                          {getAuthorDisplay(featuredPost)}
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D4AF37]">
                          Read Research Brief <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </div>
                    </div>
                  </Link>
                </motion.article>
              )}

              {/* Inline Broker Sponsor Unit */}
              <BrokerSponsorSlot placement="blog_inline_sponsor" />

              {/* Editorial Grid */}
              {archivePosts.length > 0 && (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  {archivePosts.map((post, index) => (
                    <motion.article
                      key={post.id}
                      ref={index === archivePosts.length - 1 ? lastPostElementRef : null}
                      initial={{ opacity: 0, y: 12 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.15 }}
                      transition={{ duration: 0.25 }}
                      className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0D121D] transition hover:border-[#D4AF37]/40"
                    >
                      <Link to={`/blog/${post.slug}`} className="flex h-full flex-col">
                        <div className="relative aspect-video w-full overflow-hidden bg-[#06080D]">
                          <img
                            src={resolveBlogImage(post, "thumb")}
                            alt={post.title}
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                            referrerPolicy="no-referrer"
                            onError={(event) => {
                              const image = event.currentTarget;
                              image.onerror = null;
                              image.src = DEFAULT_FALLBACK_IMAGE;
                            }}
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#0D121D]/80 via-transparent to-transparent" />
                          <span className="absolute top-3 left-3 rounded-md border border-white/15 bg-[#06080D]/80 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#38BDF8] backdrop-blur-sm">
                            {post.category || "Research"}
                          </span>
                        </div>

                        <div className="flex flex-1 flex-col p-5 sm:p-6">
                          <div className="mb-2.5 flex items-center justify-between gap-2 font-mono text-[11px] text-slate-400">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3 w-3 text-[#D4AF37]" />
                              {new Date(post.created_at).toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[#CBD5E1]">
                              <Clock className="h-3 w-3 text-[#38BDF8]" />
                              {getReadingTimeLabel(post)}
                            </span>
                          </div>

                          <h3 className="text-lg font-bold leading-snug text-[#F8FAFC] transition group-hover:text-[#D4AF37]">
                            {post.title}
                          </h3>

                          <p className="mt-2.5 line-clamp-3 flex-1 text-sm leading-relaxed text-[#CBD5E1]">
                            {post.metadata?.bold_headline ||
                              post.bold_headline ||
                              stripHtml(post.content)}
                          </p>

                          <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3.5">
                            <span className="text-[10px] text-slate-500">
                              {getAuthorDisplay(post)}
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#D4AF37]">
                              Read <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                            </span>
                          </div>
                        </div>
                      </Link>
                    </motion.article>
                  ))}
                </div>
              )}

              {loading && posts.length > 0 && (
                <div className="flex justify-center pt-4">
                  <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#D4AF37] border-t-transparent" />
                </div>
              )}

              {!loading && filteredPosts.length === 0 && !loadError && (
                <div className="rounded-2xl border border-white/10 bg-[#0D121D] px-6 py-16 text-center">
                  <p className="text-sm font-medium text-[#CBD5E1]">
                    No research articles match the selected filter or search term.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory("All");
                      setSearchQuery("");
                      setActiveSearchQuery("");
                      setPage(0);
                    }}
                    className="mt-4 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 py-2 text-xs font-bold text-[#D4AF37] transition hover:bg-[#D4AF37] hover:text-[#06080D]"
                  >
                    Reset Research Filters
                  </button>
                </div>
              )}
            </div>

            {/* Right Sidebar Rail */}
            <aside className="space-y-6 lg:col-span-4">
              <div className="sticky top-24 space-y-6">
                <BrokerSponsorSlot placement="blog_sidebar_sponsor" />

                <div className="rounded-2xl border border-[#38BDF8]/25 bg-gradient-to-br from-[#0D121D] to-[#081322] p-5">
                  <span className="inline-flex items-center rounded border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#38BDF8]">
                    Quantitative Utility
                  </span>
                  <h3 className="mt-3 text-base font-bold text-[#F8FAFC]">
                    Free Strategy Risk Auditor
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">
                    Validate MQL5 Expert Advisors or Pine Script rules against prop-firm daily drawdown limits (&lt;4.5%) and macro release windows.
                  </p>
                  <Link
                    to="/auditor"
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#38BDF8] px-4 py-2.5 text-xs font-bold text-[#06080D] transition hover:bg-[#F8FAFC]"
                  >
                    <Zap className="h-3.5 w-3.5" /> Audit Strategy Free
                  </Link>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#0D121D] p-5">
                  <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[#10B981]">
                    <ShieldCheck className="h-4 w-4" /> Editorial Standards
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">
                    IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link
                      to="/intelligence"
                      className="rounded-lg border border-white/10 bg-[#06080D] px-3 py-1.5 text-xs font-semibold text-[#CBD5E1] transition hover:border-[#D4AF37]/40 hover:text-[#F8FAFC]"
                    >
                      Market Wire
                    </Link>
                    <Link
                      to="/webinars"
                      className="rounded-lg border border-white/10 bg-[#06080D] px-3 py-1.5 text-xs font-semibold text-[#CBD5E1] transition hover:border-[#D4AF37]/40 hover:text-[#F8FAFC]"
                    >
                      Live Webinars
                    </Link>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}
      </section>
    </div>
  );
};

export default Blog;
