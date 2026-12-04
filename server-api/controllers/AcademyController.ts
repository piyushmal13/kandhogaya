import { Request, Response } from "express";
import { supabaseAdmin } from "../utils/supabase";
import { logger } from "../config";
import { verifyCrmEndpointAccess } from "../utils/crmAccess";
import { ensureOffloadSchema, getOffloadClient } from "../../src/lib/db/client";

export interface AcademyActivityEvent {
  type: "lesson_view" | "lesson_complete" | "quiz_graded" | "cohort_unlock";
  target: string;
  label?: string;
  at: string;
}

export interface AcademyProgressRecord {
  learner_key: string;
  visitor_id: string | null;
  email: string | null;
  full_name: string | null;
  active_cohort_id: string;
  current_lesson_id: string | null;
  completed_lessons: string[];
  unlocked_tracks: string[];
  mcq_scores: Record<string, { score: number; total: number }>;
  total_lessons: number;
  progress_pct: number;
  current_streak: number;
  longest_streak: number;
  last_study_date: string | null;
  active_dates: string[];
  study_minutes: number;
  xp_points: number;
  recent_activity: AcademyActivityEvent[];
  updated_at: string;
}

const SETTING_KEY = "ifx_academy_progress_v1";
let memoryProgressStore: AcademyProgressRecord[] = [];

function normalizeStringArray(val: unknown, maxLen = 100): string[] {
  if (!Array.isArray(val)) return [];
  return Array.from(
    new Set(
      val
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean)
    )
  ).slice(0, maxLen);
}

function normalizeScores(val: unknown): Record<string, { score: number; total: number }> {
  if (!val || typeof val !== "object" || Array.isArray(val)) return {};
  const result: Record<string, { score: number; total: number }> = {};
  for (const [key, entry] of Object.entries(val as Record<string, unknown>)) {
    if (!entry || typeof entry !== "object") continue;
    const rec = entry as Record<string, unknown>;
    const score = Number(rec.score);
    const total = Number(rec.total);
    if (Number.isFinite(score) && Number.isFinite(total) && total > 0) {
      result[key.slice(0, 64)] = {
        score: Math.max(0, Math.min(total, Math.round(score))),
        total: Math.max(1, Math.round(total)),
      };
    }
  }
  return result;
}

function utcDayStr(offsetDays = 0): string {
  const dt = new Date(Date.now() + offsetDays * 86_400_000);
  return dt.toISOString().slice(0, 10);
}

export function computeUpdatedStreak(
  prevStreak: number,
  prevLongest: number,
  lastStudyDate: string | null,
  prevActiveDates: string[]
): {
  current_streak: number;
  longest_streak: number;
  last_study_date: string;
  active_dates: string[];
} {
  const today = utcDayStr(0);
  const yesterday = utcDayStr(-1);
  let nextStreak = Math.max(1, prevStreak || 1);

  if (lastStudyDate === today) {
    nextStreak = Math.max(1, prevStreak || 1);
  } else if (lastStudyDate === yesterday) {
    nextStreak = (prevStreak || 0) + 1;
  } else {
    nextStreak = 1;
  }

  const longest = Math.max(prevLongest || 0, nextStreak);
  const mergedDates = Array.from(new Set([...(prevActiveDates || []), today]))
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort()
    .slice(-45);

  return {
    current_streak: nextStreak,
    longest_streak: longest,
    last_study_date: today,
    active_dates: mergedDates,
  };
}

function getNextSunday20GmtIso(): string {
  const now = new Date();
  const day = now.getUTCDay();
  const daysUntilSun = day === 0 && now.getUTCHours() < 20 ? 0 : (7 - day) % 7 || 7;
  const target = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysUntilSun, 20, 0, 0)
  );
  return target.toISOString();
}

