import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Radar, Activity, TrendingUp, TrendingDown, Minus, Clock, Filter,
  RefreshCw, ExternalLink, ArrowRight, BookOpen, ShieldCheck, AlertCircle
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { BlogComments } from "../components/blog/BlogComments";

interface MacroNewsItem {
  id: string;
  headline: string;
  summary: string;
  category: "gold" | "majors" | "crypto" | "macro";
  impact: "HIGH" | "MEDIUM" | "LOW" | null;
  source: string;
  sourceUrl: string;
  imageUrl?: string;
  timestamp: string;
  relatedSymbols: string[];
  bias: "BULLISH" | "BEARISH" | "NEUTRAL" | null;
}

type CategoryFilter = "all" | "gold" | "majors" | "crypto" | "high_impact";

const isHttpUrl = (value: unknown): value is string => {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
};

const macroCommentSlug = (item: MacroNewsItem): string => {
  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return `macro-${normalize(item.headline).slice(0, 110)}-${normalize(item.id).slice(0, 36)}`
    .slice(0, 180).replace(/-+$/g, "");
};

export const Intelligence: React.FC = () => {
  const [news, setNews] = useState<MacroNewsItem[]>([]);
  const [activeFilter, setActiveFilter] = useState<CategoryFilter>("all");
  const [isLoading, setIsLoading] = useState(true);
  const [lastChecked, setLastChecked] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchNews = async (category: CategoryFilter) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const param = category === "all" ? "" : `?category=${encodeURIComponent(category)}`;
      const response = await fetch(`/api/news${param}`, { headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error(`News endpoint returned ${response.status}`);
      const json = await response.json();
      const rows = Array.isArray(json.news) ? json.news : Array.isArray(json.data) ? json.data : [];
      const normalized = rows.flatMap((item: any, index: number) => {
        const headline = String(item.headline || item.title || "").trim();
        const summary = String(item.summary || item.description || item.content || "").trim();
        const source = String(item.source || item.source_name || "").trim();
        const sourceUrl = item.sourceUrl || item.source_url;
        const timestamp = String(item.timestamp || item.published_at || "").trim();
        if (!headline || !summary || !source || !isHttpUrl(sourceUrl) || !Number.isFinite(Date.parse(timestamp))) return [];

        const rawCategory = String(item.category || "macro").toLowerCase();
        const rawImpact = String(item.impact || "").toUpperCase();
        const rawBias = String(item.bias || item.sentiment || "").toUpperCase();
        const symbols = Array.isArray(item.relatedSymbols) ? item.relatedSymbols
          : Array.isArray(item.related_symbols) ? item.related_symbols
          : Array.isArray(item.affected_pairs) ? item.affected_pairs : [];

        const imageUrl = isHttpUrl(item.imageUrl || item.image_url) ? (item.imageUrl || item.image_url) : undefined;
        return [{
          id: String(item.id || item.external_id || `${sourceUrl}-${timestamp}-${index}`),
          headline,
          summary,
          category: (rawCategory.includes("gold") ? "gold"
            : rawCategory.includes("crypto") ? "crypto"
            : rawCategory.includes("major") || rawCategory.includes("forex") ? "majors" : "macro") as MacroNewsItem["category"],
          impact: (["HIGH", "MEDIUM", "LOW"].includes(rawImpact) ? rawImpact : null) as MacroNewsItem["impact"],
          source,
          sourceUrl,
          imageUrl,
          timestamp,
          relatedSymbols: symbols.filter((value: unknown): value is string => typeof value === "string"),
          bias: (["BULLISH", "BEARISH", "NEUTRAL"].includes(rawBias) ? rawBias : null) as MacroNewsItem["bias"]
        }];
      });
      setNews(normalized);
      setLastChecked(new Date().toISOString());
    } catch {
      setNews([]);
      setLoadError("The source feed could not be reached. No sample headlines, impact labels or market bias are being substituted.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void fetchNews(activeFilter);
  }, [activeFilter]);

  const visibleNews = activeFilter === "high_impact"
    ? news.filter(item => item.impact === "HIGH")
    : news;

  return (
    <>
      <PageMeta
        title="Market intelligence and source-linked news | IFXTrades"
        description="Explore source-linked market headlines and commentary from the IFXTrades intelligence feed. Source details and timestamps are required; missing values are not inferred."
        path="/intelligence"
        keywords={["market intelligence", "source-linked forex news", "macro market headlines", "trading research"]}
      />
      <div className="ifx-editorial min-h-screen pb-24">
        <section className="px-6 sm:px-10 pt-16 md:pt-24 pb-14 border-b ifx-rule">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-5 mb-8">
              <p className="ifx-kicker flex items-center gap-2"><Radar size={15} /> Market intelligence</p>
              <div className="flex items-center gap-3 text-xs" style={{ color: "var(--ifx-editorial-muted)" }}>
                <span className="flex items-center gap-2"><Activity size={14} /> {isLoading ? "Checking source feed" : loadError ? "Feed unavailable" : "Feed checked"}</span>
                <button type="button" onClick={() => void fetchNews(activeFilter)} disabled={isLoading} aria-label="Refresh market intelligence feed" className="ifx-button-secondary !w-auto !min-h-9 !px-3 disabled:opacity-50">
                  <RefreshCw size={13} className={isLoading ? "animate-spin" : ""} />
                </button>
              </div>
            </div>
            <h1 className="ifx-display text-5xl sm:text-6xl lg:text-8xl leading-[.96] max-w-6xl mb-7">Market context, with sources attached.</h1>
            <p className="max-w-3xl text-base sm:text-lg leading-relaxed" style={{ color: "var(--ifx-editorial-muted)" }}>
              Browse source-linked headlines and market commentary. Impact labels and directional views appear only when provided by the underlying record; they are not generated from missing fields.
            </p>
            {lastChecked && !loadError && <p className="text-xs mt-5" style={{ color: "var(--ifx-editorial-muted)" }}>Feed checked {new Date(lastChecked).toLocaleString()}</p>}
          </div>
        </section>

        <section className="px-6 sm:px-10 py-10">
          <div className="max-w-7xl mx-auto">
            <div className="flex items-center gap-2 overflow-x-auto pb-4" aria-label="Filter market headlines">
              <span className="ifx-kicker mr-2 flex items-center gap-2"><Filter size={13} /> Filter</span>
              {[
                { id: "all", label: "All items" },
                { id: "gold", label: "Gold" },
                { id: "majors", label: "Major FX" },
                { id: "crypto", label: "Digital assets" },
                { id: "high_impact", label: "High impact" }
              ].map(filter => (
                <button key={filter.id} type="button" onClick={() => setActiveFilter(filter.id as CategoryFilter)} aria-pressed={activeFilter === filter.id} className={activeFilter === filter.id ? "ifx-button-primary !w-auto !min-h-9 !px-4" : "ifx-button-secondary !w-auto !min-h-9 !px-4"}>
                  {filter.label}
                </button>
              ))}
            </div>

            {loadError ? (
              <div className="ifx-panel p-8" role="alert">
                <div className="flex items-center gap-2 font-semibold mb-3"><AlertCircle size={18} /> Source feed unavailable</div>
                <p className="text-sm leading-7" style={{ color: "var(--ifx-editorial-muted)" }}>{loadError}</p>
              </div>
            ) : isLoading ? (
              <div className="ifx-panel p-8 text-sm" style={{ color: "var(--ifx-editorial-muted)" }}>Loading source-linked items…</div>
            ) : visibleNews.length ? (
              <div className="grid lg:grid-cols-2 gap-4">
                {visibleNews.map(item => (
                  <article key={item.id} className="ifx-panel p-6 sm:p-8">
                    <div className="flex items-center justify-between gap-3 mb-5">
                      <span className="ifx-kicker">{item.category.replaceAll("_", " ")}</span>
                      {item.impact && <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--ifx-editorial-copper-dark)" }}>{item.impact} impact</span>}
                    </div>
                    <h2 className="ifx-display text-2xl sm:text-3xl mb-4">{item.headline}</h2>
                    <p className="text-sm leading-7 mb-6" style={{ color: "var(--ifx-editorial-muted)" }}>{item.summary}</p>
                    {item.imageUrl && <img src={item.imageUrl} alt="" loading="lazy" className="mb-5 max-h-60 w-full rounded-xl object-cover" referrerPolicy="no-referrer" />}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t ifx-rule pt-4 text-xs" style={{ color: "var(--ifx-editorial-muted)" }}>
                      <span className="flex items-center gap-2"><Clock size={13} /> {new Date(item.timestamp).toLocaleString()}</span>
                      {item.bias && <span className="flex items-center gap-1">{item.bias === "BULLISH" ? <TrendingUp size={13} /> : item.bias === "BEARISH" ? <TrendingDown size={13} /> : <Minus size={13} />}{item.bias}</span>}
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs" style={{ color: "var(--ifx-editorial-muted)" }}>Source: {item.source}</span>
                      <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="ifx-link inline-flex items-center gap-2">Original source <ExternalLink size={13} /></a>
                    </div>
                    {item.relatedSymbols.length > 0 && <p className="mt-4 text-[11px]" style={{ color: "var(--ifx-editorial-muted)" }}>Related instruments: {item.relatedSymbols.join(", ")}</p>}
                    <BlogComments postSlug={macroCommentSlug(item)} collapsible />
                  </article>
                ))}
              </div>
            ) : (
              <div className="ifx-panel p-8 sm:p-10">
                <p className="ifx-kicker mb-3">No matching source records</p>
                <h2 className="ifx-display text-3xl mb-3">There is no qualifying item to show.</h2>
                <p className="text-sm leading-7" style={{ color: "var(--ifx-editorial-muted)" }}>The feed is empty for this filter, or records did not contain a headline, summary, source URL and valid publication time. We do not fill missing impact or directional fields with guesses.</p>
              </div>
            )}
          </div>
        </section>

        <section className="px-6 sm:px-10 pb-8">
          <div className="max-w-7xl mx-auto grid md:grid-cols-2 gap-4">
            <div className="ifx-dark-panel p-7 sm:p-9">
              <p className="ifx-kicker !text-[#d29a70] flex items-center gap-2 mb-4"><ShieldCheck size={15} /> Risk and automation</p>
              <h2 className="ifx-display text-2xl mb-3">Check the actual workflow before relying on it.</h2>
              <p className="text-sm leading-7 text-white/65">Automation, trading rules and execution safeguards depend on the platform, broker, configuration and account permissions. This feed does not imply that an MT5 news lock or automatic order control is active.</p>
              <Link to="/algorithms" className="mt-5 inline-flex items-center gap-2 text-xs text-[#d29a70] hover:underline">Review algorithm resources <ArrowRight size={13} /></Link>
            </div>
            <div className="ifx-panel p-7 sm:p-9">
              <p className="ifx-kicker flex items-center gap-2 mb-4"><BookOpen size={15} /> Further reading</p>
              <h2 className="ifx-display text-2xl mb-3">Research beyond the headline.</h2>
              <p className="text-sm leading-7 mb-5" style={{ color: "var(--ifx-editorial-muted)" }}>Read longer-form market commentary and the source-backed editorial archive.</p>
              <Link to="/research" className="ifx-link inline-flex items-center gap-2">Open research archive <ArrowRight size={13} /></Link>
            </div>
          </div>
        </section>
      </div>
    </>
  );
};

export default Intelligence;
