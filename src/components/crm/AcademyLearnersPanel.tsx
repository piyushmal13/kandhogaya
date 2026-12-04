import React, { useCallback, useEffect, useState } from "react";
import { GraduationCap, RefreshCw, Users, CheckCircle2, Clock } from "lucide-react";
import { getAdminAuthHeaders } from "../../lib/adminAuth";

interface AcademyLearner {
  learner_key: string;
  visitor_id: string | null;
  email: string | null;
  full_name: string | null;
  completed_lessons: string[];
  unlocked_tracks: string[];
  mcq_scores: Record<string, { score: number; total: number }>;
  total_lessons: number;
  progress_pct: number;
  updated_at: string;
}

interface AcademySummary {
  total_learners: number;
  avg_progress_pct: number;
  completed_track_count: number;
  active_last_7d: number;
}

export const AcademyLearnersPanel: React.FC = () => {
  const [learners, setLearners] = useState<AcademyLearner[]>([]);
  const [summary, setSummary] = useState<AcademySummary>({
    total_learners: 0,
    avg_progress_pct: 0,
    completed_track_count: 0,
    active_last_7d: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProgress = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/academy/progress", {
        headers: getAdminAuthHeaders(),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Failed to load academy learner progress");
      }
      setLearners(Array.isArray(json.data?.learners) ? json.data.learners : []);
      if (json.data?.summary) {
        setSummary(json.data.summary);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load academy telemetry");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProgress();
  }, [loadProgress]);

  return (
    <div className="space-y-5 text-[#F8FAFC]">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D4AF37]/25 bg-[#0D121D] p-5">
        <div>
          <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[#D4AF37]">
            <GraduationCap className="h-3.5 w-3.5" />
            Quantitative Academy Telemetry
          </div>
          <h3 className="mt-1 text-base font-black text-[#F8FAFC]">
            Student Lesson &amp; Quiz Progression
          </h3>
          <p className="text-xs text-[#CBD5E1]/75">
            Live sync from /academy showing completed modules, unlocked tracks, and quiz scores.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadProgress()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#06080D] px-3.5 py-2 font-mono text-xs font-semibold text-[#CBD5E1] hover:border-[#D4AF37]/50 hover:text-white disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh Learners
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 font-mono text-xs text-rose-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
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
            <span>100% Graduated</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-black text-emerald-400">{summary.completed_track_count}</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0D121D] p-4">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase text-[#CBD5E1]/70">
            <span>Active (7d)</span>
            <Clock className="h-3.5 w-3.5 text-[#38BDF8]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-black text-[#38BDF8]">{summary.active_last_7d}</div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0D121D]">
        <table className="w-full text-left font-mono text-xs">
          <thead>
            <tr className="border-b border-white/10 bg-[#06080D] text-[10px] uppercase tracking-wider text-[#CBD5E1]/70">
              <th className="px-4 py-3">Learner</th>
              <th className="px-4 py-3">Completed Lessons</th>
              <th className="px-4 py-3">Unlocked Tracks</th>
              <th className="px-4 py-3">Quiz Assessments</th>
              <th className="px-4 py-3">Progress</th>
              <th className="px-4 py-3 text-right">Last Active</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {learners.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-[#CBD5E1]/60">
                  {loading ? "Loading academy telemetry..." : "No academy learner activity recorded yet."}
                </td>
              </tr>
            ) : (
              learners.map((learner) => (
                <tr key={learner.learner_key} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3">
                    <div className="font-bold text-[#F8FAFC]">
                      {learner.full_name || learner.email || "Anonymous Trader"}
                    </div>
                    <div className="text-[10px] text-[#CBD5E1]/60">
                      {learner.email || learner.visitor_id || learner.learner_key}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#F8FAFC]">
                    {learner.completed_lessons.length} / {learner.total_lessons}
                  </td>
                  <td className="px-4 py-3 text-[#CBD5E1]">
                    {learner.unlocked_tracks.length} tracks
                  </td>
                  <td className="px-4 py-3 text-[#38BDF8]">
                    {Object.keys(learner.mcq_scores || {}).length} graded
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
