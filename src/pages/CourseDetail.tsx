import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen, CheckCircle2, Clock, Lock, Play, Share2 } from "lucide-react";
import { getCourseById, checkUserAccess } from "../services/apiHandlers";
import { Course, Chapter } from "../types";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { PurchaseModal } from "../components/payments/PurchaseModal";

export const CourseDetail: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const { user } = useAuth();
  const { info } = useToast();
  const navigate = useNavigate();
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeChapter, setActiveChapter] = useState<Chapter | null>(null);
  const [hasAccess, setHasAccess] = useState(false);
  const [purchaseOpen, setPurchaseOpen] = useState(false);

  const videoUrl = useMemo(() => {
    const url = activeChapter?.video_url;
    if (!url) return "";
    if (url.includes("youtu.be")) return `https://www.youtube.com/embed/${url.split("/").pop()?.split("?")[0]}`;
    if (url.includes("youtube.com")) return url.replace("watch?v=", "embed/").split("&")[0];
    return url;
  }, [activeChapter]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!courseId) {
        setCourse(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setHasAccess(false);
      setActiveChapter(null);
      try {
        const nextCourse = await getCourseById(courseId);
        if (!active) return;
        setCourse(nextCourse);
        if (nextCourse?.chapters?.length) setActiveChapter(nextCourse.chapters[0]);

        if (user && nextCourse) {
          const access = await checkUserAccess(user.id, courseId);
          if (active) setHasAccess(access);
        }
      } catch (error) {
        console.error("Course could not be loaded:", error);
        if (active) setCourse(null);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [courseId, user]);

  const handleEnrollClick = () => {
    if (!user) {
      info("Sign in to request course access.");
      navigate("/login");
      return;
    }
    if (!course) return;
    if (course.price <= 0) {
      navigate("/contact?subject=Free%20course%20access%20request");
      return;
    }
    setPurchaseOpen(true);
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: course?.title, url });
      else {
        await navigator.clipboard.writeText(url);
        info("Course link copied.");
      }
    } catch {
      // A dismissed share sheet is not an error to show to the user.
    }
  };

  const isChapterLocked = (chapter: Chapter) => !chapter.is_free && !hasAccess;
  const chapters = course?.chapters || course?.lessons || [];

  if (loading) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center bg-[#080B10] px-5 pt-8 text-slate-400" role="status">
        Loading course…
      </main>
    );
  }

  if (!course) {
    return (
      <main className="flex min-h-[60vh] flex-col items-center justify-center bg-[#080B10] px-5 pt-8 text-center text-white">
        <h1 className="text-2xl font-semibold">Course not found</h1>
        <p className="mt-2 text-sm text-slate-400">This course may have been unpublished or the link may be incorrect.</p>
        <Link to="/courses" className="mt-5 text-sm font-semibold text-[#D6B46A] hover:text-white">Back to courses</Link>
      </main>
    );
  }

  return (
    <>
      <main className="min-h-screen bg-[#080B10] px-5 pb-16 pt-8 text-white sm:px-8 sm:pt-12">
        <div className="mx-auto max-w-[1280px]">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <Link to="/courses" className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 transition hover:text-[#D6B46A]">
              <ArrowLeft className="h-4 w-4" /> Back to courses
            </Link>
            <button type="button" onClick={() => void handleShare()} className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-4 py-2.5 text-xs font-medium text-slate-300 transition hover:border-white/25 hover:text-white">
              <Share2 className="h-4 w-4" /> Share course
            </button>
          </div>

          <div className="grid gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(300px,.8fr)]">
            <section className="min-w-0">
              <div className="overflow-hidden rounded-xl border border-white/10 bg-[#10151D]">
                <div className="relative aspect-video bg-[#0B1017]">
                  {activeChapter && !isChapterLocked(activeChapter) && videoUrl ? (
                    <iframe src={videoUrl} title={activeChapter.title} className="absolute inset-0 h-full w-full" allowFullScreen loading="lazy" />
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                      {activeChapter && isChapterLocked(activeChapter) ? <Lock className="h-8 w-8 text-[#D6B46A]" /> : <BookOpen className="h-8 w-8 text-slate-500" />}
                      <p className="mt-4 text-sm font-medium text-white">{activeChapter ? "This lesson requires course access" : "No lesson selected"}</p>
                      {activeChapter && isChapterLocked(activeChapter) && (
                        <button type="button" onClick={handleEnrollClick} className="mt-4 rounded-lg bg-[#D6B46A] px-5 py-3 text-sm font-semibold text-[#10151D] transition hover:bg-[#E6CA8B]">
                          {course.price > 0 ? `Request course access · ${course.price}` : "Request free course access"}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-7">
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                  <span className="rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1">{course.level}</span>
                  <span className="inline-flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" />{course.duration || "Self-paced"}</span>
                  <span className="inline-flex items-center gap-1.5"><BookOpen className="h-3.5 w-3.5" />{chapters.length} lessons</span>
                  {hasAccess && <span className="inline-flex items-center gap-1.5 text-emerald-300"><CheckCircle2 className="h-3.5 w-3.5" />Access active</span>}
                </div>
                <h1 className="mt-4 text-3xl font-semibold leading-tight tracking-tight text-white sm:text-4xl">{course.title}</h1>
                {course.description && <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-400 sm:text-base">{course.description}</p>}
              </div>

              {!hasAccess && course.price > 0 && (
                <div className="mt-7 rounded-xl border border-[#D6B46A]/20 bg-[#111720] p-5">
                  <h2 className="text-base font-semibold text-white">Course access</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-400">Payment receipts submitted through IFXTrades are reviewed manually. Course access is not activated until the payment and enrolment have been approved.</p>
                  <button type="button" onClick={handleEnrollClick} className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#D6B46A] px-5 py-3 text-sm font-semibold text-[#10151D] transition hover:bg-[#E6CA8B]">
                    Request access · ${course.price}
                  </button>
                </div>
              )}
            </section>

            <aside className="h-fit overflow-hidden rounded-xl border border-white/10 bg-[#10151D] lg:sticky lg:top-32">
              <div className="border-b border-white/10 p-5">
                <h2 className="text-base font-semibold text-white">Course curriculum</h2>
                <p className="mt-1 text-xs text-slate-500">{chapters.length} lessons · {course.duration || "Self-paced"}</p>
              </div>
              <div className="max-h-[620px] overflow-y-auto">
                {chapters.length ? chapters.map((chapter, index) => {
                  const locked = isChapterLocked(chapter);
                  const selected = activeChapter?.id === chapter.id;
                  return (
                    <button key={chapter.id} type="button" onClick={() => setActiveChapter(chapter)} aria-pressed={selected} className={`flex w-full items-start gap-3 border-b border-white/[0.06] p-4 text-left transition last:border-0 ${selected ? "bg-white/[0.06]" : "hover:bg-white/[0.03]"}`}>
                      <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${selected ? "bg-[#D6B46A]/10 text-[#D6B46A]" : "bg-white/[0.04] text-slate-500"}`}>
                        {locked ? <Lock className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-white">{index + 1}. {chapter.title}</span>
                        <span className="mt-1 block text-xs text-slate-500">{chapter.duration || "Duration not supplied"}</span>
                        {chapter.is_free && <span className="mt-2 inline-block rounded bg-emerald-400/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">Free preview</span>}
                      </span>
                    </button>
                  );
                }) : (
                  <p className="p-5 text-sm leading-6 text-slate-400">No lessons have been published for this course yet.</p>
                )}
              </div>
            </aside>
          </div>
        </div>
      </main>

      {purchaseOpen && course && (
        <PurchaseModal
          plan={course.title}
          amount={course.price}
          productId={course.id}
          onClose={() => setPurchaseOpen(false)}
        />
      )}
    </>
  );
};

export default CourseDetail;
