import React from "react";
import { motion } from "motion/react";
import { ArrowRight, BookOpen, GraduationCap, Lock, Unlock } from "lucide-react";
import { Link } from "react-router-dom";
import { ACADEMY_TRACKS } from "../../data/academyCurriculum";

export const HomeCoursesShowcase: React.FC = () => {
  return (
    <section className="border-b border-white/[0.10] bg-transparent px-4 py-12 sm:px-8 lg:px-10">
      <div className="mx-auto max-w-[1440px] space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
              <GraduationCap className="h-3.5 w-3.5" /> 5-Track Quantitative Academy
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl">
              Structured Trading Systems &amp; Prop Risk Curriculum
            </h2>
            <p className="text-sm leading-relaxed text-[#CBD5E1]">
              Interactive lessons covering non-Gaussian position sizing, yield spreads, session liquidity, Monte Carlo stress tests, and white-box MQL5 automation.
            </p>
          </div>
          <Link
            to="/academy"
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-gradient-to-r from-[#F4DF9B] via-[#D4AF37] to-[#B68D2C] px-5 font-mono text-xs font-bold text-[#090F1E] shadow-[0_6px_20px_rgba(212,175,55,0.28)] transition hover:brightness-110 self-start sm:self-auto"
          >
            Open Interactive Academy <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {ACADEMY_TRACKS.map((track, idx) => (
            <motion.div
              key={track.id}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.25, delay: idx * 0.05 }}
              className={`group flex flex-col justify-between rounded-2xl border p-5 transition ${
                track.isFree
                  ? "border-[#10B981]/35 bg-gradient-to-b from-[#132539] to-[#121D34]"
                  : "border-white/[0.12] bg-[#121D34]/90 hover:border-[#D4AF37]/45"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
                    {track.number}
                  </span>
                  {track.isFree ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-emerald-300">
                      <Unlock className="h-2.5 w-2.5" /> Free
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-[#F4DF9B]">
                      <Lock className="h-2.5 w-2.5" /> Pass / IB
                    </span>
                  )}
                </div>

                <h3 className="text-sm font-bold leading-snug text-[#F8FAFC] group-hover:text-[#F4DF9B] transition-colors">
                  {track.title}
                </h3>

                <p className="text-xs leading-relaxed text-[#CBD5E1] line-clamp-3">
                  {track.lessons[0]?.summary || track.subtitle}
                </p>
              </div>

              <div className="mt-4 space-y-2 border-t border-white/[0.08] pt-3">
                <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#94A3B8]">
                  <span className="shrink-0">{track.lessons.length} Lessons</span>
                  <span className="truncate text-right text-[#38BDF8]">{track.level}</span>
                </div>
                <Link
                  to="/academy#curriculum-tracks"
                  className="inline-flex w-full items-center justify-between rounded-lg border border-white/10 bg-[#0A1324] px-3 py-1.5 font-mono text-[11px] font-semibold text-[#F8FAFC] transition hover:border-[#D4AF37]/50 hover:text-[#D4AF37]"
                >
                  <span>{track.isFree ? "Start Track 01" : "Preview Syllabus"}</span>
                  <BookOpen className="h-3 w-3" />
                </Link>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};
