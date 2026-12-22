import { randomUUID } from "node:crypto";
import { finalCases, type CompletionAward } from "../../src/data/academyExam";
import { Request, Response } from "express";
import crypto from "node:crypto";
import { supabaseAdmin } from "../utils/supabase";
import { logger } from "../config";
import { verifyCrmEndpointAccess } from "../utils/crmAccess";
import { ensureOffloadSchema, getOffloadClient } from "../../src/lib/db/client";
import { marketsLessonIds, marketsProgramId } from "../../src/data/globalMarketsCurriculum";
import type { AuthenticatedRequest } from "../middleware/auth";
import { ACADEMY_TRACKS, type AcademyLesson, type AcademyTrack } from "../../src/data/academyCurriculum";

export interface ManagedCourseTrack extends AcademyTrack {
  priceUsd?: number;
  published?: boolean;
  sortOrder?: number;
  updatedAt?: string;
}

export interface ManagedCohortWeek {
  week: number;
  title: string;
  track_id: string;
  modules: string[];
  deliverable: string;
}

export interface ManagedCohortConfig {
  cohort_id: string;
  cohort_name: string;
  sprint_badge: string;
  next_live_lab_title?: string;
  next_live_lab_at?: string;
  weeks: ManagedCohortWeek[];
  updated_at?: string;
}

export interface AcademyActivityEvent {
  type: "lesson_view" | "lesson_complete" | "quiz_graded" | "cohort_unlock";
  target: string;
  label?: string;
  at: string;
}

export interface AcademyProgressRecord {
  certificate?: CompletionAward;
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
const COURSES_SETTING_KEY = "ifx_academy_courses_v1";
const COHORT_SETTING_KEY = "ifx_academy_cohort_config_v1";
let memoryProgressStore: AcademyProgressRecord[] = [];
let memoryCoursesStore: ManagedCourseTrack[] = [];
let memoryCohortConfig: ManagedCohortConfig | null = null;

function buildDefaultTracks(): ManagedCourseTrack[] {
  return ACADEMY_TRACKS.map((track, idx) => ({
    ...track,
    priceUsd: track.isFree ? 0 : 99,
    published: true,
    sortOrder: idx + 1,
    updatedAt: new Date(2026, 11, 1).toISOString(),
  }));
}

function getDefaultCohortConfig(): ManagedCohortConfig {
  return {
    cohort_id: "COHORT-2026-Q4",
    cohort_name: "Institutional FX, Crypto Perps & Quant Risk Cohort",
    sprint_badge: "Live Rolling Cohort · Updated Weekly",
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
  };
}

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
    await client.execute(
      `CREATE TABLE IF NOT EXISTS academy_courses (
        id TEXT PRIMARY KEY,
        sort_order INTEGER NOT NULL DEFAULT 0,
        published INTEGER NOT NULL DEFAULT 1,
        payload_json TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        updated_by TEXT
      )`
    );
    return client;
  } catch {
    return null;
  }
}

async function readManagedCourses(includeDrafts = false): Promise<{ tracks: ManagedCourseTrack[]; source: "crm_live" | "baseline_seed" }> {
  let stored: ManagedCourseTrack[] = [];
  let source: "crm_live" | "baseline_seed" = "baseline_seed";

  try {
    const client = await ensureAcademyTursoTable();
    if (client) {
      const rs = await client.execute(
        `SELECT payload_json, sort_order, published, updated_at FROM academy_courses ORDER BY sort_order ASC, id ASC`
      );
      if (rs.rows && rs.rows.length > 0) {
        const parsed = rs.rows
          .map((r: any): ManagedCourseTrack | null => {
            try {
              const obj = JSON.parse(String(r.payload_json)) as ManagedCourseTrack;
              return {
                ...obj,
                published: r.published === undefined ? obj.published !== false : Number(r.published) === 1,
                sortOrder: Number.isFinite(Number(r.sort_order)) ? Number(r.sort_order) : obj.sortOrder ?? 0,
                updatedAt: r.updated_at ? String(r.updated_at) : obj.updatedAt,
              };
            } catch {
              return null;
            }
          })
          .filter((x): x is ManagedCourseTrack => Boolean(x && x.id && x.title));
        if (parsed.length > 0) {
          stored = parsed;
          source = "crm_live";
        }
      }
    }
  } catch {
    // fallback to Supabase / memory
  }

  if (stored.length === 0 && supabaseAdmin) {
    try {
      const { data } = await supabaseAdmin
        .from("site_settings")
        .select("value")
        .eq("key", COURSES_SETTING_KEY)
        .maybeSingle();
      if (Array.isArray(data?.value) && data.value.length > 0) {
        stored = data.value as ManagedCourseTrack[];
        source = "crm_live";
      }
    } catch {
      // non-fatal
    }
  }

  if (stored.length === 0 && memoryCoursesStore.length > 0) {
    stored = memoryCoursesStore;
    source = "crm_live";
  }

  if (stored.length === 0) {
    stored = buildDefaultTracks();
    source = "baseline_seed";
  } else {
    memoryCoursesStore = stored;
  }

  const ordered = [...stored].sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
  return {
    tracks: includeDrafts ? ordered : ordered.filter((t) => t.published !== false),
    source,
  };
}