async function ensureAcademyTursoTable() {
  try {
    await ensureOffloadSchema();
    const client = getOffloadClient();
    if (!client) return null;
    await client.execute(
      `CREATE TABLE IF NOT EXISTS academy_learner_telemetry (
        learner_key TEXT PRIMARY KEY,
        visitor_id TEXT,
        email TEXT,
        full_name TEXT,
        payload_json TEXT NOT NULL,
        progress_pct INTEGER NOT NULL DEFAULT 0,
        current_streak INTEGER NOT NULL DEFAULT 1,
        updated_at TEXT NOT NULL
      )`
    );
    return client;
  } catch {
    return null;
  }
}

async function readAllProgress(): Promise<AcademyProgressRecord[]> {
  try {
    const client = await ensureAcademyTursoTable();
    if (client) {
      const rs = await client.execute(
        `SELECT payload_json FROM academy_learner_telemetry ORDER BY updated_at DESC LIMIT 500`
      );
      if (rs.rows && rs.rows.length > 0) {
        const parsed = rs.rows
          .map((r: any) => {
            try {
              return JSON.parse(String(r.payload_json)) as AcademyProgressRecord;
            } catch {
              return null;
            }
          })
          .filter((x): x is AcademyProgressRecord => Boolean(x));
        if (parsed.length > 0) {
          memoryProgressStore = parsed;
          return parsed;
        }
      }
    }
  } catch {
    // fall through to Supabase mirror
  }

  if (!supabaseAdmin) return memoryProgressStore;
  try {
    const { data, error } = await supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", SETTING_KEY)
      .maybeSingle();
    if (error) {
      logger.warn({ err: error.message }, "[AcademyController] readAllProgress warning");
      return memoryProgressStore;
    }
    if (Array.isArray(data?.value)) {
      const list = data.value as AcademyProgressRecord[];
      memoryProgressStore = list;
      return list;
    }
  } catch (err: unknown) {
    logger.warn(
      { err: err instanceof Error ? err.message : "unknown" },
      "[AcademyController] readAllProgress failed"
    );
  }
  return memoryProgressStore;
}

async function writeProgressRecord(record: AcademyProgressRecord, allList: AcademyProgressRecord[]): Promise<void> {
  const capped = allList.slice(0, 1000);
  memoryProgressStore = capped;

  try {
    const client = await ensureAcademyTursoTable();
    if (client) {
      await client.execute({
        sql: `INSERT INTO academy_learner_telemetry (learner_key, visitor_id, email, full_name, payload_json, progress_pct, current_streak, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(learner_key) DO UPDATE SET
                visitor_id = COALESCE(excluded.visitor_id, academy_learner_telemetry.visitor_id),
                email = COALESCE(excluded.email, academy_learner_telemetry.email),
                full_name = COALESCE(excluded.full_name, academy_learner_telemetry.full_name),
                payload_json = excluded.payload_json,
                progress_pct = excluded.progress_pct,
                current_streak = excluded.current_streak,
                updated_at = excluded.updated_at`,
        args: [
          record.learner_key,
          record.visitor_id,
          record.email,
          record.full_name,
          JSON.stringify(record),
          record.progress_pct,
          record.current_streak,
          record.updated_at,
        ],
      });
    }
  } catch {
    // non-fatal Turso write
  }

  if (!supabaseAdmin) return;
  try {
    await supabaseAdmin
      .from("site_settings")
      .upsert({ key: SETTING_KEY, value: capped }, { onConflict: "key" });
  } catch (err: unknown) {
    logger.warn(
      { err: err instanceof Error ? err.message : "unknown" },
      "[AcademyController] writeProgressRecord warning"
    );
  }
}

