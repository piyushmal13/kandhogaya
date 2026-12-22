import { describe, expect, it } from "vitest";
import { describeLinkedInDelivery, summarizeLinkedInDelivery } from "./linkedinDeliveryDiagnostics";

describe("LinkedIn delivery telemetry", () => {
  const now = new Date("2026-12-22T00:47:47.000Z");
  const blogKey = "linkedin_daily_blog:2026-12-22";
  const postKey = "linkedin_daily_post:2026-12-22";

  it("does not infer LinkedIn delivery from a successful Telegram team result", () => {
    expect(summarizeLinkedInDelivery({
      mode: "AUTO_LIVE_TELEGRAM_TEAM",
      telegram: { sent: true },
    }, now)).toEqual({
      observed_at: now.toISOString(),
      blog: { status: "not_observed" },
      post: { status: "not_observed" },
      team: null,
      attention_required: true,
    });
  });

  it("retains the unsuccessful slot even when another LinkedIn slot is confirmed", () => {
    const result = summarizeLinkedInDelivery({
      linkedin_daily: {
        sent: true,
        blog: { sent: true, post_id: "urn:li:share:12345", dedup_key: blogKey },
        post: { sent: false, reason: "Company Page REST (429): redacted test body", dedup_key: postKey },
      },
    }, now);
    expect(result.blog).toEqual({ status: "confirmed", post_id: "urn:li:share:12345", slot_key: blogKey });
    expect(result.post).toEqual({ status: "retryable", provider_status: 429, slot_key: postKey });
    expect(result.attention_required).toBe(true);
    expect(JSON.stringify(result)).not.toContain("redacted test body");
  });

  it.each([
    ["broadcast_paused", "paused"],
    ["auto_publish_disabled", "paused"],
    ["linkedin_company_unconfigured", "configuration_missing"],
    ["personal_profile_blocked", "auth_required"],
    ["before_second_window", "not_due"],
    ["already_published_today", "duplicate"],
    ["draft_too_short", "no_content"],
  ])("matches %s to %s", (reason, status) => {
    expect(describeLinkedInDelivery({ sent: false, reason })).toEqual({ status });
  });

  it.each([
    [400, "rejected"],
    [401, "auth_required"],
    [403, "auth_required"],
    [429, "retryable"],
    [503, "unknown_delivery"],
  ])("preserves provider status %s with no provider message", (provider_status, status) => {
    expect(describeLinkedInDelivery({
      sent: false,
      reason: `Company Page API (${provider_status}): private provider details`,
    }, "private test string")).toEqual({ status, provider_status });
  });

  it("requires a provider ID even if a webhook returned a successful status", () => {
    expect(describeLinkedInDelivery({ sent: true, post_id: "li_webhook_123" }))
      .toEqual({ status: "unknown_delivery" });
    expect(describeLinkedInDelivery({ sent: true, post_id: "li_org_123" }))
      .toEqual({ status: "unknown_delivery" });
    expect(describeLinkedInDelivery({ sent: false, reason: "AbortError: request timed out" }))
      .toEqual({ status: "unknown_delivery" });
  });

  it("preserves the team outcome when the later digest was skipped", () => {
    const result = summarizeLinkedInDelivery({
      linkedin_daily: { sent: true, reason: "dispatched_by_team_cycle" },
      dedup_key: blogKey,
      linkedin: { sent: true, post_id: "urn:li:ugcPost:12345" },
    }, now);
    expect(result.team).toEqual({ status: "confirmed", slot_key: blogKey, post_id: "urn:li:ugcPost:12345" });
    expect(result.blog).toBeNull();
    expect(result.post).toBeNull();
    expect(result.attention_required).toBe(false);
  });

  it("does not warn for a deliberate pause", () => {
    expect(summarizeLinkedInDelivery({ mode: "BLOCKED_BY_KILL_SWITCH" }, now))
      .toMatchObject({ blog: { status: "paused" }, post: { status: "paused" }, attention_required: false });
  });
});
