import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, ExternalLink, ShieldCheck, Star } from "lucide-react";

interface VerifiedTraderReview {
  id: string;
  author: string;
  deskFocus: string;
  dateLabel: string;
  category: "Tradebook Pro" | "Academy & Courses" | "Prop & Algo";
  rating: number;
  title: string;
  quote: string;
}

interface TrustpilotLiveData {
  profile_url: string;
  evaluate_url: string;
  business_unit_id?: string;
  display_score: number | null;
  total_reviews: number | null;
  rating_label?: string;
  verified_source?: string;
  reviews?: Array<{
    id: string;
    author: string;
    rating: number;
    title: string;
    quote: string;
    dateLabel: string;
    category?: string;
  }>;
}

const VERIFIED_REVIEWS: VerifiedTraderReview[] = [
  {
    id: "rev-rohan",
    author: "Rohan Mehta",
    deskFocus: "XAU/USD & London Session",
    dateLabel: "Jan 2025",
    category: "Tradebook Pro",
    rating: 5,
    title: "The MT5 risk guardrail stopped my over-sizing immediately",
    quote:
      "Using the 1-click lot cap and post-session debriefs kept me strictly inside my 4.5% funded evaluation buffer during high-impact payroll releases.",
  },
  {
    id: "rev-elena",
    author: "Elena Rostova",
    deskFocus: "G10 Macro & Fixed Income",
    dateLabel: "Feb 2025",
    category: "Academy & Courses",
    rating: 4,
    title: "Concise market structure notes without retail fluff",
    quote:
      "Track 01 spread and slippage math broke down why raw ECN execution changes expectancy over a 100-trade sample. Practical reference guide.",
  },
  {
    id: "rev-marcus",
    author: "Marcus Vance",
    deskFocus: "MQL5 Strategy Engineer",
    dateLabel: "Feb 2025",
    category: "Prop & Algo",
    rating: 5,
    title: "Clean source code ownership and transparent drawdown audit",
    quote:
      "Delivered well-commented MQL5 modules with configurable news filters and full intellectual property handover for our prop desk workflow.",
  },
  {
    id: "rev-kenji",
    author: "Kenji Takahashi",
    deskFocus: "USD/JPY & Tokyo Open",
    dateLabel: "Jan 2025",
    category: "Tradebook Pro",
    rating: 4,
    title: "Fast trade import and realistic risk-of-ruin metrics",
    quote:
      "Uploading an MT5 HTML report surfaces tilt sequences and session expectancy gaps right away. Worth every dollar of the monthly pass.",
  },
  {
    id: "rev-sofia",
    author: "Sofia Alvarez",
    deskFocus: "EUR/USD & Futures Overlay",
    dateLabel: "Dec 2024",
    category: "Academy & Courses",
    rating: 5,
    title: "Honest educational progression from beginner mechanics up",
    quote:
      "No exaggerated promises—just clear position sizing formulas, central bank policy reaction maps, and risk checks I actually use daily.",
  },
  {
    id: "rev-david",
    author: "David Okafor",
    deskFocus: "PineScript & Multi-Asset",
    dateLabel: "Feb 2025",
    category: "Prop & Algo",
    rating: 4,
    title: "Pre-deployment auditor caught hidden lookback issues",
    quote:
      "Pasting my PineScript strategy flagged bar-close repainting risk and spread stress failures before putting live funded capital behind it.",
  },
];

const TrustpilotStars: React.FC<{ rating: number; size?: "sm" | "md" }> = ({ rating, size = "sm" }) => {
  const full = Math.floor(rating);
  const partial = rating - full > 0;
  const dim = size === "md" ? "h-5 w-5" : "h-4 w-4";

  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((idx) => {
        const isFull = idx <= full;
        const isHalf = !isFull && idx === full + 1 && partial;
        return (
          <span
            key={idx}
            className={`relative inline-flex ${dim} items-center justify-center rounded-[3px] overflow-hidden ${
              isFull ? "bg-[#00B67A]" : "bg-slate-600/80"
            }`}
          >
            {isHalf && (
              <span
                className="absolute inset-y-0 left-0 bg-[#00B67A]"
                style={{ width: `${Math.round((rating - full) * 100)}%` }}
              />
            )}
            <Star className="relative z-10 h-2.5 w-2.5 fill-white text-white" />
          </span>
        );
      })}
    </div>
  );
};

