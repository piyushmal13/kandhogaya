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
import { CronController } from "./CronController";
import { readSocialMemory, type SocialDispatchMemoryRecord } from "../services/socialMemoryService";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("BroadcastController credential safety", () => {
  it("shows a LinkedIn authorization failure in cron health even when Telegram succeeds", async () => {
    vi.stubEnv("CRON_SECRET", "fixture-cron-secret");
    vi.stubEnv("BROADCAST_AUTO_LIVE", "");
    vi.stubEnv("BROADCAST_KILL_SWITCH", "false");
    vi.stubEnv("IFX_GLOBAL_KILL_SWITCH", "false");
    vi.stubEnv("TURSO_DATABASE_URL", "");
    vi.stubEnv("TURSO_AUTH_TOKEN", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(BroadcastController, "cronAutoBroadcast").mockImplementation(async (_req, res) => {
      res.status(200).json({
        success: true,
        data: {
          mode: "AUTO_LIVE_TELEGRAM_TEAM",
          telegram: { sent: true },
          linkedin_daily: {
            blog: { sent: false, reason: "Company Page API (403): fixture private provider text" },
            post: { sent: false, reason: "before_second_window" },
          },
        },
      });
    });

    const json = vi.fn();
    const status = vi.fn(() => ({ json }));
    await CronController.liveBroadcaster(
      { headers: { authorization: "Bearer fixture-cron-secret" }, query: {} } as any,
      { status } as any,
    );
    expect(fetchMock).not.toHaveBeenCalled();
    expect(status).toHaveBeenCalledWith(200);
    const health = json.mock.calls[0][0].meta.health;
    expect(health).toMatchObject({
      status: "WARN",
      details: {
        linkedin_delivery: {
          blog: { status: "auth_required", provider_status: 403 },
          post: { status: "not_due" },
          attention_required: true,
        },
      },
    });
    expect(JSON.stringify(health)).not.toContain("fixture private provider text");
  });

  it("counts only distinct LinkedIn receipts in the restricted daily report", async () => {
    vi.stubEnv("ADMIN_SECRET_KEY", "fixture-admin-key");
    const sentAt = new Date().toISOString();
    function fixture(id: string, fields: Partial<SocialDispatchMemoryRecord>): SocialDispatchMemoryRecord {
      return {
        id,
        campaign_tag: "fixture",
        dedup_key: id,
        normalized_headline: "fixture",
        headline: "Fixture",
        excerpt: "",
        role: "linkedin_thought_leader",
        asset_scope: "FX",
        hook_style: "catalyst_alert",
        promo_id: null,
        telegram_sent: false,
        telegram_message_id: null,
        whatsapp_sent: false,
        member_count_snapshot: null,
        views: 0,
        clicks: 0,
        quality_score: 0,
        escalated: false,
        sent_at: sentAt,
        last_engagement_at: null,
        ...fields,
      };
    }
    vi.mocked(readSocialMemory).mockResolvedValueOnce([
      fixture("telegram", { telegram_sent: true }),
      fixture("synthetic", { linkedin_sent: true, linkedin_post_id: "li_webhook_123" }),
      fixture("native", { linkedin_sent: true, linkedin_post_id: "urn:li:share:42" }),
      fixture("repeated", { linkedin_sent: true, linkedin_post_id: "urn:li:share:42" }),
      fixture("rejected", { linkedin_error: "Company Page API (401): fixture private provider text" }),
    ]);

    const json = vi.fn();
    const status = vi.fn(() => ({ json }));
    await BroadcastController.getDailyReport(
      { headers: { "x-admin-key": "fixture-admin-key" } } as any,
      { status } as any,
    );
    expect(status).toHaveBeenCalledWith(200);
    expect(json.mock.calls[0][0].data).toMatchObject({
      telegram: { total: 1 },
      linkedin: { total: 1, errors: 1, last_error: "auth_required" },
    });
    expect(JSON.stringify(json.mock.calls[0][0])).not.toContain("fixture private provider text");
  });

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
