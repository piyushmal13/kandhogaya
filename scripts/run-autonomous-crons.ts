import { linkedInStatus } from "../server-api/services/linkedinStatus";
import "dotenv/config";
import crypto from "node:crypto";
import type { Request, Response } from "express";
import { CronController } from "../server-api/controllers/CronController";

type CronJobKey = "news" | "calendar" | "seo" | "broadcast" | "escalation" | "sla";

interface JobRunOutcome {
  job: CronJobKey;
  ok: boolean;
  httpStatus: number;
  durationMs: number;
  summary: Record<string, unknown>;
  error: string | null;
}

const DEFAULT_JOBS: CronJobKey[] = [
  "news",
  "calendar",
  "seo",
  "broadcast",
  "escalation",
];

function parseCliArgs(argv: string[]): {
  jobs: CronJobKey[];
  maxSeo: number;
  strict: boolean;
} {
  let jobs = [...DEFAULT_JOBS];
  let maxSeo = 2;
  let strict = false;

  for (const arg of argv) {
    if (arg === "--strict") {
      strict = true;
      continue;
    }
    if (arg.startsWith("--jobs=")) {
      const requested = arg
        .slice("--jobs=".length)
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter((s): s is CronJobKey =>
          ["news", "calendar", "seo", "broadcast", "escalation", "sla"].includes(s)
        );
      if (requested.length > 0) {
        jobs = requested;
      }
      continue;
    }
    if (arg.startsWith("--max-seo=")) {
      const parsed = Number.parseInt(arg.slice("--max-seo=".length), 10);
      if (Number.isFinite(parsed)) {
        maxSeo = Math.min(5, Math.max(1, parsed));
      }
    }
  }

  return { jobs, maxSeo, strict };
}

async function runControllerJob(
  job: CronJobKey,
  cronSecret: string,
  handler: (req: Request, res: Response) => Promise<void>,
  query: Record<string, string> = {}
): Promise<JobRunOutcome> {
  const startedAt = Date.now();
  let httpStatus = 200;
  let payload: Record<string, unknown> = {};

  const req = {
    method: "GET",
    headers: {
      authorization: `Bearer ${cronSecret}`,
      "user-agent": "ifxtrades-github-actions-cron/1.0",
    },
    query,
    body: {},
    ip: "127.0.0.1",
  } as unknown as Request;

  const res = {
    statusCode: 200,
    status(code: number) {
      httpStatus = code;
      this.statusCode = code;
      return this;
    },
    json(data: unknown) {
      if (data && typeof data === "object" && !Array.isArray(data)) {
        payload = data as Record<string, unknown>;
      }
      return this;
    },
    setHeader() {
      return this;
    },
  } as unknown as Response;

  try {
    await handler(req, res);
    const dataRec =
      payload.data && typeof payload.data === "object" && !Array.isArray(payload.data)
        ? (payload.data as Record<string, unknown>)
        : {};
    const daily = dataRec.linkedin_daily as {blog?:unknown;post?:unknown} | undefined;
    const failedDelivery = job === "broadcast" && [daily?.blog,daily?.post].some(slot =>
      Boolean(slot) && /^(http_|draft_too_short|delivery_unconfirmed|personal_profile_blocked|linkedin_company_unconfigured)/.test(linkedInStatus(slot)));
    if (failedDelivery) console.warn("::warning::LinkedIn company delivery failed or unconfirmed. Review the broadcast summary before retrying.");
    const ok = httpStatus < 400 && payload.success !== false && !failedDelivery;
    const error = typeof payload.error === "string" ? payload.error : null;

    return {
      job,
      ok,
      httpStatus,
      durationMs: Date.now() - startedAt,
      summary: {
        mode: dataRec.mode ?? null,
        ...(job === "broadcast" ? {
          linkedin: linkedInStatus(dataRec.linkedin_daily),
          linkedin_blog: linkedInStatus((dataRec.linkedin_daily as any)?.blog),
          linkedin_post: linkedInStatus((dataRec.linkedin_daily as any)?.post),
        } : {}),
        fetched_count: dataRec.fetched_count ?? dataRec.count ?? null,
        validated_count: dataRec.validated_count ?? dataRec.published ?? null,
        tasks_escalated: dataRec.tasks_escalated ?? null,
        intake_tasks_created: dataRec.intake_tasks_created ?? null,
      },
      error,
    };
  } catch (err: unknown) {
    return {
      job,
      ok: false,
      httpStatus: 500,
      durationMs: Date.now() - startedAt,
      summary: {},
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

async function main(): Promise<void> {
  if (!process.env.TURSO_PRIMARY) {
    process.env.TURSO_PRIMARY = "true";
  }

  // Ephemeral secret scoped to this in-process CLI invocation when CRON_SECRET is unset
  const cronSecret = (process.env.CRON_SECRET || "").trim() || crypto.randomUUID();
  process.env.CRON_SECRET = cronSecret;

  const { jobs, maxSeo, strict } = parseCliArgs(process.argv.slice(2));
  const outcomes: JobRunOutcome[] = [];

  for (const job of jobs) {
    let outcome: JobRunOutcome;
    switch (job) {
      case "news":
        outcome = await runControllerJob("news", cronSecret, CronController.syncNewsMedia);
        break;
      case "calendar":
        outcome = await runControllerJob("calendar", cronSecret, CronController.syncCalendar);
        break;
      case "seo":
        outcome = await runControllerJob("seo", cronSecret, CronController.generateSeoNewsBriefs, {
          max: String(maxSeo),
        });
        break;
      case "broadcast":
        outcome = await runControllerJob("broadcast", cronSecret, CronController.liveBroadcaster);
        break;
      case "escalation":
        outcome = await runControllerJob("escalation", cronSecret, CronController.crmEscalation);
        break;
      case "sla":
        outcome = await runControllerJob("sla", cronSecret, CronController.crmSlaDigest);
        break;
    }
    outcomes.push(outcome);
    console.log(`[ifx-cron] ${outcome.job}:`, JSON.stringify(outcome));
  }

  const failed = outcomes.filter((o) => !o.ok);
  const succeeded = outcomes.length - failed.length;

  console.log(
    `[ifx-cron] completed total=${outcomes.length} succeeded=${succeeded} failed=${failed.length}`
  );

  if (failed.some(o => o.job === "broadcast") || (strict && failed.length > 0)) {
    process.exit(1);
  }
  if (outcomes.length > 0 && succeeded === 0) {
    process.exit(1);
  }
  process.exit(0);
}

main().catch((err) => {
  console.error("[ifx-cron] fatal error:", err);
  process.exit(1);
});
