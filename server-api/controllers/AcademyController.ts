import { Request, Response } from "express";
import { supabaseAdmin } from "../utils/supabase";
import { logger } from "../config";
import { verifyCrmEndpointAccess } from "../utils/crmAccess";

export interface AcademyProgressRecord {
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

const SETTING_KEY = "ifx_academy_progress_v1";
let memoryProgressStore: AcademyProgressRecord[] = [];

function normalizeStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return Array.from(
    new Set(
      val
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean)
    )
  ).slice(0, 100);
}

function normalizeScores(
  val: unknown
): Record<string, { score: number; total: number }> {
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

async function readAllProgress(): Promise<AcademyProgressRecord[]> {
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

async function writeAllProgress(list: AcademyProgressRecord[]): Promise<void> {
  const capped = list.slice(0, 1000);
  memoryProgressStore = capped;
  if (!supabaseAdmin) return;
  try {
    await supabaseAdmin
      .from("site_settings")
      .upsert({ key: SETTING_KEY, value: capped }, { onConflict: "key" });
  } catch (err: unknown) {
    logger.warn(
      { err: err instanceof Error ? err.message : "unknown" },
      "[AcademyController] writeAllProgress warning"
    );
  }
}

export class AcademyController {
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
        res.status(200).json({
          success: true,
          data: null,
          error: null,
          meta: {},
        });
        return;
      }

      const list = await readAllProgress();
      const match =
        (email && list.find((r) => r.email === email)) ||
        (visitorId && list.find((r) => r.visitor_id === visitorId || r.learner_key === visitorId)) ||
        null;

      res.status(200).json({
        success: true,
        data: match,
        error: null,
        meta: {},
      });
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
      const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<
        string,
        unknown
      >;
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
      if (!unlockedTracks.includes("track-01")) {
        unlockedTracks.unshift("track-01");
      }
      const mcqScores = normalizeScores(body.mcq_scores);
      const totalLessonsRaw = Number(body.total_lessons);
      const totalLessons =
        Number.isFinite(totalLessonsRaw) && totalLessonsRaw > 0
          ? Math.round(totalLessonsRaw)
          : 15;
      const progressPct = Math.min(
        100,
        Math.max(0, Math.round((completedLessons.length / totalLessons) * 100))
      );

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
        Math.max(progressPct, Math.round((mergedCompleted.length / totalLessons) * 100))
      );

      const record: AcademyProgressRecord = {
        learner_key: email || existing?.learner_key || learnerKey,
        visitor_id: visitorId || existing?.visitor_id || null,
        email: email || existing?.email || null,
        full_name: fullName || existing?.full_name || null,
        completed_lessons: mergedCompleted,
        unlocked_tracks: mergedTracks,
        mcq_scores: mergedScores,
        total_lessons: totalLessons,
        progress_pct: mergedPct,
        updated_at: new Date().toISOString(),
      };

      const filtered = list.filter((_, idx) => idx !== existingIdx);
      await writeAllProgress([record, ...filtered]);

      res.status(200).json({
        success: true,
        data: record,
        error: null,
        meta: {},
      });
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
          ? Math.round(
              list.reduce((sum, item) => sum + (item.progress_pct || 0), 0) /
                totalLearners
            )
          : 0;
      const completedTrackCount = list.filter((item) => item.progress_pct >= 100).length;
      const activeLast7d = list.filter((item) => {
        const ts = Date.parse(item.updated_at);
        return Number.isFinite(ts) && ts >= sevenDaysAgo;
      }).length;

      res.status(200).json({
        success: true,
        data: {
          learners: list,
          summary: {
            total_learners: totalLearners,
            avg_progress_pct: avgProgressPct,
            completed_track_count: completedTrackCount,
            active_last_7d: activeLast7d,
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