async function writeManagedCoursesList(list: ManagedCourseTrack[], updatedBy: string | null): Promise<void> {
  const normalized = list
    .map((track, idx) => ({
      ...track,
      sortOrder: Number.isFinite(Number(track.sortOrder)) ? Number(track.sortOrder) : idx + 1,
      published: track.published !== false,
      updatedAt: track.updatedAt || new Date().toISOString(),
    }))
    .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));

  memoryCoursesStore = normalized;

  try {
    const client = await ensureAcademyTursoTable();
    if (client) {
      await client.execute(`DELETE FROM academy_courses`);
      if (normalized.length > 0) {
        await client.batch(
          normalized.map((track) => ({
            sql: `INSERT OR REPLACE INTO academy_courses (id, sort_order, published, payload_json, updated_at, updated_by)
                  VALUES (?, ?, ?, ?, ?, ?)`,
            args: [
              track.id,
              track.sortOrder ?? 0,
              track.published === false ? 0 : 1,
              JSON.stringify(track),
              track.updatedAt || new Date().toISOString(),
              updatedBy || "crm",
            ],
          })),
          "write"
        );
      }
    }
  } catch (err: unknown) {
    logger.warn({ err: err instanceof Error ? err.message : "unknown" }, "[AcademyController] writeManagedCoursesList Turso warning");
  }

  if (supabaseAdmin) {
    try {
      await supabaseAdmin
        .from("site_settings")
        .upsert({ key: COURSES_SETTING_KEY, value: normalized }, { onConflict: "key" });
    } catch {
      // non-fatal
    }
  }
}

async function readCohortConfig(): Promise<ManagedCohortConfig> {
  if (memoryCohortConfig) return memoryCohortConfig;
  try {
    const client = await ensureAcademyTursoTable();
    if (client) {
      await client.execute(
        `CREATE TABLE IF NOT EXISTS admin_settings (key TEXT PRIMARY KEY, value_json TEXT NOT NULL, updated_at TEXT NOT NULL)`
      );
      const rs = await client.execute({
        sql: `SELECT value_json FROM admin_settings WHERE key = ? LIMIT 1`,
        args: [COHORT_SETTING_KEY],
      });
      const raw = rs.rows?.[0]?.value_json ? String(rs.rows[0].value_json) : "";
      if (raw) {
        const parsed = JSON.parse(raw) as ManagedCohortConfig;
        if (parsed && parsed.cohort_id && Array.isArray(parsed.weeks)) {
          memoryCohortConfig = parsed;
          return parsed;
        }
      }
    }
  } catch {
    // fall through
  }
  if (supabaseAdmin) {
    try {
      const { data } = await supabaseAdmin
        .from("site_settings")
        .select("value")
        .eq("key", COHORT_SETTING_KEY)
        .maybeSingle();
      if (data?.value && typeof data.value === "object") {
        const parsed = data.value as ManagedCohortConfig;
        if (parsed.cohort_id && Array.isArray(parsed.weeks)) {
          memoryCohortConfig = parsed;
          return parsed;
        }
      }
    } catch {
      // non-fatal
    }
  }
  return getDefaultCohortConfig();
}

