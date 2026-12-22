import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

const maybeSingleMock = vi.fn();

vi.mock("../utils/supabase", () => ({
  supabaseAdmin: {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: (...args: unknown[]) => maybeSingleMock(...args),
        }),
      }),
    }),
  },
}));

import { BroadcastController } from "./BroadcastController";
import {
  acquireDispatchClaim,
  classifyDispatchOutcome,
  clearLocalDispatchClaimsForTesting,
  transitionDispatchClaim,
  type ClaimDbLike,
} from "../services/socialDispatchClaimService";

function createFakeClaimDb(): ClaimDbLike {
  const rows = new Map<string, any>();
  return {
    from(table: string) {
      if (table !== "site_settings") throw new Error("unexpected table");
      return {
        async insert(payload: { key: string; value: any }) {
          if (rows.has(payload.key)) {
            return { error: { code: "23505", message: "duplicate key value violates unique constraint" } };
          }
          rows.set(payload.key, structuredClone(payload.value));
          return { error: null };
        },
        select(_cols: string) {
          return {
            eq(_col: string, key: string) {
              return {
                async maybeSingle() {
                  const val = rows.get(key);
                  return { data: val ? { value: structuredClone(val) } : null, error: null };
                },
              };
            },
          };
        },
        update(patch: { value: any }) {
          const filters: Record<string, string> = {};
          const chain = {
            eq(col: string, val: string) {
              filters[col] = val;
              return chain;
            },
            async select(_cols: string) {
              const key = filters["key"];
              const cur = rows.get(key);
              const expectedOwner = filters["value->>owner_run_id"];
              if (!cur || (expectedOwner && cur.owner_run_id !== expectedOwner)) {
                return { data: [], error: null };
              }
              rows.set(key, structuredClone(patch.value));
              return { data: [{ key }], error: null };
            },
            then(resolve: any) {
              const key = filters["key"];
              const cur = rows.get(key);
              const expectedOwner = filters["value->>owner_run_id"];
              if (cur && (!expectedOwner || cur.owner_run_id === expectedOwner)) {
                rows.set(key, structuredClone(patch.value));
              }
              resolve({ error: null });
            },
          };
          return chain;
        },
      };
    },
  };
}

