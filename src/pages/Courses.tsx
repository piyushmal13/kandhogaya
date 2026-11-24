import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, BookOpen, GraduationCap } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { getCourses } from "../services/apiHandlers";
import { Course } from "../types";

const formatDate = (value?: string) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleDateString() : "";
};

export const Courses: React.FC = () => {
  const { data: courses = [], isLoading, isError } = useQuery<Course[]>({
    queryKey: ["published_courses"],
    queryFn: getCourses,
    staleTime: 300000
  });

  return (
    <>
      <PageMeta title="Courses and learning resources" description="Explore courses currently available in the IFXTrades learning catalogue." path="/courses" />
      <div className="ifx-page ifx-courses-page">
        <header className="ifx-page-heading">
          <div>
            <p className="ifx-eyebrow"><GraduationCap size={14} /> Learning catalogue</p>
            <h1>Courses and learning resources.</h1>
            <p className="ifx-page-lede">
              Browse courses currently listed in the IFXTrades catalogue. Course details, access
              requirements and lesson availability are shown from the published course records.
            </p>
          </div>
          <div className="ifx-page-side-note">
            <BookOpen size={18} />
            <span>Availability and included lessons are determined by the catalogue. No sample courses or invented module counts are displayed.</span>
          </div>
        </header>
        {isLoading ? (
          <p className="ifx-feed-empty" role="status">Loading the course catalogue…</p>
        ) : isError ? (
          <p className="ifx-feed-empty" role="alert">The course catalogue is currently unavailable. Please try again later.</p>
        ) : courses.length === 0 ? (
          <p className="ifx-feed-empty">No courses are currently listed in the catalogue. Courses will appear here once published.</p>
        ) : (
          <section className="ifx-course-grid" aria-label="Available courses">
            {courses.map((course) => {
              const lessons = Array.isArray(course.chapters) ? course.chapters : Array.isArray(course.lessons) ? course.lessons : [];
              const date = formatDate(course.created_at);
              const thumbnail = (course as Course & { thumbnail?: string }).thumbnail || course.thumbnail_url || course.image_url;
              const level = course.level || (course as Course & { difficulty?: string }).difficulty || "Course";
              return (
                <article className="ifx-course-card" key={course.id}>
                  {thumbnail ? <img src={thumbnail} alt="" loading="lazy" /> : <div className="ifx-course-placeholder"><BookOpen size={25} /></div>}
                  <div className="ifx-course-card-content">
                    <div className="ifx-course-meta"><span>{level}</span>{date && <time dateTime={course.created_at}>{date}</time>}</div>
                    <h2>{course.title}</h2>
                    <p>{course.description || "Course details will be available in the course workspace."}</p>
                    {lessons.length > 0 && <span className="ifx-course-lesson-count">{lessons.length} listed lesson{lessons.length === 1 ? "" : "s"}</span>}
                    <Link to={"/courses/" + course.id}>View course <ArrowUpRight size={14} /></Link>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </div>
    </>
  );
};

export default Courses;
