import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, ExternalLink, Star } from "lucide-react";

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
    id: "rev-desk-1",
    author: "Sample · Tradebook Pro User",
    deskFocus: "XAU/USD & London Session",
    dateLabel: "Illustrative",
    category: "Tradebook Pro",
    rating: 5,
    title: "The MT5 risk guardrail stopped over-sizing immediately",
    quote:
      "Using the 1-click lot cap and post-session debriefs helps maintain discipline inside a 4.5% funded evaluation buffer during high-impact payroll releases.",
  },
  {
    id: "rev-desk-2",
    author: "Sample · Academy Track 01 Reader",
    deskFocus: "G10 Macro & Fixed Income",
    dateLabel: "Illustrative",
    category: "Academy & Courses",
    rating: 4,
    title: "Concise market structure notes without retail fluff",
    quote:
      "Track 01 spread and slippage math breaks down why raw ECN execution shifts expectancy over a 100-trade sample.",
  },
  {
    id: "rev-desk-3",
    author: "Sample · Custom Algo Client",
    deskFocus: "MQL5 Strategy Specification",
    dateLabel: "Illustrative",
    category: "Prop & Algo",
    rating: 5,
    title: "Clean source code ownership and transparent drawdown audit",
    quote:
      "Well-commented MQL5 modules with configurable news filters and full intellectual property handover for systematic workflows.",
  },
  {
    id: "rev-desk-4",
    author: "Sample · Multi-Asset Journal",
    deskFocus: "USD/JPY & Tokyo Open",
    dateLabel: "Illustrative",
    category: "Tradebook Pro",
    rating: 4,
    title: "Fast trade import and realistic risk-of-ruin metrics",
    quote:
      "Uploading an MT5 HTML report surfaces tilt sequences and session expectancy gaps right away.",
  },
  {
    id: "rev-desk-5",
    author: "Sample · Track 01 Quantitative Student",
    deskFocus: "EUR/USD & Futures Overlay",
    dateLabel: "Illustrative",
    category: "Academy & Courses",
    rating: 5,
    title: "Honest educational progression from beginner mechanics up",
    quote:
      "No exaggerated promises—just clear position sizing formulas, central bank policy reaction maps, and daily risk checks.",
  },
  {
    id: "rev-desk-6",
    author: "Sample · Auditor Workflow",
    deskFocus: "PineScript & Multi-Asset",
    dateLabel: "Illustrative",
    category: "Prop & Algo",
    rating: 4,
    title: "Pre-deployment auditor caught hidden lookback issues",
    quote:
      "Pasting a PineScript strategy flags bar-close repainting risk and spread stress failures before deploying live capital.",
  },
];

