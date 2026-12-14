import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../src/lib/supabase", () => ({
  supabase: { from: vi.fn() },
}));

vi.mock("../services/socialMemoryService", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../services/socialMemoryService")>();
  return {
    ...actual,
    readSocialMemory: vi.fn(async () => []),
    appendSocialDispatchRecord: vi.fn(async () => undefined),
  };
});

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

  it("returns deterministic non-500 fallback for WhatsApp Community digest when WHATSAPP_* env vars are absent", async () => {
    vi.stubEnv("TURSO_DATABASE_URL", "");
    vi.stubEnv("TURSO_AUTH_TOKEN", "");
    vi.stubEnv("WHATSAPP_BRIDGE_WEBHOOK_URL", "");
    vi.stubEnv("WHATSAPP_CLOUD_TOKEN", "");
    vi.stubEnv("WHATSAPP_ACCESS_TOKEN", "");
    vi.stubEnv("WHATSAPP_PHONE_NUMBER_ID", "");
    vi.stubEnv("WHATSAPP_GROUP_ID", "");
    vi.stubEnv("WHATSAPP_COMMUNITY_RECIPIENT", "");
    vi.stubEnv("WHATSAPP_DEFAULT_RECIPIENT", "");
    vi.stubEnv("N8N_WEBHOOK_URL", "");
    vi.stubEnv("BROADCAST_AUTO_LIVE", "true");
    vi.stubEnv("BROADCAST_KILL_SWITCH", "false");
    vi.stubEnv("IFX_GLOBAL_KILL_SWITCH", "false");

    const fetchMock = vi.fn(async (_input: RequestInfo | URL) => new Response(JSON.stringify({}), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const outcome = await BroadcastController.ensureCuratedWhatsAppCommunityDigest();
    expect(outcome.triggered).toBe(false);
    expect(outcome.market_open).toEqual(
      expect.objectContaining({ sent: false, reason: "whatsapp_unconfigured", mode: "1_click_ready" }),
    );
    expect(outcome.weekend_webinar).toEqual(
      expect.objectContaining({ sent: false, reason: "whatsapp_unconfigured", mode: "1_click_ready" }),
    );
    expect(
      fetchMock.mock.calls.some(([u]) => {
        const url = String(u);
        return url.includes("graph.facebook.com") || (url.includes("whatsapp") && !url.includes("supabase.co"));
      }),
    ).toBe(false);
  });

  it("dispatches curated daily market-open brief and weekend live webinar reminder via WhatsApp Cloud API with zero promo clutter", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-13T08:30:00.000Z")); // Sunday 08:30 UTC

    vi.stubEnv("TURSO_DATABASE_URL", "");
    vi.stubEnv("TURSO_AUTH_TOKEN", "");
    vi.stubEnv("GROQ_API_KEY", "");
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("WHATSAPP_BRIDGE_WEBHOOK_URL", "");
    vi.stubEnv("WHATSAPP_CLOUD_TOKEN", "wa_test_token");
    vi.stubEnv("WHATSAPP_PHONE_NUMBER_ID", "1234567890");
    vi.stubEnv("WHATSAPP_COMMUNITY_RECIPIENT", "120363000000000000@g.us");
    vi.stubEnv("BROADCAST_AUTO_LIVE", "true");
    vi.stubEnv("BROADCAST_KILL_SWITCH", "false");
    vi.stubEnv("IFX_GLOBAL_KILL_SWITCH", "false");

    const sentPayloads: Array<{ url: string; body: any }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("graph.facebook.com")) {
          sentPayloads.push({
            url,
            body: init?.body ? JSON.parse(String(init.body)) : {},
          });
          return new Response(JSON.stringify({ messages: [{ id: "wamid.test.1" }] }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response(JSON.stringify({}), { status: 200 });
      }),
    );

    try {
      const outcome = await BroadcastController.ensureCuratedWhatsAppCommunityDigest();
      expect(outcome.triggered).toBe(true);
      expect(outcome.market_open.sent).toBe(true);
      expect(outcome.market_open.mode).toBe("cloud_api");
      expect(outcome.weekend_webinar.sent).toBe(true);
      expect(outcome.weekend_webinar.mode).toBe("cloud_api");

      expect(sentPayloads.length).toBe(2);
      const marketOpenBody = String(sentPayloads[0]?.body?.text?.body || "");
      const webinarBody = String(sentPayloads[1]?.body?.text?.body || "");

      expect(marketOpenBody).toContain("Market Open Desk Brief");
      expect(marketOpenBody).toContain("https://www.ifxtrades.com/intelligence?utm_source=whatsapp");
      expect(marketOpenBody.replace(/https?:\/\/\S+/g, "")).not.toMatch(/IFXTrades|Tradebook Pro|join our services/i);

      expect(webinarBody).toContain("Weekend Live Session");
      expect(webinarBody).toContain("https://www.ifxtrades.com/webinars");
      expect(webinarBody).toContain("utm_source=whatsapp");
      expect(webinarBody.replace(/https?:\/\/\S+/g, "")).not.toMatch(/IFXTrades|join our services/i);
    } finally {
      vi.useRealTimers();
    }
  });
});