async function readAllProgress(): Promise<AcademyProgressRecord[]> {
  const client = await ensureAcademyTursoTable();
  let offloadRows: AcademyProgressRecord[] = [];
  if (client) {
    try {
      const result = await client.execute(
        "SELECT payload_json FROM academy_learner_telemetry ORDER BY updated_at DESC LIMIT 500"
      );
      offloadRows = result.rows.flatMap(row => {
        try {
          const record = JSON.parse(String(row.payload_json)) as AcademyProgressRecord;
          return record?.learner_key ? [record] : [];
        } catch {
          return [];
        }
      });
    } catch {
      // Read the existing Supabase mirror if offload is unavailable.
    }
  }

  const rowsByKey = new Map(memoryProgressStore.map(row => [row.learner_key, row]));
  if (supabaseAdmin) {
    try {
      const { data } = await supabaseAdmin.from("site_settings").select("value").eq("key", SETTING_KEY).maybeSingle();
      if (Array.isArray(data?.value)) {
        for (const row of data.value as AcademyProgressRecord[]) {
          if (row?.learner_key) rowsByKey.set(row.learner_key, row);
        }
      }
    } catch {
      // A failed mirror read does not hide the authoritative offload rows.
    }
  }
  for (const row of offloadRows) rowsByKey.set(row.learner_key, row);
  memoryProgressStore = [...rowsByKey.values()].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 1000);
  return memoryProgressStore;
}

function getProgressIdentity(req: AuthenticatedRequest) {
  const { id, email, email_confirmed_at } = req.user ?? {};
  if (typeof id !== "string" || !id || id.length > 128) return null;
  return {
    id,
    email: typeof email === "string" && email_confirmed_at ? email.trim().toLowerCase() : null,
  };
}

function isOwnedCohortRow(row: AcademyProgressRecord, id: string, email: string | null) {
  return row.active_cohort_id !== marketsProgramId && (
    row.learner_key === `academy-user:${id}` ||
    (email !== null && row.learner_key === email && row.email === email)
  );
}

function progressError(res: Response, status: number, error: string) {
  res.status(status).json({ success: false, data: null, error, meta: {} });
}

async function writeProgressRecord(record: AcademyProgressRecord, allList: AcademyProgressRecord[]): Promise<boolean> {
  const capped = allList.filter(item => item.active_cohort_id !== marketsProgramId).slice(0, 1000);
  let persisted = false;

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
      persisted = true;
    }
  } catch {
    // non-fatal Turso write
  }

  if (supabaseAdmin) try {
    const { error } = await supabaseAdmin
      .from("site_settings")
      .upsert({ key: SETTING_KEY, value: capped }, { onConflict: "key" });
    persisted = persisted || !error;
  } catch (err: unknown) {
    logger.warn(
      { err: err instanceof Error ? err.message : "unknown" },
      "[AcademyController] writeProgressRecord warning"
    );
  }
  if (persisted) memoryProgressStore = capped;
  return persisted;
}

