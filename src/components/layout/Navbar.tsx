import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Calculator,
  Clock,
  FileText,
  LogOut,
  Menu,
  Radio,
  Search,
  User,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { BRANDING } from "../../constants/branding";
import { useAuth } from "../../contexts/AuthContext";
import { useLanguage } from "../../contexts/LanguageContext";
import { useProStatus } from "../../hooks/useProStatus";
import { tracker } from "../../core/tracker";
import {
  QUICK_DESK_DESTINATIONS,
  SEARCH_HISTORY_EVENT,
  SEARCH_HISTORY_STORAGE_KEY,
  clearRecentSearches,
  getRecentSearches,
  recordSearchQuery,
  removeSearchQuery,
} from "../../lib/searchHistory";

interface QuickSearchHit {
  id: string;
  type: "intelligence" | "blog" | "calculator" | "broker" | "academy";
  title: string;
  summary: string;
  url: string;
  badge?: string;
}

const NAV_LINKS = [
  { name: "Markets", tKey: "nav_market", path: "/intelligence" },
  { name: "Calendar", tKey: "nav_calendar", path: "/calendar" },
  { name: "Tradebook", tKey: "nav_tradebook", path: "/journal" },
  { name: "Calculators", tKey: "nav_calculators", path: "/calculators" },
  { name: "Algo Studio", tKey: "nav_algos", path: "/algorithms/studio" },
  { name: "Webinars", tKey: "nav_webinars", path: "/webinars" },
  { name: "Pricing", tKey: "nav_pricing", path: "/pricing" },
] as const;

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const isProMember = useProStatus();
  const prefersReducedMotion = useReducedMotion();
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [overlayQuery, setOverlayQuery] = useState("");
  const [recentSearches, setRecentSearches] = useState<string[]>(() => getRecentSearches());
  const [overlayRemoteHits, setOverlayRemoteHits] = useState<QuickSearchHit[]>([]);
  const [overlayLoading, setOverlayLoading] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setIsOpen(false);
    setIsSearchOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  const closeSearchOverlay = useCallback(() => {
    setIsSearchOpen(false);
  }, []);

  const openSearchOverlay = useCallback(() => {
    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
      previousFocusRef.current = document.activeElement;
    }
    setIsOpen(false);
    setRecentSearches(getRecentSearches());
    setOverlayQuery("");
    setOverlayRemoteHits([]);
    setOverlayLoading(false);
    setIsSearchOpen(true);
  }, []);

  useEffect(() => {
    if (!isSearchOpen) {
      const prev = previousFocusRef.current;
      if (prev && prev.isConnected) {
        prev.focus();
      }
      previousFocusRef.current = null;
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 16);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeSearchOverlay();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isSearchOpen, closeSearchOverlay]);

  useEffect(() => {
    if (!isSearchOpen) return;
    const q = overlayQuery.trim();
    if (q.length < 2) {
      setOverlayRemoteHits([]);
      setOverlayLoading(false);
      return;
    }

    const controller = new AbortController();
    setOverlayLoading(true);
    const debounceId = window.setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}`, {
        headers: { Accept: "application/json" },
        signal: controller.signal,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (controller.signal.aborted) return;
          const rows = Array.isArray(json?.data) ? (json.data as QuickSearchHit[]) : [];
          setOverlayRemoteHits(rows);
        })
        .catch(() => {
          if (!controller.signal.aborted) setOverlayRemoteHits([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setOverlayLoading(false);
        });
    }, 180);

    return () => {
      window.clearTimeout(debounceId);
      controller.abort();
    };
  }, [isSearchOpen, overlayQuery]);

  const trimmedQuery = overlayQuery.trim();

  const overlayMatches = useMemo(() => {
    if (trimmedQuery.length < 2) return [];
    const qLower = trimmedQuery.toLowerCase();

    const matchedDestinations: QuickSearchHit[] = QUICK_DESK_DESTINATIONS.filter((dest) => {
      const hay = `${dest.label} ${dest.summary} ${dest.keywords}`.toLowerCase();
      return hay.includes(qLower);
    }).map((dest) => ({
      id: dest.id,
      type: dest.type,
      title: dest.label,
      summary: dest.summary,
      url: dest.url,
    }));

    const seenUrls = new Set<string>();
    const combined: QuickSearchHit[] = [];
    for (const item of [...matchedDestinations, ...overlayRemoteHits]) {
      if (!item?.url || seenUrls.has(item.url)) continue;
      seenUrls.add(item.url);
      combined.push(item);
      if (combined.length >= 8) break;
    }
    return combined;
  }, [trimmedQuery, overlayRemoteHits]);

  const navigateFromOverlay = useCallback(
    (targetUrl: string) => {
      previousFocusRef.current = null;
      setIsSearchOpen(false);
      navigate(targetUrl);
    },
    [navigate]
  );

  const handleOverlaySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = overlayQuery.trim();
    if (cleaned) {
      setRecentSearches(recordSearchQuery(cleaned));
      void tracker.track("site_search", { query: cleaned, source: "navbar_overlay" });
      navigateFromOverlay(`/search?q=${encodeURIComponent(cleaned)}`);
      return;
    }
    navigateFromOverlay("/search");
  };

  const handleSelectRecent = (term: string) => {
    setRecentSearches(recordSearchQuery(term));
    void tracker.track("site_search", { query: term, source: "navbar_recent_chip" });
    navigateFromOverlay(`/search?q=${encodeURIComponent(term)}`);
  };

  const handleRemoveRecent = (term: string) => {
    setRecentSearches(removeSearchQuery(term));
  };

  const handleClearRecent = () => {
    clearRecentSearches();
    setRecentSearches([]);
  };

  const handleSelectResult = (hit: QuickSearchHit) => {
    if (trimmedQuery) {
      setRecentSearches(recordSearchQuery(trimmedQuery));
      void tracker.track("site_search", { query: trimmedQuery, selected_url: hit.url, source: "navbar_inline_hit" });
    }
    navigateFromOverlay(hit.url);
  };

  const handleSelectDestination = (url: string) => {
    navigateFromOverlay(url);
  };

  const iconForHit = (type: QuickSearchHit["type"]) => {
    switch (type) {
      case "intelligence":
        return <Radio className="h-4 w-4 shrink-0 text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600" strokeWidth={1.5} />;
      case "calculator":
        return <Calculator className="h-4 w-4 shrink-0 text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600" strokeWidth={1.5} />;
      case "academy":
        return <BookOpen className="h-4 w-4 shrink-0 text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600" strokeWidth={1.5} />;
      default:
        return <FileText className="h-4 w-4 shrink-0 text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600" strokeWidth={1.5} />;
    }
  };

  const labelForType = (type: QuickSearchHit["type"]) => {
    switch (type) {
      case "intelligence":
        return "Intelligence";
      case "calculator":
        return "Calculator";
      case "academy":
        return "Academy";
      case "broker":
        return "Partner";
      default:
        return "Article";
    }
  };

  const openAuth = (mode: "signin" | "signup") => {
    globalThis.dispatchEvent(new CustomEvent("ifx:open-auth", { detail: { mode } }));
  };

  const isLinkActive = (path: string) =>
    location.pathname === path ||
    (path === "/algorithms/studio" && location.pathname.startsWith("/algorithms/")) ||
    (path === "/intelligence" && location.pathname.startsWith("/intelligence")) ||
    (path === "/journal" && location.pathname.startsWith("/journal")) ||
    (path === "/webinars" && location.pathname.startsWith("/webinars")) ||
    (path === "/academy" &&
      (location.pathname.startsWith("/academy") ||
        location.pathname.startsWith("/blog") ||
        location.pathname === "/research")) ||
    (path === "/calculators" && location.pathname.startsWith("/calculators"));

  const getNavLabel = (item: (typeof NAV_LINKS)[number]) => {
    if (item.path === "/algorithms/studio") return item.name;
    const translated = t(item.tKey);
    return translated && translated !== item.tKey ? translated : item.name;
  };

  const searchOverlay = (
    <AnimatePresence>
      {isSearchOpen && (
        <motion.div
          key="ifx-quick-search-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={closeSearchOverlay}
          className="fixed inset-0 z-[9999] flex items-start justify-center bg-[#05070B]/80 px-3 pt-4 pb-6 backdrop-blur-sm sm:px-6 sm:pt-16 [[data-theme=pearl]_&]:bg-slate-900/45"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Search IFXTrades"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-white/[0.12] bg-[#0B101B] text-[#F8FAFC] shadow-[0_24px_64px_rgba(0,0,0,0.65)] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:shadow-[0_24px_64px_rgba(15,23,42,0.18)]"
          >
            <div className="flex items-center gap-2 border-b border-white/[0.08] p-4 [[data-theme=pearl]_&]:border-slate-200">
              <form onSubmit={handleOverlaySubmit} className="flex min-w-0 flex-1 items-center gap-2">
                <div className="relative min-w-0 flex-1">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-500"
                    strokeWidth={1.5}
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={overlayQuery}
                    onChange={(e) => setOverlayQuery(e.target.value)}
                    placeholder="Search pairs, news, tools, courses"
                    aria-label="Search pairs, news, tools, courses"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    className="h-10 w-full rounded-lg border border-white/[0.12] bg-[#05070B] pl-9 pr-9 text-base sm:text-sm text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500 [[data-theme=pearl]_&]:focus:border-[#9A6F0C]"
                  />
                  {overlayQuery.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setOverlayQuery("");
                        searchInputRef.current?.focus();
                      }}
                      aria-label="Clear search text"
                      className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-[#9CA3AF] transition-colors duration-150 hover:bg-white/[0.08] hover:text-[#F8FAFC] cursor-pointer [[data-theme=pearl]_&]:text-slate-500 [[data-theme=pearl]_&]:hover:bg-slate-200 [[data-theme=pearl]_&]:hover:text-slate-900"
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-[#D4AF37] px-3.5 text-xs font-semibold text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] cursor-pointer"
                >
                  Search
                </button>
              </form>
              <button
                type="button"
                onClick={closeSearchOverlay}
                aria-label="Close search"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/[0.10] bg-[#05070B] text-[#D1D5DB] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:text-[#F8FAFC] cursor-pointer [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:border-[#9A6F0C]/50 [[data-theme=pearl]_&]:hover:text-slate-900"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="max-h-[min(68dvh,520px)] space-y-4 overflow-y-auto overscroll-contain p-4">
              {recentSearches.length > 0 && (
                <section aria-label="Recent searches" className="space-y-2">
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
                        className="inline-flex max-w-full items-center rounded-lg border border-white/[0.12] bg-[#05070B] text-xs text-[#D1D5DB] transition-colors duration-150 hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-800 [[data-theme=pearl]_&]:hover:border-[#9A6F0C]/50"
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectRecent(term)}
                          className="inline-flex min-w-0 items-center gap-1.5 py-1.5 pl-2.5 pr-1.5 font-medium transition-colors duration-150 hover:text-[#F8FAFC] cursor-pointer [[data-theme=pearl]_&]:hover:text-slate-950"
                        >
                          <Clock
                            className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-500"
                            strokeWidth={1.5}
                          />
                          <span className="max-w-[180px] truncate">{term}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveRecent(term)}
                          aria-label={`Remove ${term} from recent searches`}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-r-lg text-[#9CA3AF] transition-colors duration-150 hover:bg-white/[0.06] hover:text-[#F8FAFC] cursor-pointer [[data-theme=pearl]_&]:text-slate-500 [[data-theme=pearl]_&]:hover:bg-slate-200 [[data-theme=pearl]_&]:hover:text-slate-900"
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {trimmedQuery.length >= 2 ? (
                <section aria-label="Search matches" className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                      Matches
                    </span>
                    <span className="text-xs text-[#9CA3AF] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
                      {overlayLoading ? "Searching..." : `${overlayMatches.length} found`}
                    </span>
                  </div>

                  {overlayLoading && overlayMatches.length === 0 ? (
                    <div className="rounded-xl border border-white/[0.08] bg-[#05070B] px-4 py-6 text-center text-xs text-[#9CA3AF] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-600">
                      Searching articles, calculators, and courses...
                    </div>
                  ) : overlayMatches.length === 0 ? (
                    <div className="rounded-xl border border-white/[0.08] bg-[#05070B] px-4 py-5 text-center space-y-2 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-[#F5F7FB]">
                      <p className="text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                        No quick matches for &ldquo;{trimmedQuery}&rdquo;.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleSelectRecent(trimmedQuery)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E6C25A] hover:underline cursor-pointer [[data-theme=pearl]_&]:text-[#7C5806]"
                      >
                        <span>Search full index</span>
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {overlayMatches.map((item) => (
                        <button
                          key={`${item.type}-${item.url}`}
                          type="button"
                          onClick={() => handleSelectResult(item)}
                          className="group flex w-full items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#05070B] px-3.5 py-2.5 text-left transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.03] cursor-pointer [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:hover:border-[#9A6F0C]/50 [[data-theme=pearl]_&]:hover:bg-slate-100"
                        >
                          <div className="flex min-w-0 flex-1 items-start gap-3">
                            <span className="mt-0.5 shrink-0">{iconForHit(item.type)}</span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="truncate text-sm font-medium text-[#F8FAFC] group-hover:text-[#E6C25A] [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:group-hover:text-[#7C5806]">
                                  {item.title}
                                </span>
                                <span className="shrink-0 text-xs text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                                  {item.badge || labelForType(item.type)}
                                </span>
                              </div>
                              <p className="mt-0.5 truncate text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                                {item.summary}
                              </p>
                            </div>
                          </div>
                          <ArrowUpRight
                            className="h-4 w-4 shrink-0 text-[#9CA3AF] transition-colors duration-150 group-hover:text-[#E6C25A] [[data-theme=pearl]_&]:text-slate-500 [[data-theme=pearl]_&]:group-hover:text-[#7C5806]"
                            strokeWidth={1.5}
                          />
                        </button>
                      ))}

                      <button
                        type="button"
                        onClick={() => handleSelectRecent(trimmedQuery)}
                        className="mt-1 flex w-full items-center justify-between rounded-lg border border-white/[0.08] bg-transparent px-3.5 py-2 text-xs font-medium text-[#E6C25A] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.03] cursor-pointer [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:text-[#7C5806] [[data-theme=pearl]_&]:hover:border-[#9A6F0C]/50 [[data-theme=pearl]_&]:hover:bg-slate-50"
                      >
                        <span className="truncate">View all results for &ldquo;{trimmedQuery}&rdquo;</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                      </button>
                    </div>
                  )}
                </section>
              ) : (
                <section aria-label="Quick destinations" className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                      Quick destinations
                    </span>
                    {trimmedQuery.length === 1 && (
                      <span className="text-xs text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                        Type 2+ characters for live matches
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {QUICK_DESK_DESTINATIONS.map((dest) => (
                      <button
                        key={dest.id}
                        type="button"
                        onClick={() => handleSelectDestination(dest.url)}
                        className="group flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#05070B] px-3.5 py-2.5 text-left transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.03] cursor-pointer [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:hover:border-[#9A6F0C]/50 [[data-theme=pearl]_&]:hover:bg-slate-100"
                      >
                        <div className="flex min-w-0 items-start gap-2.5">
                          <span className="mt-0.5 shrink-0">{iconForHit(dest.type)}</span>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-[#F8FAFC] group-hover:text-[#E6C25A] [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:group-hover:text-[#7C5806]">
                              {dest.label}
                            </div>
                            <p className="mt-0.5 truncate text-xs text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                              {dest.summary}
                            </p>
                          </div>
                        </div>
                        <ArrowUpRight
                          className="h-4 w-4 shrink-0 text-[#9CA3AF] group-hover:text-[#E6C25A] [[data-theme=pearl]_&]:text-slate-500 [[data-theme=pearl]_&]:group-hover:text-[#7C5806]"
                          strokeWidth={1.5}
                        />
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-white/[0.08] bg-[#05070B]/70 px-4 py-2.5 text-xs text-[#9CA3AF] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-600">
              <div className="hidden sm:flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <kbd className="rounded border border-white/[0.14] bg-[#0B101B] px-1.5 py-0.5 font-mono text-[11px] text-[#D1D5DB] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700">
                    Esc
                  </kbd>
                  <span>Close</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <kbd className="rounded border border-white/[0.14] bg-[#0B101B] px-1.5 py-0.5 font-mono text-[11px] text-[#D1D5DB] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700">
                    Enter
                  </kbd>
                  <span>Search all</span>
                </span>
              </div>
              <Link
                to="/search"
                onClick={() => {
                  previousFocusRef.current = null;
                  closeSearchOverlay();
                }}
                className="ml-auto inline-flex items-center gap-1 font-medium text-[#E6C25A] hover:underline [[data-theme=pearl]_&]:text-[#7C5806]"
              >
                <span>Open full search</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </Link>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <>
    <header
      className={`fi-navbar fixed inset-x-0 top-0 z-40 border-b bg-[#05070B]/95 backdrop-blur-md transition-colors duration-150 [[data-theme=pearl]_&]:bg-white/95 ${
        scrolled
          ? "border-white/[0.14] shadow-[0_6px_24px_rgba(0,0,0,0.32)] [[data-theme=pearl]_&]:border-slate-900/15 [[data-theme=pearl]_&]:shadow-[0_6px_24px_rgba(15,23,42,0.08)]"
          : "border-white/[0.08] [[data-theme=pearl]_&]:border-slate-900/10"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-2 sm:gap-4 px-4 sm:px-6 lg:px-8 xl:px-10">
        <Link to="/" aria-label="IFXTrades home" className="flex min-h-10 shrink-0 items-center gap-2 py-1">
          <img
            src={BRANDING.logoUrl}
            alt="IFX"
            width={32}
            height={32}
            decoding="async"
            className="h-8 w-8 shrink-0 rounded-lg object-contain"
          />
          <span className="text-[19px] font-semibold leading-none tracking-[-0.02em] text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
            Trades
          </span>
        </Link>

        <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
          {NAV_LINKS.map((item) => {
            const active = isLinkActive(item.path);
            const displayLabel = getNavLabel(item);
            return (
              <Link
                key={item.path}
                to={item.path}
                aria-current={active ? "page" : undefined}
                className={`inline-flex h-10 items-center rounded-lg border px-2.5 xl:px-3 text-[13px] xl:text-sm font-medium whitespace-nowrap transition-colors duration-150 ${
                  active
                    ? "border-[#D4AF37]/40 bg-[#D4AF37]/12 text-[#E6C25A] [[data-theme=pearl]_&]:border-[#9A6F0C]/40 [[data-theme=pearl]_&]:bg-[#D4AF37]/15 [[data-theme=pearl]_&]:text-[#7C5806]"
                    : "border-transparent text-[#D1D5DB] hover:bg-white/[0.05] hover:text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#334155] [[data-theme=pearl]_&]:hover:bg-slate-900/[0.05] [[data-theme=pearl]_&]:hover:text-[#0F172A]"
                }`}
              >
                {displayLabel}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={openSearchOverlay}
            aria-label="Search IFXTrades"
            aria-expanded={isSearchOpen}
            aria-haspopup="dialog"
            className="inline-flex h-10 w-10 xl:w-auto items-center justify-center gap-2 rounded-lg border border-white/[0.08] bg-[#0B101B] xl:px-3 text-xs font-medium text-[#D1D5DB] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.05] hover:text-[#F8FAFC] cursor-pointer [[data-theme=pearl]_&]:border-slate-900/12 [[data-theme=pearl]_&]:bg-[#F8FAFC] [[data-theme=pearl]_&]:text-[#334155] [[data-theme=pearl]_&]:hover:border-[#9A6F0C]/45 [[data-theme=pearl]_&]:hover:text-[#0F172A]"
          >
            <Search className="h-4 w-4 text-[#9CA3AF] [[data-theme=pearl]_&]:text-[#475569]" strokeWidth={1.5} />
            <span className="hidden xl:inline">Search</span>
          </button>

          {user ? (
            <>
              {isProMember ? (
                <Link
                  to="/journal"
                  className="inline-flex h-10 items-center rounded-lg border border-[#10B981]/35 bg-[#10B981]/10 px-3 text-xs font-medium text-[#10B981] transition-colors duration-150 hover:bg-[#10B981]/15 whitespace-nowrap [[data-theme=pearl]_&]:border-[#047857]/35 [[data-theme=pearl]_&]:text-[#047857]"
                >
                  Pro Desk
                </Link>
              ) : (
                <Link
                  to="/journal?upgrade=pro"
                  className="fi-btn-gold inline-flex h-10 items-center rounded-lg bg-[#D4AF37] px-3.5 text-xs font-semibold text-[#05070B] tabular-nums transition-colors duration-150 hover:bg-[#E6C25A] whitespace-nowrap"
                >
                  Pro Pass ($10)
                </Link>
              )}
              <Link
                to="/journal"
                className="flex h-10 items-center gap-2 rounded-lg border border-white/[0.08] bg-[#0B101B] px-3 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.05] [[data-theme=pearl]_&]:border-slate-900/12 [[data-theme=pearl]_&]:bg-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]"
              >
                <User className="h-4 w-4 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" strokeWidth={1.5} />
                <span className="max-w-[120px] truncate">{user.email?.split("@")[0] || "Account"}</span>
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                aria-label="Sign out"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B101B] text-[#D1D5DB] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.05] hover:text-[#F8FAFC] cursor-pointer [[data-theme=pearl]_&]:border-slate-900/12 [[data-theme=pearl]_&]:bg-[#F8FAFC] [[data-theme=pearl]_&]:text-[#334155] [[data-theme=pearl]_&]:hover:text-[#0F172A]"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openAuth("signin")}
                className="inline-flex h-10 items-center rounded-lg px-3 text-xs font-medium text-[#D1D5DB] transition-colors duration-150 hover:text-[#F8FAFC] cursor-pointer whitespace-nowrap [[data-theme=pearl]_&]:text-[#334155] [[data-theme=pearl]_&]:hover:text-[#0F172A]"
              >
                Sign in
              </button>
              <Link
                to="/journal?upgrade=pro"
                className="fi-btn-gold inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 text-xs font-semibold text-[#05070B] tabular-nums transition-colors duration-150 hover:bg-[#E6C25A] whitespace-nowrap"
              >
                Pro Pass ($10)
              </Link>
            </>
          )}
        </div>

        {/* Mobile Header Controls */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 lg:hidden">
          <button
            type="button"
            onClick={openSearchOverlay}
            aria-label="Search IFXTrades"
            aria-expanded={isSearchOpen}
            aria-haspopup="dialog"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B101B] text-[#D1D5DB] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.05] hover:text-[#F8FAFC] cursor-pointer [[data-theme=pearl]_&]:border-slate-900/12 [[data-theme=pearl]_&]:bg-[#F8FAFC] [[data-theme=pearl]_&]:text-[#334155] [[data-theme=pearl]_&]:hover:text-[#0F172A]"
          >
            <Search className="h-4 w-4" strokeWidth={1.5} />
          </button>
          {user ? (
            <Link
              to="/journal"
              aria-label="Account Tradebook"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0B101B] px-2.5 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:border-slate-900/12 [[data-theme=pearl]_&]:bg-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]"
            >
                <User className="h-4 w-4 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" strokeWidth={1.5} />
                <span className="max-w-[58px] truncate">{user.email?.split("@")[0] || "Account"}</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => openAuth("signin")}
                className="inline-flex h-10 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B101B] px-3 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.05] cursor-pointer whitespace-nowrap [[data-theme=pearl]_&]:border-slate-900/12 [[data-theme=pearl]_&]:bg-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]"
              >
                Sign in
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsOpen((value) => !value)}
              aria-label={isOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={isOpen}
              aria-controls="ifx-mobile-navigation"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B101B] text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.05] cursor-pointer [[data-theme=pearl]_&]:border-slate-900/12 [[data-theme=pearl]_&]:bg-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]"
            >
              {isOpen ? <X className="h-4 w-4" strokeWidth={1.5} /> : <Menu className="h-4 w-4" strokeWidth={1.5} />}
            </button>
        </div>
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.nav
            id="ifx-mobile-navigation"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="fi-mobile-drawer absolute inset-x-0 top-full max-h-[calc(100svh-8rem)] overflow-y-auto border-b border-white/[0.08] bg-[#05070B] px-4 py-4 shadow-[var(--shadow-float)] lg:hidden [[data-theme=pearl]_&]:border-slate-900/10 [[data-theme=pearl]_&]:bg-white"
          >
            <div className="mx-auto flex max-w-2xl flex-col gap-1">
              {NAV_LINKS.map((item) => {
                const active = isLinkActive(item.path);
                const displayLabel = getNavLabel(item);
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setIsOpen(false)}
                    className={`flex min-h-[44px] items-center justify-between rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${
                      active
                        ? "border-[#D4AF37]/40 bg-[#D4AF37]/12 text-[#E6C25A] [[data-theme=pearl]_&]:border-[#9A6F0C]/40 [[data-theme=pearl]_&]:bg-[#D4AF37]/15 [[data-theme=pearl]_&]:text-[#7C5806]"
                        : "border-transparent text-[#F8FAFC] hover:bg-white/[0.05] hover:text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A] [[data-theme=pearl]_&]:hover:bg-slate-900/[0.05]"
                    }`}
                  >
                    <span>{displayLabel}</span>
                    <ArrowUpRight className={`h-4 w-4 ${active ? "text-[#E6C25A] [[data-theme=pearl]_&]:text-[#7C5806]" : "text-[#9CA3AF] [[data-theme=pearl]_&]:text-[#475569]"}`} strokeWidth={1.5} />
                  </Link>
                );
              })}

              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/[0.08] pt-4 [[data-theme=pearl]_&]:border-slate-900/10">
                {isProMember ? (
                  <Link
                    to="/journal"
                    onClick={() => setIsOpen(false)}
                    className="inline-flex h-11 items-center justify-center rounded-lg border border-[#10B981]/35 bg-[#10B981]/10 px-3 text-xs font-medium text-[#10B981] transition-colors duration-150 hover:bg-[#10B981]/15 [[data-theme=pearl]_&]:border-[#047857]/35 [[data-theme=pearl]_&]:text-[#047857]"
                  >
                    Pro Desk
                  </Link>
                ) : (
                  <Link
                    to="/journal?upgrade=pro"
                    onClick={() => setIsOpen(false)}
                    className="fi-btn-gold inline-flex h-11 items-center justify-center rounded-lg bg-[#D4AF37] px-3 text-xs font-semibold text-[#05070B] tabular-nums transition-colors duration-150 hover:bg-[#E6C25A]"
                  >
                    Pro Pass ($10)
                  </Link>
                )}

                {user ? (
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      void logout();
                    }}
                    className="inline-flex h-11 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B101B] px-3 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.05] cursor-pointer [[data-theme=pearl]_&]:border-slate-900/12 [[data-theme=pearl]_&]:bg-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]"
                  >
                    Sign out
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      openAuth("signup");
                    }}
                    className="inline-flex h-11 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B101B] px-3 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.05] cursor-pointer [[data-theme=pearl]_&]:border-slate-900/12 [[data-theme=pearl]_&]:bg-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]"
                  >
                    Create account
                  </button>
                )}
              </div>

              <p className="mt-3 rounded-lg border border-white/[0.08] bg-[#0B101B] px-3 py-2.5 text-[11px] leading-relaxed text-[#9CA3AF] [[data-theme=pearl]_&]:border-slate-900/10 [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-[#475569]">
                IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.
              </p>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
    {typeof document !== "undefined" ? createPortal(searchOverlay, document.body) : searchOverlay}
    </>
  );
};
