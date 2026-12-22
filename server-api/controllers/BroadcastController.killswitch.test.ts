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

describe("BroadcastController.checkBroadcastKillSwitch (D-08-05)", () => {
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

  it("pauses ensureDailyLinkedInCompanyDigest when DB global_kill_switch or frozen is true", async () => {
    maybeSingleMock.mockResolvedValueOnce({
      data: { global_kill_switch: true, frozen: false },
      error: null,
    });
    const res1 = await BroadcastController.ensureDailyLinkedInCompanyDigest();
    expect(res1.triggered).toBe(false);
    expect(res1.sent).toBe(false);
    expect(res1.reason).toBe("broadcast_paused_db_kill_switch");

    maybeSingleMock.mockResolvedValueOnce({
      data: { global_kill_switch: false, frozen: true },
      error: null,
    });
    expect(await BroadcastController.checkBroadcastKillSwitch()).toEqual({
      paused: true,
      reason: "broadcast_paused_db_kill_switch",
    });
  });

  it("allows execution when DB explicitly sets false or row is unseeded", async () => {
    maybeSingleMock.mockResolvedValueOnce({
      data: { global_kill_switch: false, frozen: false },
      error: null,
    });
    expect(await BroadcastController.checkBroadcastKillSwitch()).toEqual({ paused: false });

    maybeSingleMock.mockResolvedValueOnce({ data: null, error: null });
    expect(await BroadcastController.checkBroadcastKillSwitch()).toEqual({ paused: false });
  });
});
