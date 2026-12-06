import React, { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Layers,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";
import { getAdminAuthHeaders } from "../../lib/adminAuth";
import type { AcademyLesson, AcademyTrack } from "../../data/academyCurriculum";

interface ManagedCourse extends AcademyTrack {
  priceUsd?: number;
  published?: boolean;
  sortOrder?: number;
  updatedAt?: string;
}

interface CohortWeek {
  week: number;
  title: string;
  track_id: string;
  modules: string[];
  deliverable: string;
}

interface ManagedCohort {
  cohort_id: string;
  cohort_name: string;
  sprint_badge: string;
  next_live_lab_title?: string;
  next_live_lab_at?: string;
  weeks: CohortWeek[];
}

export const AdminCoursesManager: React.FC = () => {
  const [tracks, setTracks] = useState<ManagedCourse[]>([]);
  const [cohort, setCohort] = useState<ManagedCohort | null>(null);
  const [selectedId, setSelectedId] = useState<string>("");
  const [editing, setEditing] = useState<ManagedCourse | null>(null);
  const [source, setSource] = useState<string>("loading");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [activeLessonIdx, setActiveLessonIdx] = useState(0);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/courses", {
        headers: getAdminAuthHeaders(),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && Array.isArray(json.data?.tracks)) {
        const loaded = json.data.tracks as ManagedCourse[];
        setTracks(loaded);
        if (json.data.cohort) setCohort(json.data.cohort as ManagedCohort);
        setSource(json.data.source || "crm_live");
        if (loaded.length > 0 && !selectedId) {
          setSelectedId(loaded[0].id);
          setEditing(structuredClone(loaded[0]));
        } else if (selectedId) {
          const match = loaded.find((t) => t.id === selectedId) || loaded[0];
          if (match) setEditing(structuredClone(match));
        }
      } else {
        setNotice(json?.error || "Unable to load CRM courses.");
      }
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    void loadCourses();
  }, [loadCourses]);

  const handleSelectTrack = (track: ManagedCourse) => {
    setSelectedId(track.id);
    setEditing(structuredClone(track));
    setActiveLessonIdx(0);
    setNotice(null);
  };

  const handleNewTrack = () => {
    const num = String(tracks.length + 1).padStart(2, "0");
    const newId = `track-${num}`;
    const draft: ManagedCourse = {
      id: newId,
      number: num,
      title: `New Institutional Course ${num}`,
      subtitle: "Structured risk and execution workflow module.",
      badgeText: `TRACK ${num}`,
      isFree: false,
      priceUsd: 99,
      level: "Intermediate",
      duration: "2.5 hours",
      published: true,
      sortOrder: tracks.length + 1,
      lessons: [
        {
          id: `${newId}-l1`,
          courseCode: `FIN-${(tracks.length + 1) * 100 + 1}`,
          facultyChair: "Quantitative Systems Desk",
          title: "Lesson 01 — Core Architecture",
          duration: "45 min",
          summary: "Overview of execution rules and risk limits.",
          content: "## Core Rule Set\n\nDefine explicit invalidation before sizing the position.",
          qaPrompt: "What must be defined before entry?",
          qaAnswer: "Hard stop distance, account risk percentage, and macro event blackout window.",
          references: [],
          mcqs: [],
        },
      ],
    };
    setSelectedId(newId);
    setEditing(draft);
    setActiveLessonIdx(0);
  };

  const handleSaveTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/courses/${encodeURIComponent(editing.id)}`, {
        method: "PUT",
        headers: getAdminAuthHeaders(),
        body: JSON.stringify(editing),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setNotice(json?.error || "Failed saving course updates.");
      } else {
        setNotice(`Saved "${editing.title}" live to /academy and storefront.`);
        await loadCourses();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTrack = async (id: string) => {
    setNotice(null);
    const res = await fetch(`/api/admin/courses/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: getAdminAuthHeaders(),
    });
    if (res.ok) {
      setNotice(`Removed course track "${id}".`);
      setSelectedId("");
      setEditing(null);
      await loadCourses();
    }
  };

  const handleSaveCohort = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cohort) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/courses/cohort", {
        method: "POST",
        headers: getAdminAuthHeaders(),
        body: JSON.stringify(cohort),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setNotice("Updated live 6-week cohort schedule.");
      } else {
        setNotice(json?.error || "Failed updating cohort schedule.");
      }
    } finally {
      setSaving(false);
    }
  };

  const currentLesson: AcademyLesson | undefined = editing?.lessons?.[activeLessonIdx];

  const updateCurrentLesson = (patch: Partial<AcademyLesson>) => {
    if (!editing || !editing.lessons?.[activeLessonIdx]) return;
    const nextLessons = [...editing.lessons];
    nextLessons[activeLessonIdx] = { ...nextLessons[activeLessonIdx], ...patch };
    setEditing({ ...editing, lessons: nextLessons });
  };

  const addLessonToTrack = () => {
    if (!editing) return;
    const nextIdx = (editing.lessons?.length || 0) + 1;
    const newLesson: AcademyLesson = {
      id: `${editing.id}-l${nextIdx}`,
      courseCode: `FIN-${editing.number || "01"}${nextIdx}`,
      facultyChair: "Quantitative Systems Desk",
      title: `Lesson ${String(nextIdx).padStart(2, "0")}`,
      duration: "45 min",
      summary: "Concise trading execution module summary.",
      content: "## Lesson Breakdown\n\nExplain entry mechanics, sizing cap, and risk invalidation.",
      qaPrompt: "Core execution rule",
      qaAnswer: "Never risk above 0.50% per single macro catalyst setup.",
      references: [],
      mcqs: [],
    };
    const nextLessons = [...(editing.lessons || []), newLesson];
    setEditing({ ...editing, lessons: nextLessons });
    setActiveLessonIdx(nextLessons.length - 1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D4AF37]/30 bg-[#0D121D] p-5">
        <div>
          <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[#D4AF37]">
            <GraduationCap className="h-4 w-4" /> CRM Courses &amp; Curriculum Control ({source})
          </div>
          <h2 className="mt-1 text-lg font-bold text-[#F8FAFC]">
            Manage All Courses, Lessons, Pricing &amp; Live Cohort Schedule
          </h2>
          <p className="text-xs text-[#CBD5E1]">
            Every edit saves directly to the live API and updates `/academy` for global visitors immediately.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadCourses()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#06080D] px-3.5 py-2 text-xs font-semibold text-[#F8FAFC] hover:border-[#D4AF37]/50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
          <button
            type="button"
            onClick={handleNewTrack}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#05070B] hover:bg-[#E6C25A] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> New Course Track
          </button>
        </div>
      </div>

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" /> {notice}
          </span>
          <button type="button" onClick={() => setNotice(null)} className="text-slate-300 hover:text-white cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Track Selector List */}
        <div className="lg:col-span-4 space-y-2 rounded-2xl border border-white/10 bg-[#0D121D] p-4">
          <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF]">
            Course Tracks ({tracks.length})
          </div>
          {tracks.map((tr) => {
            const active = editing?.id === tr.id;
            return (
              <button
                key={tr.id}
                type="button"
                onClick={() => handleSelectTrack(tr)}
                className={`w-full rounded-xl border p-3 text-left transition cursor-pointer ${
                  active
                    ? "border-[#D4AF37]/60 bg-[#D4AF37]/12"
                    : "border-white/[0.08] bg-[#06080D] hover:border-[#D4AF37]/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-bold text-[#D4AF37]">Track {tr.number}</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[10px] text-[#38BDF8]">
                      {tr.isFree ? "FREE" : `$${tr.priceUsd ?? 99}`}
                    </span>
                    {tr.published === false ? (
                      <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                    ) : (
                      <Eye className="h-3.5 w-3.5 text-emerald-400" />
                    )}
                  </div>
                </div>
                <div className="mt-1 text-sm font-semibold text-[#F8FAFC] line-clamp-1">{tr.title}</div>
                <div className="mt-0.5 text-[11px] text-[#9CA3AF]">
                  {tr.lessons?.length || 0} lessons · {tr.level}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Course & Lessons Editor */}
        {editing && (
          <form
            onSubmit={(e) => void handleSaveTrack(e)}
            className="lg:col-span-8 space-y-5 rounded-2xl border border-white/10 bg-[#0D121D] p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[#F8FAFC]">
                <BookOpen className="h-4 w-4 text-[#D4AF37]" />
                Editing: Track {editing.number}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDeleteTrack(editing.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-1.5 text-xs font-bold text-[#05070B] hover:bg-[#E6C25A] disabled:opacity-50 cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" /> {saving ? "Saving..." : "Publish Changes"}
                </button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-medium text-[#CBD5E1] mb-1">Track Number</label>
                <input
                  value={editing.number}
                  onChange={(e) => setEditing({ ...editing, number: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#CBD5E1] mb-1">Course Title</label>
                <input
                  required
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-[#CBD5E1] mb-1">Subtitle</label>
                <input
                  value={editing.subtitle}
                  onChange={(e) => setEditing({ ...editing, subtitle: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#CBD5E1] mb-1">Level</label>
                <input
                  value={editing.level}
                  onChange={(e) => setEditing({ ...editing, level: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#CBD5E1] mb-1">Total Duration</label>
                <input
                  value={editing.duration}
                  onChange={(e) => setEditing({ ...editing, duration: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#CBD5E1] mb-1">Price (USD)</label>
                <input
                  type="number"
                  min={0}
                  value={editing.isFree ? 0 : editing.priceUsd ?? 99}
                  onChange={(e) => {
                    const price = Math.max(0, Number(e.target.value) || 0);
                    setEditing({ ...editing, priceUsd: price, isFree: price === 0 });
                  }}
                  className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="flex items-end gap-4 pb-1.5">
                <label className="inline-flex items-center gap-2 text-xs text-[#F8FAFC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editing.isFree)}
                    onChange={(e) => setEditing({ ...editing, isFree: e.target.checked })}
                  />
                  Free Open Track
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-[#F8FAFC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editing.published !== false}
                    onChange={(e) => setEditing({ ...editing, published: e.target.checked })}
                  />
                  Published Live
                </label>
              </div>
            </div>

            {/* Lessons Inside Track */}
            <div className="border-t border-white/[0.08] pt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#38BDF8]">
                  Lessons ({editing.lessons?.length || 0})
                </span>
                <button
                  type="button"
                  onClick={addLessonToTrack}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-1 text-xs font-semibold text-[#D4AF37] hover:bg-[#D4AF37]/20 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Lesson
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(editing.lessons || []).map((ls, idx) => (
                  <button
                    key={ls.id}
                    type="button"
                    onClick={() => setActiveLessonIdx(idx)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                      activeLessonIdx === idx
                        ? "border-[#D4AF37] bg-[#D4AF37]/20 text-[#F8FAFC]"
                        : "border-white/10 bg-[#06080D] text-[#9CA3AF]"
                    }`}
                  >
                    {ls.courseCode || `L${idx + 1}`}: {ls.title.slice(0, 22)}
                  </button>
                ))}
              </div>

              {currentLesson && (
                <div className="rounded-xl border border-white/[0.08] bg-[#06080D] p-4 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-[10px] text-[#9CA3AF] mb-1">Course Code</label>
                      <input
                        value={currentLesson.courseCode}
                        onChange={(e) => updateCurrentLesson({ courseCode: e.target.value })}
                        className="w-full rounded-lg border border-white/15 bg-[#0D121D] px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#9CA3AF] mb-1">Duration</label>
                      <input
                        value={currentLesson.duration}
                        onChange={(e) => updateCurrentLesson({ duration: e.target.value })}
                        className="w-full rounded-lg border border-white/15 bg-[#0D121D] px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#9CA3AF] mb-1">Desk Chair</label>
                      <input
                        value={currentLesson.facultyChair}
                        onChange={(e) => updateCurrentLesson({ facultyChair: e.target.value })}
                        className="w-full rounded-lg border border-white/15 bg-[#0D121D] px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#9CA3AF] mb-1">Lesson Title</label>
                    <input
                      value={currentLesson.title}
                      onChange={(e) => updateCurrentLesson({ title: e.target.value })}
                      className="w-full rounded-lg border border-white/15 bg-[#0D121D] px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#9CA3AF] mb-1">Lesson Summary</label>
                    <input
                      value={currentLesson.summary}
                      onChange={(e) => updateCurrentLesson({ summary: e.target.value })}
                      className="w-full rounded-lg border border-white/15 bg-[#0D121D] px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#9CA3AF] mb-1">Lesson Markdown Content</label>
                    <textarea
                      rows={5}
                      value={currentLesson.content}
                      onChange={(e) => updateCurrentLesson({ content: e.target.value })}
                      className="w-full rounded-lg border border-white/15 bg-[#0D121D] px-3 py-2 font-mono text-xs text-white"
                    />
                  </div>
                </div>
              )}
            </div>
          </form>
        )}
      </div>

      {/* Cohort Schedule Quick Config */}
      {cohort && (
        <form
          onSubmit={(e) => void handleSaveCohort(e)}
          className="rounded-2xl border border-white/10 bg-[#0D121D] p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-[#F8FAFC]">
              <Layers className="h-4 w-4 text-[#D4AF37]" /> 6-Week Live Cohort Banner &amp; Next Session Override
            </div>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#D4AF37] px-4 py-1.5 text-xs font-bold text-[#05070B] hover:bg-[#E6C25A] cursor-pointer"
            >
              Save Cohort Config
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] text-[#CBD5E1] mb-1">Cohort ID</label>
              <input
                value={cohort.cohort_id}
                onChange={(e) => setCohort({ ...cohort, cohort_id: e.target.value })}
                className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#CBD5E1] mb-1">Cohort Name</label>
              <input
                value={cohort.cohort_name}
                onChange={(e) => setCohort({ ...cohort, cohort_name: e.target.value })}
                className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#CBD5E1] mb-1">Next Live Lab Title</label>
              <input
                value={cohort.next_live_lab_title || ""}
                onChange={(e) => setCohort({ ...cohort, next_live_lab_title: e.target.value })}
                placeholder="Sunday Macro & Order Flow Lab"
                className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 text-xs text-white"
              />
            </div>
          </div>
        </form>
      )}
    </div>
  );
};
