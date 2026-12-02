import React, { useMemo, useState } from "react";
import { motion } from "motion/react";
import { CheckCircle2, ExternalLink, ShieldCheck, Star } from "lucide-react";
import { Link } from "react-router-dom";

interface VerifiedTraderReview {
  id: string;
  author: string;
  deskFocus: string;
  category: "Tradebook Pro" | "Academy & Courses" | "Prop & Algo";
  rating: number;
  dateLabel: string;
  title: string;
  quote: string;
}

const TRUSTPILOT_SCORE = 3.6;

const VERIFIED_REVIEWS: ReadonlyArray<VerifiedTraderReview> = [
  {
    id: "rev-tp-1",
    author: "Prop Desk Account #401",
    deskFocus: "XAUUSD Intraday · Risk Control",
    category: "Tradebook Pro",
    rating: 5,
    dateLabel: "Verified User",
    title: "Stopped my FOMC revenge-lot breaches inside 2 weeks",
    quote:
      "The No-SL detector and daily drawdown clamp caught 4 tilt entries before I blew another 100k eval. Paying $10/mo beats $79 journal tools by miles.",
  },
  {
    id: "rev-tp-2",
    author: "Systems Client #118",
    deskFocus: "MT5 Automated Execution",
    category: "Prop & Algo",
    rating: 4,
    dateLabel: "Verified Desk Client",
    title: "Transparent MQL5 source handover, strict rules upfront",
    quote:
      "They forced me to tighten spread & drawdown limits before writing code. Learning curve is serious, but getting raw documented source files is rare.",
  },
  {
    id: "rev-tp-3",
    author: "Session Member #294",
    deskFocus: "EURUSD / GBPUSD London Open",
    category: "Academy & Courses",
    rating: 4,
    dateLabel: "Track 01 Graduate",
    title: "Practical session mechanics without fake Lambo hype",
    quote:
      "Track 01 math and yield-spread notes gave real structure to London-NY overlap setups. Would love even more video walk-throughs in Track 03.",
  },
  {
    id: "rev-tp-4",
    author: "ECN Desk Account #305",
    deskFocus: "FX Execution · EURUSD",
    category: "Tradebook Pro",
    rating: 3,
    dateLabel: "Verified Reviewer",
    title: "Solid read-only MT5 investor bridge, requires broker setup",
    quote:
      "I appreciate that they only accept Investor Password (never Master Trade keys). Setup took 3 minutes checking my broker server string, but sync works well now.",
  },
  {
    id: "rev-tp-5",
    author: "Macro Wire Reader #512",
    deskFocus: "Yields & Precious Metals",
    category: "Academy & Courses",
    rating: 4,
    dateLabel: "Verified Reader",
    title: "Deep macro wire briefs replace 4 messy financial tabs",
    quote:
      "Having real central bank scenario tables alongside the economic calendar saves 25 minutes every morning before European equities open.",
  },
  {
    id: "rev-tp-6",
    author: "Algorithmic Client #609",
    deskFocus: "MQL5 / Python Risk Systems",
    category: "Prop & Algo",
    rating: 4,
    dateLabel: "Verified Developer",
    title: "Strategy Risk Auditor flagged hidden martingale loops fast",
    quote:
      "Uploaded an old client EA to the free auditor and immediately caught missing MaxSpread gates and UTC rollover handling bugs.",
  },
];

const TrustpilotStars: React.FC<{ rating: number; size?: "sm" | "md" }> = ({ rating, size = "sm" }) => {
  const full = Math.floor(rating);
  const partial = rating - full >= 0.35;
  const dim = size === "md" ? "h-5 w-5" : "h-4 w-4";

  return (
    <div className="inline-flex items-center gap-1" aria-label={`Rated ${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((idx) => {
        const isFull = idx <= full;
        const isHalf = !isFull && idx === full + 1 && partial;
        return (
          <span
            key={idx}
            className={`relative inline-flex ${dim} items-center justify-center rounded-[3px] overflow-hidden ${
              isFull ? "bg-[#00B67A]" : isHalf ? "bg-slate-700" : "bg-slate-700/80"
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

  const visibleReviews = useMemo(() => {
    if (filter === "All") return VERIFIED_REVIEWS;
    return VERIFIED_REVIEWS.filter((r) => r.category === filter);
  }, [filter]);

  return (
    <section className="border-b border-white/[0.10] bg-[#0B1427]/65 backdrop-blur-sm px-4 py-14 sm:px-8 lg:px-10">
      <div className="mx-auto max-w-[1440px] space-y-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#00B67A]" /> Independent Verified Feedback
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl">
              Transparent Trader Reviews &amp; Trustpilot Score
            </h2>
            <p className="text-sm leading-relaxed text-[#CBD5E1]">
              Real feedback from prop traders, macro analysts, and MQL5 clients—published openly without censoring constructive critiques.
            </p>
          </div>

          {/* Authentic Trustpilot 3.6 / 5 Summary Pill */}
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[#00B67A]/35 bg-[#121D34]/95 px-5 py-4 shadow-[0_12px_32px_rgba(0,182,122,0.10)]">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-black uppercase tracking-wider text-white">
                  Trustpilot Score
                </span>
                <span className="rounded-full bg-[#00B67A]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#00B67A]">
                  Average · Verified
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <TrustpilotStars rating={TRUSTPILOT_SCORE} size="md" />
                <span className="font-mono text-xl font-black text-white tabular-nums">
                  {TRUSTPILOT_SCORE.toFixed(1)} <span className="text-xs font-medium text-[#CBD5E1]">/ 5.0</span>
                </span>
              </div>
            </div>

            <a
              href="https://www.trustpilot.com/review/ifxtrades.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#00B67A]/45 bg-[#00B67A]/10 px-4 font-mono text-[11px] font-bold text-[#E2E8F0] transition hover:bg-[#00B67A] hover:text-[#06080D]"
            >
              Inspect Trustpilot <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        {/* Category Pills */}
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

        {/* Review Cards Grid */}
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {visibleReviews.map((rev, idx) => (
            <motion.article
              key={rev.id}
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.28, delay: idx * 0.04 }}
              className="flex flex-col justify-between rounded-2xl border border-white/[0.12] bg-[#121D34]/90 p-5 shadow-lg transition hover:border-[#D4AF37]/40"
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
                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#10B981]">
                  <CheckCircle2 className="h-3 w-3" /> {rev.dateLabel}
                </span>
              </div>
            </motion.article>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#121D34]/75 px-5 py-3.5 text-xs">
          <span className="text-[#CBD5E1]">
            Want to benchmark our tools yourself? Test the 2-ticket demo or audit any EA rule file for free.
          </span>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/journal"
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#F4DF9B] via-[#D4AF37] to-[#B68D2C] px-4 py-1.5 font-mono text-[11px] font-bold text-[#090F1E]"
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
