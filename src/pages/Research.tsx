import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, BookOpen, CalendarDays, Clock3, Filter, Mail, Newspaper, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { getBlogPosts, subscribeToNewsletter } from "../services/apiHandlers";
import { PageMeta } from "../components/site/PageMeta";
import { PageSection } from "../components/site/PageSection";
import { Blog as BlogPost } from "../types";
import { resolveBlogImage, stripHtml } from "../utils/blogUtils";

const PAGE_SIZE = 9;
const categories = ["All research", "Macro", "Forex", "Commodities", "Digital assets", "Technology"];

const categoryMatches = (post: BlogPost, selected: string) => {
  if (selected === "All research") return true;
  const category = String(post.category || "").toLowerCase();
  const tags = Array.isArray(post.metadata?.tags) ? post.metadata.tags.map((tag: string) => String(tag).toLowerCase()) : [];
  const haystack = [category, ...tags].join(" ");
  if (selected === "Macro") return /macro|econom|central bank|rates/.test(haystack);
  if (selected === "Forex") return /forex|fx|currency|order flow/.test(haystack);
  if (selected === "Commodities") return /gold|commodity|commodities|oil|energy/.test(haystack);
  if (selected === "Digital assets") return /crypto|digital asset|bitcoin|blockchain/.test(haystack);
  return /technology|quant|algorithm|fintech|platform/.test(haystack);
};

