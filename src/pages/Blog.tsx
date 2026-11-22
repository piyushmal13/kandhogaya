import { useState, useEffect, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { Calendar, Clock, ArrowRight, Search, LayoutGrid, BarChart2, ShieldCheck, Flame } from "lucide-react";

import { getBlogPosts } from "../services/apiHandlers";
import { PageHero } from "../components/site/PageHero";
import { PageMeta } from "../components/site/PageMeta";
import { PageSection } from "../components/site/PageSection";
import { BlogCardSkeleton } from "../components/ui/Skeleton";
import { breadcrumbSchema } from "../utils/structuredData";
import { Blog as BlogPost } from "../types";
import { resolveBlogImage, stripHtml } from "../utils/blogUtils";

export const Blog = () => {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [activeSearchQuery, setActiveSearchQuery] = useState("");
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const observer = useRef<IntersectionObserver | null>(null);
  const PAGE_SIZE = 9;

  const [selectedIntel, setSelectedIntel] = useState<string>("ALL");

  const lastPostElementRef = useCallback((node: HTMLDivElement | null) => {
    if (loading) return;
    if (observer.current) observer.current.disconnect();
    observer.current = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && hasMore) {
        setPage(prevPage => prevPage + 1);
      }
    });
    if (node) observer.current.observe(node);
  }, [loading, hasMore]);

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
          else setPosts(prev => [...prev, ...data]);
          setHasMore(data.length === PAGE_SIZE);
        } else {
          setLoadError("The research feed returned an unexpected response. Please retry.");
        }
      } catch (error) {
        if (!cancelled) {
          setLoadError("The research feed is temporarily unavailable. Please try again.");
          if (import.meta.env.DEV) console.warn("Research feed request failed:", error);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void fetchPosts();
    return () => { cancelled = true; };
  }, [page, activeSearchQuery, retryKey]);

  const handleSearch = (e: React.SyntheticEvent) => {
    e.preventDefault();
    setPage(0);
    setActiveSearchQuery(searchQuery.trim());
  };

  // Dynamic Intel Filter Logic
  const filteredPosts = posts.filter((post) => {
    if (selectedIntel === "ALL") return true;
    const cat = (post.category || "").toLowerCase();
    const tags = Array.isArray(post.metadata?.tags) ? post.metadata.tags.map((t: string) => t.toLowerCase()) : [];
    
    if (selectedIntel === "MACRO") {
      return cat.includes("macro") || cat.includes("strategy") || cat.includes("hedge") || tags.includes("macroeconomics") || tags.includes("forex analysis");
    }
    if (selectedIntel === "QUANT") {
      return cat.includes("algo") || cat.includes("fintech") || cat.includes("infrastructure") || cat.includes("setup") || tags.includes("algorithms") || tags.includes("automation");
    }
    if (selectedIntel === "ORDER_FLOW") {
      return cat.includes("order") || cat.includes("forex") || tags.includes("order flow") || tags.includes("smart money") || tags.includes("forex");
    }
    if (selectedIntel === "BEHAVIORAL") {
      return cat.includes("psych") || cat.includes("gym") || cat.includes("anxiety") || tags.includes("discipline") || tags.includes("trader gym");
    }
    return true;
  });

  return (
    <div className="relative overflow-hidden pb-24 bg-[#010203]">
      <PageMeta
        title="Institutional Research & Alpha Intelligence"
        description="Deep-dive analysis on liquid currency pairs, gold market structure, and systemic macro developments from the IFX research desk. Strategically engineered for institutional decision makers."
        path="/research"
        keywords={["institutional forex research", "macro market analysis", "gold market structure", "macro research 2026", "quantitative trading insights"]}
        structuredData={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Market Insights", path: "/blog" },
        ])}
      />

      <PageHero
        eyebrow="Elite Intelligence"
        title={
          <>
            Strategic research for <span className="site-title-gradient">institutional players.</span>
          </>
        }
        description="Advanced analysis derived from macro capital flow, systemic liquidity shifts, and macroeconomic structural integrity. We prioritize technical alpha over content volume."
        metrics={[
          { label: "Alpha Depth", value: "High-Fidelity", helper: "Institutional-grade market framing" },
          { label: "Desk Cadence", value: "Systematic Pulse", helper: "Daily live market intelligence" },
        ]}
        aside={
          <div className="space-y-4 max-w-md w-full ml-auto">
            <form onSubmit={handleSearch} className="relative group">
              <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 group-focus-within:text-blue-400" />
              <input
                type="text"
                placeholder="Search analysis..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-2xl border border-white/10 bg-black/40 py-3.5 pr-4 pl-12 text-xs text-white outline-none focus:border-blue-500/50 backdrop-blur-md transition-all font-mono"
              />
            </form>
            <div className="text-[9px] font-black tracking-widest text-blue-500/50 uppercase font-mono">
              SCAN INTEL MATRIX:
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: "ALL", label: "ALL DEEP DIVES" },
                { id: "MACRO", label: "SYSTEMIC MACRO" },
                { id: "QUANT", label: "QUANT & ALGO" },
                { id: "ORDER_FLOW", label: "ORDER FLOW DESK" },
                { id: "BEHAVIORAL", label: "BEHAVIORAL LAB" }
              ].map((intel) => {
                const isActive = selectedIntel === intel.id;
                return (
                  <button
                    key={intel.id}
                    onClick={() => {
                      setSelectedIntel(intel.id);
                      setPage(0);
                    }}
                    className={`px-3 py-2.5 rounded-xl border text-[8px] font-black uppercase tracking-wider transition-all duration-300 active:scale-95 ${
                      isActive
                        ? "border-blue-500/30 bg-blue-500/10 text-white shadow-[0_0_15px_rgba(59,130,246,0.15)]"
                        : "border-white/5 bg-white/[0.02] text-gray-500 hover:text-white hover:border-white/10"
                    }`}
                  >
                    {intel.label}
                  </button>
                );
              })}
            </div>
          </div>
        }
      />

      <PageSection className="pt-0">
        {loadError && (
          <div role="alert" className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-[#D4AF37]/20 bg-[#0D121D]/75 px-5 py-4">
            <div>
              <p className="text-sm font-semibold text-white">Research feed unavailable</p>
              <p className="mt-1 text-xs text-slate-400">{loadError}</p>
            </div>
            <button type="button" onClick={() => setRetryKey(value => value + 1)} className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/30 px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-[#D4AF37] transition-colors hover:bg-[#D4AF37]/10">
              Retry feed
            </button>
          </div>
        )}
        <div className="grid grid-cols-1 gap-5 sm:gap-6 xl:gap-8 md:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {filteredPosts.map((post: BlogPost, index: number) => (
              <motion.div
                key={post.id}
                ref={index === filteredPosts.length - 1 ? lastPostElementRef : null}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: (index % 3) * 0.1 }}
                layout
                className="group"
              >
                <Link to={`/blog/${post.slug}`} className="block h-full">
                  <div className="relative h-full flex flex-col bg-[#040507]/40 backdrop-blur-xl border border-white/5 rounded-[2.5rem] overflow-hidden hover:border-[#D4AF37]/30 transition-all duration-500 hover:shadow-[0_0_50px_rgba(212,175,55,0.07)]">
                    {/* Image Section */}
                    <div className="relative aspect-[16/10] overflow-hidden">
                      <img
                        src={resolveBlogImage(post, "thumb")}
                        alt={post.title}
                        className="h-full w-full object-cover transition-transform duration-[1.5s] ease-out group-hover:scale-105 opacity-60 group-hover:opacity-100"
                        referrerPolicy="no-referrer"
                        onError={(event) => {
                          const image = event.currentTarget;
                          image.onerror = null;
                          image.src = "/noise.png";
                        }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#010203] via-transparent to-transparent opacity-85" />
                      
                      {/* Floating Category Tag */}
                      <div className="absolute top-6 left-6">
                        <div className="px-3.5 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-cyan-400 text-[8px] font-black uppercase tracking-widest font-mono">
                          {post.category || "Research"}
                        </div>
                      </div>
                    </div>

                    {/* Content Section */}
                    <div className="flex flex-1 flex-col p-8 pt-4">
                      {/* Date & Read Time */}
                      <div className="mb-5 flex items-center justify-between">
                         <div className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.2em] text-gray-500 font-mono">
                           <Calendar className="h-3 w-3 text-blue-500/50" />
                           {new Date(post.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                         </div>
                         <div className="flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.15em] text-white/40 bg-white/5 px-2 py-0.5 rounded-md font-mono">
                           <Clock className="h-2.5 w-2.5 text-cyan-400" />
                           {post.category === "Trader Gym" ? "8 MIN" : "5 MIN"}
                         </div>
                      </div>

                      {/* Title */}
                      <h3 className="mb-4 text-xl md:text-2xl font-black leading-[1.1] text-white group-hover:text-[#D4AF37] transition-colors tracking-tighter uppercase italic">
                        {post.title}
                      </h3>

                      {/* Content Snippet */}
                      <p className="mb-6 flex-1 text-xs leading-relaxed text-[#8A9AAB] line-clamp-3 font-medium opacity-80 group-hover:opacity-100 transition-opacity">
                        {post.metadata?.bold_headline || stripHtml(post.content)}
                      </p>

                      {/* Footer */}
                      <div className="flex items-center justify-between border-t border-white/5 pt-5">
                        <div className="flex items-center gap-3">
                           <div className="w-7 h-7 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 font-black text-[10px] font-mono">
                              {(post.metadata?.author_name || (post as any).author?.full_name || "A").charAt(0)}
                           </div>
                           <span className="text-[9px] font-black uppercase tracking-widest text-gray-500 font-mono">
                             {post.metadata?.author_name || (post as any).author?.full_name || "IFX ANALYST"}
                           </span>
                        </div>
                        <div className="w-9 h-9 rounded-xl border border-white/5 flex items-center justify-center bg-white/[0.02] group-hover:bg-blue-500 group-hover:border-blue-500 text-white group-hover:text-black transition-all duration-300 transform group-hover:translate-x-1">
                          <ArrowRight className="h-4 w-4 text-white group-hover:text-black" />
                        </div>
                      </div>
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {loading && posts.length === 0 && (
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
            {['skel-1', 'skel-2', 'skel-3', 'skel-4', 'skel-5', 'skel-6'].map(key => (
              <BlogCardSkeleton key={key} />
            ))}
          </div>
        )}

        {loading && posts.length > 0 && (
          <div className="mt-12 flex justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#D4AF37] border-t-transparent" />
          </div>
        )}

        {!loading && posts.length === 0 && !loadError && (
          <div className="py-20 text-center">
            <p className="text-slate-500 font-mono text-xs uppercase tracking-widest">No analysis found matching your search.</p>
          </div>
        )}
      </PageSection>
    </div>
  );
};
