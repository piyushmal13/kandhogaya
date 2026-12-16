import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useVisibilityInterval } from "../hooks/useVisibilityInterval";
import { courseSchema } from "../utils/structuredData";
import { Link, useLocation } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import {
  ArrowRight,
  Award,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Flame,
  HelpCircle,
  Lock,
  ShieldCheck,
  Target,
  TrendingUp,
  Unlock,
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { PurchaseModal } from "../components/payments/PurchaseModal";
import { CertificateModal } from "../components/academy/CertificateModal";
import { withAttribution } from "../lib/attribution";
import { fetchPartnerTrackingUrl, getCachedPartnerTrackingUrl } from "../lib/partnerLink";
import { buildNewsImageSrcSet, pickHqCategoryPhoto } from "../utils/hqEditorialPhotos";
import { useAuth } from "../contexts/AuthContext";
import {
  ACADEMY_TRACKS,
  FACULTY_CHAIRS_15,
  INSTITUTIONAL_GLOSSARY_FLASHCARDS,
  type AcademyTrack,
} from "../data/academyCurriculum";
import { LessonDiagram } from "../components/academy/LessonDiagram";

interface CohortStatusData {
  cohort_id: string;
  cohort_name: string;
  sprint_badge: string;
  next_live_lab: { title: string; scheduled_at: string };
  stats: { enrolled_learners: number; avg_streak_days: number; tracks_count: number; lessons_count: number };
  weeks: Array<{
    week: number;
    title: string;
    track_id: string;
    modules: string[];
    deliverable: string;
  }>;
  fetched_at: string;
}

const PROGRESS_STORAGE_KEY = "ifx_academy_completed_lessons_v1";
const UNLOCKED_STORAGE_KEY = "ifx_academy_unlocked_tracks_v1";
const MCQ_SCORES_STORAGE_KEY = "ifx_academy_mcq_scores_v1";
const STUDY_DAYS_STORAGE_KEY = "ifx_academy_study_days_v1";
const VISITOR_STORAGE_KEY = "ifx_academy_visitor_id_v1";

function openAcademyAuthModal(mode: "signin" | "signup" = "signup"): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("ifx:open-auth", { detail: { mode } }));
}

function getUtcDateKey(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return d.toISOString().slice(0, 10);
}

function computeStreakDays(days: string[]): number {
  if (!days.length) return 0;
  const set = new Set(days);
  const today = getUtcDateKey(0);
  const yesterday = getUtcDateKey(-1);
  if (!set.has(today) && !set.has(yesterday)) return 0;
  let count = 0;
  let cursorOffset = set.has(today) ? 0 : -1;
  while (set.has(getUtcDateKey(cursorOffset))) {
    count += 1;
    cursorOffset -= 1;
    if (count > 365) break;
  }
  return count;
}

const SHORT_TRACK_NAMES: Readonly<Record<string, string>> = {
  "track-01": "01 Foundations",
  "track-02": "02 Macro & Rates",
  "track-03": "03 Liquidity & Flow",
  "track-04": "04 Risk Math",
  "track-05": "05 Automation",
};

function getTrackTabLabel(track: AcademyTrack, idx: number): string {
  const mapped = SHORT_TRACK_NAMES[track.id];
  if (mapped) return track.isFree ? `${mapped} (Free)` : mapped;
  const num = String(idx + 1).padStart(2, "0");
  const shortTitle = track.title.split(",")[0].split(":")[0].slice(0, 22).trim();
  return track.isFree ? `${num} ${shortTitle} (Free)` : `${num} ${shortTitle}`;
}

function cleanDashes(text: string): string {
  return text.replace(/\s*—\s*/g, ", ");
}

function formatTrackSubtitle(subtitle: string): string {
  return cleanDashes(
    subtitle
      .replace(/^100%\s+Free\s+Open-Access\s+Cohort\s+Foundation\s*—\s*/i, "")
      .replace(/^Unlock\s+via\s+Partner\s+Broker\s+Account\s+or\s+Cohort\s+Pass\s*—\s*/i, "Available via partner broker account or course pass: ")
  );
}

function formatLessonTitle(title: string): string {
  return title.replace(/^Lesson\s+\d+\s*\|\s*/i, "").trim();
}

function formatTopicName(chair: string): string {
  return chair.replace(/\s+Chairs?$/i, "").trim();
}

