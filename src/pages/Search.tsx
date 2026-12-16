import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Calculator,
  Clock,
  FileText,
  Radio,
  Search as SearchIcon,
  X,
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { PageHero } from "../components/institutional/PageHero";
import { tracker } from "../core/tracker";
import {
  QUICK_DESK_DESTINATIONS,
  SEARCH_HISTORY_EVENT,
  SEARCH_HISTORY_STORAGE_KEY,
  clearRecentSearches,
  getRecentSearches,
  recordSearchQuery,
  removeSearchQuery,
} from "../lib/searchHistory";

interface SearchHit {
  id: string;
  type: "intelligence" | "blog" | "calculator" | "broker" | "academy";
  title: string;
  summary: string;
  url: string;
  badge?: string;
}

const STATIC_TOOLS: SearchHit[] = [
  {
    id: "tool-journal",
    type: "academy",
    title: "Tradebook Pro ($10/mo)",
    summary: "MT5 execution log, MAE/MFE analytics, session matrix, and risk guardrails.",
    url: "/journal",
    badge: "Tradebook",
  },
  {
    id: "calc-crypto",
    type: "calculator",
    title: "Crypto Leverage & Liquidation Calculator",
    summary: "Calculate BTC, ETH, and SOL futures liquidation buffers, position size, and net ROE.",
    url: "/calculators/crypto",
    badge: "Calculators",
  },
  {
    id: "calc-lot",
    type: "calculator",
    title: "XAUUSD & Forex Position Size Calculator",
    summary: "Compute lot size from stop distance, account balance, and risk percentage.",
    url: "/calculators/lot/xauusd",
    badge: "Calculators",
  },
  {
    id: "calc-prop",
    type: "calculator",
    title: "Prop-Firm Drawdown Survival Calculator",
    summary: "Check daily 4.5% and max trailing drawdown limits before placing trades.",
    url: "/calculators/drawdown",
    badge: "Calculators",
  },
  {
    id: "tool-auditor",
    type: "calculator",
    title: "Strategy Risk Auditor",
    summary: "Check MQL4, MQL5, Python, or PineScript code for martingale, stop-loss, and slippage hazards.",
    url: "/auditor",
    badge: "Auditor",
  },
  {
    id: "tool-calendar",
    type: "intelligence",
    title: "Forex Economic Calendar",
    summary: "CPI, FOMC, NFP, ECB, and BoJ policy release schedule with countdowns.",
    url: "/calendar",
    badge: "Calendar",
  },
  {
    id: "tool-academy",
    type: "academy",
    title: "Trading Courses",
    summary: "Structured lessons on liquidity structure, macro yields, and drawdown rules.",
    url: "/academy",
    badge: "Courses",
  },
  {
    id: "tool-webinars",
    type: "academy",
    title: "Live Webinars & Briefings",
    summary: "Upcoming macro briefings and strategy risk sessions.",
    url: "/webinars",
    badge: "Webinars",
  },
];

const FILTER_TABS: ReadonlyArray<{ id: "all" | SearchHit["type"]; label: string }> = [
  { id: "all", label: "All results" },
  { id: "intelligence", label: "Intelligence" },
  { id: "blog", label: "Articles" },
  { id: "calculator", label: "Calculators" },
  { id: "academy", label: "Courses" },
];

