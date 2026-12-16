import React from "react";
import { ArrowRight, BookOpen } from "lucide-react";
import { Link } from "react-router-dom";
import { ACADEMY_TRACKS } from "../../data/academyCurriculum";
import { buildNewsImageSrcSet, pickHqCategoryPhoto } from "../../utils/hqEditorialPhotos";

export const HomeCoursesShowcase: React.FC = () => {
  return (
    <section className="border-b border-white/[0.08] bg-transparent px-4 py-16 sm:px-8 lg:px-10">
      <div className="mx-auto max-w-[1440px] space-y-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium text-[#D4AF37]">
              Five-track quantitative academy
            </p>
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#F8FAFC] sm:text-3xl">
              Structured trading systems and prop risk curriculum
            </h2>
            <p className="text-sm leading-relaxed text-[#D1D5DB]">
              Interactive lessons covering tail-risk and drawdown position sizing, yield spreads, session liquidity, Monte Carlo stress tests, and white-box MQL5 automation.
            </p>
          </div>
          <Link
            to="/academy"
            className="fi-btn-gold inline-flex h-10 shrink-0 items-center gap-2 self-start rounded-lg bg-[#D4AF37] px-5 text-sm font-medium text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] sm:self-auto"
          >
            <span>Open Interactive Academy</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {ACADEMY_TRACKS.map((track) => (
            <div
              key={track.id}
              className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B101B] p-5 transition-colors duration-150 hover:border-[#D4AF37]/45"
            >
              <div className="space-y-3">
                <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-white/[0.08] bg-[#05070B]">
                  <img
                    src={
                      track.visualBannerUrl ||
                      pickHqCategoryPhoto("academy", `${track.id}-${track.title}`, undefined, 960, "webp")
                    }
                    srcSet={buildNewsImageSrcSet(track.visualBannerUrl)}
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 280px"
                    alt={`${track.title} track cover`}
                    width={640}
                    height={360}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                    {track.number}
                  </span>
                  <span
                    className={`text-xs font-medium ${
                      track.isFree ? "text-[#10B981]" : "text-[#9CA3AF]"
                    }`}
                  >
                    {track.isFree ? "Free" : "Pass / IB"}
                  </span>
                </div>

                <h3 className="text-base font-medium leading-snug text-[#F8FAFC] transition-colors duration-150 group-hover:text-[#E6C25A]">
                  {track.title}
                </h3>

                <p className="line-clamp-3 text-sm leading-relaxed text-[#D1D5DB]">
                  {track.lessons[0]?.summary || track.subtitle}
                </p>
              </div>

              <div className="mt-6 space-y-3 border-t border-white/[0.08] pt-4">
                <div className="flex items-center justify-between gap-2 text-xs text-[#9CA3AF] tabular-nums">
                  <span className="shrink-0">{track.lessons.length} lessons</span>
                  <span className="truncate text-right">{track.level}</span>
                </div>
                <Link
                  to="/academy#curriculum-tracks"
                  className="inline-flex w-full items-center justify-between rounded-lg border border-white/[0.08] bg-[#05070B] px-3 py-2 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:text-[#E6C25A]"
                >
                  <span>{track.isFree ? "Start Track 01" : "Preview syllabus"}</span>
                  <BookOpen className="h-4 w-4 text-[#9CA3AF]" strokeWidth={1.5} />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