export class AcademyController {
  /**
   * GET /api/academy/cohort
   * Dynamically refreshed Cohort curriculum roadmap, seat activity & next Sunday Live Lab.
   */
  static async getCohortStatus(_req: Request, res: Response): Promise<void> {
    try {
      const list = await readAllProgress();
      let nextLiveTitle = "Sunday Institutional Macro & Order Flow Lab";
      let nextLiveAt = getNextSunday20GmtIso();

      if (supabaseAdmin) {
        try {
          const { data: webRow } = await supabaseAdmin
            .from("webinars")
            .select("title, scheduled_at")
            .gte("scheduled_at", new Date().toISOString())
            .order("scheduled_at", { ascending: true })
            .limit(1)
            .maybeSingle();
          if (webRow?.title && webRow?.scheduled_at) {
            nextLiveTitle = String(webRow.title);
            nextLiveAt = String(webRow.scheduled_at);
          }
        } catch {
          // fallback cleanly to Sunday 20:00 GMT cadence
        }
      }

      const avgStreak =
        list.length > 0
          ? Number(
              (
                list.reduce((s, r) => s + (Number(r.current_streak) || 1), 0) / list.length
              ).toFixed(1)
            )
          : 0;

      res.setHeader("Cache-Control", "public, max-age=30, s-maxage=60, stale-while-revalidate=300");
      res.status(200).json({
        success: true,
        data: {
          cohort_id: "COHORT-2026-Q4",
          cohort_name: "Institutional FX, Crypto Perps & Quant Risk Cohort",
          sprint_badge: "Live Rolling Cohort · Updated Weekly",
          next_live_lab: {
            title: nextLiveTitle,
            scheduled_at: nextLiveAt,
          },
          stats: {
            enrolled_learners: list.length,
            avg_streak_days: avgStreak,
            tracks_count: 5,
            lessons_count: 18,
          },
          weeks: [
            {
              week: 1,
              title: "Foundations: Spot FX, Crypto Perps & True ECN Cost Stack",
              track_id: "track-01",
              modules: ["FIN-101", "FIN-102", "FIN-103"],
              deliverable: "Benchmark ECN vs Retail drag + Map Asian High/Low on EUR/USD & BTCUSDT",
            },
            {
              week: 2,
              title: "Risk Calculus & Event Discipline: <4.5% Prop Survival",
              track_id: "track-01",
              modules: ["FIN-104", "FIN-105", "FIN-106"],
              deliverable: "Calibrate 0.40% dynamic lot formula & pass Track 01 Certification Exam",
            },
            {
              week: 3,
              title: "Sovereign Rates, TIPS Real Yields & COT Extremes",
              track_id: "track-02",
              modules: ["FIN-201", "FIN-202", "FIN-203"],
              deliverable: "Correlate US02Y-DE02Y spreads and 90th-pct CFTC COT positioning",
            },
            {
              week: 4,
              title: "Institutional Liquidity Sweeps, FVGs & Execution Slippage",
              track_id: "track-03",
              modules: ["FIN-301", "FIN-302", "FIN-303"],
              deliverable: "Log 5 Playbook executions inside Tradebook & audit MAE/MFE capture",
            },
            {
              week: 5,
              title: "Fractional Kelly, Circuit Breakers & 1,000-Path Monte Carlo",
              track_id: "track-04",
              modules: ["FIN-401", "FIN-402", "FIN-403"],
              deliverable: "Run Tradebook Monte Carlo + Strategy Auditor <4.5% DD verification",
            },
            {
              week: 6,
              title: "White-Box MQL5 / Python IPC & Zero-Password Tradebook Sync",
              track_id: "track-05",
              modules: ["FIN-501", "FIN-502", "FIN-503"],
              deliverable: "Deploy T-15m macro news lockout & signed Tradebook Pro webhook stream",
            },
          ],
          fetched_at: new Date().toISOString(),
        },
        error: null,
        meta: {},
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: err instanceof Error ? err.message : "Failed loading cohort schedule",
        meta: {},
      });
    }
  }