export class AcademyController {
  /**
   * GET /api/academy/cohort
   * Dynamically refreshed Cohort curriculum roadmap, seat activity & next Sunday Live Lab.
   */
  static async getCohortStatus(_req: Request, res: Response): Promise<void> {
    try {
      const [rows, courseCatalog, cohortCfg] = await Promise.all([
        readAllProgress(),
        readManagedCourses(false),
        readCohortConfig(),
      ]);
      const list = rows.filter(row => row.active_cohort_id !== marketsProgramId);
      let nextLiveTitle = cohortCfg.next_live_lab_title || "Sunday Institutional Macro & Order Flow Lab";
      let nextLiveAt = cohortCfg.next_live_lab_at || getNextSunday20GmtIso();

      if (supabaseAdmin && !cohortCfg.next_live_lab_title) {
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

      const totalLessonsCount = courseCatalog.tracks.reduce(
        (sum, tr) => sum + (Array.isArray(tr.lessons) ? tr.lessons.length : 0),
        0
      );

      res.setHeader("Cache-Control", "public, max-age=30, s-maxage=60, stale-while-revalidate=300");
      res.status(200).json({
        success: true,
        data: {
          cohort_id: cohortCfg.cohort_id,
          cohort_name: cohortCfg.cohort_name,
          sprint_badge: cohortCfg.sprint_badge,
          next_live_lab: {
            title: nextLiveTitle,
            scheduled_at: nextLiveAt,
          },
          stats: {
            enrolled_learners: list.length,
            avg_streak_days: avgStreak,
            tracks_count: courseCatalog.tracks.length,
            lessons_count: totalLessonsCount,
          },
          weeks: cohortCfg.weeks,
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

  /**
   * GET /api/academy/courses
   * Public live CRM course catalog returning published tracks, lessons, and cohort curriculum.
   */
  static async getCoursesCatalog(_req: Request, res: Response): Promise<void> {
    try {
      const [{ tracks, source }, cohort] = await Promise.all([
        readManagedCourses(false),
        readCohortConfig(),
      ]);
      res.setHeader("Cache-Control", "public, max-age=30, s-maxage=60, stale-while-revalidate=300");
      res.status(200).json({
        success: true,
        data: {
          tracks,
          cohort,
          source,
          tracks_count: tracks.length,
          lessons_count: tracks.reduce((s, t) => s + (t.lessons?.length || 0), 0),
        },
        error: null,
        meta: {},
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: err instanceof Error ? err.message : "Failed loading courses catalog",
        meta: {},
      });
    }
  }

  static async adminListCourses(req: Request, res: Response): Promise<void> {
    const access = await verifyCrmEndpointAccess(req, { permission: ["courses", "blogs", "analytics"] });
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
      const [{ tracks, source }, cohort] = await Promise.all([
        readManagedCourses(true),
        readCohortConfig(),
      ]);
      res.status(200).json({
        success: true,
        data: { tracks, cohort, source },
        error: null,
        meta: {},
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: err instanceof Error ? err.message : "Failed loading admin courses",
        meta: {},
      });
    }
  }

  static async adminSaveCourse(req: Request, res: Response): Promise<void> {
    const access = await verifyCrmEndpointAccess(req, { permission: ["courses", "blogs"] });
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
      const body = (req.body || {}) as Record<string, unknown>;
      const title = String(body.title || "").trim();
      if (!title) {
        res.status(400).json({ success: false, data: null, error: "Course title is required.", meta: {} });
        return;
      }
      const paramId = typeof req.params?.id === "string" ? req.params.id.trim() : "";
      const rawId = paramId || String(body.id || "").trim() || `track-${crypto.randomBytes(3).toString("hex")}`;
      const { tracks: existingList } = await readManagedCourses(true);
      const existing = existingList.find((t) => t.id === rawId);

      const rawLessons = Array.isArray(body.lessons) ? (body.lessons as AcademyLesson[]) : existing?.lessons || [];
      const cleanLessons: AcademyLesson[] = rawLessons.map((lesson, idx) => ({
        id: String(lesson.id || `${rawId}-l${idx + 1}`).trim(),
        courseCode: String(lesson.courseCode || `FIN-${100 + idx + 1}`).trim(),
        facultyChair: String(lesson.facultyChair || "Quantitative Systems Desk").trim(),
        title: String(lesson.title || `Lesson ${idx + 1}`).trim(),
        duration: String(lesson.duration || "45 min").trim(),
        summary: String(lesson.summary || "").trim(),
        visualBannerUrl: lesson.visualBannerUrl ? String(lesson.visualBannerUrl).trim() : undefined,
        keyTakeaways: Array.isArray(lesson.keyTakeaways)
          ? lesson.keyTakeaways.map((k) => String(k).trim()).filter(Boolean)
          : [],
        caseStudy: lesson.caseStudy,
        content: String(lesson.content || "").trim(),
        qaPrompt: String(lesson.qaPrompt || "Key desk verification point").trim(),
        qaAnswer: String(lesson.qaAnswer || "Verify risk bounds and stop-loss placement before entry.").trim(),
        references: Array.isArray(lesson.references) ? lesson.references : [],
        mcqs: Array.isArray(lesson.mcqs) ? lesson.mcqs : [],
      }));

      const savedTrack: ManagedCourseTrack = {
        id: rawId,
        number: String(body.number || existing?.number || String(existingList.length + 1).padStart(2, "0")).trim(),
        title,
        subtitle: String(body.subtitle ?? existing?.subtitle ?? "").trim(),
        visualBannerUrl: body.visualBannerUrl ? String(body.visualBannerUrl).trim() : existing?.visualBannerUrl,
        badgeText: body.badgeText ? String(body.badgeText).trim() : existing?.badgeText,
        isFree: body.isFree !== undefined ? Boolean(body.isFree) : existing?.isFree ?? false,
        priceUsd: body.priceUsd !== undefined ? Math.max(0, Number(body.priceUsd) || 0) : existing?.priceUsd ?? 99,
        level: String(body.level || existing?.level || "Intermediate").trim(),
        duration: String(body.duration || existing?.duration || "3 hours").trim(),
        published: body.published !== undefined ? Boolean(body.published) : existing?.published !== false,
        sortOrder: body.sortOrder !== undefined ? Number(body.sortOrder) || 1 : existing?.sortOrder ?? existingList.length + 1,
        lessons: cleanLessons,
        updatedAt: new Date().toISOString(),
      };

      const nextList = existing
        ? existingList.map((t) => (t.id === rawId ? savedTrack : t))
        : [...existingList, savedTrack];

      await writeManagedCoursesList(nextList, access.principal?.email || "owner");
      res.status(existing ? 200 : 201).json({ success: true, data: savedTrack, error: null, meta: {} });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: err instanceof Error ? err.message : "Failed saving course track",
        meta: {},
      });
    }
  }

  static async adminDeleteCourse(req: Request, res: Response): Promise<void> {
    const access = await verifyCrmEndpointAccess(req, { permission: ["courses", "blogs"] });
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
      const targetId = String(req.params?.id || "").trim();
      if (!targetId) {
        res.status(400).json({ success: false, data: null, error: "Course id is required.", meta: {} });
        return;
      }
      const { tracks: existingList } = await readManagedCourses(true);
      const nextList = existingList.filter((t) => t.id !== targetId);
      await writeManagedCoursesList(nextList, access.principal?.email || "owner");
      res.status(200).json({ success: true, data: { id: targetId, deleted: true }, error: null, meta: {} });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: err instanceof Error ? err.message : "Failed deleting course",
        meta: {},
      });
    }
  }

  static async adminSaveCohortConfig(req: Request, res: Response): Promise<void> {
    const access = await verifyCrmEndpointAccess(req, { permission: ["courses", "blogs"] });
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
      const current = await readCohortConfig();
      const body = (req.body || {}) as Record<string, unknown>;
      const nextCfg: ManagedCohortConfig = {
        cohort_id: String(body.cohort_id || current.cohort_id).trim(),
        cohort_name: String(body.cohort_name || current.cohort_name).trim(),
        sprint_badge: String(body.sprint_badge || current.sprint_badge).trim(),
        next_live_lab_title: body.next_live_lab_title ? String(body.next_live_lab_title).trim() : current.next_live_lab_title,
        next_live_lab_at: body.next_live_lab_at ? String(body.next_live_lab_at).trim() : current.next_live_lab_at,
        weeks: Array.isArray(body.weeks) ? (body.weeks as ManagedCohortWeek[]) : current.weeks,
        updated_at: new Date().toISOString(),
      };
      memoryCohortConfig = nextCfg;
      try {
        const client = await ensureAcademyTursoTable();
        if (client) {
          await client.execute(
            `CREATE TABLE IF NOT EXISTS admin_settings (key TEXT PRIMARY KEY, value_json TEXT NOT NULL, updated_at TEXT NOT NULL)`
          );
          await client.execute({
            sql: `INSERT OR REPLACE INTO admin_settings (key, value_json, updated_at) VALUES (?, ?, ?)`,
            args: [COHORT_SETTING_KEY, JSON.stringify(nextCfg), nextCfg.updated_at || new Date().toISOString()],
          });
        }
      } catch {
        // non-fatal
      }
      if (supabaseAdmin) {
        await supabaseAdmin
          .from("site_settings")
          .upsert({ key: COHORT_SETTING_KEY, value: nextCfg }, { onConflict: "key" })
          .then(() => undefined, () => undefined);
      }
      res.status(200).json({ success: true, data: nextCfg, error: null, meta: {} });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        data: null,
        error: err instanceof Error ? err.message : "Failed saving cohort config",
        meta: {},
      });
    }
  }

  static async getProgress(req: AuthenticatedRequest, res: Response): Promise<void> {
    res.setHeader("Cache-Control", "private, no-store");
    const identity = getProgressIdentity(req);
    if (!identity) return progressError(res, 401, "Sign in to load academy progress.");
    try {
      const list = await readAllProgress();
      const match = list.find(row => isOwnedCohortRow(row, identity.id, identity.email)) ?? null;
      res.status(200).json({ success: true, data: match, error: null, meta: {} });
    } catch {
      progressError(res, 503, "Academy progress is unavailable.");
    }
  }

  static async saveProgress(req: AuthenticatedRequest, res: Response): Promise<void> {
    res.setHeader("Cache-Control", "private, no-store");
    const identity = getProgressIdentity(req);
    if (!identity) return progressError(res, 401, "Sign in to save academy progress.");
    try {
      const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, unknown>;
      const { id, email } = identity;
      const learnerKey = `academy-user:${id}`;
      const fullName = typeof req.user?.user_metadata?.full_name === "string"
        ? req.user.user_metadata.full_name.trim().slice(0, 120) : null;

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

      const list = await readAllProgress();
      const existingIdx = list.findIndex(item => isOwnedCohortRow(item, id, email));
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

      const studyMinutes = existing?.study_minutes ?? 0;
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
        learner_key: existing?.learner_key || learnerKey,
        visitor_id: existing?.visitor_id || null,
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
      if (!await writeProgressRecord(record, [record, ...filtered])) {
        return progressError(res, 503, "Academy progress storage is unavailable.");
      }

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

  static async getGlobalProgress(req: AuthenticatedRequest, res: Response): Promise<void> {
    res.setHeader("Cache-Control", "private, no-store");
    const identity = getProgressIdentity(req);
    if (!identity) return progressError(res, 401, "Sign in to load course progress.");
    try {
      const client = await ensureAcademyTursoTable();
      if (!client) return progressError(res, 503, "Course progress storage is unavailable.");
      const result = await client.execute({
        sql: "SELECT payload_json FROM academy_learner_telemetry WHERE learner_key = ?",
        args: [`global-academy:${identity.id}`],
      });
      const row = result.rows[0] ? JSON.parse(String(result.rows[0].payload_json)) as AcademyProgressRecord : null;
      res.status(200).json({ success: true, data: { completed_lessons: row?.completed_lessons ?? [], certificate: row?.certificate }, error: null, meta: {} });
    } catch {
      progressError(res, 503, "Course progress storage is unavailable.");
    }
  }

  static async issueCertificate(req: AuthenticatedRequest, res: Response): Promise<void> {
    res.setHeader("Cache-Control", "private, no-store");
    const identity = getProgressIdentity(req);
    if (!identity?.email) return progressError(res, 403, "Confirm your account email first.");
    const answers = req.body?.answers;
    const expected = [14, 12450, 2, 70, 96, 700, 3, 5];
    if (!Array.isArray(answers) || answers.length !== finalCases.length || answers.length !== expected.length ||
        !answers.every(Number.isFinite)) return progressError(res, 400, "Complete every case.");
    const score = expected.filter((value, index) => answers[index] === value).length;
    try {
      const client = await ensureAcademyTursoTable();
      if (!client) return progressError(res, 503, "Certificate storage unavailable.");
      const key = `global-academy:${identity.id}`;
      const tx = await client.transaction("write");
      try {
        const result = await tx.execute({
          sql: "SELECT payload_json FROM academy_learner_telemetry WHERE learner_key = ?", args: [key],
        });
        const row: AcademyProgressRecord | null = result.rows.length ? JSON.parse(String(result.rows[0].payload_json)) : null;
        if (!row || row.active_cohort_id !== marketsProgramId || row.learner_key !== key ||
            ![...marketsLessonIds].every(id => row.completed_lessons.includes(id))) {
          await tx.rollback();
          return progressError(res, 409, "Sync all lessons before taking the final.");
        }
        if (!row.certificate && score < expected.length) {
          await tx.rollback();
          return progressError(res, 422, `Score ${score}/${expected.length}. Review your calculations and retry.`);
        }
        if (!row.certificate) {
          const issuedAt = new Date().toISOString();
          row.certificate = { id: "IFX-GM-" + randomUUID(), issuedAt, recipient: identity.email, score, total: expected.length };
          row.updated_at = issuedAt;
          const write = await tx.execute({
            sql: "UPDATE academy_learner_telemetry SET payload_json = ?, updated_at = ? WHERE learner_key = ?",
            args: [JSON.stringify(row), issuedAt, key],
          });
          if (write.rowsAffected !== 1) throw new Error("Missing certificate receipt");
        }
        await tx.commit();
        res.status(200).json({ success: true, data: row.certificate, error: null, meta: {} });
      } finally {
        tx.close();
      }
    } catch {
      progressError(res, 503, "Certificate storage unavailable. Please retry.");
    }
  }

  static async saveGlobalProgress(req: AuthenticatedRequest, res: Response): Promise<void> {
    res.setHeader("Cache-Control", "private, no-store");
    const identity = getProgressIdentity(req);
    if (!identity) return progressError(res, 401, "Sign in to save course progress.");
    const ids = req.body?.completed_lessons;
    if (!Array.isArray(ids) || ids.length === 0 || ids.length > marketsLessonIds.size ||
        ids.some(item => typeof item !== "string" || !marketsLessonIds.has(item))) {
      return progressError(res, 400, "Select valid completed lessons.");
    }

    try {
      const client = await ensureAcademyTursoTable();
      if (!client) return progressError(res, 503, "Course progress storage is unavailable.");
      const key = `global-academy:${identity.id}`;
      const transaction = await client.transaction("write");
      let record: AcademyProgressRecord;
      try {
        const result = await transaction.execute({
          sql: "SELECT payload_json FROM academy_learner_telemetry WHERE learner_key = ?",
          args: [key],
        });
        const previous = result.rows[0] ? JSON.parse(String(result.rows[0].payload_json)) as AcademyProgressRecord : null;
        const completed = [...new Set<string>([...(previous?.completed_lessons ?? []), ...ids])];
        const newCompletions = completed.filter(lesson => !previous?.completed_lessons.includes(lesson));
        if (previous && newCompletions.length === 0) {
          record = previous;
        } else {
          const now = new Date().toISOString();
          const streak = computeUpdatedStreak(previous?.current_streak ?? 0, previous?.longest_streak ?? 0,
            previous?.last_study_date ?? null, previous?.active_dates ?? []);
          record = {
            learner_key: key, visitor_id: null, email: identity.email, full_name: null,
            active_cohort_id: marketsProgramId, current_lesson_id: newCompletions.at(-1) ?? null,
            completed_lessons: completed, unlocked_tracks: [], mcq_scores: {},
            total_lessons: marketsLessonIds.size,
            progress_pct: Math.round(completed.length * 100 / marketsLessonIds.size),
            ...streak, study_minutes: 0, xp_points: 0,
            recent_activity: [
              ...newCompletions.slice().reverse().map(target => ({ type: "lesson_complete" as const, target, at: now })),
              ...(previous?.recent_activity ?? []),
            ].slice(0, 15),
            updated_at: now,
          };
          const write = await transaction.execute({
            sql: `INSERT INTO academy_learner_telemetry (learner_key, email, payload_json, progress_pct, current_streak, updated_at)
                  VALUES (?, ?, ?, ?, ?, ?)
                  ON CONFLICT(learner_key) DO UPDATE SET email = excluded.email, payload_json = excluded.payload_json,
                    progress_pct = excluded.progress_pct, current_streak = excluded.current_streak, updated_at = excluded.updated_at`,
            args: [key, record.email, JSON.stringify(record), record.progress_pct, record.current_streak, now],
          });
          if (write.rowsAffected !== 1) throw new Error("Missing academy progress write receipt");
        }
        await transaction.commit();
      } finally {
        transaction.close();
      }
      res.status(200).json({ success: true, data: { completed_lessons: record.completed_lessons }, error: null, meta: {} });
    } catch {
      progressError(res, 503, "Course progress storage is unavailable.");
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
      const list = (await readAllProgress()).filter(row =>
        req.query.program === "global" ? row.active_cohort_id === marketsProgramId : row.active_cohort_id !== marketsProgramId
      );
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

      res.setHeader("Cache-Control", "private, no-store");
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