export const Search: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const initialQuery = params.get("q") || "";
  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<"all" | SearchHit["type"]>("all");
  const [remoteHits, setRemoteHits] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => getRecentSearches());
  const lastRecordedUrlQueryRef = useRef<string>("");

  useEffect(() => {
    const urlQuery = (params.get("q") || "").trim();
    setQuery(urlQuery);
    if (urlQuery && urlQuery.toLowerCase() !== lastRecordedUrlQueryRef.current.toLowerCase()) {
      lastRecordedUrlQueryRef.current = urlQuery;
      setRecentSearches(recordSearchQuery(urlQuery));
    }
  }, [params]);

  useEffect(() => {
    const syncHistory = () => setRecentSearches(getRecentSearches());
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === SEARCH_HISTORY_STORAGE_KEY) {
        syncHistory();
      }
    };
    window.addEventListener(SEARCH_HISTORY_EVENT, syncHistory);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(SEARCH_HISTORY_EVENT, syncHistory);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    const q = query.trim();
    const controller = new AbortController();
    setLoading(true);

    const debounceId = window.setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}`, {
        headers: { Accept: "application/json" },
        signal: controller.signal,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (controller.signal.aborted) return;
          const rows = Array.isArray(json?.data) ? (json.data as SearchHit[]) : [];
          setRemoteHits(rows);
        })
        .catch(() => {
          if (!controller.signal.aborted) setRemoteHits([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, q ? 160 : 0);

    return () => {
      window.clearTimeout(debounceId);
      controller.abort();
    };
  }, [query]);

  const combined = useMemo(() => {
    const q = query.trim().toLowerCase();

    const destinationHits: SearchHit[] = QUICK_DESK_DESTINATIONS.filter((dest) => {
      if (!q) return true;
      return `${dest.label} ${dest.summary} ${dest.keywords}`.toLowerCase().includes(q);
    }).map((dest) => ({
      id: dest.id,
      type: dest.type,
      title: dest.label,
      summary: dest.summary,
      url: dest.url,
      badge: dest.type === "intelligence" ? "Markets" : dest.type === "calculator" ? "Tools" : "Desk",
    }));

    const matchedStatic = STATIC_TOOLS.filter(
      (item) =>
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        (item.badge || "").toLowerCase().includes(q)
    );

    const seenUrls = new Set<string>();
    const merged: SearchHit[] = [];
    for (const item of [...remoteHits, ...matchedStatic, ...destinationHits]) {
      if (!item?.url || seenUrls.has(item.url)) continue;
      seenUrls.add(item.url);
      merged.push(item);
    }

    return merged.filter((item) => (filter === "all" ? true : item.type === filter));
  }, [remoteHits, query, filter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim();
    if (cleaned) {
      lastRecordedUrlQueryRef.current = cleaned;
      setRecentSearches(recordSearchQuery(cleaned));
      void tracker.track("site_search", { query: cleaned, filter });
      setParams({ q: cleaned });
      return;
    }
    lastRecordedUrlQueryRef.current = "";
    setParams({});
  };

  const handleApplyRecent = (term: string) => {
    lastRecordedUrlQueryRef.current = term;
    setQuery(term);
    setRecentSearches(recordSearchQuery(term));
    void tracker.track("site_search", { query: term, filter, source: "search_page_recent_chip" });
    setParams({ q: term });
  };

  const handleRemoveRecent = (term: string) => {
    setRecentSearches(removeSearchQuery(term));
  };

  const handleClearRecent = () => {
    clearRecentSearches();
    setRecentSearches([]);
  };

  const handleResultClick = () => {
    const cleaned = query.trim();
    if (cleaned.length >= 2 && cleaned.toLowerCase() !== lastRecordedUrlQueryRef.current.toLowerCase()) {
      lastRecordedUrlQueryRef.current = cleaned;
      setRecentSearches(recordSearchQuery(cleaned));
    }
  };

  const iconFor = (type: SearchHit["type"]) => {
    switch (type) {
      case "intelligence":
        return <Radio className="h-4 w-4 text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600" strokeWidth={1.5} />;
      case "calculator":
        return <Calculator className="h-4 w-4 text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600" strokeWidth={1.5} />;
      case "academy":
        return <BookOpen className="h-4 w-4 text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600" strokeWidth={1.5} />;
      default:
        return <FileText className="h-4 w-4 text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600" strokeWidth={1.5} />;
    }
  };

  return (
    <>
      <PageMeta
        title={query.trim() ? `Search: ${query.trim()} | IFXTrades` : "Search Briefings, Calculators & Courses | IFXTrades"}
        description="Search IFXTrades market intelligence briefings, forex and crypto calculators, structured courses, and Tradebook tools."
        path="/search"
      />
      <div className="min-h-screen bg-transparent pb-24 text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
        <PageHero
          eyebrow="Site search"
          title="Search briefings,"
          accentTitle="tools and courses"
          description="Find market briefings, forex and crypto calculators, courses, and Tradebook tools."
          bottomSlot={
            <div className="space-y-4">
              <form onSubmit={handleSubmit} className="relative flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <SearchIcon
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-500"
                    strokeWidth={1.5}
                  />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search pairs, news, tools, courses"
                    aria-label="Search pairs, news, tools, courses"
                    className="w-full rounded-lg border border-white/15 bg-[#0B101B] py-2.5 pl-10 pr-4 text-base sm:text-sm text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500 [[data-theme=pearl]_&]:focus:border-[#9A6F0C]"
                  />
                </div>
                <button
                  type="submit"
                  className="fi-btn-gold inline-flex h-11 shrink-0 items-center justify-center rounded-lg bg-[#D4AF37] px-5 text-sm font-semibold text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] cursor-pointer"
                >
                  Search
                </button>
              </form>

              {recentSearches.length > 0 && (
                <div className="space-y-2" aria-label="Recent searches">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                      Recent searches
                    </span>
                    <button
                      type="button"
                      onClick={handleClearRecent}
                      className="text-xs font-medium text-[#9CA3AF] transition-colors duration-150 hover:text-[#F8FAFC] cursor-pointer [[data-theme=pearl]_&]:text-slate-600 [[data-theme=pearl]_&]:hover:text-slate-900"
                    >
                      Clear all
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {recentSearches.map((term) => (
                      <div
                        key={term}
                        className="inline-flex max-w-full items-center rounded-lg border border-white/[0.12] bg-[#0B101B] text-xs text-[#D1D5DB] transition-colors duration-150 hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-800 [[data-theme=pearl]_&]:hover:border-[#9A6F0C]/50"
                      >
                        <button
                          type="button"
                          onClick={() => handleApplyRecent(term)}
                          className="inline-flex min-w-0 items-center gap-1.5 py-1.5 pl-2.5 pr-1.5 font-medium transition-colors duration-150 hover:text-[#F8FAFC] cursor-pointer [[data-theme=pearl]_&]:hover:text-slate-950"
                        >
                          <Clock
                            className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-500"
                            strokeWidth={1.5}
                          />
                          <span className="max-w-[200px] truncate">{term}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveRecent(term)}
                          aria-label={`Remove ${term} from recent searches`}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-r-lg text-[#9CA3AF] transition-colors duration-150 hover:bg-white/[0.06] hover:text-[#F8FAFC] cursor-pointer [[data-theme=pearl]_&]:text-slate-500 [[data-theme=pearl]_&]:hover:bg-slate-100 [[data-theme=pearl]_&]:hover:text-slate-900"
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2" role="group" aria-label="Filter search results">
                {FILTER_TABS.map((tab) => {
                  const active = filter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilter(tab.id)}
                      aria-pressed={active}
                      className={`inline-flex h-9 items-center rounded-lg border px-3 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                        active
                          ? "fi-btn-gold border-[#D4AF37] bg-[#D4AF37] font-semibold text-[#05070B] hover:bg-[#E6C25A]"
                          : "border-white/[0.12] bg-[#0B101B] text-[#D1D5DB] hover:border-[#D4AF37]/45 hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:border-[#9A6F0C]/50 [[data-theme=pearl]_&]:hover:text-slate-900"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>
          }
        />

        <div className="mx-auto max-w-5xl space-y-6 px-4 pt-6 sm:px-6 lg:px-8">
          <section aria-label="Search results" className="space-y-3">
            {loading && combined.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.10] bg-[#0B101B] p-10 text-center text-sm text-[#D1D5DB] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700">
                Searching index...
              </div>
            ) : combined.length === 0 ? (
              <div className="space-y-3 rounded-2xl border border-white/[0.10] bg-[#0B101B] p-10 text-center [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                <p className="text-sm text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  No entries matched &ldquo;{query.trim()}&rdquo;.
                </p>
                <div className="flex flex-wrap justify-center gap-4">
                  <Link
                    to="/intelligence"
                    className="text-sm font-medium text-[#E6C25A] underline underline-offset-4 [[data-theme=pearl]_&]:text-[#7C5806]"
                  >
                    Browse Market Intelligence
                  </Link>
                  <Link
                    to="/calculators"
                    className="text-sm font-medium text-[#38BDF8] underline underline-offset-4 [[data-theme=pearl]_&]:text-[#0369A1]"
                  >
                    Open Forex Calculators
                  </Link>
                </div>
              </div>
            ) : (
              combined.map((item) => (
                <Link
                  key={`${item.type}-${item.url}`}
                  to={item.url}
                  onClick={handleResultClick}
                  className="group block rounded-2xl border border-white/[0.10] bg-[#0B101B] p-5 transition-colors duration-150 hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:hover:border-[#9A6F0C]/55"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2 text-xs font-medium text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                        {iconFor(item.type)}
                        <span>{item.badge || item.type}</span>
                      </div>
                      <h2 className="text-base font-semibold text-[#F8FAFC] transition-colors duration-150 group-hover:text-[#E6C25A] sm:text-lg [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:group-hover:text-[#7C5806]">
                        {item.title}
                      </h2>
                      <p className="line-clamp-2 text-sm text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                        {item.summary}
                      </p>
                    </div>
                    <ArrowRight
                      className="mt-1 h-4 w-4 shrink-0 text-[#9CA3AF] transition-colors duration-150 group-hover:text-[#E6C25A] [[data-theme=pearl]_&]:text-slate-500 [[data-theme=pearl]_&]:group-hover:text-[#7C5806]"
                      strokeWidth={1.5}
                    />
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
