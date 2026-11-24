import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import {
  Radar,
  Activity,
  ShieldCheck,
  TrendingUp,
  TrendingDown,
  Minus,
  Clock,
  Filter,
  RefreshCw,
  ExternalLink,
  Zap,
  Globe2,
  Calendar,
  Lock,
  ArrowRight
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { BlogComments } from "../components/blog/BlogComments";
interface MacroNewsItem {
  id: string;
  headline: string;
  summary: string;
  category: "gold" | "majors" | "crypto" | "macro";
  impact: "HIGH" | "MEDIUM" | "LOW" | "UNCLASSIFIED";
  source: string;
  sourceUrl?: string;
  imageUrl?: string;
  timestamp: string;
  relatedSymbols: string[];
  bias: "BULLISH" | "BEARISH" | "NEUTRAL" | "NOT PROVIDED";
}

type CategoryFilter = "all" | "gold" | "majors" | "crypto" | "high_impact";

const macroCommentSlug = (item: MacroNewsItem): string => {
  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const headline = normalize(item.headline).slice(0, 110) || "market-update";
  const id = normalize(item.id).slice(0, 36) || "feed-item";
  return `macro-${headline}-${id}`.slice(0, 180).replace(/-+$/g, "");
};

export const Intelligence: React.FC = () => {
  const [news, setNews] = useState<MacroNewsItem[]>([]);
  const [activeFilter, setActiveFilter] = useState<CategoryFilter>("all");
  const [isLoading, setIsLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<string>("Awaiting source feed");

  const fetchNews = async (cat: CategoryFilter) => {
    setIsLoading(true);
    try {
      const param = cat === "all" ? "" : `?category=${encodeURIComponent(cat)}`;
      const res = await fetch(`/api/news${param}`, {
        headers: { Accept: "application/json" }
      });
      if (!res.ok) throw new Error(`News endpoint returned ${res.status}`);
      const json = await res.json();
      const rows = Array.isArray(json.news) ? json.news : Array.isArray(json.data) ? json.data : [];
      const normalized: MacroNewsItem[] = rows.map((item: any, index: number) => {
        const rawCategory = String(item.category || "macro").toLowerCase();
        const rawImpact = String(item.impact || "").toUpperCase();
        const rawBias = String(item.bias || item.sentiment || "").toUpperCase();
        return {
          id: String(item.id || item.external_id || item.headline || `feed-item-${index}`),
          headline: String(item.headline || item.title || "").trim(),
          summary: String(item.summary || item.description || item.content || ""),
          category: rawCategory.includes("gold") ? "gold"
            : rawCategory.includes("crypto") ? "crypto"
            : rawCategory.includes("major") || rawCategory.includes("forex") ? "majors" : "macro",
          impact: (["HIGH", "MEDIUM", "LOW"].includes(rawImpact) ? rawImpact : "UNCLASSIFIED") as MacroNewsItem["impact"],
          source: String(item.source || item.source_name || "Source not identified"),
          sourceUrl: (() => { const candidate = typeof item.sourceUrl === "string" ? item.sourceUrl : typeof item.source_url === "string" ? item.source_url : ""; try { const url = new URL(candidate); return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : ""; } catch { return ""; } })(),
          imageUrl: typeof item.imageUrl === "string" ? item.imageUrl : "",
          timestamp: String(item.timestamp || item.published_at || item.created_at || ""),
          relatedSymbols: Array.isArray(item.relatedSymbols) ? item.relatedSymbols
            : Array.isArray(item.related_symbols) ? item.related_symbols
            : Array.isArray(item.affected_pairs) ? item.affected_pairs : [],
          bias: (["BULLISH", "BEARISH", "NEUTRAL"].includes(rawBias) ? rawBias : "NOT PROVIDED") as MacroNewsItem["bias"]
        };
      });
      setNews(normalized.filter((item) => item.headline.length > 0));
      setLastUpdated(new Date().toLocaleTimeString());
    } catch {
      setNews([]);
      setLastUpdated("Feed unavailable");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchNews(activeFilter);
  }, [activeFilter]);

  const getImpactBadge = (impact: MacroNewsItem["impact"]) => {
    switch (impact) {
      case 'HIGH':
        return <span className="px-2 py-0.5 rounded text-[10px] font-black tracking-wider bg-rose-500/20 text-rose-300 border border-rose-500/30">HIGH VOLATILITY</span>;
      case 'MEDIUM':
        return <span className="px-2 py-0.5 rounded text-[10px] font-black tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30">MEDIUM</span>;
      case 'LOW':
        return <span className="px-2 py-0.5 rounded text-[10px] font-black tracking-wider bg-sky-500/20 text-sky-300 border border-sky-500/30">LOW</span>;
      case 'UNCLASSIFIED':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold tracking-wider bg-white/5 text-slate-400 border border-white/10">IMPACT NOT PROVIDED</span>;
    }
  };

  const getBiasIcon = (bias: MacroNewsItem["bias"]) => {
    switch (bias) {
      case 'BULLISH':
        return <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-400"><TrendingUp className="w-3.5 h-3.5" /> BULLISH</span>;
      case 'BEARISH':
        return <span className="flex items-center gap-1 text-[11px] font-bold text-rose-400"><TrendingDown className="w-3.5 h-3.5" /> BEARISH</span>;
      case 'NEUTRAL':
        return <span className="flex items-center gap-1 text-[11px] font-bold text-slate-400"><Minus className="w-3.5 h-3.5" /> NEUTRAL</span>;
      case 'NOT PROVIDED':
        return <span className="flex items-center gap-1 text-[11px] font-medium text-slate-500">BIAS NOT PROVIDED</span>;
    }
  };

  return (
    <>
      <PageMeta
        title="Macro Intelligence Terminal & Institutional FX Wire | IFXTrades"
        description="Source-attributed macro headlines and institutional market analysis. Source availability, provenance, and timestamps are shown explicitly."
        path="/intelligence"
        keywords={[
          "institutional macro intelligence",
          "forex news terminal",
          "XAUUSD gold wire",
          "central bank interest rates",
          "high impact economic calendar"
        ]}
      />

      <div className="min-h-screen bg-[#06080D] text-[#F8FAFC] pb-24">
        {/* Terminal Header */}
        <section className="relative pt-12 pb-10 border-b border-white/5 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(212,175,55,0.06),transparent_70%)] pointer-events-none" />
          
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <span className="px-2.5 py-1 rounded bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-1.5">
                    <Radar className="w-3.5 h-3.5" /> Macro Intelligence Wire
                  </span>
                  <span className={`flex items-center gap-1.5 px-2 py-0.5 rounded border text-[10px] font-bold ${news.length > 0 ? "bg-sky-500/10 border-sky-500/30 text-sky-300" : "bg-amber-500/10 border-amber-500/30 text-amber-300"}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${news.length > 0 ? "bg-sky-400" : "bg-amber-400"}`} />
                    {news.length > 0 ? "SOURCE ITEMS LOADED" : "AWAITING SOURCE ITEMS"}
                  </span>
                </div>
                <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight uppercase">
                  Macro Wire & Regime Telemetry
                </h1>
                <p className="text-sm text-slate-400 max-w-2xl mt-1.5 leading-relaxed">
                  Source-attributed market headlines and original institutional analysis from the feeds currently connected to the research desk.
                </p>
              </div>

              {/* Status Bar */}
              <div className="flex items-center gap-3 bg-[#0D121D] border border-white/10 rounded-xl p-3">
                <div className="text-right">
                  <div className="text-[10px] text-slate-400 uppercase tracking-wider">Sync Status</div>
                  <div className="text-xs font-mono font-bold text-[#38BDF8] flex items-center justify-end gap-1">
                    <Activity className="w-3 h-3 animate-pulse" /> Updated: {lastUpdated}
                  </div>
                </div>
                <button
                  onClick={() => fetchNews(activeFilter)}
                  disabled={isLoading}
                  className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 transition-colors"
                  title="Force Refresh"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#D4AF37]' : ''}`} />
                </button>
              </div>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pt-8 pb-2 scrollbar-none">
              <span className="text-xs text-slate-400 flex items-center gap-1 mr-2 uppercase tracking-wider font-semibold">
                <Filter className="w-3.5 h-3.5" /> Filter:
              </span>
              {[
                { id: "all", label: "All Telemetry" },
                { id: "gold", label: "Gold (XAUUSD)" },
                { id: "majors", label: "G10 Majors" },
                { id: "crypto", label: "Digital Assets" },
                { id: "high_impact", label: "High Volatility Only" }
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveFilter(tab.id as CategoryFilter)}
                  className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap ${
                    activeFilter === tab.id
                      ? "bg-[#D4AF37] text-[#06080D] shadow-md shadow-[#D4AF37]/20 font-black"
                      : "bg-[#0D121D] text-slate-400 border border-white/5 hover:border-white/20 hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Wire Feed Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left 2 Cols: News Flow */}
            <div className="lg:col-span-2 space-y-4">
              {news.map((item) => (
                <article
                  key={item.id}
                  className="bg-[#0D121D] border border-white/10 hover:border-[#D4AF37]/40 rounded-xl p-5 sm:p-6 transition-all duration-200 group"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2">
                      {getImpactBadge(item.impact)}
                      <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-400 bg-white/5 px-2 py-0.5 rounded">
                        {item.category}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      {getBiasIcon(item.bias)}
                      <span className="text-xs text-slate-500 font-mono flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {item.timestamp && Number.isFinite(Date.parse(item.timestamp)) ? new Date(item.timestamp).toLocaleString() : "Timestamp not supplied"}
                      </span>
                    </div>
                  </div>

                  {item.imageUrl && <img src={item.imageUrl} alt="" loading="lazy" className="mb-4 mt-2 max-h-64 w-full rounded-lg object-cover" referrerPolicy="no-referrer" />}
                  <h3 className="text-lg font-bold text-white group-hover:text-[#D4AF37] transition-colors leading-snug">
                    {item.headline}
                  </h3>

                  <p className="text-xs sm:text-sm text-slate-300 mt-2.5 leading-relaxed font-sans">
                    {item.summary}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-4 mt-4 pt-4 border-t border-white/5 text-xs text-slate-400 font-mono">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500">Source:</span>
                      <span className="text-slate-300 font-semibold">{item.source}</span>
                      {item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-[#D4AF37] hover:text-white">Original source ↗</a>}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-500">Related instruments:</span>
                      {item.relatedSymbols.map((sym) => (
                        <span key={sym} className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-white font-bold text-[10px]">
                          {sym}
                        </span>
                      ))}
                    </div>
                  </div>
                  <BlogComments postSlug={macroCommentSlug(item)} collapsible />
                </article>
              ))}

              {news.length === 0 && (
                <div className="text-center py-16 bg-[#0D121D] border border-white/5 rounded-2xl">
                  <Radar className="w-8 h-8 text-slate-500 mx-auto mb-3" />
                  <p className="text-slate-400 text-sm">No recent source-verified news is available. The wire will populate when the feed collector has fresh records.</p>
                </div>
              )}
            </div>

            {/* Right 1 Col: Institutional Execution Shield & Manual Card */}
            <div className="space-y-6">
              {/* Macro Shield Status */}
              <div className="bg-[#0D121D] border border-[#D4AF37]/30 rounded-2xl p-6 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-[#D4AF37]/5 rounded-full blur-2xl pointer-events-none" />
                <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#D4AF37] mb-2">
                  <Calendar className="w-4 h-4" /> Event risk information
                </div>
                <h4 className="text-base font-bold text-white">Scheduled market events</h4>
                <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                  This page is an informational research feed. It does not send trading instructions, control client terminals or automatically block execution around economic releases.
                </p>
                <div className="mt-4 pt-4 border-t border-white/10 space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Scheduled event data:</span>
                    <span className="text-white font-mono font-bold">View economic calendar</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Execution control:</span>
                    <span className="text-slate-300 font-bold">Not connected on this page</span>
                  </div>
                </div>
                <Link
                  to="/calendar"
                  className="mt-5 w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-white text-xs font-bold uppercase tracking-wider transition-all"
                >
                  Open economic calendar <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {/* Free Auditor Lead Magnet Banner */}
              <div className="bg-gradient-to-br from-[#0D121D] to-[#0A1628] border border-sky-500/30 rounded-2xl p-6">
                <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-sky-500/20 text-sky-300 border border-sky-500/30">
                  FREE QUANTITATIVE TOOL
                </span>
                <h4 className="text-lg font-bold text-white mt-3">Strategy Risk Auditor</h4>
                <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                  Review strategy code for configured risk checks and potential rule conflicts. Limits differ by firm and account type; an automated review is not a compliance guarantee.
                </p>
                <Link
                  to="/auditor"
                  className="mt-4 inline-flex items-center gap-2 py-2.5 px-4 rounded-xl bg-[#38BDF8] text-[#06080D] font-black text-xs uppercase tracking-wider hover:bg-white transition-all w-full justify-center"
                >
                  <Zap className="w-3.5 h-3.5" /> Audit Your Strategy Free
                </Link>
              </div>

              {/* Research Desk Subscription */}
              <div className="bg-[#0D121D] border border-white/10 rounded-2xl p-6">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                  <Calendar className="w-4 h-4 text-[#D4AF37]" /> Research and education
                </div>
                <h4 className="text-base font-bold text-white">Research and learning</h4>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                  Browse published research and learning resources. Session dates and times will be displayed only when a specific event has been scheduled.
                </p>
                <Link
                  to="/academy"
                  className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-[#D4AF37] hover:underline"
                >
                  Explore the Academy <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </>
  );
};

export default Intelligence;
