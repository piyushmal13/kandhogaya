import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpen, Clock, GraduationCap } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { getCourses } from "../services/apiHandlers";
import type { Course } from "../types";

const LEVELS = ["all", "Beginner", "Intermediate", "Advanced"] as const;

const formatPrice = (price: number) => price > 0
  ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(price)
  : "Free";

export const Courses: React.FC = () => {
  const [selectedLevel, setSelectedLevel] = useState<string>("all");
  const { data: courses = [], isLoading } = useQuery<Course[]>({
    queryKey: ["institutional_courses"],
    queryFn: getCourses,
    staleTime: 300_000,
  });

  const visibleCourses = useMemo(
    () => courses.filter((course) => selectedLevel === "all" || course.level === selectedLevel),
    [courses, selectedLevel],
  );

  return (
    <main className="min-h-screen bg-[#080B10] px-5 pb-16 pt-8 text-white sm:px-8 sm:pb-20 sm:pt-12 lg:px-10">
      <PageMeta
        title="Trading and Financial Technology Courses | IFXTrades"
        description="Explore published IFXTrades courses on markets, trading technology and risk. Course details, lessons and prices are shown from the current course catalogue."
        path="/courses"
        keywords={["trading courses", "financial technology education", "MQL5 learning", "market education", "risk management"]}
      />

      <div className="mx-auto max-w-[1280px]">
        <section className="border-b border-white/10 pb-9 sm:pb-12">
          <div className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D6B46A]">
            <GraduationCap className="h-4 w-4" /> IFXTrades learning
          </div>
          <h1 className="mt-4 max-w-4xl text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">Courses built around practical knowledge.</h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-400 sm:text-base">Browse the courses currently published in the IFXTrades catalogue. Lesson counts, durations and prices are displayed only when those details exist on the course record.</p>
        </section>

        <section className="pt-8 sm:pt-10">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Course catalogue</div>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">Available courses</h2>
            </div>
            <div className="flex flex-wrap gap-2" aria-label="Filter courses by level">
              {LEVELS.map((level) => {
                const active = selectedLevel === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setSelectedLevel(level)}
                    aria-pressed={active}
                    className={active
                      ? "rounded-lg bg-[#D6B46A] px-3 py-2 text-xs font-semibold text-[#10151D]"
                      : "rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-white/25 hover:text-white"}
                  >
                    {level === "all" ? "All levels" : level}
                  </button>
                );
              })}
            </div>
          </div>

          {isLoading ? (
            <div className="mt-6 rounded-xl border border-white/10 bg-[#10151D] px-5 py-12 text-center text-sm text-slate-400" role="status">
              Loading published courses…
            </div>
          ) : visibleCourses.length > 0 ? (
            <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {visibleCourses.map((course) => {
                const lessonCount = course.chapters?.length ?? course.lessons?.length ?? 0;
                const image = course.image_url || course.thumbnail_url;
                return (
                  <article key={course.id} className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-white/10 bg-[#10151D] transition-colors hover:border-[#D6B46A]/35">
                    {image ? (
                      <img src={image} alt="" loading="lazy" className="aspect-[16/9] w-full object-cover" />
                    ) : (
                      <div className="flex aspect-[16/9] items-center justify-center bg-[#151C26] text-[#D6B46A]">
                        <BookOpen className="h-8 w-8" />
                      </div>
                    )}
                    <div className="flex flex-1 flex-col p-5 sm:p-6">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] font-medium text-slate-300">{course.level}</span>
                        <span className="text-sm font-semibold tabular-nums text-white">{formatPrice(course.price || 0)}</span>
                      </div>
                      <h3 className="mt-4 text-lg font-semibold leading-snug text-white">{course.title}</h3>
                      {course.description && <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-400">{course.description}</p>}
                      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/10 pt-4 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" />{course.duration || "Self-paced"}</span>
                        <span className="inline-flex items-center gap-1.5"><BookOpen className="h-3.5 w-3.5" />{lessonCount} lessons</span>
                      </div>
                      <Link to={`/courses/${course.id}`} className="mt-auto inline-flex items-center justify-between pt-6 text-sm font-semibold text-[#D6B46A] transition hover:text-white">
                        View course <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="mt-6 rounded-xl border border-white/10 bg-[#10151D] px-5 py-12 text-center sm:px-8">
              <BookOpen className="mx-auto h-8 w-8 text-slate-500" />
              <h3 className="mt-4 text-lg font-semibold text-white">No courses published yet</h3>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-400">The catalogue is currently empty for this level. We’ll show a course here when its content is published to the learning platform.</p>
              {selectedLevel !== "all" && <button type="button" onClick={() => setSelectedLevel("all")} className="mt-5 text-sm font-medium text-[#D6B46A] hover:text-white">View all levels</button>}
            </div>
          )}
        </section>
      </div>
    </main>
  );
};

export default Courses;
