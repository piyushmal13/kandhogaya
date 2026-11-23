import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../src/lib/supabase", () => ({
  supabase: { from: vi.fn() },
}));

import { BroadcastController } from "./BroadcastController";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("BroadcastController credential safety", () => {
  it("does not use a built-in Telegram credential when server configuration is absent", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const json = vi.fn();
    const status = vi.fn(() => ({ json }));
    const response = { status } as any;

    await BroadcastController.getStatus({ query: {} } as any, response);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          telegram: expect.objectContaining({
            configured: false,
            connected: false,
            status: "MISSING_BOT_TOKEN",
          }),
        }),
      }),
    );
  });
});