const TrustpilotStars: React.FC<{ rating: number; size?: "sm" | "md" }> = ({
  rating,
  size = "sm",
}) => {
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
            className={`relative inline-flex ${dim} items-center justify-center overflow-hidden rounded-[3px] ${
              isFull ? "bg-[#00B67A]" : "bg-white/10"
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
    return Array.from(
      { length: count },
      (_, offset) => visibleReviews[(activeIndex + offset) % visibleReviews.length]
    );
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
      className="border-b border-white/[0.08] bg-transparent px-4 py-16 sm:px-8 lg:px-10"
    >
      <div className="mx-auto max-w-[1440px] space-y-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium text-[#D4AF37]">
              Verified client feedback
            </p>
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#F8FAFC] sm:text-3xl">
              Transparent trader reviews and Trustpilot score
            </h2>
            <p className="text-sm leading-relaxed text-[#D1D5DB]">
              Client perspectives across Tradebook Pro, structured courses, and white-box MQL5 engineering engagements.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-5">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-[#F8FAFC]">
                  Trustpilot
                </span>
                {tpLive.total_reviews !== null && tpLive.total_reviews > 0 && (
                  <span className="font-mono text-xs text-[#10B981] tabular-nums">
                    {tpLive.total_reviews} reviews
                  </span>
                )}
              </div>
              {typeof tpLive.display_score === "number" && tpLive.display_score > 0 ? (
                <div className="flex items-center gap-2.5">
                  <TrustpilotStars rating={tpLive.display_score} size="md" />
                  <span className="font-mono text-xl font-semibold text-[#F8FAFC] tabular-nums">
                    {tpLive.display_score.toFixed(1)}{" "}
                    <span className="text-xs font-normal text-[#9CA3AF]">/ 5.0</span>
                  </span>
                </div>
              ) : (
                <div className="text-xs text-[#D1D5DB]">
                  {tpLive.rating_label || "Verified profile"} · Check live score on Trustpilot
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={tpLive.profile_url || "https://www.trustpilot.com/review/ifxtrades.com"}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#10B981]/35 bg-[#10B981]/10 px-3.5 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:bg-[#10B981] hover:text-[#05070B]"
              >
                <span>Inspect live on Trustpilot</span>
                <ExternalLink className="h-4 w-4" strokeWidth={1.5} />
              </a>
              <a
                href={tpLive.evaluate_url || "https://www.trustpilot.com/evaluate/ifxtrades.com"}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#05070B] px-3.5 text-xs font-medium text-[#D1D5DB] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:text-[#F8FAFC]"
              >
                <span>Write a review</span>
                <ExternalLink className="h-4 w-4" strokeWidth={1.5} />
              </a>
            </div>
          </div>
        </div>

        {/* Filter Controls + Carousel Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {(["All", "Tradebook Pro", "Academy & Courses", "Prop & Algo"] as const).map((tab) => {
              const active = filter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`rounded-lg px-4 py-2 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                    active
                      ? "bg-[#D4AF37] text-[#05070B]"
                      : "border border-white/[0.08] bg-[#0B101B] text-[#D1D5DB] hover:border-[#D4AF37]/45 hover:text-[#F8FAFC]"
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
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B101B] text-[#D1D5DB] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:text-[#F8FAFC] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <div className="flex items-center gap-1.5 px-1">
              {visibleReviews.map((rev, idx) => (
                <button
                  key={rev.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Show review ${idx + 1}`}
                  className={`h-2 rounded-full transition-[width,background-color] duration-150 cursor-pointer ${
                    idx === activeIndex ? "w-5 bg-[#D4AF37]" : "w-2 bg-white/25 hover:bg-white/45"
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={stepNext}
              aria-label="Next review slide"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B101B] text-[#D1D5DB] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:text-[#F8FAFC] cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Review Carousel Strip */}
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {cardsToShow.map((rev, idx) => (
            <article
              key={`${rev.id}-${idx}`}
              className={`flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 transition-colors duration-150 hover:border-[#D4AF37]/45 ${
                idx === 1 ? "hidden md:flex" : idx === 2 ? "hidden xl:flex" : "flex"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <TrustpilotStars rating={rev.rating} />
                  <span className="text-xs text-[#9CA3AF]">
                    {rev.category}
                  </span>
                </div>
                <h3 className="text-base font-medium leading-snug text-[#F8FAFC]">
                  {rev.title}
                </h3>
                <p className="text-sm leading-relaxed text-[#D1D5DB]">
                  "{rev.quote}"
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-white/[0.08] pt-4 text-xs">
                <div>
                  <div className="font-medium text-[#F8FAFC]">{rev.author}</div>
                  <div className="text-[#9CA3AF]">{rev.deskFocus}</div>
                </div>
                <span className="text-[#9CA3AF] tabular-nums">{rev.dateLabel}</span>
              </div>
            </article>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#0B101B] p-5 text-xs">
          <span className="text-sm text-[#D1D5DB]">
            Explore Tradebook Pro with 5 free sandbox tickets or run a complimentary rule check on your script.
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/journal"
              className="fi-btn-gold inline-flex h-9 items-center rounded-lg bg-[#D4AF37] px-4 text-xs font-medium text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A]"
            >
              Open Tradebook Pro
            </Link>
            <Link
              to="/academy"
              className="inline-flex h-9 items-center rounded-lg border border-white/[0.12] bg-[#05070B] px-4 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/45"
            >
              Start Free Track 01
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};
