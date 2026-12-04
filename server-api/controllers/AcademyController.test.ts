import type { Request, Response } from "express";
import { describe, expect, it } from "vitest";
import { AcademyController, computeUpdatedStreak } from "./AcademyController";

function mockRes() {
  let statusCode = 200;
  let body: unknown = null;
  const headers: Record<string, string> = {};
  const res = {
    status(c: number) {
      statusCode = c;
      return this;
    },
    json(p: unknown) {
      body = p;
      return this;
    },
    setHeader(k: string, v: string) {
      headers[k] = v;
      return this;
    },
    getStatus: () => statusCode,
    getBody: () => body as Record<string, any>,
  };
  return res as unknown as Response & { getStatus: () => number; getBody: () => Record<string, any> };
}

describe("AcademyController — Cohort schedule, daily streaks & learner telemetry", () => {
  it("computes daily study streaks cleanly across same-day, consecutive-day & reset transitions", () => {
    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    const threeDaysAgo = new Date(Date.now() - 3 * 86_400_000).toISOString().slice(0, 10);

    const sameDay = computeUpdatedStreak(4, 7, today, [yesterday, today]);
    expect(sameDay.current_streak).toBe(4);
    expect(sameDay.longest_streak).toBe(7);

    const consecutive = computeUpdatedStreak(4, 4, yesterday, [yesterday]);
    expect(consecutive.current_streak).toBe(5);
    expect(consecutive.longest_streak).toBe(5);
    expect(consecutive.active_dates).toContain(today);

    const missedGap = computeUpdatedStreak(6, 6, threeDaysAgo, [threeDaysAgo]);
    expect(missedGap.current_streak).toBe(1);
    expect(missedGap.longest_streak).toBe(6);
  });

  it("serves dynamic cohort roadmap metadata from /api/academy/cohort", async () => {
    const res = mockRes();
    await AcademyController.getCohortStatus({} as Request, res);
    expect(res.getStatus()).toBe(200);
    const payload = res.getBody();
    expect(payload.success).toBe(true);
    expect(payload.data.cohort_id).toBe("COHORT-2026-Q4");
    expect(payload.data.weeks).toHaveLength(6);
    expect(payload.data.stats.lessons_count).toBe(18);
  });

  it("persists study minutes, XP, streak & recent activity on /api/academy/progress", async () => {
    const uniqueVisitor = `acad_test_${Date.now()}`;
    const resSave = mockRes();
    await AcademyController.saveProgress(
      {
        body: {
          visitor_id: uniqueVisitor,
          completed_lessons: ["t1-l1"],
          current_lesson_id: "t1-l2",
          study_delta_minutes: 5,
          activity_event: { type: "lesson_complete", target: "t1-l1", label: "FIN-101" },
          total_lessons: 18,
        },
      } as unknown as Request,
      resSave
    );
    expect(resSave.getStatus()).toBe(200);
    const saved = resSave.getBody().data;
    expect(saved.current_streak).toBeGreaterThanOrEqual(1);
    expect(saved.xp_points).toBeGreaterThanOrEqual(125);
    expect(saved.current_lesson_id).toBe("t1-l2");
    expect(saved.recent_activity[0].target).toBe("t1-l1");
  });
});
