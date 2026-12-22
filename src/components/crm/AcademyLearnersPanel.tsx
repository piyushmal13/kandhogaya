import React, { useCallback, useEffect, useState } from "react";
import { GraduationCap, RefreshCw, Users, CheckCircle2, Clock, Flame, Sparkles } from "lucide-react";
import { getAdminAuthHeaders } from "../../lib/adminAuth";

interface AcademyLearner {
  learner_key: string;
  visitor_id: string | null;
  email: string | null;
  full_name: string | null;
  active_cohort_id?: string;
  certificate?: { id: string };
  current_lesson_id?: string | null;
  completed_lessons: string[];
  unlocked_tracks: string[];
  mcq_scores: Record<string, { score: number; total: number }>;
  total_lessons: number;
  progress_pct: number;
  current_streak?: number;
  longest_streak?: number;
  study_minutes?: number;
  xp_points?: number;
  recent_activity?: Array<{ type: string; target: string; label?: string; at: string }>;
  updated_at: string;
}

interface AcademySummary {
  total_learners: number;
  avg_progress_pct: number;
  completed_track_count: number;
  active_last_7d: number;
  avg_streak?: number;
  max_streak?: number;
  total_study_hours?: number;
  pro_ready_learners?: number;
}

export const AcademyLearnersPanel: React.FC = () => {
  const [program, setProgram] = useState<"cohort" | "global">("cohort");
  const [learners, setLearners] = useState<AcademyLearner[]>([]);
  const [summary, setSummary] = useState<AcademySummary>({
    total_learners: 0,
    avg_progress_pct: 0,
    completed_track_count: 0,
    active_last_7d: 0,
    avg_streak: 0,
    max_streak: 0,
    total_study_hours: 0,
    pro_ready_learners: 0,
  });
  const [filterMode, setFilterMode] = useState<"all" | "streak" | "pro_ready" | "graduated">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProgress = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/academy/progress?program=${program}`, {
        signal,
        cache: "no-store",
        headers: getAdminAuthHeaders(),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Failed to load academy learner progress");
      }
      if (signal?.aborted) return;
      setLearners(Array.isArray(json.data?.learners) ? json.data.learners : []);
      if (json.data?.summary) {
        setSummary(json.data.summary);
      }
    } catch (err: unknown) {
      if (!signal?.aborted) setError(err instanceof Error ? err.message : "Failed to load academy telemetry");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [program]);

  useEffect(() => {
    const request = new AbortController();
    void loadProgress(request.signal);
    return () => request.abort();
  }, [loadProgress]);

  const filteredLearners = learners.filter((l) => {
    if (filterMode === "streak") return (l.current_streak || 1) >= 3;
    if (filterMode === "pro_ready") return (l.progress_pct || 0) >= 25 || (l.current_streak || 1) >= 3;
    if (filterMode === "graduated") return (l.progress_pct || 0) >= 100;
    return true;
  });

  return (
    <div className="space-y-5 text-[#F8FAFC]">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D4AF37]/25 bg-[#0D121D] p-5">
        <div>
          <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[#D4AF37]">
            <GraduationCap className="h-3.5 w-3.5" />
            Quantitative Cohort &amp; Habit Streak Telemetry
          </div>
          <h3 className="mt-1 text-base font-black text-[#F8FAFC]">
            Academy learner progress
          </h3>
          <p className="text-xs text-[#CBD5E1]/75">
            Review saved progress by program. Global Markets records course completions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm">
          <span>Program</span>
          <select className="min-h-11 rounded-lg border border-white/15 bg-[#06080D] px-2" value={program}
            onChange={event => { setLearners([]); setProgram(event.target.value === "global" ? "global" : "cohort"); }}>
            <option value="cohort">Existing cohort</option>
            <option value="global">Global Markets</option>
          </select>
        </label>
        <button
          type="button"
          onClick={() => void loadProgress()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#06080D] px-3.5 py-2 font-mono text-xs font-semibold text-[#CBD5E1] hover:border-[#D4AF37]/50 hover:text-white disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh Learners
        </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 font-mono text-xs text-rose-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-white/10 bg-[#0D121D] p-4">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase text-[#CBD5E1]/70">
            <span>Total Learners</span>
            <Users className="h-3.5 w-3.5 text-[#38BDF8]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-black text-[#F8FAFC]">{summary.total_learners}</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0D121D] p-4">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase text-[#CBD5E1]/70">
            <span>Avg Completion</span>
            <GraduationCap className="h-3.5 w-3.5 text-[#D4AF37]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-black text-[#D4AF37]">{summary.avg_progress_pct}%</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0D121D] p-4">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase text-[#CBD5E1]/70">
            <span>Avg / Top Streak</span>
            <Flame className="h-3.5 w-3.5 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-black text-amber-300">
            {summary.avg_streak ?? 0}d <span className="text-xs text-slate-400">/ {summary.max_streak ?? 0}d</span>
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0D121D] p-4">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase text-[#CBD5E1]/70">
            <span>Study Hours</span>
            <Clock className="h-3.5 w-3.5 text-[#38BDF8]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-black text-[#38BDF8]">{summary.total_study_hours ?? 0}h</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0D121D] p-4">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase text-[#CBD5E1]/70">
            <span>Pro-Ready Leads</span>
            <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-black text-emerald-400">{summary.pro_ready_learners ?? 0}</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0D121D] p-4">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase text-[#CBD5E1]/70">
            <span>100% Graduated</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-black text-emerald-400">{summary.completed_track_count}</div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
        {(
          [
            { id: "all", label: `All Cohort Learners (${learners.length})` },
            { id: "streak", label: "3d+ Streak" },
            { id: "pro_ready", label: "Hot Pro / IB Ready" },
            { id: "graduated", label: "Graduated" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterMode(tab.id)}
            className={`rounded-full px-3.5 py-1.5 font-bold cursor-pointer ${
              filterMode === tab.id
                ? "bg-[#D4AF37] text-[#06080D]"
                : "border border-white/15 bg-[#0D121D] text-slate-300"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0D121D]">
        <table className="w-full text-left font-mono text-xs">
          <thead>
            <tr className="border-b border-white/10 bg-[#06080D] text-[10px] uppercase tracking-wider text-[#CBD5E1]/70">
              <th className="px-4 py-3">Learner &amp; Cohort</th>
              <th className="px-4 py-3">Current Module / Access</th>
              <th className="px-4 py-3">Streak &amp; XP</th>
              <th className="px-4 py-3">Completed / Quiz</th>
              <th className="px-4 py-3">Progress</th>
              <th className="px-4 py-3 text-right">Last Active</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {filteredLearners.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-[#CBD5E1]/60">
                  {loading ? "Loading academy telemetry..." : "No matching cohort learner activity found."}
                </td>
              </tr>
            ) : (
              filteredLearners.map((learner) => (
                <tr key={learner.learner_key} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3">
                    <div className="font-bold text-[#F8FAFC]">
                      {learner.full_name || learner.email || "Anonymous Trader"}
                    </div>
                    <div className="text-[10px] text-[#CBD5E1]/60">
                      {learner.email || learner.visitor_id || learner.learner_key}
                    </div>
                    <div className="mt-1 inline-block rounded bg-[#D4AF37]/15 px-1.5 py-0.5 text-[9px] text-[#D4AF37]">
                      {program === "global" ? "Global Markets" : learner.active_cohort_id || "Existing cohort"}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-bold text-[#38BDF8]">
                      {learner.current_lesson_id || "No lesson saved"}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {program === "global" ? "Last completed lesson" : `${learner.study_minutes ?? 0} min previously recorded`}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="inline-flex items-center gap-1 font-bold text-amber-300">
                      <Flame className="h-3.5 w-3.5" /> {learner.current_streak || 1}d
                      <span className="text-[10px] text-slate-400">(max {learner.longest_streak || 1}d)</span>
                    </div>
                    <div className="text-[10px] text-emerald-300 mt-0.5">{learner.xp_points ?? 0} XP</div>
                  </td>
                  <td className="px-4 py-3 text-[#F8FAFC]">
                    <div>
                      {learner.completed_lessons.length}/{learner.total_lessons} lessons
                    </div>
                    <div className="text-[10px] text-[#38BDF8]">
                      {Object.keys(learner.mcq_scores || {}).length} graded exams
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full bg-[#D4AF37]"
                          style={{ width: `${Math.min(100, Math.max(0, learner.progress_pct))}%` }}
                        />
                      </div>
                      <span className="font-bold text-[#D4AF37]">{learner.progress_pct}%</span>
                      {learner.certificate && <small className="block break-all">Certificate {learner.certificate.id}</small>}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right text-[10px] text-[#CBD5E1]/70">
                    {new Date(learner.updated_at).toLocaleString()}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
