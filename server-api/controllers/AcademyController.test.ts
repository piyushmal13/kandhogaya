import { marketsLessonIds } from "../../src/data/globalMarketsCurriculum";
vi.mock("../utils/crmAccess", () => ({ verifyCrmEndpointAccess: async () => ({ ok: true }) }));
import type { Request, Response } from "express";
import { afterAll, describe, expect, it, vi } from "vitest";
import { createClient } from "@libsql/client";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AcademyController, computeUpdatedStreak } from "./AcademyController";

const mocks = vi.hoisted(() => ({ database: undefined as ReturnType<typeof createClient> | undefined }));
vi.mock("../../src/lib/db/client", () => ({
  ensureOffloadSchema: vi.fn(),
  getOffloadClient: () => mocks.database,
}));

const testDirectory = mkdtempSync(join(tmpdir(), "ifx-academy-test-"));
const database = createClient({ url: `file:${join(testDirectory, "academy.db")}` });
mocks.database = database;
afterAll(() => {
  database.close();
  // Windows can retain a transient SQLite file lock just after close.
  // Preserve the final cleanup error if the lock persists.
  rmSync(testDirectory, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 });
});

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
    getHeader: (key: string) => headers[key],
    getBody: () => body as Record<string, any>,
  };
  return res as unknown as Response & { getStatus: () => number; getHeader: (key: string) => string; getBody: () => Record<string, any> };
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

  it("saves cohort progress from verified identity and ignores an asserted time delta", async () => {
    const resSave = mockRes();
    await AcademyController.saveProgress(
      {
        user: { id: "cohort-a", email: "verified-a@example.test", email_confirmed_at: "2026-11-01" },
        body: {
          email: "other@example.test",
          visitor_id: "different-visitor",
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
    expect(resSave.getHeader("Cache-Control")).toBe("private, no-store");
    expect(saved.email).toBe("verified-a@example.test");
    expect(saved.study_minutes).toBe(0);
    expect(saved.current_lesson_id).toBe("t1-l2");
    expect(saved.recent_activity[0].target).toBe("t1-l1");
  });

  it("requires a verified session and isolates one learner from another", async () => {
    const anonymous = mockRes();
    await AcademyController.getProgress({ query: {} } as Request, anonymous);
    expect(anonymous.getStatus()).toBe(401);
    expect(anonymous.getHeader("Cache-Control")).toBe("private, no-store");
    const other = mockRes();
    await AcademyController.getProgress({ user: { id: "cohort-b" } } as unknown as Request, other);
    expect(other.getBody().data).toBeNull();
  });

  it("commits idempotent free-program completions per identity in local SQLite", async () => {
    const userA = { id: "global-a" };
    const userB = { id: "global-b" };
    for (const completed of [["read-a-quote"], ["read-a-quote"], ["size-a-loss-budget"]]) {
      const save = mockRes();
      await AcademyController.saveGlobalProgress({ user: userA, body: { completed_lessons: completed } } as unknown as Request, save);
      expect(save.getStatus()).toBe(200);
      expect(save.getHeader("Cache-Control")).toBe("private, no-store");
    }
    const row = await database.execute("SELECT payload_json FROM academy_learner_telemetry WHERE learner_key = 'global-academy:global-a'");
    const persisted = JSON.parse(String(row.rows[0].payload_json));
    expect(persisted.recent_activity).toHaveLength(2);
    expect(persisted.total_lessons).toBe(24);
    expect(persisted.study_minutes).toBe(0);
    expect(persisted.active_cohort_id).toBe("GLOBAL-MARKETS");
    const get = mockRes();
    await AcademyController.getGlobalProgress({ user: userA } as unknown as Request, get);
    expect(get.getBody().data).toEqual({ completed_lessons: ["read-a-quote", "size-a-loss-budget"] });
    const different = mockRes();
    await AcademyController.getGlobalProgress({ user: userB } as unknown as Request, different);
    expect(different.getBody().data).toEqual({ completed_lessons: [] });
  });

  it("rejects unknown lessons and returns 503 when progress cannot be persisted", async () => {
    const invalid = mockRes();
    await AcademyController.saveGlobalProgress({
      user: { id: "global-a" }, body: { completed_lessons: ["made-up-lesson"] },
    } as unknown as Request, invalid);
    expect(invalid.getStatus()).toBe(400);
    const failed = mockRes();
    mocks.database = undefined;
    try {
      await AcademyController.saveGlobalProgress({
        user: { id: "global-a" }, body: { completed_lessons: ["read-a-quote"] },
      } as unknown as Request, failed);
      expect(failed.getStatus()).toBe(503);
      expect(failed.getBody().success).toBe(false);
    } finally {
      mocks.database = database;
    }
  });
});

it("issues a persistent account-only award after sync and a perfect final, with CRM readback", async () => {
  const user = { id: "exam-a", email: "a@example.test", email_confirmed_at: "2026-01-01" };
  const answers = [14, 12450, 2, 70, 96, 700, 3, 5];
  async function issue(values: number[], identity = user) {
    const res = mockRes();
    await AcademyController.issueCertificate({ user: identity, body: { answers: values, recipient: "other" } } as unknown as Request, res);
    return res;
  }
  expect((await issue(answers, { ...user, email_confirmed_at: "" })).getStatus()).toBe(403);
  expect((await issue(answers)).getStatus()).toBe(409);
  const save = mockRes();
  await AcademyController.saveGlobalProgress({ user, body: { completed_lessons: [...marketsLessonIds] } } as unknown as Request, save);
  expect(save.getStatus()).toBe(200);
  expect((await issue([])).getStatus()).toBe(400);
  expect((await issue(answers.map(() => 0))).getStatus()).toBe(422);
  const issued = await issue(answers);
  expect(issued.getHeader("Cache-Control")).toBe("private, no-store");
  const award = issued.getBody().data;
  expect(award).toMatchObject({ recipient: user.email, id: expect.stringMatching(/^IFX-GM-/), score: 8 });
  expect((await issue(answers)).getBody().data).toEqual(award);
  for (const id of ["exam-a", "exam-b"]) {
    const get = mockRes();
    await AcademyController.getGlobalProgress({ user: { id } } as unknown as Request, get);
    expect(get.getBody().data.certificate).toEqual(id === user.id ? award : undefined);
  }
  for (const program of ["global", "cohort"]) {
    const view = mockRes();
    await AcademyController.adminListProgress({ query: { program } } as unknown as Request, view);
    expect(view.getBody().data.learners.some((row: any) => row.certificate?.id === award.id)).toBe(program === "global");
  }
});
