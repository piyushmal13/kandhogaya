import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, BookOpen, Clock, GraduationCap, CircleAlert } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { getCourses } from "../services/apiHandlers";
import { Course } from "../types";

export const Courses: React.FC = () => {
  const [selectedLevel, setSelectedLevel] = useState<string>("all");
  const { data: courses = [], isLoading, isError, refetch } = useQuery<Course[]>({
    queryKey: ["institutional_courses"],
    queryFn: () => getCourses(),
    staleTime: 300000,
    retry: 1
  });

  const availableLevels = Array.from(new Set(courses.map(course => course.level).filter(Boolean)));
  const visibleCourses = courses.filter(course =>
    selectedLevel === "all" || course.level.toLowerCase() === selectedLevel.toLowerCase()
  );

  return (
    <main className="ifx-editorial min-h-screen pb-24">
      <PageMeta
        title="Trading education and courses | IFXTrades"
        description="Browse courses published by IFXTrades. Course availability, instructor, duration, price and syllabus details are shown only when supplied in the published course record."
        path="/courses"
        keywords={["trading education", "algorithmic trading course", "market education", "IFXTrades courses"]}
      />
      <section className="px-6 sm:px-10 pt-16 md:pt-24 pb-14 border-b ifx-rule">
        <div className="max-w-7xl mx-auto">
          <p className="ifx-kicker flex items-center gap-2 mb-6"><GraduationCap size={15} /> Courses and education</p>
          <h1 className="ifx-display text-5xl sm:text-6xl lg:text-8xl leading-[.96] max-w-6xl mb-8">Learn the method. Understand the risk.</h1>
          <p className="max-w-3xl text-base sm:text-lg leading-relaxed" style={{ color: "var(--ifx-editorial-muted)" }}>
            Review the courses currently published in the catalogue. Read the course description and applicable terms before enrolling; educational content is not personalised financial advice and does not guarantee trading results.
          </p>
        </div>
      </section>

      <section className="px-6 sm:px-10 py-12 md:py-16">
        <div className="max-w-7xl mx-auto">
          {availableLevels.length > 1 && (
            <div className="flex flex-wrap gap-2 mb-8" aria-label="Filter courses by level">
              {["all", ...availableLevels].map(level => (
                <button key={level} type="button" aria-pressed={selectedLevel.toLowerCase() === level.toLowerCase()} onClick={() => setSelectedLevel(level)} className={selectedLevel.toLowerCase() === level.toLowerCase() ? "ifx-button-primary !w-auto !min-h-9 !px-4" : "ifx-button-secondary !w-auto !min-h-9 !px-4"}>
                  {level === "all" ? "All courses" : level}
                </button>
              ))}
            </div>
          )}

          {isLoading ? (
            <div className="ifx-panel p-8 text-sm" style={{ color: "var(--ifx-editorial-muted)" }}>Loading published courses…</div>
          ) : isError ? (
            <div className="ifx-panel p-8" role="alert">
              <div className="flex items-center gap-2 font-semibold mb-3"><CircleAlert size={18} /> Course catalogue unavailable</div>
              <p className="text-sm leading-7 mb-5" style={{ color: "var(--ifx-editorial-muted)" }}>The published course catalogue could not be loaded. No sample courses or invented syllabus details are being substituted.</p>
              <button type="button" onClick={() => void refetch()} className="ifx-button-secondary !w-auto">Try again</button>
            </div>
          ) : visibleCourses.length ? (
            <div className="grid md:grid-cols-2 gap-4">
              {visibleCourses.map(course => (
                <article key={course.id} className="ifx-panel p-7 sm:p-9 flex flex-col">
                  {course.image_url || course.thumbnail_url ? (
                    <img src={course.image_url || course.thumbnail_url} alt="" loading="lazy" className="w-full aspect-[16/9] object-cover rounded-xl mb-6" />
                  ) : (
                    <div className="w-full aspect-[16/9] rounded-xl mb-6 flex items-center justify-center border ifx-rule" style={{ background: "var(--ifx-editorial-panel)" }}>
                      <BookOpen size={30} strokeWidth={1.2} style={{ color: "var(--ifx-editorial-muted)" }} />
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2 mb-4 text-[10px] uppercase tracking-wider" style={{ color: "var(--ifx-editorial-muted)" }}>
                    {course.level && <span>{course.level}</span>}
                    {course.duration && <span className="inline-flex items-center gap-1"><Clock size={12} /> {course.duration}</span>}
                    {typeof course.price === "number" && <span>{course.price === 0 ? "Free" : `Price: ${course.price}`}</span>}
                  </div>
                  <h2 className="ifx-display text-2xl sm:text-3xl mb-3">{course.title}</h2>
                  {course.description && <p className="text-sm leading-7 flex-1 mb-6" style={{ color: "var(--ifx-editorial-muted)" }}>{course.description}</p>}
                  <Link to={`/courses/${course.id}`} className="ifx-link inline-flex items-center gap-2 mt-auto">View course details <ArrowUpRight size={14} /></Link>
                </article>
              ))}
            </div>
          ) : (
            <div className="ifx-panel p-8 sm:p-10">
              <p className="ifx-kicker mb-3">Course catalogue</p>
              <h2 className="ifx-display text-3xl sm:text-4xl mb-4">No courses are currently published.</h2>
              <p className="text-sm leading-7 max-w-2xl" style={{ color: "var(--ifx-editorial-muted)" }}>When a course is published, its description, level, duration, instructor and enrolment details will appear here. We do not fill an empty catalogue with sample programmes.</p>
              <Link to="/contact" className="ifx-button-secondary !w-auto mt-6">Ask about education resources</Link>
            </div>
          )}
        </div>
      </section>
    </main>
  );
};

export default Courses;
