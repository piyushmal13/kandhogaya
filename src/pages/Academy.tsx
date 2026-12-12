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
  ArrowUpRight,
  Award,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Flame,
  HelpCircle,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
  Unlock,
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { PageHero } from "../components/institutional/PageHero";
import { PurchaseModal } from "../components/payments/PurchaseModal";
import { CertificateModal } from "../components/academy/CertificateModal";
import { withAttribution } from "../lib/attribution";
import { fetchPartnerTrackingUrl, getCachedPartnerTrackingUrl } from "../lib/partnerLink";
import { getBlogPosts } from "../services/apiHandlers";
import { Blog as BlogPost } from "../types";
import { resolveBlogImage } from "../utils/blogUtils";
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
const VISITOR_STORAGE_KEY = "ifx_academy_visitor_id_v1";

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

export const Academy: React.FC = () => {
  const { user, userProfile, access } = useAuth();
  const isProMember = Boolean(user && (userProfile?.isPro || access?.tradebookPro));
  const hasServerCohortAccess = Boolean(user && access?.academyCohort);
  const location = useLocation();
  const [hubSection, setHubSection] = useState<"manual" | "cohort" | "flashcards" | "research">(() =>
    location.pathname === "/research" || location.hash === "#research-briefs" ? "research" : "manual"
  );
  const [glossaryCategory, setGlossaryCategory] = useState<string>("All");
  const [cohortData, setCohortData] = useState<CohortStatusData | null>(null);
  const [streakStats, setStreakStats] = useState<{
    current_streak: number;
    longest_streak: number;
    active_dates: string[];
    study_minutes: number;
    xp_points: number;
  }>({
    current_streak: 1,
    longest_streak: 1,
    active_dates: [],
    study_minutes: 0,
    xp_points: 25,
  });
  const [researchPosts, setResearchPosts] = useState<BlogPost[]>([]);
  const [researchLoading, setResearchLoading] = useState(false);

  const [webinarEmail, setWebinarEmail] = useState("");
  const [webinarRegistered, setWebinarRegistered] = useState(false);
  const [isSubmittingWebinar, setIsSubmittingWebinar] = useState(false);
  const [webinarError, setWebinarError] = useState("");

  // Checkout Modal state ($10 Survival Manual OR $99 Full Academy Pass)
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
  const requestedLessonId = typeof window !== "undefined"
    ? new URLSearchParams(window.location.search).get("lesson")
    : null;
  const requestedTrack = requestedLessonId
    ? ACADEMY_TRACKS.find((track) => track.lessons.some((lesson) => lesson.id === requestedLessonId))
    : undefined;
  const initialTrack = requestedTrack || ACADEMY_TRACKS[0];
  const initialLessonId = requestedTrack && requestedLessonId
    ? requestedLessonId
    : initialTrack.lessons[0].id;
  const [courseTracks, setCourseTracks] = useState<AcademyTrack[]>(ACADEMY_TRACKS);
  const [selectedTrackId, setSelectedTrackId] = useState<string>(initialTrack.id);
  const [openLessonId, setOpenLessonId] = useState<string>(initialLessonId);
  const [revealedQa, setRevealedQa] = useState<Record<string, boolean>>({});
  const [mcqSelections, setMcqSelections] = useState<Record<string, number>>({});
  const [mcqCheckedLessons, setMcqCheckedLessons] = useState<Record<string, boolean>>({});
  const [showFacultyChairs, setShowFacultyChairs] = useState(false);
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
    let active = true;
    setResearchLoading(true);
    void getBlogPosts(0, 9, "")
      .then((posts) => {
        if (active && Array.isArray(posts)) setResearchPosts(posts);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setResearchLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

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

  useEffect(() => {
    let active = true;
    const visitorId = getOrCreateAcademyVisitorId();
    const params = new URLSearchParams({ visitor_id: visitorId });
    if (user?.email) params.set("email", user.email);
    void fetch(`/api/academy/progress?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: {
        success?: boolean;
        data?: {
          completed_lessons?: string[];
          unlocked_tracks?: string[];
          mcq_scores?: Record<string, { score: number; total: number }>;
          current_streak?: number;
          longest_streak?: number;
          active_dates?: string[];
          study_minutes?: number;
          xp_points?: number;
          current_lesson_id?: string | null;
        } | null;
      } | null) => {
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
        setStreakStats({
          current_streak: remote.current_streak || 1,
          longest_streak: remote.longest_streak || 1,
          active_dates: Array.isArray(remote.active_dates) ? remote.active_dates : [],
          study_minutes: remote.study_minutes || 0,
          xp_points: remote.xp_points || 25,
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.email]);

  useEffect(() => {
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
          total_lessons: ACADEMY_TRACKS.reduce((acc, t) => acc + t.lessons.length, 0),
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (json?.success && json.data) {
            setStreakStats({
              current_streak: json.data.current_streak || 1,
              longest_streak: json.data.longest_streak || 1,
              active_dates: Array.isArray(json.data.active_dates) ? json.data.active_dates : [],
              study_minutes: json.data.study_minutes || 0,
              xp_points: json.data.xp_points || 25,
            });
          }
        })
        .catch(() => {});
    }, 700);
    return () => window.clearTimeout(timer);
  }, [completedLessons, unlockedTracks, mcqScores, openLessonId, selectedTrackId, user?.email, userProfile?.full_name]);

  const totalLessons = useMemo(
    () => courseTracks.reduce((acc, t) => acc + t.lessons.length, 0),
    [courseTracks]
  );
  const overallProgressPct = totalLessons > 0 ? Math.round((completedLessons.length / totalLessons) * 100) : 0;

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
        description="Start with Track 01 free: 6 one-hour courses covering FX mechanics, crypto perpetuals, session liquidity, drawdown math, macro catalysts, and systematic execution."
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
          description: "6 one-hour structured courses covering FX mechanics, crypto perpetuals, session liquidity, drawdown math, macro catalysts, and systematic execution.",
          level: "Beginner to Institutional",
          duration: "PT6H",
        })}
      />

      <div className="min-h-screen bg-transparent text-[#F8FAFC] pb-24">
        <PageHero
          eyebrow="Courses & Research | Open Manual"
          title="Trading Courses &"
          accentTitle="Quantitative Manual"
          description="Track 01 is completely free: 6 one-hour lessons covering market mechanics, session liquidity, drawdown limits, macro catalysts, and execution rules."
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href="#curriculum-tracks"
                onClick={() => setHubSection("manual")}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#D4AF37] px-5 font-mono text-xs font-bold uppercase tracking-wider text-[#06080D] transition hover:bg-[#E8CC91]"
              >
                <BookOpen className="h-3.5 w-3.5" /> Start Free Track 01
              </a>
              <a
                href="#webinar-section"
                className="inline-flex h-10 items-center gap-2 rounded-full border border-white/20 bg-[#0E1628] px-5 font-mono text-xs font-semibold uppercase tracking-wider text-white transition hover:border-[#D4AF37]/50"
              >
                <Calendar className="h-3.5 w-3.5 text-[#D4AF37]" /> Live Briefings
              </a>
            </div>
          }
          bottomSlot={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setHubSection("manual")}
                className={`rounded-full px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider transition cursor-pointer ${
                  hubSection === "manual"
                    ? "bg-[#D4AF37] text-[#06080D]"
                    : "border border-white/15 bg-[#0E1628] text-[#CBD5E1] hover:border-[#D4AF37]/50 hover:text-white"
                }`}
              >
                Course Tracks ({courseTracks.length} Tracks)
              </button>
              <button
                type="button"
                onClick={() => setHubSection("cohort")}
                className={`rounded-full px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider transition cursor-pointer ${
                  hubSection === "cohort"
                    ? "bg-[#D4AF37] text-[#06080D]"
                    : "border border-white/15 bg-[#0E1628] text-[#CBD5E1] hover:border-[#D4AF37]/50 hover:text-white"
                }`}
              >
                6-Week Study Plan
              </button>
              <button
                type="button"
                onClick={() => setHubSection("flashcards")}
                className={`rounded-full px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider transition cursor-pointer ${
                  hubSection === "flashcards"
                    ? "bg-[#D4AF37] text-[#06080D]"
                    : "border border-white/15 bg-[#0E1628] text-[#CBD5E1] hover:border-[#D4AF37]/50 hover:text-white"
                }`}
              >
                Glossary Flashcards ({INSTITUTIONAL_GLOSSARY_FLASHCARDS.length})
              </button>
              <button
                type="button"
                onClick={() => setHubSection("research")}
                className={`rounded-full px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider transition cursor-pointer ${
                  hubSection === "research"
                    ? "bg-[#D4AF37] text-[#06080D]"
                    : "border border-white/15 bg-[#0E1628] text-[#CBD5E1] hover:border-[#D4AF37]/50 hover:text-white"
                }`}
              >
                Research Briefs ({researchPosts.length || "Archive"})
              </button>
            </div>
          }
        />

        {/* Dynamic Live Cohort Status & Client Habit Streak Bar */}
        <section className="border-b border-white/[0.08] bg-[#090D16] px-4 py-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl grid grid-cols-1 gap-3 lg:grid-cols-12 items-center">
            <div className="lg:col-span-6 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
                <Sparkles className="h-3 w-3" /> {cohortData?.cohort_id || "COHORT-2026-Q4"}
              </span>
              <div className="text-xs text-[#E2E8F0]">
                <strong className="text-white">{cohortData?.cohort_name || "FX, Crypto Perps & Quantitative Risk Course"}</strong>
                <div className="font-mono text-[10px] text-[#38BDF8] mt-0.5">
                  Next Live Session: {cohortData?.next_live_lab?.title || "Sunday Macro & Order Flow Lab"} ·{" "}
                  {cohortData?.stats?.enrolled_learners ?? 0} Active Learners
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-wrap items-center justify-start lg:justify-end gap-2.5 font-mono text-xs">
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-amber-300 font-bold">
                <Flame className="h-3.5 w-3.5 text-amber-400" />
                {streakStats.current_streak}d Streak
                <span className="text-[10px] text-amber-200/75">(Best {streakStats.longest_streak}d)</span>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-3 py-1.5 text-[#38BDF8] font-bold">
                <Clock className="h-3.5 w-3.5" />
                {streakStats.study_minutes}m · {streakStats.xp_points} XP
              </div>
              {/* Mini 14-Day Habit Heatmap Dots */}
              <div className="hidden sm:flex items-center gap-1 rounded-xl border border-white/10 bg-[#0D121D] px-2.5 py-1.5" title="14-Day Course Study Streak">
                {Array.from({ length: 14 }, (_, idx) => {
                  const d = new Date(Date.now() - (13 - idx) * 86_400_000).toISOString().slice(0, 10);
                  const active = streakStats.active_dates.includes(d) || idx === 13;
                  return (
                    <span
                      key={d}
                      className={`h-2.5 w-2.5 rounded-sm ${active ? "bg-emerald-400" : "bg-white/10"}`}
                      title={d}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {hubSection === "cohort" && (
          <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6 border-b border-white/[0.08]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#D4AF37] flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5" /> 6-Week Course Syllabus
                </div>
                <h2 className="text-2xl font-black text-white mt-1">
                  Weekly Execution &amp; Prop Risk Curriculum
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setHubSection("manual")}
                className="rounded-xl bg-[#D4AF37] px-4 py-2 font-mono text-xs font-black uppercase text-[#06080D] hover:brightness-110 cursor-pointer"
              >
                Open Courses &rarr;
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {(cohortData?.weeks || []).map((wk) => (
                <div key={wk.week} className="rounded-2xl border border-white/10 bg-[#0D121D] p-5 flex flex-col justify-between space-y-3 hover:border-[#D4AF37]/45 transition">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span className="rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/35 px-2.5 py-0.5 font-bold text-[#D4AF37]">
                        WEEK 0{wk.week}
                      </span>
                      <span className="text-[#38BDF8]">{wk.modules.join(" · ")}</span>
                    </div>
                    <h3 className="text-sm font-bold text-white leading-snug">{wk.title}</h3>
                    <p className="text-xs text-[#CBD5E1] leading-relaxed">
                      <strong className="text-emerald-300">Week Deliverable:</strong> {wk.deliverable}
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
                    className="inline-flex items-center justify-between rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-[11px] font-semibold text-white hover:border-[#D4AF37] cursor-pointer"
                  >
                    <span>Open Week 0{wk.week} Lessons</span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#D4AF37]" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {hubSection === "flashcards" && (
          <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6 border-b border-white/[0.08]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#38BDF8]">
                  Trading Terms &amp; Formulas
                </div>
                <h2 className="text-2xl font-black text-white mt-1">
                  FX, Crypto, Macro &amp; Risk Flashcards
                </h2>
              </div>
              <div className="flex flex-wrap gap-1.5 font-mono text-xs">
                {["All", "FX", "Crypto", "Macro", "Quant", "Execution"].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setGlossaryCategory(cat)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer ${
                      glossaryCategory === cat
                        ? "bg-[#D4AF37] text-[#06080D]"
                        : "border border-white/15 bg-[#0D121D] text-slate-300"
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
                <div key={item.term} className="rounded-2xl border border-white/10 bg-[#0D121D] p-5 space-y-2.5">
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="rounded bg-[#38BDF8]/15 border border-[#38BDF8]/30 px-2 py-0.5 text-[#38BDF8] font-bold">
                      {item.category}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[#D4AF37]">{item.term}</h3>
                  <p className="text-xs leading-relaxed text-[#CBD5E1]">{item.definition}</p>
                  {item.formula && (
                    <div className="rounded-lg border border-white/10 bg-[#06080D] px-3 py-1.5 font-mono text-[11px] text-emerald-300">
                      {item.formula}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {hubSection === "research" && (
          <section id="research-briefs" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6 border-b border-white/[0.08]">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#38BDF8]">
                  Desk Playbooks &amp; Notes
                </div>
                <h2 className="mt-1 text-xl sm:text-2xl font-bold text-white">
                  Research Briefs &amp; Playbooks
                </h2>
              </div>
              <Link
                to="/blog"
                className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#D4AF37] hover:underline"
              >
                Open Full Archive <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {researchLoading ? (
              <div className="py-10 font-mono text-xs text-slate-400">Loading research briefs...</div>
            ) : researchPosts.length === 0 ? (
              <div className="border-t border-white/10 py-8 text-sm text-slate-400">
                No research briefs loaded yet. Visit <Link to="/intelligence" className="text-[#D4AF37] underline">Markets</Link> for today&apos;s coverage.
              </div>
            ) : (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {researchPosts.map((post) => (
                  <Link
                    key={post.slug}
                    to={`/blog/${post.slug}`}
                    className="group flex flex-col justify-between border-t border-white/10 pt-4 transition hover:border-[#D4AF37]/60"
                  >
                    <div className="space-y-2.5">
                      <div className="aspect-[16/9] w-full overflow-hidden rounded-lg bg-[#0D121D]">
                        <img
                          src={resolveBlogImage(post)}
                          srcSet={buildNewsImageSrcSet(resolveBlogImage(post))}
                          sizes="(max-width: 768px) 100vw, 380px"
                          alt={post.title}
                          width={640}
                          height={360}
                          loading="lazy"
                          decoding="async"
                          onError={(e) => {
                            const img = e.currentTarget;
                            img.onerror = null;
                            img.src = pickHqCategoryPhoto(post.category, post.title, undefined, 1400, "webp");
                          }}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                      </div>
                      <div className="font-mono text-[10px] uppercase tracking-wider text-[#38BDF8]">
                        {post.category || "Research"}
                      </div>
                      <h3 className="text-base font-semibold leading-snug text-white group-hover:text-[#D4AF37]">
                        {post.title}
                      </h3>
                    </div>
                    <div className="mt-3 font-mono text-[11px] text-[#D4AF37]">
                      Read Brief &rarr;
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Section 1: 5-Track Interactive Curriculum, Progress & Certificate */}
        <section id="curriculum-tracks" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-black uppercase text-[#D4AF37] tracking-[0.2em]">
                5-Track Course Curriculum | 15 Core Topics
              </span>
              <h2 className="text-2xl sm:text-3xl font-black uppercase text-white tracking-tight mt-1">
                FX, Crypto &amp; Quantitative Risk Courses
              </h2>
              <button
                type="button"
                onClick={() => setShowFacultyChairs((prev) => !prev)}
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0D121D] px-3 py-1 font-mono text-[11px] font-semibold text-[#D4AF37] hover:border-[#D4AF37]/50 cursor-pointer"
              >
                {showFacultyChairs ? "Hide 15 Curriculum Chairs" : "View 15 Curriculum Chairs"}
              </button>
            </div>

            <div className="rounded-xl bg-[#0D121D] border border-white/10 px-4 py-3 min-w-[240px]">
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-300 mb-1.5">
                <span>Overall Completion</span>
                <span className="text-[#D4AF37] font-bold">
                  {completedLessons.length}/{totalLessons} ({overallProgressPct}%)
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#06080D] overflow-hidden">
                <div
                  className="h-full bg-[#D4AF37] transition-all duration-300"
                  style={{ width: `${overallProgressPct}%` }}
                />
              </div>
            </div>
          </div>

          {showFacultyChairs && (
            <div className="rounded-2xl border border-[#D4AF37]/25 bg-[#0D121D] p-4 sm:p-5">
              <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#38BDF8] mb-2.5">
                Course Subject Areas
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {FACULTY_CHAIRS_15.map((chair, idx) => (
                  <div
                    key={chair}
                    className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-slate-200"
                  >
                    <span className="font-mono text-[10px] font-bold text-[#D4AF37]">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span>{chair}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Track Selector Catalog Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {courseTracks.map((track) => {
              const unlocked = isTrackUnlocked(track);
              const doneCount = track.lessons.filter((l) => completedLessons.includes(l.id)).length;
              const trackPct = track.lessons.length > 0 ? Math.round((doneCount / track.lessons.length) * 100) : 0;
              const isSelected = track.id === activeTrack.id;

              return (
                <button
                  type="button"
                  key={track.id}
                  onClick={() => {
                    setSelectedTrackId(track.id);
                    setOpenLessonId(track.lessons[0]?.id || "");
                  }}
                  className={`text-left p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                    isSelected
                      ? "bg-[#0B101B] border-[#D4AF37] ring-1 ring-[#D4AF37]/40 shadow-lg shadow-[#D4AF37]/10"
                      : "bg-[#05070B] border-white/[0.08] hover:border-[#D4AF37]/45"
                  }`}
                >
                  {track.visualBannerUrl && (
                    <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-white/[0.08] bg-[#070B14]">
                      <img
                        src={track.visualBannerUrl}
                        srcSet={buildNewsImageSrcSet(track.visualBannerUrl)}
                        sizes="(max-width: 640px) 100vw, 240px"
                        alt={`${track.title} course track banner`}
                        width={640}
                        height={360}
                        loading="eager"
                        decoding="async"
                        onError={(e) => {
                          const img = e.currentTarget;
                          img.onerror = null;
                          img.src = pickHqCategoryPhoto("academy", `${track.id}-${track.title}`, undefined, 1400, "webp");
                        }}
                        className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                      />
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#D4AF37]">
                      Track {track.number}
                    </span>
                    {track.isFree ? (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold uppercase">
                        Free
                      </span>
                    ) : unlocked ? (
                      <Unlock className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-[#9CA3AF]" />
                    )}
                  </div>
                  <div className="text-sm font-semibold text-[#F8FAFC] leading-snug line-clamp-2">
                    {track.title}
                  </div>
                  <div className="space-y-1.5">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className="h-full rounded-full bg-[#D4AF37] transition-all duration-300"
                        style={{ width: `${trackPct}%` }}
                      />
                    </div>
                    <div className="text-[11px] font-mono text-[#9CA3AF] tabular-nums">
                      {doneCount}/{track.lessons.length} lessons · {track.level}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Track Content */}
          <div className="rounded-3xl bg-[#0D121D] border border-white/10 p-6 sm:p-8 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-white/10">
              <div>
                <div className="flex items-center gap-2 text-xs font-mono text-[#D4AF37] uppercase">
                  <span>{activeTrack.number}</span>
                  <span> | </span>
                  <span>{activeTrack.duration}</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-black text-white mt-1">
                  {activeTrack.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 mt-1">{activeTrack.subtitle}</p>
              </div>

              {isTrackUnlocked(activeTrack) && (
                <button
                  type="button"
                  onClick={() => setCertificateTrack(activeTrack)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/40 text-[#D4AF37] text-xs font-bold uppercase tracking-wider cursor-pointer shrink-0"
                >
                  <Award className="w-4 h-4" />
                  Get Completion Certificate
                </button>
              )}
            </div>

            {!isTrackUnlocked(activeTrack) ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                {/* Option A: Open Partner Broker Account */}
                <div className="rounded-2xl bg-[#06080D] border border-[#D4AF37]/30 p-6 space-y-4">
                  <div className="text-xs font-mono uppercase tracking-wider text-[#D4AF37] font-bold">
                    Option 01 | Free via Partner Broker Account
                  </div>
                  <h4 className="text-lg font-bold text-white">
                    Open &amp; Link a Partner Trading Account
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Open an account through our partner link and submit your account ID below. Once verified, Tracks 02 to 05 unlock with no course fee.
                  </p>
                  <a
                    href={partnerUrl}
                    target={partnerUrl.startsWith("http") ? "_blank" : undefined}
                    rel={partnerUrl.startsWith("http") ? "noopener noreferrer" : undefined}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold text-white"
                  >
                    Open Partner Account <ExternalLink className="w-3.5 h-3.5 text-[#D4AF37]" />
                  </a>

                  {partnerSubmitted ? (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
                      Partner account submitted for verification. Tracks 02 to 05 are unlocked for this session.
                    </div>
                  ) : (
                    <form onSubmit={handlePartnerUnlockSubmit} className="space-y-3 pt-2">
                      {partnerError && (
                        <div role="alert" className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                          {partnerError}
                        </div>
                      )}
                      <input
                        type="email"
                        required
                        value={partnerEmail}
                        onChange={(e) => setPartnerEmail(e.target.value)}
                        placeholder="Your email address"
                        className="w-full rounded-xl bg-[#0D121D] border border-white/10 px-3.5 py-2.5 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                      />
                      <input
                        type="text"
                        required
                        value={partnerAccountId}
                        onChange={(e) => setPartnerAccountId(e.target.value)}
                        placeholder="Partner Broker Account ID (e.g. MT5-884120)"
                        className="w-full rounded-xl bg-[#0D121D] border border-white/10 px-3.5 py-2.5 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={partnerSubmitting}
                        className="w-full py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#e6c86e] text-[#06080D] text-xs font-black uppercase tracking-wider cursor-pointer disabled:opacity-50"
                      >
                        {partnerSubmitting ? "Submitting..." : "Verify Account & Unlock All Tracks"}
                      </button>
                    </form>
                  )}
                </div>

                {/* Option B: Direct Course Fee */}
                <div className="rounded-2xl bg-[#06080D] border border-white/10 p-6 space-y-4">
                  <div className="text-xs font-mono uppercase tracking-wider text-slate-400 font-bold">
                    Option 02 | Direct Course Enrollment
                  </div>
                  <h4 className="text-lg font-bold text-white">
                    Full 5-Track Course Pass ($99 One-Time)
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Keep your current broker and unlock Tracks 02 to 05 with one payment, including MQL5 risk templates and completion certificates.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setModalPlan({
                        plan: "IFXTrades Full 5-Track Course Pass",
                        amount: 99,
                        productId: "academy_full_99",
                      })
                    }
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#D4AF37] hover:bg-[#e6c86e] text-[#06080D] text-xs font-black uppercase tracking-wider cursor-pointer"
                  >
                    Unlock All Tracks ($99) <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (() => {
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
                <div className="space-y-4">
                  {/* Mobile Horizontal Step Pill Switcher */}
                  <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 lg:hidden">
                    {activeTrack.lessons.map((lesson, idx) => {
                      const active = lesson.id === currentLesson.id;
                      const done = completedLessons.includes(lesson.id);
                      return (
                        <button
                          key={lesson.id}
                          type="button"
                          onClick={() => setOpenLessonId(lesson.id)}
                          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 font-mono text-xs font-semibold transition cursor-pointer ${
                            active
                              ? "border-[#D4AF37] bg-[#D4AF37] text-[#06080D] font-bold"
                              : "border-white/10 bg-[#06080D] text-slate-300 hover:border-[#D4AF37]/40"
                          }`}
                        >
                          <span>{String(idx + 1).padStart(2, "0")}</span>
                          <span className="max-w-[140px] truncate">{lesson.title}</span>
                          {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  {/* Sequential Desktop + Mobile Reader Grid */}
                  <div className="grid gap-5 lg:grid-cols-[290px_1fr] items-start">
                    {/* Desktop Lesson Index Rail */}
                    <aside className="hidden lg:flex flex-col gap-1.5 rounded-2xl border border-white/10 bg-[#06080D] p-3">
                      <div className="px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Course Lessons ({activeTrack.lessons.length})
                      </div>
                      {activeTrack.lessons.map((lesson, idx) => {
                        const active = lesson.id === currentLesson.id;
                        const done = completedLessons.includes(lesson.id);
                        return (
                          <button
                            key={lesson.id}
                            type="button"
                            onClick={() => setOpenLessonId(lesson.id)}
                            className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition cursor-pointer ${
                              active
                                ? "border-[#D4AF37] bg-[#0D121D] text-white shadow-sm"
                                : "border-transparent hover:border-white/10 hover:bg-[#0D121D]/60 text-slate-300"
                            }`}
                          >
                            <span className="font-mono text-[11px] font-bold text-[#D4AF37] shrink-0 pt-0.5">
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold leading-snug line-clamp-2">
                                {lesson.title}
                              </div>
                              <div className="mt-1 font-mono text-[10px] text-slate-400">
                                {lesson.duration}
                              </div>
                            </div>
                            {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />}
                          </button>
                        );
                      })}
                    </aside>

                    {/* Active Sequential Lesson Reader */}
                    <article className="rounded-2xl border border-white/15 bg-[#0D121D] p-5 sm:p-7 space-y-5 shadow-sm">
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                            <span>{currentLesson.courseCode}</span>
                            <span>·</span>
                            <span>Lesson {String(activeIndex + 1).padStart(2, "0")} of {activeTrack.lessons.length}</span>
                            <span>·</span>
                            <span>{currentLesson.duration}</span>
                          </div>
                          <div className="font-mono text-[10px] uppercase tracking-wider text-[#38BDF8]">
                            Focus: {currentLesson.facultyChair}
                          </div>
                          <h4 className="text-lg sm:text-xl font-bold text-white leading-snug">
                            {currentLesson.title}
                          </h4>
                          <p className="text-xs text-slate-400">{currentLesson.summary}</p>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleLessonComplete(currentLesson.id)}
                          className={`inline-flex h-9 items-center gap-1.5 px-3.5 rounded-lg text-xs font-mono font-bold border transition cursor-pointer shrink-0 ${
                            isDone
                              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                              : "bg-[#06080D] border-white/15 text-slate-200 hover:border-[#D4AF37]/50"
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {isDone ? "Completed" : "Mark Complete"}
                        </button>
                      </div>

                      <LessonDiagram
                        lessonId={currentLesson.id}
                        title={currentLesson.title}
                        visualBannerUrl={currentLesson.visualBannerUrl || activeTrack.visualBannerUrl}
                        caseStudy={currentLesson.caseStudy}
                      />

                      {currentLesson.keyTakeaways && currentLesson.keyTakeaways.length > 0 && (
                        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4 space-y-2">
                          <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-emerald-300">
                            Lesson Takeaways
                          </div>
                          <ul className="space-y-1.5 text-xs text-slate-200">
                            {currentLesson.keyTakeaways.map((tk) => (
                              <li key={tk} className="flex items-start gap-2">
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                                <span>{tk}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="prose ifx-prose prose-sm max-w-none leading-relaxed">
                        <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                          {currentLesson.content}
                        </ReactMarkdown>
                      </div>

                      {currentLesson.references?.length > 0 && (
                        <div className="rounded-xl border border-white/10 bg-[#06080D] p-4 space-y-2">
                          <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#38BDF8]">
                            Further Reading
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {currentLesson.references.map((ref) => (
                              <a
                                key={ref.url + ref.title}
                                href={ref.url}
                                target={ref.url.startsWith("http") ? "_blank" : undefined}
                                rel={ref.url.startsWith("http") ? "noopener noreferrer" : undefined}
                                className="flex items-start justify-between gap-2 rounded-lg border border-white/10 bg-[#0D121D] px-3 py-2 text-xs hover:border-[#D4AF37]/45 transition"
                              >
                                <div className="min-w-0">
                                  <div className="font-semibold text-white truncate">{ref.title}</div>
                                  <div className="font-mono text-[10px] text-slate-400 mt-0.5">{ref.source}</div>
                                </div>
                                <ExternalLink className="w-3.5 h-3.5 text-[#D4AF37] shrink-0 mt-0.5" />
                              </a>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Graded End-of-Lesson University MCQ Assessment */}
                      {currentLesson.mcqs?.length > 0 && (
                        <div className="rounded-xl bg-[#06080D] border border-[#D4AF37]/30 p-4 sm:p-5 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                            <div>
                              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D4AF37]">
                                <HelpCircle className="w-4 h-4" /> Lesson Check ({currentLesson.mcqs.length} Questions)
                              </span>
                              <p className="text-[11px] text-slate-400 mt-0.5">
                                Score at least 2 of {currentLesson.mcqs.length} to mark this lesson complete.
                              </p>
                            </div>
                            {mcqScores[currentLesson.id] && (
                              <span className="rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1 font-mono text-[11px] font-bold text-emerald-400">
                                Recorded Score: {mcqScores[currentLesson.id].score}/{mcqScores[currentLesson.id].total}
                              </span>
                            )}
                          </div>

                          <div className="space-y-4">
                            {currentLesson.mcqs.map((q, qIdx) => {
                              const picked = mcqSelections[q.id];
                              const checked = Boolean(mcqCheckedLessons[currentLesson.id]);
                              return (
                                <div key={q.id} className="space-y-2 rounded-xl border border-white/10 bg-[#0D121D] p-3.5">
                                  <div className="text-xs font-bold text-white leading-snug">
                                    {qIdx + 1}. {q.question}
                                  </div>
                                  <div className="grid grid-cols-1 gap-1.5">
                                    {q.options.map((opt, optIdx) => {
                                      const isSelectedOpt = picked === optIdx;
                                      const isCorrectOpt = optIdx === q.correctIndex;
                                      let optionStyle =
                                        "border-white/10 bg-[#06080D] text-slate-200 hover:border-[#D4AF37]/45";
                                      if (!checked && isSelectedOpt) {
                                        optionStyle = "border-[#D4AF37] bg-[#D4AF37]/15 text-white font-semibold";
                                      } else if (checked && isCorrectOpt) {
                                        optionStyle = "border-emerald-500/60 bg-emerald-500/15 text-emerald-300 font-semibold";
                                      } else if (checked && isSelectedOpt && !isCorrectOpt) {
                                        optionStyle = "border-rose-500/60 bg-rose-500/15 text-rose-300";
                                      }
                                      return (
                                        <button
                                          key={optIdx}
                                          type="button"
                                          onClick={() =>
                                            setMcqSelections((prev) => ({ ...prev, [q.id]: optIdx }))
                                          }
                                          className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-left text-xs transition cursor-pointer ${optionStyle}`}
                                        >
                                          <span className="font-mono font-bold text-[#D4AF37] shrink-0">
                                            {String.fromCharCode(65 + optIdx)}.
                                          </span>
                                          <span>{opt}</span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                  {checked && (
                                    <div className="pt-1.5 text-[11px] leading-relaxed text-slate-300 border-t border-white/10">
                                      <strong className={picked === q.correctIndex ? "text-emerald-400" : "text-amber-400"}>
                                        {picked === q.correctIndex ? "Correct: " : `Answer (${String.fromCharCode(65 + q.correctIndex)}): `}
                                      </strong>
                                      {q.explanation}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3">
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
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 font-mono text-xs font-bold uppercase tracking-wider text-[#06080D] hover:bg-[#e6c86e] cursor-pointer"
                            >
                              Check Answers
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setRevealedQa((prev) => ({ ...prev, [currentLesson.id]: !prev[currentLesson.id] }))
                              }
                              className="text-[11px] font-mono text-[#D4AF37] underline cursor-pointer"
                            >
                              {showAnswer ? "Hide Answer Note" : "Show Answer Note"}
                            </button>
                          </div>

                          {showAnswer && (
                            <div className="rounded-lg border border-white/10 bg-[#0D121D] p-3 text-xs space-y-1">
                              <div className="font-semibold text-white">{currentLesson.qaPrompt}</div>
                              <div className="text-emerald-300">{currentLesson.qaAnswer}</div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Sequential Previous / Next Controls */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                        <button
                          type="button"
                          disabled={!prevLesson}
                          onClick={() => {
                            if (prevLesson) {
                              setOpenLessonId(prevLesson.id);
                              document.getElementById("curriculum-tracks")?.scrollIntoView({ behavior: "smooth" });
                            }
                          }}
                          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/15 bg-[#06080D] px-4 font-mono text-xs font-semibold text-white transition hover:border-[#D4AF37]/50 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <ChevronLeft className="h-4 w-4" />
                          Previous Lesson
                        </button>

                        {nextLesson ? (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenLessonId(nextLesson.id);
                              document.getElementById("curriculum-tracks")?.scrollIntoView({ behavior: "smooth" });
                            }}
                            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#D4AF37] px-5 font-mono text-xs font-bold uppercase tracking-wider text-[#06080D] transition hover:bg-[#e6c86e] cursor-pointer"
                          >
                            Next Lesson <ChevronRight className="h-4 w-4" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setCertificateTrack(activeTrack)}
                            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-5 font-mono text-xs font-bold uppercase tracking-wider text-emerald-400 transition hover:bg-emerald-500/25 cursor-pointer"
                          >
                            <Award className="h-4 w-4" /> Get Track Certificate
                          </button>
                        )}
                      </div>
                    </article>
                  </div>
                </div>
              );
            })()}
          </div>
        </section>

        {/* Section 2: Sunday Live Institutional Desk Briefing CTA */}
        <section id="webinar-section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="bg-[#0D121D] border border-white/10 hover:border-[#D4AF37]/40 rounded-3xl p-6 sm:p-10 relative overflow-hidden transition-all shadow-sm">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 text-[10px] font-mono font-bold uppercase tracking-wider mb-4">
                  <Calendar className="w-3.5 h-3.5" />
                  LIVE EVERY SUNDAY AT 20:00 GMT
                </div>

                <h2 className="text-2xl sm:text-4xl font-black uppercase text-white tracking-tight leading-snug">
                  Sunday Live Macro &amp; <br />
                  <span className="text-[#D4AF37]">FX Desk Briefing</span>
                </h2>

                <p className="text-xs sm:text-sm text-slate-300 mt-4 leading-relaxed font-sans">
                  Join our desk live before the Asian and London sessions open. We walk through upcoming economic releases, weekly COT positioning, bond yields, and main price levels for the week.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-6">
                  {[
                    "Fed and ECB rate outlook",
                    "Weekly COT positioning data",
                    "XAUUSD and major pair session levels",
                    "Live Q&A on setups and risk rules",
                  ].map((feat, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs text-slate-300">
                      <CheckCircle2 className="w-4 h-4 text-[#D4AF37] shrink-0" />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Registration Form / Confirmation Card */}
              <div className="lg:col-span-5 bg-[#06080D] border border-white/10 rounded-2xl p-6 sm:p-8">
                {webinarRegistered ? (
                  <div className="text-center py-6">
                    <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto mb-3">
                      <Check className="w-6 h-6" />
                    </div>
                    <h3 className="text-lg font-bold text-white">Registration request received</h3>
                    <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                      We have sent your streaming access link and calendar invite to{" "}
                      <strong>{webinarEmail}</strong>.
                    </p>
                    <div className="mt-6 p-3 rounded-lg bg-white/5 border border-white/10 text-xs font-mono text-[#D4AF37]">
                      Next Session: Sunday 20:00 GMT
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                      <Link
                        to="/journal?upgrade=pro"
                        className="inline-flex items-center rounded-lg bg-[#D4AF37] px-3 py-2 text-[11px] font-bold text-[#05070B] hover:bg-[#E6C25A]"
                      >
                        Try Tradebook Pro ($10/mo) →
                      </Link>
                      <Link
                        to="/auditor"
                        className="inline-flex items-center rounded-lg border border-white/15 px-3 py-2 text-[11px] font-semibold text-[#38BDF8] hover:border-[#38BDF8]/40"
                      >
                        Free Risk Auditor
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div>
                    <h3 className="text-lg font-bold text-white">Reserve Your Free Seat</h3>
                    <p className="text-xs text-slate-400 mt-1">
                      We send the calendar invite and session recording directly to your inbox.
                    </p>

                    <form onSubmit={handleWebinarRegister} className="mt-5 space-y-4">
                      <div>
                        <label className="block text-[11px] text-slate-400 uppercase font-semibold mb-1">
                          Direct Email Address
                        </label>
                        <input
                          type="email"
                          required
                          value={webinarEmail}
                          onChange={(e) => setWebinarEmail(e.target.value)}
                          placeholder="trader@desk.com"
                          className="w-full bg-[#0D121D] border border-white/10 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                        />
                      </div>

                      {webinarError && (
                        <p role="alert" className="text-xs text-rose-300">
                          {webinarError}
                        </p>
                      )}
                      <button
                        type="submit"
                        disabled={isSubmittingWebinar}
                        className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-[#D4AF37] hover:bg-white text-[#06080D] font-black text-xs uppercase tracking-wider transition-all shadow-md shadow-[#D4AF37]/20 disabled:opacity-50 cursor-pointer"
                      >
                        {isSubmittingWebinar ? "Registering Seat..." : "Confirm Free Live Access"}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>

                      <p className="text-[10px] text-slate-500 text-center">
                        Educational session only. IFXTrades does not manage accounts or sell trade signals.
                      </p>
                    </form>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: $10 Survival Manual & App Pass Showcase */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-white/5">
          <div className="bg-[#0D121D] border border-[#D4AF37]/30 rounded-3xl p-8 sm:p-12 relative overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-8">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] text-xs font-black uppercase tracking-wider mb-4">
                  <BookOpen className="w-3.5 h-3.5" /> Starter &amp; Pro Pass
                </div>

                <h2 className="text-2xl sm:text-4xl font-black uppercase text-white tracking-tight leading-snug">
                  Global Trader&apos;s Survival Manual (Vol. 1) <br />
                  <span className="text-[#D4AF37]">+ 30-Day Tradebook Pro Pass</span>
                </h2>

                <p className="text-sm text-slate-300 mt-4 leading-relaxed font-sans max-w-2xl">
                  Get the survival manual, MQL5 risk templates, and 30 days of full Tradebook Pro access for $10.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-6">
                  {[
                    "Complete market-structure and risk manual",
                    "30 days of full Tradebook Pro access",
                    "Ready-to-compile MQL5 ATR risk snippets",
                    "Invite to the private member Discord",
                  ].map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-xs text-slate-200">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-4 text-center lg:text-right">
                <div className="inline-block bg-[#06080D] border border-white/10 rounded-2xl p-6 text-center w-full max-w-xs">
                  <div className="text-xs text-slate-400 uppercase tracking-wider font-semibold">
                    30-Day Pro Pass
                  </div>
                  <div className="text-4xl font-mono font-black text-white mt-1">
                    $10 <span className="text-xs font-sans text-slate-400 font-normal">/ 30 days</span>
                  </div>
                  <div className="text-[11px] text-emerald-400 font-semibold mt-1">
                    30-day access | Crypto &amp; coupon codes accepted
                  </div>

                  {isProMember ? (
                    <Link
                      to="/journal"
                      className="mt-6 w-full inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-400 font-black text-xs uppercase tracking-wider transition-all"
                    >
                      PRO DESK ACTIVE · Open Journal <ArrowRight className="w-3.5 h-3.5" />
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
                      className="mt-6 w-full inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#e6c86e] text-[#06080D] font-black text-xs uppercase tracking-wider transition-all shadow-sm cursor-pointer"
                    >
                      Unlock Instant Access <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <div className="mt-3 flex items-center justify-center gap-2 text-[10px] text-slate-400">
                    <ShieldCheck className="w-3 h-3 text-[#D4AF37]" /> Instant download and pass activation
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
