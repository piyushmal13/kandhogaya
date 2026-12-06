import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search as SearchIcon, ArrowRight, FileText, Calculator, Radio, BookOpen } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { PageHero } from "../components/institutional/PageHero";
import { tracker } from "../core/tracker";

interface SearchHit {
  id: string;
  type: "intelligence" | "blog" | "calculator" | "academy";
  title: string;
  summary: string;
  url: string;
  badge?: string;
}

const STATIC_TOOLS: SearchHit[] = [
  { id: "tool-journal", type: "academy", title: "IFX Tradebook Pro ($10/mo)", summary: "Automated MT5 execution journal, MAE/MFE optimizer, Killzone leakage matrix, session debriefs, and Risk Guard EA.", url: "/journal", badge: "Product" },
  { id: "calc-crypto", type: "calculator", title: "Crypto Leverage & Liquidation Calculator", summary: "Calculate exact BTC, ETH & SOL futures liquidation buffer, position sizing, and fee-adjusted net ROE.", url: "/calculators/crypto", badge: "Crypto" },
  { id: "calc-lot", type: "calculator", title: "XAUUSD & Forex Position Size Calculator", summary: "Compute exact lot sizing from stop distance, account balance, and risk percentage.", url: "/calculators/lot/xauusd", badge: "Calculator" },
  { id: "calc-prop", type: "calculator", title: "Prop-Firm Drawdown Survival Calculator", summary: "Verify daily <4.5% and max trailing drawdown risk limits before trading.", url: "/calculators/drawdown", badge: "Calculator" },
  { id: "tool-auditor", type: "calculator", title: "Free Strategy Risk Auditor", summary: "Paste MQL4, MQL5, Python, or PineScript code to check martingale, SL, and slippage hazards.", url: "/auditor", badge: "Free Tool" },
  { id: "tool-calendar", type: "academy", title: "High-Impact Forex Economic Calendar", summary: "Track CPI, FOMC, NFP, ECB, and BoJ policy release times with countdowns.", url: "/calendar", badge: "Calendar" },
  { id: "tool-academy", type: "academy", title: "Structured Quantitative Trading Academy", summary: "Sequential lesson-by-lesson curriculum on liquidity structure, macro yields, and strict prop drawdown rules.", url: "/academy", badge: "Academy" },
  { id: "tool-webinars", type: "academy", title: "Live Institutional Webinars & Briefings", summary: "Join upcoming live macro briefings and technical algorithm risk sessions.", url: "/webinars", badge: "Webinars" },
];