function getOrCreateAcademyVisitorId(): string {
  try {
    const existing = localStorage.getItem(VISITOR_STORAGE_KEY);
    if (existing && existing.trim().length > 0) return existing;
    const created = `acad_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    localStorage.setItem(VISITOR_STORAGE_KEY, created);
    return created;
  } catch {
    return "acad_anon";
  }
}

const CARD_SURFACE =
  "rounded-2xl border border-white/[0.08] bg-[#0B101B] [[data-theme=pearl]_&]:border-slate-900/[0.09] [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-[0_1px_3px_rgba(15,23,42,0.05)]";

const SUBTLE_SURFACE =
  "rounded-xl border border-white/[0.08] bg-[#05070B] [[data-theme=pearl]_&]:border-slate-900/[0.09] [[data-theme=pearl]_&]:bg-[#F5F7FB]";

const INPUT_CLASS =
  "w-full rounded-lg border border-white/[0.12] bg-[#05070B] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#9CA3AF] transition-colors duration-150 focus:border-[#D4AF37] focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500 [[data-theme=pearl]_&]:focus:border-[#9A6F0C]";

export const Academy: React.FC = () => {
  const { user, userProfile, access } = useAuth();
  const isProMember = Boolean(user && (userProfile?.isPro || access?.tradebookPro));
  const hasServerCohortAccess = Boolean(user && access?.academyCohort);
  const location = useLocation();
  const [hubSection, setHubSection] = useState<"manual" | "cohort" | "flashcards">("manual");
  const [glossaryCategory, setGlossaryCategory] = useState<string>("All");
  const [cohortData, setCohortData] = useState<CohortStatusData | null>(null);

  const [webinarEmail, setWebinarEmail] = useState("");
  const [webinarRegistered, setWebinarRegistered] = useState(false);
  const [isSubmittingWebinar, setIsSubmittingWebinar] = useState(false);
  const [webinarError, setWebinarError] = useState("");

  // Checkout Modal state ($10 Survival Manual OR $99 Full Course Pass)
  const [modalPlan, setModalPlan] = useState<{
    plan: string;
    amount: number;
    productId: string;
  } | null>(null);

  // Partner Broker Account Verification state
  const [partnerUrl, setPartnerUrl] = useState<string>(() => getCachedPartnerTrackingUrl());
  const [partnerEmail, setPartnerEmail] = useState("");
  const [partnerAccountId, setPartnerAccountId] = useState("");
  const [partnerSubmitted, setPartnerSubmitted] = useState(false);
  const [partnerSubmitting, setPartnerSubmitting] = useState(false);
  const [partnerError, setPartnerError] = useState<string | null>(null);

  // Curriculum & Progress state (CRM-connected live courses with instant baseline hydration)
  const requestedLessonId =
    typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("lesson") : null;
  const requestedTrack = requestedLessonId
    ? ACADEMY_TRACKS.find((track) => track.lessons.some((lesson) => lesson.id === requestedLessonId))
    : undefined;
  const initialTrack = requestedTrack || ACADEMY_TRACKS[0];
  const initialLessonId = requestedTrack && requestedLessonId ? requestedLessonId : initialTrack.lessons[0].id;
  const [courseTracks, setCourseTracks] = useState<AcademyTrack[]>(ACADEMY_TRACKS);
  const [selectedTrackId, setSelectedTrackId] = useState<string>(initialTrack.id);
  const [openLessonId, setOpenLessonId] = useState<string>(initialLessonId);
  const [revealedQa, setRevealedQa] = useState<Record<string, boolean>>({});
  const [mcqSelections, setMcqSelections] = useState<Record<string, number>>({});
  const [mcqCheckedLessons, setMcqCheckedLessons] = useState<Record<string, boolean>>({});
  const [showCurriculumTopics, setShowCurriculumTopics] = useState(false);
  const [studyDays, setStudyDays] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STUDY_DAYS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [mcqScores, setMcqScores] = useState<Record<string, { score: number; total: number }>>(() => {
    try {
      const raw = localStorage.getItem(MCQ_SCORES_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, { score: number; total: number }>) : {};
    } catch {
      return {};
    }
  });
  const [completedLessons, setCompletedLessons] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [unlockedTracks, setUnlockedTracks] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(UNLOCKED_STORAGE_KEY);
      const base = raw ? (JSON.parse(raw) as string[]) : ["track-01"];
      const receiptRaw = localStorage.getItem("ifx_academy_unlocked");
      if (receiptRaw) {
        const rec = JSON.parse(receiptRaw) as { productId?: string; txHash?: string; couponCode?: string };
        if (rec?.productId === "academy_full_99" && (rec.txHash || rec.couponCode)) {
          return ACADEMY_TRACKS.map((t) => t.id);
        }
      }
      return base;
    } catch {
      return ["track-01"];
    }
  });
  const [certificateTrack, setCertificateTrack] = useState<AcademyTrack | null>(null);

  useEffect(() => {
    void fetchPartnerTrackingUrl().then(setPartnerUrl);
  }, []);

  // Load live CRM-managed courses catalog
  useEffect(() => {
    let active = true;
    void fetch("/api/academy/courses")
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { success?: boolean; data?: { tracks?: AcademyTrack[]; cohort?: CohortStatusData } } | null) => {
        if (!active || !json?.success || !Array.isArray(json.data?.tracks) || json.data.tracks.length === 0) {
          return;
        }
        const liveTracks = json.data.tracks;
        setCourseTracks(liveTracks);
        setSelectedTrackId((prev) => (liveTracks.some((t) => t.id === prev) ? prev : liveTracks[0].id));
        if (json.data.cohort && !cohortData) {
          setCohortData((prev) => prev || (json.data?.cohort as CohortStatusData));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Visibility-aware live Cohort Syllabus & Schedule fetch
  const loadCohort = useCallback(() => {
    void fetch("/api/academy/cohort")
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { success?: boolean; data?: CohortStatusData } | null) => {
        if (json?.success && json.data) {
          setCohortData(json.data);
        }
      })
      .catch(() => {});
  }, []);

  useVisibilityInterval(loadCohort, 300_000, { minFocusGapMs: 60_000 });

  // Sync server cohort entitlement when signed in
  useEffect(() => {
    if (hasServerCohortAccess) {
      setUnlockedTracks(courseTracks.map((t) => t.id));
      return;
    }
    if (!user?.email) return;
    let active = true;
    void fetch(`/api/payments/entitlement?email=${encodeURIComponent(user.email)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { success?: boolean; data?: { academy_cohort?: boolean } } | null) => {
        if (active && json?.success && json.data?.academy_cohort) {
          setUnlockedTracks(courseTracks.map((t) => t.id));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [hasServerCohortAccess, user?.email, courseTracks]);

  useEffect(() => {
    try {
      localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(completedLessons));
    } catch {
      // ignore storage errors
    }
  }, [completedLessons]);

  useEffect(() => {
    try {
      localStorage.setItem(UNLOCKED_STORAGE_KEY, JSON.stringify(unlockedTracks));
    } catch {
      // ignore storage errors
    }
  }, [unlockedTracks]);

  useEffect(() => {
    try {
      localStorage.setItem(MCQ_SCORES_STORAGE_KEY, JSON.stringify(mcqScores));
    } catch {
      // ignore storage errors
    }
  }, [mcqScores]);

  // Track active UTC study days strictly for signed-in learners
  useEffect(() => {
    if (!user) return;
    const today = getUtcDateKey(0);
    setStudyDays((prev) => {
      if (prev.includes(today)) return prev;
      const next = [...prev.slice(-89), today];
      try {
        localStorage.setItem(STUDY_DAYS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, [user, openLessonId]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const visitorId = getOrCreateAcademyVisitorId();
    const params = new URLSearchParams({ visitor_id: visitorId });
    if (user?.email) params.set("email", user.email);
    void fetch(`/api/academy/progress?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          json: {
            success?: boolean;
            data?: {
              completed_lessons?: string[];
              unlocked_tracks?: string[];
              mcq_scores?: Record<string, { score: number; total: number }>;
            } | null;
          } | null
        ) => {
          if (!active || !json?.success || !json.data) return;
          const remote = json.data;
          if (Array.isArray(remote.completed_lessons) && remote.completed_lessons.length > 0) {
            setCompletedLessons((prev) => Array.from(new Set([...prev, ...remote.completed_lessons!])));
          }
          if (Array.isArray(remote.unlocked_tracks) && remote.unlocked_tracks.length > 0) {
            setUnlockedTracks((prev) => Array.from(new Set([...prev, ...remote.unlocked_tracks!])));
          }
          if (remote.mcq_scores && typeof remote.mcq_scores === "object") {
            setMcqScores((prev) => ({ ...remote.mcq_scores, ...prev }));
          }
        }
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, user?.email]);

  useEffect(() => {
    if (!user) return;
    const visitorId = getOrCreateAcademyVisitorId();
    const timer = window.setTimeout(() => {
      void fetch("/api/academy/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          visitor_id: visitorId,
          email: user?.email || null,
          full_name: userProfile?.full_name || null,
          current_lesson_id: openLessonId,
          completed_lessons: completedLessons,
          unlocked_tracks: unlockedTracks,
          mcq_scores: mcqScores,
          study_delta_minutes: 1,
          activity_event: {
            type: "lesson_view",
            target: openLessonId,
            label: `${selectedTrackId} / ${openLessonId}`,
          },
          total_lessons: courseTracks.reduce((acc, t) => acc + t.lessons.length, 0),
        }),
      }).catch(() => {});
    }, 700);
    return () => window.clearTimeout(timer);
  }, [
    user,
    completedLessons,
    unlockedTracks,
    mcqScores,
    openLessonId,
    selectedTrackId,
    user?.email,
    userProfile?.full_name,
    courseTracks,
  ]);

  const totalLessons = useMemo(
    () => courseTracks.reduce((acc, t) => acc + t.lessons.length, 0),
    [courseTracks]
  );
  const overallProgressPct = user && totalLessons > 0 ? Math.round((completedLessons.length / totalLessons) * 100) : 0;
  const streakDays = useMemo(() => (user ? Math.max(1, computeStreakDays(studyDays)) : 0), [user, studyDays]);
  const last7DayDots = useMemo(() => {
    const activeSet = new Set(studyDays);
    return Array.from({ length: 7 }, (_, i) => {
      const offset = i - 6;
      const key = getUtcDateKey(offset);
      const label = new Date(Date.now() + offset * 86_400_000)
        .toLocaleDateString("en-US", { weekday: "narrow", timeZone: "UTC" });
      return { key, label, active: Boolean(user && (activeSet.has(key) || offset === 0)) };
    });
  }, [user, studyDays]);
  const quizSummary = useMemo(() => {
    const entries = Object.values(mcqScores);
    const totalQ = entries.reduce((sum, item) => sum + (item.total || 0), 0);
    const correctQ = entries.reduce((sum, item) => sum + (item.score || 0), 0);
    return {
      checksCount: entries.length,
      accuracyPct: totalQ > 0 ? Math.round((correctQ / totalQ) * 100) : null,
    };
  }, [mcqScores]);

  const activeTrack = useMemo(
    () => courseTracks.find((t) => t.id === selectedTrackId) || courseTracks[0],
    [selectedTrackId, courseTracks]
  );

  const isTrackUnlocked = (track: AcademyTrack) =>
    track.isFree || hasServerCohortAccess || unlockedTracks.includes(track.id);

  const toggleLessonComplete = (lessonId: string) => {
    setCompletedLessons((prev) =>
      prev.includes(lessonId) ? prev.filter((id) => id !== lessonId) : [...prev, lessonId]
    );
  };

  const handlePartnerUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerEmail.includes("@") || !partnerAccountId.trim()) return;
    setPartnerSubmitting(true);
    setPartnerError(null);
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          withAttribution({
            name: "Academy Partner Applicant",
            email: partnerEmail.trim(),
            leadType: "academy_partner_unlock",
            notes: `Partner Broker Account ID submitted for Academy unlock: ${partnerAccountId.trim()}`,
          })
        ),
      });
      const json = await response.json().catch(() => null);
      if (!response.ok || (json && json.success === false)) {
        throw new Error(json?.error || `Verification failed (${response.status}).`);
      }
      setPartnerSubmitted(true);
      setUnlockedTracks(courseTracks.map((t) => t.id));
    } catch (err: any) {
      setPartnerError(err?.message || "Unable to verify partner account right now. Please try again.");
    } finally {
      setPartnerSubmitting(false);
    }
  };

  const handleWebinarRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!webinarEmail || !webinarEmail.includes("@")) return;
    setIsSubmittingWebinar(true);
    setWebinarError("");

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          withAttribution({
            name: "Webinar Attendee",
            email: webinarEmail,
            leadType: "webinar",
            notes: "Registered for Sunday Live Institutional Macro Briefing",
          })
        ),
      });
      if (!response.ok) throw new Error(`Lead service returned ${response.status}`);
      setWebinarRegistered(true);
    } catch {
      setWebinarError(
        "Registration could not be submitted. Please try again or contact support@ifxtrades.com."
      );
    } finally {
      setIsSubmittingWebinar(false);
    }
  };

  return (
    <>
      <PageMeta
        title={
          location.pathname === "/research"
            ? "Quantitative Macro Research Briefs & Desk Library | IFXTrades"
            : "Courses & Trading Manual | Free FX, Crypto & Quant Curriculum | IFXTrades"
        }
        description="Start with Track 01 free: 6 lessons covering FX mechanics, crypto perpetuals, session liquidity, drawdown math, macro catalysts, and systematic execution."
        path={location.pathname === "/research" ? "/research" : "/academy"}
        keywords={[
          "IFXTrades courses",
          "forex trading courses",
          "trading manual",
          "macro quantitative research",
          "position sizing curriculum",
          "order flow training",
          "MQL5 execution course",
        ]}
        structuredData={courseSchema({
          id: "track-01",
          title: "IFXTrades Track 01 Quantitative FX & Macro Manual",
          description:
            "6 structured lessons covering FX mechanics, crypto perpetuals, session liquidity, drawdown math, macro catalysts, and systematic execution.",
          level: "Beginner to Quantitative",
          duration: "PT6H",
        })}
      />

      <style>{`
        .ifx-academy-prose .katex-display {
          display: block;
          overflow-x: auto;
          overflow-y: hidden;
          max-width: 100%;
          padding-block: 0.25rem;
          -webkit-overflow-scrolling: touch;
        }
        .ifx-academy-prose .katex {
          max-width: 100%;
        }
      `}</style>

      <div className="min-h-screen bg-transparent text-[#F8FAFC] pb-20 [[data-theme=pearl]_&]:text-slate-900">
        {/* Compact Editorial Header */}
        <header className="border-b border-white/[0.08] bg-[#0B101B]/60 [[data-theme=pearl]_&]:border-slate-900/[0.09] [[data-theme=pearl]_&]:bg-white">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="min-w-0 space-y-1.5">
                <h1 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                  Quantitative Trading Course
                </h1>
                <p className="max-w-2xl text-sm leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
                  Track 01 is free: 6 lessons on FX mechanics, session liquidity, position sizing, and execution discipline.
                </p>
              </div>

              <div className="shrink-0 flex flex-col sm:items-end gap-1.5">
                {user ? (
                  <>
                    <div className="font-mono text-xs tabular-nums text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                      <span className="font-medium text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                        {completedLessons.length}/{totalLessons} lessons
                      </span>{" "}
                      · {overallProgressPct}%
                    </div>
                    <div className="h-1.5 w-44 overflow-hidden rounded-full bg-white/[0.08] [[data-theme=pearl]_&]:bg-slate-200">
                      <div
                        className="h-full rounded-full bg-[#D4AF37] transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] [[data-theme=pearl]_&]:bg-[#9A6F0C]"
                        style={{ width: `${overallProgressPct}%` }}
                      />
                    </div>
                  </>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openAcademyAuthModal("signin")}
                      className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-white/[0.14] bg-[#05070B] px-3.5 py-2 text-xs font-medium text-[#F8FAFC] transition-colors hover:border-[#D4AF37]/60 cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-900"
                    >
                      Sign in
                    </button>
                    <button
                      type="button"
                      onClick={() => openAcademyAuthModal("signup")}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#05070B] transition-colors hover:bg-[#E6C25A] cursor-pointer"
                    >
                      <span>Create free account</span>
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {user && (
              <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-3">
                <div className={`${SUBTLE_SURFACE} flex items-center justify-between gap-3 px-3.5 py-2.5`}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#E6C25A] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#9A6F0C]">
                      <Flame className="h-4 w-4" strokeWidth={1.75} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                        Study streak
                      </div>
                      <div className="font-mono text-sm font-semibold tabular-nums text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                        {streakDays} {streakDays === 1 ? "day" : "days"}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1" aria-label="Last 7 days study streak">
                    {last7DayDots.map((dot) => (
                      <span
                        key={dot.key}
                        title={`${dot.key}${dot.active ? " · Active" : ""}`}
                        className={`flex h-5 w-5 items-center justify-center rounded-full font-mono text-[9px] font-semibold ${
                          dot.active
                            ? "bg-[#D4AF37] text-[#05070B] [[data-theme=pearl]_&]:bg-[#9A6F0C] [[data-theme=pearl]_&]:text-white"
                            : "border border-white/[0.1] bg-white/[0.03] text-[#64748B] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-500"
                        }`}
                      >
                        {dot.label}
                      </span>
                    ))}
                  </div>
                </div>

                <div className={`${SUBTLE_SURFACE} flex items-center justify-between gap-3 px-3.5 py-2.5`}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-[#047857]">
                      <Target className="h-4 w-4" strokeWidth={1.75} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                        Verified quiz score
                      </div>
                      <div className="font-mono text-sm font-semibold tabular-nums text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                        {quizSummary.accuracyPct !== null ? `${quizSummary.accuracyPct}%` : "No quiz checks yet"}
                      </div>
                    </div>
                  </div>
                  <div className="w-20 shrink-0 space-y-1 text-right">
                    <div className="font-mono text-[10px] tabular-nums text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                      {quizSummary.checksCount} checked
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08] [[data-theme=pearl]_&]:bg-slate-200">
                      <div
                        className="h-full rounded-full bg-emerald-400 transition-[width] duration-300 [[data-theme=pearl]_&]:bg-[#047857]"
                        style={{ width: `${quizSummary.accuracyPct ?? 0}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className={`${SUBTLE_SURFACE} flex items-center justify-between gap-3 px-3.5 py-2.5`}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#38BDF8]/30 bg-[#38BDF8]/10 text-[#38BDF8] [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-[#0369A1]">
                      <TrendingUp className="h-4 w-4" strokeWidth={1.75} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                        Curriculum mastery
                      </div>
                      <div className="font-mono text-sm font-semibold tabular-nums text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                        {overallProgressPct}% complete
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1" aria-label="Track completion indicators">
                    {courseTracks.map((tr, idx) => {
                      const trackDone =
                        tr.lessons.length > 0 && tr.lessons.every((ls) => completedLessons.includes(ls.id));
                      return (
                        <span
                          key={tr.id}
                          title={`${tr.number}: ${tr.title}`}
                          className={`inline-flex h-5 w-6 items-center justify-center rounded font-mono text-[10px] font-semibold tabular-nums ${
                            trackDone
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 [[data-theme=pearl]_&]:bg-emerald-100 [[data-theme=pearl]_&]:text-[#047857]"
                              : "border border-white/[0.09] bg-white/[0.03] text-[#9CA3AF] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-600"
                          }`}
                        >
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <nav
                aria-label="Course workspace view"
                className="inline-flex max-w-full overflow-x-auto no-scrollbar rounded-xl border border-white/[0.08] bg-[#05070B] p-1 [[data-theme=pearl]_&]:border-slate-900/[0.09] [[data-theme=pearl]_&]:bg-[#F5F7FB]"
              >
                {[
                  { id: "manual" as const, label: "Curriculum" },
                  { id: "cohort" as const, label: "6-Week Plan" },
                  { id: "flashcards" as const, label: `Glossary (${INSTITUTIONAL_GLOSSARY_FLASHCARDS.length})` },
                ].map((tab) => {
                  const active = hubSection === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        if (!user) {
                          openAcademyAuthModal("signin");
                          return;
                        }
                        setHubSection(tab.id);
                      }}
                      className={`shrink-0 min-h-[34px] inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium tabular-nums transition-colors duration-150 cursor-pointer ${
                        active
                          ? "border border-white/[0.12] bg-[#121A2B] text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-900/[0.1] [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
                          : "border border-transparent text-[#9CA3AF] hover:text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-600 [[data-theme=pearl]_&]:hover:text-slate-900"
                      }`}
                    >
                      {!user && <Lock className="h-3 w-3 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#9A6F0C]" aria-hidden="true" />}
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="flex flex-wrap items-center gap-2">
                {hubSection === "manual" && (
                  <button
                    type="button"
                    aria-expanded={showCurriculumTopics}
                    onClick={() => setShowCurriculumTopics((prev) => !prev)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#05070B] px-3 py-1.5 text-xs font-medium text-[#D1D5DB] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:text-[#F8FAFC] cursor-pointer [[data-theme=pearl]_&]:border-slate-900/[0.12] [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:border-[#9A6F0C] [[data-theme=pearl]_&]:hover:text-slate-900"
                  >
                    <span>Curriculum Topics</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-150 ${showCurriculumTopics ? "rotate-180" : ""}`}
                      strokeWidth={1.5}
                    />
                  </button>
                )}
                <a
                  href="#webinar-section"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#05070B] px-3 py-1.5 text-xs font-medium text-[#D1D5DB] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-900/[0.12] [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:border-[#9A6F0C] [[data-theme=pearl]_&]:hover:text-slate-900"
                >
                  <Calendar className="h-3.5 w-3.5 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#9A6F0C]" strokeWidth={1.5} />
                  <span>Sunday briefings</span>
                </a>
              </div>
            </div>

            {hubSection === "manual" && showCurriculumTopics && (
              <div className={`p-4 ${SUBTLE_SURFACE}`}>
                <div className="mb-3 flex items-center justify-between gap-2 text-xs text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                  <span className="font-medium text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                    15 subject areas across Tracks 01 to 05
                  </span>
                  <span className="font-mono tabular-nums">18 lessons total</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {FACULTY_CHAIRS_15.map((chair, idx) => (
                    <div
                      key={chair}
                      className="flex items-center gap-2.5 rounded-lg border border-white/[0.08] bg-[#0B101B] px-3 py-2 text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:border-slate-900/[0.09] [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700"
                    >
                      <span className="w-5 shrink-0 font-mono text-[11px] font-medium tabular-nums text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span>{formatTopicName(chair)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Logged-out Authentication Gate — course content stays locked until sign-in */}
        {!user ? (
          <section
            aria-label="Sign in to access courses"
            className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6"
          >
            <div className={`${CARD_SURFACE} p-6 sm:p-8`}>
              <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="max-w-2xl space-y-2.5">
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3 py-1 font-mono text-[11px] font-medium text-[#E6C25A] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]">
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Free Member Access Required</span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-semibold text-[#F8FAFC] tracking-[-0.02em] [[data-theme=pearl]_&]:text-slate-900">
                    Sign in to unlock Track 01 free &amp; track your study streak
                  </h2>
                  <p className="text-sm leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
                    Create a free IFXTrades account to read every structured lesson, inspect quantitative formulas, test yourself with graded checks, and save daily streaks across devices.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row shrink-0 gap-2.5">
                  <button
                    type="button"
                    onClick={() => openAcademyAuthModal("signup")}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-6 py-2.5 text-sm font-semibold text-[#05070B] transition-colors hover:bg-[#E6C25A] cursor-pointer"
                  >
                    <span>Create free account</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={() => openAcademyAuthModal("signin")}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/[0.14] bg-[#05070B] px-5 py-2.5 text-sm font-medium text-[#F8FAFC] transition-colors hover:border-[#D4AF37]/50 cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-900"
                  >
                    <span>Sign in</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {courseTracks.map((track, idx) => (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => openAcademyAuthModal("signup")}
                  className={`${CARD_SURFACE} group flex flex-col justify-between p-4 text-left transition-colors hover:border-[#D4AF37]/45 cursor-pointer [[data-theme=pearl]_&]:hover:border-[#9A6F0C]/50`}
                >
                  <div className="space-y-3">
                    {track.visualBannerUrl && (
                      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-white/[0.08] bg-[#05070B] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-100">
                        <img
                          src={track.visualBannerUrl}
                          srcSet={buildNewsImageSrcSet(track.visualBannerUrl)}
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 280px"
                          alt={`${track.title} course cover`}
                          width={480}
                          height={270}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover opacity-85 transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md bg-black/75 px-2 py-0.5 font-mono text-[10px] font-medium text-[#F8FAFC] backdrop-blur-sm">
                          <Lock className="h-3 w-3 text-[#D4AF37]" aria-hidden="true" />
                          {track.isFree ? "Sign in · Free" : "Locked"}
                        </span>
                      </div>
                    )}
                    <div className="space-y-1">
                      <div className="font-mono text-[11px] font-medium tabular-nums text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                        {String(idx + 1).padStart(2, "0")} · {track.lessons.length} lessons · {track.duration}
                      </div>
                      <h3 className="text-sm font-semibold leading-snug text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                        {track.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-[#9CA3AF] line-clamp-2 [[data-theme=pearl]_&]:text-slate-600">
                        {formatTrackSubtitle(track.subtitle)}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        ) : (
          <>
        {/* View 2: 6-Week Plan */}
        {hubSection === "cohort" && (
          <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-xl sm:text-2xl font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                  6-week execution and risk schedule
                </h2>
                <p className="text-xs sm:text-sm text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                  Next live session: {cohortData?.next_live_lab?.title || "Sunday Macro and Order Flow Lab"}
                  {cohortData?.stats?.enrolled_learners
                    ? ` · ${cohortData.stats.enrolled_learners} active learners`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHubSection("manual")}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-medium text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] cursor-pointer"
              >
                Open curriculum <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {(cohortData?.weeks || []).map((wk) => (
                <div
                  key={wk.week}
                  className={`${CARD_SURFACE} p-5 flex flex-col justify-between space-y-4 transition-colors duration-150 hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:hover:border-[#9A6F0C]/50`}
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs tabular-nums">
                      <span className="font-medium text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                        Week {String(wk.week).padStart(2, "0")}
                      </span>
                      <span className="text-[#38BDF8] [[data-theme=pearl]_&]:text-[#0369A1]">
                        {wk.modules.join(" · ")}
                      </span>
                    </div>
                    <h3 className="text-sm sm:text-base font-medium text-[#F8FAFC] leading-snug [[data-theme=pearl]_&]:text-slate-900">
                      {wk.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
                      Deliverable: {wk.deliverable}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const targetTrack = courseTracks.find((t) => t.id === wk.track_id) || courseTracks[0];
                      setSelectedTrackId(targetTrack.id);
                      setOpenLessonId(targetTrack.lessons[0]?.id || "");
                      setHubSection("manual");
                    }}
                    className="inline-flex min-h-[38px] items-center justify-between rounded-lg border border-white/[0.1] bg-[#05070B] px-3.5 py-2 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/50 cursor-pointer [[data-theme=pearl]_&]:border-slate-900/[0.12] [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-800 [[data-theme=pearl]_&]:hover:border-[#9A6F0C]"
                  >
                    <span>Open week {String(wk.week).padStart(2, "0")} lessons</span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#9A6F0C]" strokeWidth={1.5} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* View 3: Glossary */}
        {hubSection === "flashcards" && (
          <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-xl sm:text-2xl font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                  Trading terms and formulas
                </h2>
                <p className="text-xs sm:text-sm text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                  Core definitions used across the 5-track curriculum.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5 text-xs">
                {["All", "FX", "Crypto", "Macro", "Quant", "Execution"].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setGlossaryCategory(cat)}
                    className={`min-h-[34px] rounded-lg px-3 py-1.5 font-medium transition-colors duration-150 cursor-pointer ${
                      glossaryCategory === cat
                        ? "bg-[#D4AF37] text-[#05070B]"
                        : "border border-white/[0.1] bg-[#0B101B] text-[#D1D5DB] hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:border-slate-900/[0.12] [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:border-[#9A6F0C]"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {INSTITUTIONAL_GLOSSARY_FLASHCARDS.filter(
                (item) => glossaryCategory === "All" || item.category === glossaryCategory
              ).map((item) => (
                <div key={item.term} className={`${CARD_SURFACE} min-w-0 p-5 space-y-2.5`}>
                  <div className="font-mono text-[11px] font-medium text-[#38BDF8] [[data-theme=pearl]_&]:text-[#0369A1]">
                    {item.category}
                  </div>
                  <h3 className="text-sm sm:text-base font-medium text-[#E6C25A] leading-snug [[data-theme=pearl]_&]:text-[#7C5806]">
                    {item.term}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
                    {item.definition}
                  </p>
                  {item.formula && (
                    <div className="overflow-x-auto rounded-lg border border-white/[0.08] bg-[#05070B] px-3 py-2 font-mono text-xs tabular-nums text-emerald-300 [[data-theme=pearl]_&]:border-slate-900/[0.09] [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-[#047857]">
                      {item.formula}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* View 1: Sequential Course Workspace (starts near the fold) */}
        {hubSection === "manual" && (
          <section id="curriculum-tracks" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6 pb-8 space-y-4">
            {/* Compact Top Track Selector Strip */}
            <div
              role="tablist"
              aria-label="Course tracks"
              className="flex overflow-x-auto no-scrollbar gap-2 pb-1 lg:grid lg:grid-cols-5 lg:overflow-visible"
            >
              {courseTracks.map((track, idx) => {
                const unlocked = isTrackUnlocked(track);
                const doneCount = track.lessons.filter((l) => completedLessons.includes(l.id)).length;
                const isSelected = track.id === activeTrack.id;

                return (
                  <button
                    key={track.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => {
                      setSelectedTrackId(track.id);
                      setOpenLessonId(track.lessons[0]?.id || "");
                    }}
                    className={`shrink-0 flex items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition-colors duration-150 cursor-pointer ${
                      isSelected
                        ? "border-[#D4AF37]/75 bg-[#121A2B] text-[#F8FAFC] [[data-theme=pearl]_&]:border-[#9A6F0C] [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:shadow-[0_1px_3px_rgba(15,23,42,0.06)]"
                        : "border-white/[0.08] bg-[#0B101B] text-[#D1D5DB] hover:border-white/[0.2] hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-900/[0.09] [[data-theme=pearl]_&]:bg-white/80 [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:border-slate-900/[0.22] [[data-theme=pearl]_&]:hover:text-slate-900"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium">
                        {getTrackTabLabel(track, idx)}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                        {doneCount}/{track.lessons.length} lessons
                      </div>
                    </div>
                    {track.isFree ? (
                      <span className="shrink-0 font-mono text-[11px] font-medium text-emerald-400 [[data-theme=pearl]_&]:text-[#047857]">
                        Open
                      </span>
                    ) : unlocked ? (
                      <Unlock className="h-3.5 w-3.5 shrink-0 text-emerald-400 [[data-theme=pearl]_&]:text-[#047857]" strokeWidth={1.5} />
                    ) : (
                      <Lock className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-500" strokeWidth={1.5} />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Active Track Compact Metadata Bar + Subtle Visual Cover */}
            <div className={`${CARD_SURFACE} p-4 sm:p-5`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                    <span>{activeTrack.number}</span>
                    <span className="text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-400">·</span>
                    <span>{activeTrack.duration}</span>
                    <span className="text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-400">·</span>
                    <span className="text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">{activeTrack.level}</span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-semibold text-[#F8FAFC] leading-snug [[data-theme=pearl]_&]:text-slate-900">
                    {activeTrack.title}
                  </h2>
                  <p className="max-w-3xl text-xs sm:text-sm leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
                    {formatTrackSubtitle(activeTrack.subtitle)}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {isTrackUnlocked(activeTrack) && (
                    <button
                      type="button"
                      onClick={() => setCertificateTrack(activeTrack)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3.5 py-2 text-xs font-medium text-[#E6C25A] transition-colors duration-150 hover:bg-[#D4AF37]/20 cursor-pointer [[data-theme=pearl]_&]:border-[#9A6F0C]/35 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806] [[data-theme=pearl]_&]:hover:bg-amber-100"
                    >
                      <Award className="h-4 w-4" strokeWidth={1.5} />
                      <span>Certificate</span>
                    </button>
                  )}

                  {activeTrack.visualBannerUrl && (
                    <div className="hidden md:block w-32 aspect-[16/10] shrink-0 overflow-hidden rounded-lg border border-white/[0.08] bg-[#05070B] [[data-theme=pearl]_&]:border-slate-900/[0.09] [[data-theme=pearl]_&]:bg-slate-100">
                      <img
                        src={activeTrack.visualBannerUrl}
                        srcSet={buildNewsImageSrcSet(activeTrack.visualBannerUrl)}
                        sizes="144px"
                        alt={`${activeTrack.title} course cover`}
                        width={320}
                        height={200}
                        loading="lazy"
                        decoding="async"
                        onError={(e) => {
                          const img = e.currentTarget;
                          img.onerror = null;
                          img.src = pickHqCategoryPhoto("academy", `${activeTrack.id}-${activeTrack.title}`, undefined, 1400, "webp");
                        }}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Track Access Gate (Tracks 02-05) OR Two-Column Reader */}
            {!isTrackUnlocked(activeTrack) ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 items-stretch">
                {/* Option A: Open Partner Broker Account */}
                <div className={`${CARD_SURFACE} p-5 sm:p-6 flex flex-col justify-between space-y-4`}>
                  <div className="space-y-3">
                    <div className="font-mono text-xs text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                      Option 01 · Free via partner broker account
                    </div>
                    <h3 className="text-lg font-semibold text-[#F8FAFC] leading-snug [[data-theme=pearl]_&]:text-slate-900">
                      Open and link a partner trading account
                    </h3>
                    <p className="text-sm leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
                      Open an account through our partner link and submit your account ID below. Once verified, Tracks 02 to 05 open with no course fee.
                    </p>
                    <a
                      href={partnerUrl}
                      target={partnerUrl.startsWith("http") ? "_blank" : undefined}
                      rel={partnerUrl.startsWith("http") ? "noopener noreferrer" : undefined}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-white/[0.12] bg-[#05070B] px-4 py-2 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/50 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:hover:border-[#9A6F0C]"
                    >
                      <span>Open partner account</span>
                      <ExternalLink className="h-3.5 w-3.5 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#9A6F0C]" strokeWidth={1.5} />
                    </a>
                  </div>

                  {partnerSubmitted ? (
                    <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-xs leading-relaxed text-emerald-300 [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-[#047857]">
                      Partner account submitted for verification. Tracks 02 to 05 are active for this session.
                    </div>
                  ) : (
                    <form onSubmit={handlePartnerUnlockSubmit} className="space-y-3 pt-1">
                      {partnerError && (
                        <div
                          role="alert"
                          className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-[#BE123C]"
                        >
                          {partnerError}
                        </div>
                      )}
                      <input
                        type="email"
                        required
                        value={partnerEmail}
                        onChange={(e) => setPartnerEmail(e.target.value)}
                        placeholder="Email address"
                        aria-label="Partner verification email address"
                        className={INPUT_CLASS}
                      />
                      <input
                        type="text"
                        required
                        value={partnerAccountId}
                        onChange={(e) => setPartnerAccountId(e.target.value)}
                        placeholder="Partner broker account ID (e.g. MT5-884120)"
                        aria-label="Partner broker account ID"
                        className={INPUT_CLASS}
                      />
                      <button
                        type="submit"
                        disabled={partnerSubmitting}
                        className="w-full min-h-[42px] rounded-lg bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] cursor-pointer disabled:opacity-50"
                      >
                        {partnerSubmitting ? "Submitting..." : "Verify account and open all tracks"}
                      </button>
                    </form>
                  )}
                </div>

                {/* Option B: Direct Course Fee */}
                <div className={`${CARD_SURFACE} p-5 sm:p-6 flex flex-col justify-between space-y-4`}>
                  <div className="space-y-3">
                    <div className="font-mono text-xs text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                      Option 02 · Direct course enrollment
                    </div>
                    <h3 className="text-lg font-semibold text-[#F8FAFC] leading-snug [[data-theme=pearl]_&]:text-slate-900">
                      Full 5-track course pass ($99 one-time)
                    </h3>
                    <p className="text-sm leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
                      Keep your current broker and access Tracks 02 to 05 with one payment, including MQL5 risk templates and completion certificates.
                    </p>
                  </div>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() =>
                        setModalPlan({
                          plan: "IFXTrades Full 5-Track Course Pass",
                          amount: 99,
                          productId: "academy_full_99",
                        })
                      }
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-2.5 text-xs font-semibold text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] cursor-pointer"
                    >
                      <span>Get full access ($99)</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              (() => {
                const activeIndex = Math.max(
                  0,
                  activeTrack.lessons.findIndex((l) => l.id === openLessonId)
                );
                const currentLesson = activeTrack.lessons[activeIndex] || activeTrack.lessons[0];
                if (!currentLesson) return null;
                const isDone = completedLessons.includes(currentLesson.id);
                const showAnswer = Boolean(revealedQa[currentLesson.id]);
                const prevLesson = activeIndex > 0 ? activeTrack.lessons[activeIndex - 1] : null;
                const nextLesson =
                  activeIndex < activeTrack.lessons.length - 1 ? activeTrack.lessons[activeIndex + 1] : null;

                return (
                  <div className="space-y-3">
                    {/* Mobile Compact Stepper + Quick Lesson Switcher */}
                    <div className="space-y-2.5 lg:hidden">
                      <div className={`${CARD_SURFACE} flex items-center justify-between gap-2 px-3 py-2`}>
                        <button
                          type="button"
                          disabled={!prevLesson}
                          aria-label="Previous lesson"
                          onClick={() => prevLesson && setOpenLessonId(prevLesson.id)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.1] bg-[#05070B] text-[#F8FAFC] disabled:opacity-35 cursor-pointer [[data-theme=pearl]_&]:border-slate-900/[0.12] [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-900"
                        >
                          <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                        </button>
                        <div className="min-w-0 text-center">
                          <div className="font-mono text-xs font-medium tabular-nums text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                            Lesson {String(activeIndex + 1).padStart(2, "0")} of{" "}
                            {String(activeTrack.lessons.length).padStart(2, "0")}
                          </div>
                          <div className="truncate text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                            {currentLesson.duration}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!nextLesson}
                          aria-label="Next lesson"
                          onClick={() => nextLesson && setOpenLessonId(nextLesson.id)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.1] bg-[#05070B] text-[#F8FAFC] disabled:opacity-35 cursor-pointer [[data-theme=pearl]_&]:border-slate-900/[0.12] [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-900"
                        >
                          <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                        </button>
                      </div>

                      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                        {activeTrack.lessons.map((lesson, idx) => {
                          const active = lesson.id === currentLesson.id;
                          const done = completedLessons.includes(lesson.id);
                          return (
                            <button
                              key={lesson.id}
                              type="button"
                              onClick={() => setOpenLessonId(lesson.id)}
                              className={`inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs transition-colors duration-150 cursor-pointer ${
                                active
                                  ? "border-[#D4AF37] bg-[#D4AF37] font-medium text-[#05070B]"
                                  : "border-white/[0.08] bg-[#0B101B] text-[#D1D5DB] hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:border-slate-900/[0.1] [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:border-[#9A6F0C]"
                              }`}
                            >
                              <span className="font-mono tabular-nums">{String(idx + 1).padStart(2, "0")}</span>
                              <span className="max-w-[140px] truncate">{formatLessonTitle(lesson.title)}</span>
                              {done && (
                                <CheckCircle2
                                  className={`h-3.5 w-3.5 shrink-0 ${
                                    active
                                      ? "text-[#05070B]"
                                      : "text-emerald-400 [[data-theme=pearl]_&]:text-[#047857]"
                                  }`}
                                  strokeWidth={1.5}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Two-Column Sequential Reader (Desktop Sticky Sidebar + Editorial Reader) */}
                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[272px_1fr] items-start">
                      {/* Sticky Desktop Left Lesson Sidebar */}
                      <aside
                        aria-label="Lesson navigation"
                        className={`hidden lg:flex lg:sticky lg:top-24 flex-col gap-1 p-2.5 ${CARD_SURFACE}`}
                      >
                        <div className="flex items-center justify-between px-2.5 py-1.5 text-xs text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                          <span className="font-medium text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">Lessons</span>
                          <span className="font-mono tabular-nums">{activeTrack.lessons.length}</span>
                        </div>
                        {activeTrack.lessons.map((lesson, idx) => {
                          const active = lesson.id === currentLesson.id;
                          const done = completedLessons.includes(lesson.id);
                          return (
                            <button
                              key={lesson.id}
                              type="button"
                              onClick={() => setOpenLessonId(lesson.id)}
                              className={`flex items-start gap-2.5 rounded-lg border px-2.5 py-2.5 text-left transition-colors duration-150 cursor-pointer ${
                                active
                                  ? "border-[#D4AF37]/65 bg-[#121A2B] text-[#F8FAFC] [[data-theme=pearl]_&]:border-[#9A6F0C]/60 [[data-theme=pearl]_&]:!bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-900"
                                  : "border-transparent text-[#D1D5DB] hover:border-white/[0.08] hover:bg-white/[0.03] hover:text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:border-slate-900/[0.09] [[data-theme=pearl]_&]:hover:bg-slate-50 [[data-theme=pearl]_&]:hover:text-slate-900"
                              }`}
                            >
                              <span className="w-5 shrink-0 pt-0.5 font-mono text-xs font-medium tabular-nums text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                                {String(idx + 1).padStart(2, "0")}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-medium leading-snug line-clamp-2">
                                  {formatLessonTitle(lesson.title)}
                                </div>
                                <div className="mt-1 font-mono text-[11px] tabular-nums text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-500">
                                  {lesson.duration}
                                </div>
                              </div>
                              <div className="w-4 shrink-0 pt-0.5 flex justify-end">
                                {done && (
                                  <CheckCircle2
                                    className="h-4 w-4 text-emerald-400 [[data-theme=pearl]_&]:text-[#047857]"
                                    strokeWidth={1.5}
                                  />
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </aside>

                      {/* Active Sequential Lesson Reader */}
                      <article className={`${CARD_SURFACE} min-w-0 p-4 sm:p-7 lg:p-8 space-y-6`}>
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-white/[0.08] pb-5 [[data-theme=pearl]_&]:border-slate-900/[0.09]">
                          <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                              <span className="text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                                {currentLesson.courseCode}
                              </span>
                              <span>·</span>
                              <span>
                                Lesson {String(activeIndex + 1).padStart(2, "0")} of {activeTrack.lessons.length}
                              </span>
                              <span>·</span>
                              <span>{currentLesson.duration}</span>
                            </div>
                            <div className="text-xs text-[#38BDF8] [[data-theme=pearl]_&]:text-[#0369A1]">
                              {formatTopicName(currentLesson.facultyChair)}
                            </div>
                            <h3 className="text-xl sm:text-2xl font-semibold text-[#F8FAFC] leading-snug tracking-[-0.015em] [[data-theme=pearl]_&]:text-slate-900">
                              {formatLessonTitle(currentLesson.title)}
                            </h3>
                            <p className="max-w-[68ch] text-sm leading-[1.7] text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
                              {cleanDashes(currentLesson.summary)}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => toggleLessonComplete(currentLesson.id)}
                            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors duration-150 cursor-pointer shrink-0 ${
                              isDone
                                ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-300 [[data-theme=pearl]_&]:border-emerald-600/35 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-[#047857]"
                                : "border-white/[0.12] bg-[#05070B] text-[#F8FAFC] hover:border-[#D4AF37]/50 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:hover:border-[#9A6F0C]"
                            }`}
                          >
                            <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} />
                            <span>{isDone ? "Completed" : "Mark complete"}</span>
                          </button>
                        </div>

                        <LessonDiagram
                          lessonId={currentLesson.id}
                          title={currentLesson.title}
                          visualBannerUrl={currentLesson.visualBannerUrl || activeTrack.visualBannerUrl}
                          caseStudy={currentLesson.caseStudy}
                        />

                        {currentLesson.keyTakeaways && currentLesson.keyTakeaways.length > 0 && (
                          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4 sm:p-5 space-y-2.5 [[data-theme=pearl]_&]:border-emerald-700/20 [[data-theme=pearl]_&]:bg-emerald-50/70">
                            <div className="text-xs font-medium text-emerald-300 [[data-theme=pearl]_&]:text-[#047857]">
                              Key takeaways
                            </div>
                            <ul className="max-w-[68ch] space-y-2 text-sm leading-[1.7] text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-800">
                              {currentLesson.keyTakeaways.map((tk) => (
                                <li key={tk} className="flex items-start gap-2.5">
                                  <CheckCircle2
                                    className="h-4 w-4 text-emerald-400 shrink-0 mt-1 [[data-theme=pearl]_&]:text-[#047857]"
                                    strokeWidth={1.5}
                                  />
                                  <span>{cleanDashes(tk)}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <div className="prose ifx-prose ifx-academy-prose w-full max-w-[68ch] min-w-0 overflow-x-hidden text-[15px] leading-[1.7] [&_.katex-display]:block [&_.katex-display]:overflow-x-auto [&_.katex-display]:max-w-full [&_.katex-display]:py-1 [&_.katex]:max-w-full">
                          <ReactMarkdown
                            remarkPlugins={[remarkMath]}
                            rehypePlugins={[rehypeKatex]}
                            components={{
                              p: ({ children }) => <p className="min-w-0 max-w-full break-words leading-[1.7]">{children}</p>,
                              div: ({ className, children, ...props }) =>
                                className?.includes("math") || className?.includes("katex") ? (
                                  <div className={`overflow-x-auto max-w-full py-1 ${className || ""}`} {...props}>
                                    {children}
                                  </div>
                                ) : (
                                  <div className={className} {...props}>
                                    {children}
                                  </div>
                                ),
                              span: ({ className, children, ...props }) =>
                                className?.includes("katex-display") ? (
                                  <span className={`block overflow-x-auto max-w-full py-1 ${className}`} {...props}>
                                    {children}
                                  </span>
                                ) : (
                                  <span className={className} {...props}>
                                    {children}
                                  </span>
                                ),
                              table: ({ children }) => (
                                <div className="my-4 overflow-x-auto rounded-xl border border-white/[0.08] [[data-theme=pearl]_&]:border-slate-900/[0.09]">
                                  <table className="w-full text-left font-mono text-xs tabular-nums">{children}</table>
                                </div>
                              ),
                              pre: ({ children }) => (
                                <pre className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#05070B] p-4 font-mono text-xs text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-900/[0.09] [[data-theme=pearl]_&]:!bg-[#F5F7FB] [[data-theme=pearl]_&]:!text-slate-900">
                                  {children}
                                </pre>
                              ),
                            }}
                          >
                            {currentLesson.content}
                          </ReactMarkdown>
                        </div>

                        {currentLesson.references?.length > 0 && (
                          <div className={`${SUBTLE_SURFACE} p-4 sm:p-5 space-y-3`}>
                            <div className="text-xs font-medium text-[#38BDF8] [[data-theme=pearl]_&]:text-[#0369A1]">
                              Further reading
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {currentLesson.references.map((ref) => (
                                <a
                                  key={ref.url + ref.title}
                                  href={ref.url}
                                  target={ref.url.startsWith("http") ? "_blank" : undefined}
                                  rel={ref.url.startsWith("http") ? "noopener noreferrer" : undefined}
                                  className="flex items-start justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#0B101B] px-3.5 py-2.5 text-xs transition-colors duration-150 hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:border-slate-900/[0.09] [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:hover:border-[#9A6F0C]"
                                >
                                  <div className="min-w-0">
                                    <div className="font-medium text-[#F8FAFC] truncate [[data-theme=pearl]_&]:text-slate-900">
                                      {cleanDashes(ref.title)}
                                    </div>
                                    <div className="mt-0.5 font-mono text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                                      {ref.source}
                                    </div>
                                  </div>
                                  <ExternalLink
                                    className="h-3.5 w-3.5 text-[#D4AF37] shrink-0 mt-0.5 [[data-theme=pearl]_&]:text-[#9A6F0C]"
                                    strokeWidth={1.5}
                                  />
                                </a>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Graded End-of-Lesson MCQ Check + Q&A Reveal */}
                        {currentLesson.mcqs?.length > 0 && (
                          <div className={`${SUBTLE_SURFACE} p-4 sm:p-6 space-y-5`}>
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5 [[data-theme=pearl]_&]:border-slate-900/[0.09]">
                              <div>
                                <div className="inline-flex items-center gap-1.5 text-sm font-medium text-[#E6C25A] [[data-theme=pearl]_&]:text-[#7C5806]">
                                  <HelpCircle className="h-4 w-4" strokeWidth={1.5} />
                                  <span>Lesson check ({currentLesson.mcqs.length} questions)</span>
                                </div>
                                <p className="mt-1 text-xs text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                                  Score at least {Math.ceil(currentLesson.mcqs.length * 0.66)} of {currentLesson.mcqs.length} to mark this lesson complete.
                                </p>
                              </div>
                              {mcqScores[currentLesson.id] && (
                                <span className="font-mono text-xs font-medium tabular-nums text-emerald-300 [[data-theme=pearl]_&]:text-[#047857]">
                                  Score: {mcqScores[currentLesson.id].score}/{mcqScores[currentLesson.id].total}
                                </span>
                              )}
                            </div>

                            <div className="space-y-4">
                              {currentLesson.mcqs.map((q, qIdx) => {
                                const picked = mcqSelections[q.id];
                                const checked = Boolean(mcqCheckedLessons[currentLesson.id]);
                                return (
                                  <div
                                    key={q.id}
                                    className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0B101B] p-4 [[data-theme=pearl]_&]:border-slate-900/[0.09] [[data-theme=pearl]_&]:bg-white"
                                  >
                                    <div className="text-sm font-medium text-[#F8FAFC] leading-relaxed [[data-theme=pearl]_&]:text-slate-900">
                                      {qIdx + 1}. {cleanDashes(q.question)}
                                    </div>
                                    <div className="grid grid-cols-1 gap-2">
                                      {q.options.map((opt, optIdx) => {
                                        const isSelectedOpt = picked === optIdx;
                                        const isCorrectOpt = optIdx === q.correctIndex;
                                        let optionStyle =
                                          "border-white/[0.08] bg-[#05070B] text-[#D1D5DB] hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:border-slate-900/[0.1] [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-800 [[data-theme=pearl]_&]:hover:border-[#9A6F0C]";
                                        if (!checked && isSelectedOpt) {
                                          optionStyle =
                                            "border-[#D4AF37]/75 bg-[#D4AF37]/12 text-[#F8FAFC] font-medium [[data-theme=pearl]_&]:border-[#9A6F0C] [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-slate-900";
                                        } else if (checked && isCorrectOpt) {
                                          optionStyle =
                                            "border-emerald-500/60 bg-emerald-500/12 text-emerald-300 font-medium [[data-theme=pearl]_&]:border-emerald-600/50 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-[#047857]";
                                        } else if (checked && isSelectedOpt && !isCorrectOpt) {
                                          optionStyle =
                                            "border-rose-500/60 bg-rose-500/12 text-rose-300 [[data-theme=pearl]_&]:border-rose-600/50 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-[#BE123C]";
                                        }
                                        return (
                                          <button
                                            key={optIdx}
                                            type="button"
                                            onClick={() =>
                                              setMcqSelections((prev) => ({ ...prev, [q.id]: optIdx }))
                                            }
                                            className={`flex min-h-[42px] items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-xs sm:text-[13px] leading-relaxed transition-colors duration-150 cursor-pointer ${optionStyle}`}
                                          >
                                            <span className="font-mono font-medium text-[#D4AF37] shrink-0 [[data-theme=pearl]_&]:text-[#7C5806]">
                                              {String.fromCharCode(65 + optIdx)}.
                                            </span>
                                            <span>{cleanDashes(opt)}</span>
                                          </button>
                                        );
                                      })}
                                    </div>
                                    {checked && (
                                      <div className="pt-2.5 text-xs leading-relaxed text-[#D1D5DB] border-t border-white/[0.08] [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:border-slate-900/[0.09]">
                                        <span
                                          className={`font-medium ${
                                            picked === q.correctIndex
                                              ? "text-emerald-300 [[data-theme=pearl]_&]:text-[#047857]"
                                              : "text-[#E6C25A] [[data-theme=pearl]_&]:text-[#7C5806]"
                                          }`}
                                        >
                                          {picked === q.correctIndex
                                            ? "Correct. "
                                            : `Answer (${String.fromCharCode(65 + q.correctIndex)}). `}
                                        </span>
                                        {cleanDashes(q.explanation)}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                              <button
                                type="button"
                                onClick={() => {
                                  const correctCount = currentLesson.mcqs.filter(
                                    (q) => mcqSelections[q.id] === q.correctIndex
                                  ).length;
                                  setMcqCheckedLessons((prev) => ({ ...prev, [currentLesson.id]: true }));
                                  setMcqScores((prev) => ({
                                    ...prev,
                                    [currentLesson.id]: { score: correctCount, total: currentLesson.mcqs.length },
                                  }));
                                  if (correctCount >= Math.ceil(currentLesson.mcqs.length * 0.66)) {
                                    setCompletedLessons((prev) =>
                                      prev.includes(currentLesson.id) ? prev : [...prev, currentLesson.id]
                                    );
                                  }
                                }}
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] cursor-pointer"
                              >
                                Check answers
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setRevealedQa((prev) => ({
                                    ...prev,
                                    [currentLesson.id]: !prev[currentLesson.id],
                                  }))
                                }
                                className="text-xs font-medium text-[#E6C25A] underline underline-offset-4 cursor-pointer [[data-theme=pearl]_&]:text-[#7C5806]"
                              >
                                {showAnswer ? "Hide answer note" : "Show answer note"}
                              </button>
                            </div>

                            {showAnswer && (
                              <div className="rounded-lg border border-white/[0.08] bg-[#0B101B] p-4 text-xs leading-relaxed space-y-1.5 [[data-theme=pearl]_&]:border-slate-900/[0.09] [[data-theme=pearl]_&]:bg-white">
                                <div className="font-medium text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                                  {cleanDashes(currentLesson.qaPrompt)}
                                </div>
                                <div className="text-emerald-300 [[data-theme=pearl]_&]:text-[#047857]">
                                  {cleanDashes(currentLesson.qaAnswer)}
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Sequential Previous / Next Controls */}
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-t border-white/[0.08] pt-5 [[data-theme=pearl]_&]:border-slate-900/[0.09]">
                          <button
                            type="button"
                            disabled={!prevLesson}
                            onClick={() => {
                              if (prevLesson) {
                                setOpenLessonId(prevLesson.id);
                                document.getElementById("curriculum-tracks")?.scrollIntoView({ behavior: "smooth" });
                              }
                            }}
                            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#05070B] px-4 py-2 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/50 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:hover:border-[#9A6F0C]"
                          >
                            <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                            <span>Previous lesson</span>
                          </button>

                          {nextLesson ? (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenLessonId(nextLesson.id);
                                document.getElementById("curriculum-tracks")?.scrollIntoView({ behavior: "smooth" });
                              }}
                              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] px-5 py-2 text-xs font-semibold text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] cursor-pointer"
                            >
                              <span>Next lesson</span>
                              <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setCertificateTrack(activeTrack)}
                              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/12 px-5 py-2 text-xs font-medium text-emerald-300 transition-colors duration-150 hover:bg-emerald-500/20 cursor-pointer [[data-theme=pearl]_&]:border-emerald-600/35 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-[#047857] [[data-theme=pearl]_&]:hover:bg-emerald-100"
                            >
                              <Award className="h-4 w-4" strokeWidth={1.5} />
                              <span>Get track certificate</span>
                            </button>
                          )}
                        </div>
                      </article>
                    </div>
                  </div>
                );
              })()
            )}
          </section>
        )}
          </>
        )}

        {/* Sunday Live Desk Briefing */}
        <section id="webinar-section" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
          <div className={`${CARD_SURFACE} p-5 sm:p-8`}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-4">
                <div className="inline-flex items-center gap-2 font-mono text-xs text-rose-300 [[data-theme=pearl]_&]:text-[#BE123C]">
                  <Calendar className="h-4 w-4" strokeWidth={1.5} />
                  <span>Every Sunday at 20:00 GMT</span>
                </div>

                <h2 className="text-2xl sm:text-3xl font-semibold text-[#F8FAFC] leading-snug tracking-[-0.02em] [[data-theme=pearl]_&]:text-slate-900">
                  Sunday live macro and FX briefing
                </h2>

                <p className="max-w-2xl text-sm leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
                  Join our desk live before the Asian and London sessions open. We walk through upcoming economic releases, weekly COT positioning, bond yields, and main price levels for the week.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {[
                    "Fed and ECB rate outlook",
                    "Weekly COT positioning data",
                    "XAUUSD and major pair session levels",
                    "Live Q&A on setups and risk rules",
                  ].map((feat) => (
                    <div
                      key={feat}
                      className="flex items-center gap-2 text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700"
                    >
                      <CheckCircle2
                        className="h-4 w-4 text-[#D4AF37] shrink-0 [[data-theme=pearl]_&]:text-[#9A6F0C]"
                        strokeWidth={1.5}
                      />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className={`lg:col-span-5 ${SUBTLE_SURFACE} p-5 sm:p-6`}>
                {webinarRegistered ? (
                  <div className="text-center py-4 space-y-3">
                    <div className="w-10 h-10 rounded-full bg-emerald-500/12 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:text-[#047857]">
                      <Check className="h-5 w-5" strokeWidth={1.5} />
                    </div>
                    <h3 className="text-base font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                      Registration request received
                    </h3>
                    <p className="text-xs text-[#D1D5DB] leading-relaxed [[data-theme=pearl]_&]:text-slate-600">
                      Streaming access and the calendar invite were sent to{" "}
                      <span className="font-medium text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">{webinarEmail}</span>.
                    </p>
                    <div className="p-2.5 rounded-lg border border-white/[0.08] bg-[#0B101B] font-mono text-xs text-[#E6C25A] [[data-theme=pearl]_&]:border-amber-200 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]">
                      Next session: Sunday 20:00 GMT
                    </div>
                    <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
                      <Link
                        to="/journal?upgrade=pro"
                        className="inline-flex min-h-[36px] items-center rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-medium text-[#05070B] hover:bg-[#E6C25A]"
                      >
                        Try Tradebook Pro ($10/mo)
                      </Link>
                      <Link
                        to="/auditor"
                        className="inline-flex min-h-[36px] items-center rounded-lg border border-white/[0.12] px-3.5 py-2 text-xs font-medium text-[#38BDF8] hover:border-[#38BDF8]/45 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:text-[#0369A1]"
                      >
                        Free risk auditor
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div>
                    <h3 className="text-base font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                      Reserve your free seat
                    </h3>
                    <p className="mt-1 text-xs text-[#9CA3AF] leading-relaxed [[data-theme=pearl]_&]:text-slate-600">
                      We send the calendar invite and session recording directly to your inbox.
                    </p>

                    <form onSubmit={handleWebinarRegister} className="mt-4 space-y-3">
                      <div>
                        <label
                          htmlFor="academy-webinar-email"
                          className="block text-xs font-medium text-[#D1D5DB] mb-1.5 [[data-theme=pearl]_&]:text-slate-700"
                        >
                          Email address
                        </label>
                        <input
                          id="academy-webinar-email"
                          type="email"
                          required
                          value={webinarEmail}
                          onChange={(e) => setWebinarEmail(e.target.value)}
                          placeholder="trader@desk.com"
                          className={INPUT_CLASS}
                        />
                      </div>

                      {webinarError && (
                        <p role="alert" className="text-xs text-rose-300 [[data-theme=pearl]_&]:text-[#BE123C]">
                          {webinarError}
                        </p>
                      )}
                      <button
                        type="submit"
                        disabled={isSubmittingWebinar}
                        className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] disabled:opacity-50 cursor-pointer"
                      >
                        <span>{isSubmittingWebinar ? "Registering seat..." : "Reserve free seat"}</span>
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </button>

                      <p className="text-[11px] text-[#9CA3AF] text-center leading-relaxed [[data-theme=pearl]_&]:text-slate-600">
                        Educational session only. IFXTrades does not manage accounts or sell trade signals.
                      </p>
                    </form>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* $10 Survival Manual & App Pass Showcase */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-8">
          <div className={`${CARD_SURFACE} p-5 sm:p-8`}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-8 space-y-4">
                <div className="text-xs font-medium text-[#E6C25A] [[data-theme=pearl]_&]:text-[#7C5806]">
                  Starter manual and Pro pass
                </div>

                <h2 className="text-2xl sm:text-3xl font-semibold text-[#F8FAFC] leading-snug tracking-[-0.02em] [[data-theme=pearl]_&]:text-slate-900">
                  Global Trader&apos;s Survival Manual (Vol. 1) + 30-Day Tradebook Pro Pass
                </h2>

                <p className="text-sm text-[#D1D5DB] leading-relaxed max-w-2xl [[data-theme=pearl]_&]:text-slate-600">
                  Get the survival manual, MQL5 risk templates, and 30 days of Tradebook Pro access for $10.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {[
                    "Market-structure and risk manual",
                    "30 days of Tradebook Pro access",
                    "Ready-to-compile MQL5 ATR risk snippets",
                    "Invite to the private member Discord",
                  ].map((item) => (
                    <div
                      key={item}
                      className="flex items-center gap-2 text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700"
                    >
                      <CheckCircle2
                        className="h-4 w-4 text-emerald-400 shrink-0 [[data-theme=pearl]_&]:text-[#047857]"
                        strokeWidth={1.5}
                      />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-4">
                <div className={`${SUBTLE_SURFACE} p-5 sm:p-6 text-center space-y-4`}>
                  <div>
                    <div className="text-xs font-medium text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                      30-day Pro pass
                    </div>
                    <div className="mt-1 font-mono text-3xl font-semibold text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:text-slate-900">
                      $10 <span className="font-sans text-xs font-normal text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">/ 30 days</span>
                    </div>
                    <div className="mt-1 text-xs text-emerald-300 [[data-theme=pearl]_&]:text-[#047857]">
                      Crypto and coupon codes accepted
                    </div>
                  </div>

                  {isProMember ? (
                    <Link
                      to="/journal"
                      className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/12 px-4 py-2.5 text-xs font-medium text-emerald-300 transition-colors duration-150 hover:bg-emerald-500/20 [[data-theme=pearl]_&]:border-emerald-600/35 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-[#047857]"
                    >
                      <span>Pro desk active · Open journal</span>
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        setModalPlan({
                          plan: "Survival Manual & Tradebook Pro Pass",
                          amount: 10,
                          productId: "tradebook_10_pass",
                        })
                      }
                      className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] cursor-pointer"
                    >
                      <span>Get instant access</span>
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </button>
                  )}

                  <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#9A6F0C]" strokeWidth={1.5} />
                    <span>Instant download and pass activation</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {modalPlan && (
          <PurchaseModal
            plan={modalPlan.plan}
            amount={modalPlan.amount}
            productId={modalPlan.productId}
            onUnlocked={() => {
              if (modalPlan.productId === "academy_full_99") {
                setUnlockedTracks(courseTracks.map((t) => t.id));
              }
            }}
            onClose={() => setModalPlan(null)}
          />
        )}

        {certificateTrack && (
          <CertificateModal
            trackNumber={certificateTrack.number}
            trackTitle={certificateTrack.title}
            onClose={() => setCertificateTrack(null)}
          />
        )}
      </div>
    </>
  );
};

export default Academy;