describe("BroadcastController.checkBroadcastKillSwitch & durable claims (D-08-05)", () => {
  const prevEnv = {
    BROADCAST_AUTO_LIVE: process.env.BROADCAST_AUTO_LIVE,
    BROADCAST_KILL_SWITCH: process.env.BROADCAST_KILL_SWITCH,
    IFX_GLOBAL_KILL_SWITCH: process.env.IFX_GLOBAL_KILL_SWITCH,
  };

  beforeEach(() => {
    delete process.env.BROADCAST_AUTO_LIVE;
    delete process.env.BROADCAST_KILL_SWITCH;
    delete process.env.IFX_GLOBAL_KILL_SWITCH;
    maybeSingleMock.mockReset();
    maybeSingleMock.mockResolvedValue({ data: null, error: null });
    clearLocalDispatchClaimsForTesting();
  });

  afterEach(() => {
    if (prevEnv.BROADCAST_AUTO_LIVE !== undefined) process.env.BROADCAST_AUTO_LIVE = prevEnv.BROADCAST_AUTO_LIVE;
    else delete process.env.BROADCAST_AUTO_LIVE;
    if (prevEnv.BROADCAST_KILL_SWITCH !== undefined) process.env.BROADCAST_KILL_SWITCH = prevEnv.BROADCAST_KILL_SWITCH;
    else delete process.env.BROADCAST_KILL_SWITCH;
    if (prevEnv.IFX_GLOBAL_KILL_SWITCH !== undefined) process.env.IFX_GLOBAL_KILL_SWITCH = prevEnv.IFX_GLOBAL_KILL_SWITCH;
    else delete process.env.IFX_GLOBAL_KILL_SWITCH;
  });

  it("pauses immediately on env kill-switches without touching DB", async () => {
    process.env.BROADCAST_KILL_SWITCH = "true";
    expect(await BroadcastController.checkBroadcastKillSwitch()).toEqual({
      paused: true,
      reason: "broadcast_paused_env",
    });
    expect(maybeSingleMock).not.toHaveBeenCalled();

    delete process.env.BROADCAST_KILL_SWITCH;
    process.env.IFX_GLOBAL_KILL_SWITCH = "true";
    expect((await BroadcastController.checkBroadcastKillSwitch()).paused).toBe(true);

    delete process.env.IFX_GLOBAL_KILL_SWITCH;
    process.env.BROADCAST_AUTO_LIVE = "false";
    expect((await BroadcastController.checkBroadcastKillSwitch()).paused).toBe(true);
  });

  it("fails closed in production mode on DB timeout, missing row, permission error, and malformed state", async () => {
    // 1. Timeout
    maybeSingleMock.mockImplementationOnce(() => new Promise(() => {}));
    expect(
      await BroadcastController.checkBroadcastKillSwitch({ simulateProduction: true, timeoutMs: 20 })
    ).toEqual({ paused: true, reason: "broadcast_paused_db_timeout" });

    // 2. Missing control row
    maybeSingleMock.mockResolvedValueOnce({ data: null, error: null });
    expect(
      await BroadcastController.checkBroadcastKillSwitch({ simulateProduction: true })
    ).toEqual({ paused: true, reason: "broadcast_paused_missing_control_row" });

    // 3. Permission / DB error
    maybeSingleMock.mockResolvedValueOnce({
      data: null,
      error: { message: "permission denied for table ifx_distribution_control_state" },
    });
    expect(
      await BroadcastController.checkBroadcastKillSwitch({ simulateProduction: true })
    ).toEqual({ paused: true, reason: "broadcast_paused_db_error" });

    // 4. Malformed control state
    maybeSingleMock.mockResolvedValueOnce({
      data: { global_kill_switch: "false", frozen: 0 },
      error: null,
    });
    expect(
      await BroadcastController.checkBroadcastKillSwitch({ simulateProduction: true })
    ).toEqual({ paused: true, reason: "broadcast_paused_malformed_control_state" });

    // 5. Verified safe production row allows execution
    maybeSingleMock.mockResolvedValueOnce({
      data: { global_kill_switch: false, frozen: false },
      error: null,
    });
    expect(
      await BroadcastController.checkBroadcastKillSwitch({ simulateProduction: true })
    ).toEqual({ paused: false });
  });

  it("separates local/test mode from production fail-closed lock while respecting explicit DB true", async () => {
    maybeSingleMock.mockResolvedValueOnce({ data: null, error: null });
    expect(await BroadcastController.checkBroadcastKillSwitch()).toEqual({ paused: false });

    maybeSingleMock.mockResolvedValueOnce({
      data: { global_kill_switch: true, frozen: false },
      error: null,
    });
    const res = await BroadcastController.ensureDailyLinkedInCompanyDigest();
    expect(res.triggered).toBe(false);
    expect(res.sent).toBe(false);
    expect(res.reason).toBe("broadcast_paused_db_kill_switch");

    maybeSingleMock.mockResolvedValueOnce({
      data: { global_kill_switch: true, frozen: false },
      error: null,
    });
    const teamRes = await BroadcastController.executeTelegramTeamCycle({
      role: "linkedin_thought_leader",
      force: true,
    });
    expect(teamRes.dispatched).toBe(false);
    expect(teamRes.telegram).toMatchObject({ skipped: "broadcast_paused_db_kill_switch" });
  });

  it("enforces atomic dispatch ownership across concurrent workers, worker restarts, and ambiguous timeouts", async () => {
    const db = createFakeClaimDb();
    const key = "linkedin_daily_blog:2026-12-23";

    // Concurrent invocation race: only 1 worker can win claim
    const [w1, w2] = await Promise.all([
      acquireDispatchClaim(key, { db, nowMs: 1_000_000 }),
      acquireDispatchClaim(key, { db, nowMs: 1_000_000 }),
    ]);
    expect([w1.acquired, w2.acquired].filter(Boolean)).toHaveLength(1);
    const winner = w1.acquired ? w1 : w2;
    if (!winner.acquired) throw new Error("expected winner");

    // Provider timeout / network failure after attempted -> promotes to unknown and blocks blind retry
    await transitionDispatchClaim(key, winner.ownerRunId, { state: "attempted" }, { db, nowMs: 1_000_100 });
    expect(classifyDispatchOutcome({ sent: false, error: "LinkedIn request timeout (504)" })).toBe("unknown");
    await transitionDispatchClaim(
      key,
      winner.ownerRunId,
      { state: "unknown", error: "504 Gateway Timeout" },
      { db, nowMs: 1_000_200 }
    );

    const retryAttempt = await acquireDispatchClaim(key, { db, nowMs: 2_000_000 });
    expect(retryAttempt.acquired).toBe(false);
    if (!retryAttempt.acquired && "reason" in retryAttempt) {
      expect(retryAttempt.state).toBe("unknown");
      expect(retryAttempt.reason).toBe("ambiguous_prior_attempt_requires_reconciliation");
    }

    // Worker restart simulation on a second slot: expired lease while in `attempted` promotes to `unknown`
    const key2 = "linkedin_daily_post:2026-12-23";
    const c2 = await acquireDispatchClaim(key2, { db, nowMs: 1_000_000, leaseMs: 60_000 });
    expect(c2.acquired).toBe(true);
    if (c2.acquired && "ownerRunId" in c2) {
      await transitionDispatchClaim(key2, c2.ownerRunId, { state: "attempted" }, { db, nowMs: 1_000_010 });
    }
    // Simulate process restart clearing in-memory lock
    clearLocalDispatchClaimsForTesting();
    const afterRestart = await acquireDispatchClaim(key2, { db, nowMs: 1_120_000, leaseMs: 60_000 });
    expect(afterRestart.acquired).toBe(false);
    if (!afterRestart.acquired && "state" in afterRestart) {
      expect(afterRestart.state).toBe("unknown");
    }

    // Duplicate check after confirmed delivery
    const key3 = "linkedin_daily_confirmed:2026-12-23";
    const c3 = await acquireDispatchClaim(key3, { db, nowMs: 1_000_000 });
    expect(c3.acquired).toBe(true);
    if (c3.acquired && "ownerRunId" in c3) {
      await transitionDispatchClaim(key3, c3.ownerRunId, { state: "confirmed", post_id: "urn:li:share:999" }, { db });
    }
    const dup = await acquireDispatchClaim(key3, { db, nowMs: 1_005_000 });
    expect(dup.acquired).toBe(false);
    if (!dup.acquired && "reason" in dup) {
      expect(dup.state).toBe("confirmed");
      expect(dup.reason).toBe("already_confirmed");
    }
  });
});
