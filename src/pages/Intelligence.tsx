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
  category: "gold" | "majors" | "crypto" | "macro" | "central_banks" | "commodities" | "regulation" | "indices" | "other";
  impact?: "HIGH" | "MEDIUM" | "LOW";
  source: string;
  sourceUrl?: string;
  imageUrl?: string;
  imageAttribution?: string;
  timestamp: string;
  relatedSymbols: string[];
  bias?: "BULLISH" | "BEARISH" | "NEUTRAL";
}

type CategoryFilter = "all" | "gold" | "majors" | "crypto" | "central_banks" | "commodities" | "regulation" | "other" | "high_impact";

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
  const [lastUpdated, setLastUpdated] = useState<string>("Not yet checked");
  const [feedStatus, setFeedStatus] = useState<"loading" | "available" | "unavailable">("loading");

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
        const rawCategory = String(item.category || "").toLowerCase();
        const rawImpact = String(item.impact || "").toUpperCase();
        const rawBias = String(item.bias || item.sentiment || "").toUpperCase();
        return {
          id: String(item.id || item.external_id || item.headline || `feed-item-${index}`),
          headline: String(item.headline || item.title || "Untitled source item"),
          summary: String(item.summary || item.description || item.content || ""),
          category: rawCategory.includes("gold") ? "gold"
            : rawCategory.includes("crypto") ? "crypto"
            : rawCategory.includes("central_bank") ? "central_banks"
            : rawCategory.includes("commodit") ? "commodities"
            : rawCategory.includes("regulat") ? "regulation"
            : rawCategory.includes("indic") ? "indices"
            : rawCategory.includes("major") || rawCategory.includes("forex") ? "majors" : rawCategory.includes("macro") ? "macro" : "other",
          impact: (["HIGH", "MEDIUM", "LOW"].includes(rawImpact) ? rawImpact : undefined) as MacroNewsItem["impact"],
          source: String(item.source || item.source_name || "Source not identified"),
          sourceUrl: typeof item.sourceUrl === "string" ? item.sourceUrl : typeof item.source_url === "string" ? item.source_url : "",
          imageUrl: typeof item.imageUrl === "string" ? item.imageUrl : "",
          imageAttribution: typeof item.imageAttribution === "string" ? item.imageAttribution : typeof item.image_attribution === "string" ? item.image_attribution : "",
          timestamp: String(item.timestamp || item.published_at || item.created_at || ""),
          relatedSymbols: Array.isArray(item.relatedSymbols) ? item.relatedSymbols
            : Array.isArray(item.related_symbols) ? item.related_symbols
            : Array.isArray(item.affected_pairs) ? item.affected_pairs : [],
          bias: (["BULLISH", "BEARISH", "NEUTRAL"].includes(rawBias) ? rawBias : undefined) as MacroNewsItem["bias"]
        };
      });
      setNews(normalized);
      setFeedStatus(normalized.length > 0 ? "available" : "unavailable");
      setLastUpdated(new Date().toLocaleTimeString());
    } catch {
      setNews([]);
      setFeedStatus("unavailable");
      setLastUpdated("Feed unavailable");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchNews(activeFilter);
  }, [activeFilter]);

  const sourceCount = new Set(news.map(item => item.source).filter(source => source && source !== "Source not identified")).size;
  const formatPublishedAt = (value: string) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Publication time not supplied" : date.toLocaleString();
  };

  const getImpactBadge = (impact: NonNullable<MacroNewsItem["impact"]>) => {
    switch (impact) {
      case 'HIGH':
        return <span className="px-2 py-0.5 rounded text-[10px] font-black tracking-wider bg-rose-500/20 text-rose-300 border border-rose-500/30">HIGH VOLATILITY</span>;
      case 'MEDIUM':
        return <span className="px-2 py-0.5 rounded text-[10px] font-black tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30">MEDIUM</span>;
      case 'LOW':
        return <span className="px-2 py-0.5 rounded text-[10px] font-black tracking-wider bg-sky-500/20 text-sky-300 border border-sky-500/30">LOW</span>;
    }
  };

  const getCategoryTone = (category: MacroNewsItem["category"]) => {
    switch (category) {
      case "gold": return "bg-amber-50 text-amber-800 border border-amber-200";
      case "majors": return "bg-sky-50 text-sky-800 border border-sky-200";
      case "crypto": return "bg-violet-50 text-violet-800 border border-violet-200";
      case "central_banks": return "bg-indigo-50 text-indigo-800 border border-indigo-200";
      case "commodities": return "bg-orange-50 text-orange-800 border border-orange-200";
      case "regulation": return "bg-rose-50 text-rose-800 border border-rose-200";
      case "indices": return "bg-teal-50 text-teal-800 border border-teal-200";
      case "macro": return "bg-slate-100 text-slate-700 border border-slate-200";
      default: return "bg-stone-100 text-stone-700 border border-stone-200";
    }
  };

  const getBiasIcon = (bias: NonNullable<MacroNewsItem["bias"]>) => {
    switch (bias) {
      case 'BULLISH':
        return <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-400"><TrendingUp className="w-3.5 h-3.5" /> BULLISH</span>;
      case 'BEARISH':
        return <span className="flex items-center gap-1 text-[11px] font-bold text-rose-400"><TrendingDown className="w-3.5 h-3.5" /> BEARISH</span>;
      case 'NEUTRAL':
        return <span className="flex items-center gap-1 text-[11px] font-bold text-slate-400"><Minus className="w-3.5 h-3.5" /> NEUTRAL</span>;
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

      <div className="min-h-screen bg-[#F4F2ED] text-[#17212B] pb-20">
        {/* Terminal Header */}
        <section className="relative bg-white pt-8 pb-8 border-b border-[#dedbd4] overflow-hidden">
          
          
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <span className="px-2.5 py-1 rounded bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-1.5">
                    <Radar className="w-3.5 h-3.5" /> Market intelligence
                  </span>
                  <span className={`flex items-center gap-1.5 px-2 py-0.5 rounded border text-[10px] font-bold ${news.length > 0 ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" : "bg-amber-500/10 border-amber-500/30 text-amber-300"}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${feedStatus === "available" ? "bg-emerald-400" : feedStatus === "loading" ? "bg-amber-400 animate-pulse" : "bg-rose-400"}`} />
                    {feedStatus === "loading" ? "CHECKING SOURCES" : feedStatus === "available" ? "SOURCE ITEMS AVAILABLE" : "NO SOURCE ITEMS"}
                  </span>
                </div>
                <h1 className="text-3xl sm:text-4xl font-semibold text-[#17212B] tracking-tight">
                  Market intelligence
                </h1>
                <p className="text-sm text-slate-600 max-w-2xl mt-1.5 leading-relaxed">
                  Source-attributed market headlines and original institutional analysis from the feeds currently connected to the research desk.
                </p>
              </div>

              {/* Status Bar */}
              <div className="flex items-center gap-3 bg-[#0D121D] border border-white/10 rounded-xl p-3">
                <div className="text-right">
                  <div className="text-[10px] text-slate-400 uppercase tracking-wider">Sources in view · {sourceCount}</div>
                  <div className="text-xs font-medium text-[#8c6833] flex items-center justify-end gap-1">
                    <Activity className="w-3 h-3 animate-pulse" /> Checked: {lastUpdated}
                  </div>
                </div>
                <button
                  onClick={() => fetchNews(activeFilter)}
                  disabled={isLoading}
                  className="p-2 rounded-lg bg-white hover:bg-[#f4f2ed] border border-[#dedbd4] text-slate-600 transition-colors"
                  title="Force Refresh"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#D4AF37]' : ''}`} />
                </button>
              </div>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pt-8 pb-2 scrollbar-none">
              <span className="text-xs text-slate-400 flex items-center gap-1 mr-2 uppercase tracking-wider font-semibold">
                <Filter className="w-3.5 h-3.5" /> Markets:
              </span>
              {[
                { id: "all", label: "All news" },
                { id: "central_banks", label: "Central Banks" },
                { id: "majors", label: "Forex" },
                { id: "gold", label: "Gold (XAUUSD)" },
                { id: "commodities", label: "Commodities & Energy" },
                { id: "crypto", label: "Crypto" },
                { id: "regulation", label: "Regulation & Risk" },
                { id: "other", label: "Other" },
                { id: "high_impact", label: "High impact" }
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveFilter(tab.id as CategoryFilter)}
                  className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap ${
                    activeFilter === tab.id
                      ? "bg-[#17212B] text-white border border-[#17212B] font-semibold"
                      : "bg-white text-slate-600 border border-[#dedbd4] hover:border-[#B08A4B] hover:text-[#17212B]"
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
              {news.map((item, index) => (
                <article
                  key={item.id}
                  className="border-b border-[#d9d6cf] py-6 first:pt-0 group"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2">
                      {item.impact && getImpactBadge(item.impact)}
                      <span className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded ${getCategoryTone(item.category)}`}>
                        {item.category}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      {item.bias && getBiasIcon(item.bias)}
                      <span className="text-xs text-slate-500 font-mono flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {formatPublishedAt(item.timestamp)}
                      </span>
                    </div>
                  </div>

                  {item.imageUrl && (
                    <div className="mb-4 mt-2">
                      <img src={item.imageUrl} alt="" loading="lazy" className="max-h-64 w-full rounded-lg object-cover" referrerPolicy="no-referrer" />
                      {item.imageAttribution && (
                        <span className="block text-[10px] text-slate-500 font-mono mt-1 px-1">
                          Provenance: {item.imageAttribution}
                        </span>
                      )}
                    </div>
                  )}
                  <h3 className="text-lg font-semibold text-[#17212B] group-hover:text-[#9A7437] transition-colors leading-snug">
                    {item.headline}
                  </h3>

                  <p className="text-sm text-slate-600 mt-2.5 leading-relaxed font-sans">
                    {item.summary}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-4 mt-4 pt-4 border-t border-[#e4e0d8] text-xs text-slate-500">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500">Reporting source:</span>
                      <span className="text-slate-300 font-semibold">{item.source}</span>
                      {item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-[#D4AF37] hover:text-white">Original source ↗</a>}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-500">Related:</span>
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
                <div className="text-center py-16 bg-white border border-[#dedbd4]">
                  <Radar className="w-8 h-8 text-slate-500 mx-auto mb-3" />
                  <p className="text-slate-400 text-sm">No recent source-verified news is available. The wire will populate when the feed collector has fresh records.</p>
                </div>
              )}
            </div>

            <aside className="space-y-6">
              <section className="border-t-2 border-[#B08A4B] bg-white p-5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D6B46A]">Editorial standards</div>
                <h2 className="mt-3 text-xl font-semibold leading-tight text-[#17212B]">Every update needs a source.</h2>
                <p className="mt-3 text-sm leading-6 text-slate-600">We show the originating publisher, original link and publication time when supplied. IFXTrades commentary is kept distinct from publisher reporting. Missing source details are not guessed.</p>
                <Link to="/research" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#D6B46A] hover:text-white">How we cover markets <ArrowRight className="h-4 w-4" /></Link>
              </section>
              <section className="border-t border-[#dedbd4] pt-5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">Trader community</div>
                <h2 className="mt-3 text-xl font-semibold leading-tight text-white">Discuss what the news means.</h2>
                <p className="mt-3 text-sm leading-6 text-slate-600">Join market discussions with other traders. Community opinions are separate from source reporting.</p>
                <Link to="/community" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#D6B46A] hover:text-white">Open community <ArrowRight className="h-4 w-4" /></Link>
              </section>
              <section className="border-t border-white/20 pt-5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">Sources in this feed</div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {Array.from(new Set(news.map(item => item.source).filter(source => source && source !== "Source not identified"))).slice(0, 8).map(source => <span key={source} className="border border-[#dedbd4] bg-white px-2.5 py-1.5 text-xs text-slate-600">{source}</span>)}
                  {sourceCount === 0 && <span className="text-sm text-slate-500">No publisher records in this feed response.</span>}
                </div>
              </section>
            </aside>
          </div>
        </section>
      </div>
    </>
  );
};

export default Intelligence;