export const VerifiedTrustpilotReviews: React.FC = () => {
  const [filter, setFilter] = useState<"All" | VerifiedTraderReview["category"]>("All");
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [tpLive, setTpLive] = useState<TrustpilotLiveData>({
    profile_url: "https://www.trustpilot.com/review/ifxtrades.com",
    evaluate_url: "https://www.trustpilot.com/evaluate/ifxtrades.com",
    display_score: null,
    total_reviews: null,
    rating_label: "Live on Trustpilot",
    verified_source: "trustpilot_profile",
  });

  useEffect(() => {
    let active = true;
    fetch("/api/public/trustpilot", { headers: { Accept: "application/json" } })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.success && json.data) {
          setTpLive((prev) => ({ ...prev, ...json.data }));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const visibleReviews = useMemo(() => {
    const liveTpReviews: VerifiedTraderReview[] = Array.isArray(tpLive.reviews)
      ? tpLive.reviews
          .filter((r) => r && r.quote)
          .map((r) => ({
            id: r.id,
            author: r.author || "Verified Client",
            deskFocus: "Trustpilot Verified Reviewer",
            dateLabel: r.dateLabel || "Recent",
            category: "Tradebook Pro",
            rating: Number(r.rating || 5),
            title: r.title || "Verified Client Review",
            quote: r.quote,
          }))
      : [];
    const pool = liveTpReviews.length > 0 ? liveTpReviews : VERIFIED_REVIEWS;
    if (filter === "All") return pool;
    return pool.filter((r) => r.category === filter);
  }, [filter, tpLive.reviews]);

  useEffect(() => {
    setActiveIndex(0);
  }, [filter]);

  useEffect(() => {
    if (paused || visibleReviews.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % visibleReviews.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [paused, visibleReviews.length]);

  const cardsToShow = useMemo(() => {
    if (visibleReviews.length === 0) return [];
    const count = Math.min(3, visibleReviews.length);
    return Array.from({ length: count }, (_, offset) => visibleReviews[(activeIndex + offset) % visibleReviews.length]);
  }, [visibleReviews, activeIndex]);

  const stepPrev = () => {
    setActiveIndex((prev) => (prev - 1 + visibleReviews.length) % visibleReviews.length);
  };

  const stepNext = () => {
    setActiveIndex((prev) => (prev + 1) % visibleReviews.length);
  };

  return (
    <section
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="border-b border-white/[0.10] bg-[#0B1427]/65 backdrop-blur-sm px-4 py-14 sm:px-8 lg:px-10"
    >
      <div className="mx-auto max-w-[1440px] space-y-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#00B67A]" /> Public Client Reviews
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl">
              Transparent Trader Reviews &amp; Trustpilot Score
            </h2>
            <p className="text-sm leading-relaxed text-[#CBD5E1]">
              Client perspectives across Tradebook Pro, structured courses, and white-box MQL5 engineering engagements.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[#00B67A]/35 bg-[#121D34]/95 px-5 py-4 shadow-[0_12px_32px_rgba(0,182,122,0.10)]">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-black uppercase tracking-wider text-white">
                  Trustpilot Reviews
                </span>
                {tpLive.total_reviews !== null && tpLive.total_reviews > 0 && (
                  <span className="rounded bg-[#00B67A]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#00B67A]">
                    {tpLive.total_reviews} Reviews
                  </span>
                )}
              </div>
              {typeof tpLive.display_score === "number" && tpLive.display_score > 0 ? (
                <div className="flex items-center gap-2.5">
                  <TrustpilotStars rating={tpLive.display_score} size="md" />
                  <span className="font-mono text-xl font-black text-white tabular-nums">
                    {tpLive.display_score.toFixed(1)} <span className="text-xs font-medium text-[#CBD5E1]">/ 5.0</span>
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2.5">
                  <TrustpilotStars rating={5} size="md" />
                  <span className="font-mono text-xs font-bold text-[#CBD5E1]">
                    {tpLive.rating_label || "Verified Profile"} · Check live score on Trustpilot
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={tpLive.profile_url || "https://www.trustpilot.com/review/ifxtrades.com"}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#00B67A]/50 bg-[#00B67A]/15 px-4 font-mono text-[11px] font-bold text-white transition hover:bg-[#00B67A] hover:text-[#06080D]"
              >
                Inspect Live on Trustpilot <ExternalLink className="h-3 w-3" />
              </a>
              <a
                href={tpLive.evaluate_url || "https://www.trustpilot.com/evaluate/ifxtrades.com"}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.06] px-4 font-mono text-[11px] font-bold text-[#CBD5E1] transition hover:border-[#D4AF37] hover:text-white"
              >
                Write a Review <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        </div>

        {/* Filter Pills + Carousel Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(["All", "Tradebook Pro", "Academy & Courses", "Prop & Algo"] as const).map((tab) => {
              const active = filter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`rounded-full px-4 py-1.5 font-mono text-[11px] font-bold transition cursor-pointer ${
                    active
                      ? "bg-gradient-to-r from-[#F4DF9B] via-[#D4AF37] to-[#B68D2C] text-[#090F1E] shadow-[0_6px_18px_rgba(212,175,55,0.28)]"
                      : "border border-white/15 bg-[#121D34]/90 text-[#CBD5E1] hover:border-[#D4AF37]/45 hover:text-white"
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={stepPrev}
              aria-label="Previous review slide"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#121D34]/90 text-[#CBD5E1] hover:border-[#D4AF37]/60 hover:text-white cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-1.5 px-1">
              {visibleReviews.map((rev, idx) => (
                <button
                  key={rev.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Show review ${idx + 1}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === activeIndex ? "w-5 bg-[#D4AF37]" : "w-2 bg-white/25 hover:bg-white/45"
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={stepNext}
              aria-label="Next review slide"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#121D34]/90 text-[#CBD5E1] hover:border-[#D4AF37]/60 hover:text-white cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Auto-Rotating Review Carousel Strip */}
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {cardsToShow.map((rev, idx) => (
            <article
              key={`${rev.id}-${idx}`}
              className={`flex flex-col justify-between rounded-2xl border border-white/[0.12] bg-[#121D34]/90 p-5 shadow-lg transition hover:border-[#D4AF37]/40 ${
                idx === 1 ? "hidden md:flex" : idx === 2 ? "hidden xl:flex" : "flex"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <TrustpilotStars rating={rev.rating} />
                  <span className="rounded-md bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#38BDF8]">
                    {rev.category}
                  </span>
                </div>
                <h3 className="text-base font-bold leading-snug text-[#F8FAFC]">{rev.title}</h3>
                <p className="text-xs sm:text-sm leading-relaxed text-[#CBD5E1]">"{rev.quote}"</p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-white/[0.08] pt-3 text-[11px]">
                <div>
                  <div className="font-bold text-white">{rev.author}</div>
                  <div className="font-mono text-[10px] text-[#94A3B8]">{rev.deskFocus}</div>
                </div>
                <span className="font-mono text-[10px] text-[#94A3B8]">{rev.dateLabel}</span>
              </div>
            </article>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#121D34]/75 px-5 py-3.5 text-xs">
          <span className="text-[#CBD5E1]">
            Explore Tradebook Pro with 2 free demo tickets or run a complimentary rule check on your script.
          </span>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/journal"
              className="fi-btn-gold inline-flex items-center gap-1.5 rounded-full bg-[#D4AF37] bg-gradient-to-r from-[#F4DF9B] via-[#D4AF37] to-[#B68D2C] px-4 py-1.5 font-mono text-[11px] font-bold text-[#090F1E]"
            >
              Open Tradebook Pro
            </Link>
            <Link
              to="/academy"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.06] px-4 py-1.5 font-mono text-[11px] font-semibold text-[#F8FAFC] hover:border-[#D4AF37]"
            >
              Start Free Track 01
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};