export const Research: React.FC = () => {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All research");
  const [email, setEmail] = useState("");
  const [subscribing, setSubscribing] = useState(false);
  const [subscriptionMessage, setSubscriptionMessage] = useState("");

  const loadPosts = useCallback(async (reset = false) => {
    setLoading(true);
    setError("");
    const nextPage = reset ? 0 : page;
    try {
      const result = await getBlogPosts(nextPage, PAGE_SIZE, query.trim());
      if (reset) {
        setPosts(result);
        setPage(0);
      } else {
        setPosts(current => nextPage === 0 ? result : [...current, ...result]);
      }
      setHasMore(result.length === PAGE_SIZE);
      if (!reset) setPage(nextPage + 1);
    } catch {
      setError("The research archive could not be reached. Please retry in a moment.");
    } finally {
      setLoading(false);
    }
  }, [page, query]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    getBlogPosts(0, PAGE_SIZE, "").then(result => {
      if (!active) return;
      setPosts(result);
      setPage(1);
      setHasMore(result.length === PAGE_SIZE);
    }).catch(() => {
      if (active) setError("The research archive could not be reached. Please retry in a moment.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const filteredPosts = useMemo(
    () => posts.filter(post => categoryMatches(post, activeCategory)),
    [posts, activeCategory]
  );

  const featured = filteredPosts[0];
  const archive = filteredPosts.slice(1);

  const handleSearch = async (event: React.FormEvent) => {
    event.preventDefault();
    setPage(0);
    setLoading(true);
    setError("");
    try {
      const result = await getBlogPosts(0, PAGE_SIZE, query.trim());
      setPosts(result);
      setPage(1);
      setHasMore(result.length === PAGE_SIZE);
    } catch {
      setError("Search is temporarily unavailable. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubscribe = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubscribing(true);
    setSubscriptionMessage("");
    const result = await subscribeToNewsletter(email.trim());
    setSubscriptionMessage(result.success ? "You're subscribed. Look out for the next IFXTrades research update." : result.error || "Subscription could not be completed. Please try again.");
    setSubscribing(false);
    if (result.success) setEmail("");
  };

  const excerpt = (post: BlogPost) => stripHtml(String((post as any).body || (post as any).content || (post.metadata as any)?.excerpt || "")).slice(0, 220);

  return (
    <>
      <PageMeta
        title="Market Research & Analysis | IFXTrades"
        description="Explore published market research, macroeconomic analysis and trading technology coverage from IFXTrades. Articles link to their publication details."
        path="/research"
        keywords={["market research", "forex analysis", "macroeconomic research", "commodities research", "trading technology"]}
      />
      <main className="min-h-screen bg-[#07101D] text-white">
        <section className="relative overflow-hidden border-b border-white/10">
          <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_12%_0%,rgba(214,180,106,0.15),transparent_42%),linear-gradient(115deg,rgba(13,29,48,0.9),rgba(7,16,29,0.2)_65%)]" />
          <div className="relative max-w-7xl mx-auto px-5 sm:px-8 pt-12 sm:pt-20 pb-12 sm:pb-16">
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#D6B46A]">
              <span>IFXTrades</span><span className="text-white/30">/</span><span>Research & insights</span>
            </div>
            <div className="grid lg:grid-cols-[1.2fr_.8fr] gap-10 items-end mt-6">
              <div>
                <h1 className="max-w-3xl text-4xl sm:text-6xl font-semibold tracking-tight leading-[1.05]">Research that puts the market in context.</h1>
                <p className="max-w-2xl mt-6 text-sm sm:text-base leading-7 text-slate-300">Market coverage, macroeconomic context and trading technology research—organized for readers who want the source, the detail and the bigger picture.</p>
                <div className="flex flex-wrap gap-3 mt-8">
                  <Link to="/intelligence" className="inline-flex items-center gap-2 rounded-lg bg-[#D6B46A] px-5 py-3 text-xs font-bold text-[#101827] hover:bg-[#e7c985] transition-colors">Open market intelligence <ArrowUpRight className="w-4 h-4" /></Link>
                  <Link to="/calendar" className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-5 py-3 text-xs font-semibold text-white hover:bg-white/5 transition-colors">Economic calendar <CalendarDays className="w-4 h-4" /></Link>
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#0D1A2B]/80 p-6 sm:p-7">
                <div className="flex items-center gap-2 text-[#D6B46A] text-[10px] font-bold uppercase tracking-[0.18em]"><ShieldCheck className="w-4 h-4" /> Editorial standards</div>
                <h2 className="mt-4 text-xl font-semibold">Evidence before interpretation.</h2>
                <p className="mt-3 text-sm leading-6 text-slate-300">Published articles are presented from the IFXTrades content archive. External market updates should retain their original publisher, publication time and source link. Analysis and opinion are identified as such.</p>
                <div className="mt-5 pt-5 border-t border-white/10 grid grid-cols-2 gap-4">
                  <div><div className="text-xs text-slate-400">Coverage</div><div className="mt-1 text-sm font-semibold">Macro · FX · Markets</div></div>
                  <div><div className="text-xs text-slate-400">Archive</div><div className="mt-1 text-sm font-semibold">Published research</div></div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <PageSection className="pt-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-7">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#D6B46A]">The research desk</div>
              <h2 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight">Latest research & perspectives</h2>
              <p className="mt-2 text-sm text-slate-400">Browse the latest published work from the IFXTrades archive.</p>
            </div>
            <form onSubmit={handleSearch} className="flex w-full lg:max-w-md">
              <label htmlFor="research-search" className="sr-only">Search research</label>
              <div className="flex flex-1 items-center gap-2 rounded-l-lg border border-white/15 bg-white/[0.04] px-3">
                <Search className="w-4 h-4 text-slate-400" />
                <input id="research-search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search topics or headlines" className="w-full bg-transparent py-3 text-sm outline-none placeholder:text-slate-500" />
              </div>
              <button type="submit" className="rounded-r-lg bg-white/10 px-4 text-xs font-semibold hover:bg-white/15">Search</button>
            </form>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-3 mb-6">
            {categories.map(category => <button key={category} type="button" onClick={() => setActiveCategory(category)} className={`whitespace-nowrap rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${activeCategory === category ? "border-[#D6B46A] bg-[#D6B46A] text-[#101827]" : "border-white/15 text-slate-300 hover:border-white/35"}`}>{category}</button>)}
          </div>

          {error && <div role="alert" className="mb-6 flex items-center justify-between gap-4 rounded-xl border border-rose-400/25 bg-rose-400/5 p-4 text-sm text-rose-200"><span>{error}</span><button onClick={() => void loadPosts(true)} className="inline-flex items-center gap-2 font-semibold"><RefreshCw className="w-4 h-4" /> Retry</button></div>}

          {featured && (
            <Link to={`/blog/${featured.slug}`} className="group grid lg:grid-cols-[1.05fr_.95fr] overflow-hidden rounded-2xl border border-white/10 bg-[#0D1A2B] hover:border-[#D6B46A]/50 transition-colors">
              <div className="relative min-h-[240px] sm:min-h-[340px] bg-[#14243A]">
                <img src={resolveBlogImage(featured, "thumb")} alt={featured.title} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = "/noise.png"; }} />
                <div className="absolute inset-0 bg-gradient-to-t from-[#07101D]/60 to-transparent" />
                <div className="absolute left-5 bottom-5 rounded-full border border-white/20 bg-black/50 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider">Featured research</div>
              </div>
              <div className="flex flex-col justify-center p-6 sm:p-9">
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#D6B46A]"><Newspaper className="w-4 h-4" /> {featured.category || "Research"}</div>
                <h3 className="mt-4 text-2xl sm:text-3xl font-semibold leading-tight group-hover:text-[#E7C985] transition-colors">{featured.title}</h3>
                <p className="mt-4 text-sm leading-7 text-slate-300">{excerpt(featured) || "Open this published article to read the full research and supporting context."}</p>
                <div className="mt-7 flex items-center justify-between border-t border-white/10 pt-5 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-2"><CalendarDays className="w-4 h-4" />{featured.created_at ? new Date(featured.created_at).toLocaleDateString() : "Publication date not supplied"}</span>
                  <span className="inline-flex items-center gap-2 font-semibold text-[#D6B46A]">Read research <ArrowRight className="w-4 h-4" /></span>
                </div>
              </div>
            </Link>
          )}

          <div className="mt-7 grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
            {archive.map(post => (
              <article key={post.id} className="group overflow-hidden rounded-xl border border-white/10 bg-[#0D1A2B] hover:border-[#D6B46A]/40 transition-colors">
                <Link to={`/blog/${post.slug}`} className="block">
                  <div className="relative aspect-[16/9] overflow-hidden bg-[#14243A]">
                    <img src={resolveBlogImage(post, "thumb")} alt={post.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = "/noise.png"; }} />
                  </div>
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-3 text-[10px] uppercase tracking-wider text-[#D6B46A]"><span>{post.category || "Research"}</span><span className="text-slate-500">{post.created_at ? new Date(post.created_at).toLocaleDateString() : "Date unavailable"}</span></div>
                    <h3 className="mt-3 text-lg font-semibold leading-snug text-white group-hover:text-[#E7C985]">{post.title}</h3>
                    <p className="mt-3 text-sm leading-6 text-slate-400">{excerpt(post) || "Read the published article for the full analysis."}</p>
                    <div className="mt-5 inline-flex items-center gap-2 text-xs font-semibold text-[#D6B46A]">Read article <ArrowUpRight className="w-4 h-4" /></div>
                  </div>
                </Link>
              </article>
            ))}
          </div>

          {!loading && filteredPosts.length === 0 && !error && <div className="rounded-2xl border border-white/10 bg-[#0D1A2B] py-16 text-center"><BookOpen className="mx-auto h-8 w-8 text-slate-500" /><h3 className="mt-4 text-lg font-semibold">No published research in this view</h3><p className="mt-2 text-sm text-slate-400">Try another category or search term. New articles appear here after publication.</p></div>}
          {loading && <div className="py-10 text-center text-sm text-slate-400">Loading published research…</div>}
          {!loading && hasMore && posts.length >= PAGE_SIZE && <div className="mt-8 text-center"><button onClick={() => void loadPosts(false)} className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-5 py-3 text-xs font-semibold hover:border-[#D6B46A]/60 hover:text-[#E7C985]"><RefreshCw className="w-4 h-4" /> Load more research</button></div>}
        </PageSection>

        <section className="max-w-7xl mx-auto px-5 sm:px-8 pb-16">
          <div className="grid lg:grid-cols-[1fr_.8fr] gap-8 rounded-2xl border border-white/10 bg-[#0D1A2B] p-6 sm:p-9">
            <div>
              <div className="flex items-center gap-2 text-[#D6B46A] text-[10px] font-bold uppercase tracking-[0.18em]"><Mail className="w-4 h-4" /> Research updates</div>
              <h2 className="mt-3 text-2xl font-semibold">Get new research in your inbox.</h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">Subscribe for IFXTrades editorial updates. We only confirm your subscription when the request is successfully recorded.</p>
            </div>
            <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row gap-3 self-center">
              <label htmlFor="research-email" className="sr-only">Email address</label>
              <input id="research-email" type="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="Your email address" className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/20 px-4 py-3 text-sm outline-none focus:border-[#D6B46A]" />
              <button type="submit" disabled={subscribing} className="rounded-lg bg-[#D6B46A] px-5 py-3 text-xs font-bold text-[#101827] disabled:opacity-60">{subscribing ? "Submitting…" : "Subscribe"}</button>
              {subscriptionMessage && <p role="status" className="basis-full text-xs text-slate-300">{subscriptionMessage}</p>}
            </form>
          </div>
          <p className="mt-5 text-[11px] leading-5 text-slate-500">Market research is informational and educational, not investment advice or a recommendation to trade. External sources remain the property of their respective publishers.</p>
        </section>
      </main>
    </>
  );
};

export default Research;