  static async getProgress(req: Request, res: Response): Promise<void> {
    try {
      const email =
        typeof req.query.email === "string" && req.query.email.includes("@")
          ? req.query.email.trim().toLowerCase()
          : null;
      const visitorId =
        typeof req.query.visitor_id === "string" && req.query.visitor_id.trim().length > 0
          ? req.query.visitor_id.trim().slice(0, 120)
          : null;

      if (!email && !visitorId) {
        res.status(200).json({ success: true, data: null, error: null, meta: {} });
        return;
      }

      const list = await readAllProgress();
      const match =
        (email && list.find((r) => r.email === email)) ||
        (visitorId && list.find((r) => r.visitor_id === visitorId || r.learner_key === visitorId)) ||
        null;

      res.status(200).json({ success: true, data: match, error: null, meta: {} });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: err instanceof Error ? err.message : "Failed to load academy progress",
        meta: {},
      });
    }
  }

  static async saveProgress(req: Request, res: Response): Promise<void> {
    try {
      const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, unknown>;
      const rawEmail = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const email = rawEmail.includes("@") ? rawEmail.slice(0, 160) : null;
      const visitorId =
        typeof body.visitor_id === "string" && body.visitor_id.trim().length > 0
          ? body.visitor_id.trim().slice(0, 120)
          : null;
      const fullName =
        typeof body.full_name === "string" && body.full_name.trim().length > 0
          ? body.full_name.trim().slice(0, 120)
          : null;

      const learnerKey = email || visitorId;
      if (!learnerKey) {
        res.status(400).json({
          success: false,
          data: null,
          error: "Either email or visitor_id is required.",
          meta: {},
        });
        return;
      }

      const completedLessons = normalizeStringArray(body.completed_lessons);
      const unlockedTracks = normalizeStringArray(body.unlocked_tracks);
      if (!unlockedTracks.includes("track-01")) unlockedTracks.unshift("track-01");
      const mcqScores = normalizeScores(body.mcq_scores);
      const totalLessonsRaw = Number(body.total_lessons);
      const totalLessons =
        Number.isFinite(totalLessonsRaw) && totalLessonsRaw > 0 ? Math.round(totalLessonsRaw) : 18;

      const currentLessonId =
        typeof body.current_lesson_id === "string" && body.current_lesson_id.trim()
          ? body.current_lesson_id.trim().slice(0, 64)
          : null;
      const studyDeltaMin = Math.max(0, Math.min(60, Number(body.study_delta_minutes) || 0));

      const list = await readAllProgress();
      const existingIdx = list.findIndex(
        (item) =>
          item.learner_key === learnerKey ||
          (email !== null && item.email === email) ||
          (visitorId !== null && item.visitor_id === visitorId)
      );
      const existing = existingIdx >= 0 ? list[existingIdx] : null;

      const mergedCompleted = Array.from(
        new Set([...(existing?.completed_lessons || []), ...completedLessons])
      );
      const mergedTracks = Array.from(
        new Set([...(existing?.unlocked_tracks || ["track-01"]), ...unlockedTracks])
      );
      const mergedScores = { ...(existing?.mcq_scores || {}), ...mcqScores };
      const mergedPct = Math.min(
        100,
        Math.max(0, Math.round((mergedCompleted.length / totalLessons) * 100))
      );

      const streakInfo = computeUpdatedStreak(
        existing?.current_streak || 0,
        existing?.longest_streak || 0,
        existing?.last_study_date || null,
        existing?.active_dates || []
      );

      const studyMinutes = Math.round((existing?.study_minutes || 0) + studyDeltaMin);
      const passedQuizCount = Object.values(mergedScores).filter(
        (s) => s.total > 0 && s.score >= Math.ceil(s.total * 0.66)
      ).length;
      const xpPoints =
        mergedCompleted.length * 100 +
        passedQuizCount * 40 +
        streakInfo.current_streak * 25 +
        Math.floor(studyMinutes / 5) * 5;

      const incomingEvt =
        body.activity_event && typeof body.activity_event === "object"
          ? (body.activity_event as Record<string, unknown>)
          : null;
      const prevEvents = Array.isArray(existing?.recent_activity) ? existing.recent_activity : [];
      const nextEvents: AcademyActivityEvent[] = incomingEvt?.target
        ? [
            {
              type: (["lesson_view", "lesson_complete", "quiz_graded", "cohort_unlock"].includes(
                String(incomingEvt.type)
              )
                ? String(incomingEvt.type)
                : "lesson_view") as AcademyActivityEvent["type"],
              target: String(incomingEvt.target).slice(0, 80),
              label: incomingEvt.label ? String(incomingEvt.label).slice(0, 120) : undefined,
              at: new Date().toISOString(),
            },
            ...prevEvents,
          ].slice(0, 15)
        : prevEvents.slice(0, 15);

      const record: AcademyProgressRecord = {
        learner_key: email || existing?.learner_key || learnerKey,
        visitor_id: visitorId || existing?.visitor_id || null,
        email: email || existing?.email || null,
        full_name: fullName || existing?.full_name || null,
        active_cohort_id: "COHORT-2026-Q4",
        current_lesson_id: currentLessonId || existing?.current_lesson_id || null,
        completed_lessons: mergedCompleted,
        unlocked_tracks: mergedTracks,
        mcq_scores: mergedScores,
        total_lessons: totalLessons,
        progress_pct: mergedPct,
        current_streak: streakInfo.current_streak,
        longest_streak: streakInfo.longest_streak,
        last_study_date: streakInfo.last_study_date,
        active_dates: streakInfo.active_dates,
        study_minutes: studyMinutes,
        xp_points: xpPoints,
        recent_activity: nextEvents,
        updated_at: new Date().toISOString(),
      };

      const filtered = list.filter((_, idx) => idx !== existingIdx);
      await writeProgressRecord(record, [record, ...filtered]);

      res.status(200).json({ success: true, data: record, error: null, meta: {} });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: err instanceof Error ? err.message : "Failed to save academy progress",
        meta: {},
      });
    }
  }

  static async adminListProgress(req: Request, res: Response): Promise<void> {
    const access = await verifyCrmEndpointAccess(req, { permission: "analytics" });
    if (!access.ok) {
      res.status(access.status).json({
        success: false,
        data: null,
        error: access.error || "Forbidden",
        meta: {},
      });
      return;
    }
    try {
      const list = await readAllProgress();
      const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
      const totalLearners = list.length;
      const avgProgressPct =
        totalLearners > 0
          ? Math.round(list.reduce((sum, item) => sum + (item.progress_pct || 0), 0) / totalLearners)
          : 0;
      const completedTrackCount = list.filter((item) => item.progress_pct >= 100).length;
      const activeLast7d = list.filter((item) => {
        const ts = Date.parse(item.updated_at);
        return Number.isFinite(ts) && ts >= sevenDaysAgo;
      }).length;
      const avgStreak =
        totalLearners > 0
          ? Number(
              (list.reduce((s, r) => s + (Number(r.current_streak) || 1), 0) / totalLearners).toFixed(1)
            )
          : 0;
      const maxStreak = list.reduce((mx, r) => Math.max(mx, Number(r.longest_streak) || 1), 0);
      const totalStudyHours = Number(
        (list.reduce((s, r) => s + (Number(r.study_minutes) || 0), 0) / 60).toFixed(1)
      );
      const proReadyLearners = list.filter(
        (item) => (item.progress_pct || 0) >= 25 || (item.current_streak || 0) >= 3
      ).length;

      res.status(200).json({
        success: true,
        data: {
          learners: list,
          summary: {
            total_learners: totalLearners,
            avg_progress_pct: avgProgressPct,
            completed_track_count: completedTrackCount,
            active_last_7d: activeLast7d,
            avg_streak: avgStreak,
            max_streak: maxStreak,
            total_study_hours: totalStudyHours,
            pro_ready_learners: proReadyLearners,
          },
        },
        error: null,
        meta: {},
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: err instanceof Error ? err.message : "Failed to load academy telemetry",
        meta: {},
      });
    }
  }
}