export const Search: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const initialQuery = params.get("q") || "";
  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<"all" | SearchHit["type"]>("all");
  const [remoteHits, setRemoteHits] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setQuery(params.get("q") || "");
  }, [params]);

  useEffect(() => {
    const q = query.trim();
    let active = true;
    setLoading(true);
    fetch(`/api/search?q=${encodeURIComponent(q)}`, { headers: { Accept: "application/json" } })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active) return;
        const rows = Array.isArray(json?.data) ? json.data : [];
        setRemoteHits(rows);
      })
      .catch(() => {
        if (active) setRemoteHits([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query]);

  const combined = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedStatic = STATIC_TOOLS.filter((item) =>
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q) ||
      (item.badge || "").toLowerCase().includes(q)
    );
    const seenUrls = new Set<string>();
    const merged: SearchHit[] = [];
    for (const item of [...remoteHits, ...matchedStatic]) {
      if (!seenUrls.has(item.url)) {
        seenUrls.add(item.url);
        merged.push(item);
      }
    }
    return merged.filter((item) => (filter === "all" ? true : item.type === filter));
  }, [remoteHits, query, filter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim();
    if (cleaned) {
      void tracker.track("site_search", { query: cleaned, filter });
    }
    setParams(cleaned ? { q: cleaned } : {});
  };

  const iconFor = (type: SearchHit["type"]) => {
    switch (type) {
      case "intelligence":
        return <Radio className="w-4 h-4 text-[#D4AF37]" />;
      case "calculator":
        return <Calculator className="w-4 h-4 text-[#38BDF8]" />;
      case "academy":
        return <BookOpen className="w-4 h-4 text-[#D4AF37]" />;
      default:
        return <FileText className="w-4 h-4 text-slate-300" />;
    }
  };

  return (
    <>
      <PageMeta
        title={query.trim() ? `Search: ${query.trim()} | IFXTrades` : "Search Intelligence, Calculators & Academy | IFXTrades"}
        description="Search across IFXTrades macro market intelligence briefings, quantitative research, 11 forex & crypto calculators, structured academy lessons, and Tradebook tools."
        path="/search"
      />
      <div className="min-h-screen bg-transparent text-[#F8FAFC] pb-24">
        <PageHero
          eyebrow="Universal Desk Search"
          title="Search Market Briefings,"
          accentTitle="Tools & Academy"
          description="Search across macro briefings, quantitative studies, 11 forex & crypto calculators, structured lessons, and Tradebook tools."
          bottomSlot={
            <div className="space-y-4">
              <form onSubmit={handleSubmit} className="relative flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <SearchIcon className="w-4 h-4 text-[#94A3B8] absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search XAUUSD, BTCUSD, FOMC, CPI, Risk Auditor, Tradebook..."
                    className="w-full rounded-xl border border-white/20 bg-[#0E1628] pl-11 pr-4 py-3 text-sm text-white placeholder:text-[#94A3B8] focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="fi-btn-gold px-6 py-3 rounded-xl bg-[#D4AF37] hover:bg-[#E6C25A] text-[#05070B] text-xs font-bold uppercase tracking-wider cursor-pointer shrink-0 transition-colors"
                >
                  Search Desk
                </button>
              </form>

              <div className="flex flex-wrap gap-2">
                {(["all", "intelligence", "blog", "calculator", "academy"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilter(tab)}
                    className={`px-3.5 py-1.5 rounded-full font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer ${
                      filter === tab
                        ? "fi-btn-gold bg-[#D4AF37] text-[#05070B] font-bold hover:bg-[#E6C25A]"
                        : "border border-white/15 bg-[#0E1628] text-[#CBD5E1] hover:border-[#D4AF37]/40 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:hover:text-[#0F172A]"
                    }`}
                  >
                    {tab === "all" ? "All Results" : tab}
                  </button>
                ))}
              </div>
            </div>
          }
        />

        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
          <section aria-label="Search results" className="space-y-3">
            {loading && combined.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.12] bg-[#0E1628] p-10 text-center font-mono text-xs text-[#CBD5E1] [[data-theme=pearl]_&]:border-slate-200 shadow-[var(--shadow-card)]">
                Searching index...
              </div>
            ) : combined.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.12] bg-[#0E1628] p-10 text-center space-y-3 [[data-theme=pearl]_&]:border-slate-200 shadow-[var(--shadow-card)]">
                <p className="text-sm text-[#CBD5E1]">
                  No indexed entries matched &ldquo;{query}&rdquo;.
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  <Link to="/intelligence" className="text-xs font-mono font-semibold text-[#D4AF37] underline">
                    Browse Market Intelligence
                  </Link>
                  <Link to="/calculators" className="text-xs font-mono font-semibold text-[#38BDF8] underline">
                    Open Forex Calculators
                  </Link>
                </div>
              </div>
            ) : (
              combined.map((item) => (
                <Link
                  key={`${item.type}-${item.url}`}
                  to={item.url}
                  className="group block rounded-2xl border border-white/[0.12] bg-[#0E1628] p-5 hover:border-[#D4AF37]/45 transition-all shadow-[var(--shadow-card)] [[data-theme=pearl]_&]:border-slate-200"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
                        {iconFor(item.type)}
                        <span>{item.badge || item.type}</span>
                      </div>
                      <h2 className="text-base sm:text-lg font-semibold text-white group-hover:text-[#D4AF37] transition-colors">
                        {item.title}
                      </h2>
                      <p className="text-xs sm:text-sm text-[#CBD5E1] line-clamp-2">
                        {item.summary}
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#D4AF37] shrink-0 mt-1 transition-colors" />
                  </div>
                </Link>
              ))
            )}
          </section>
        </div>
      </div>
    </>
  );
};
