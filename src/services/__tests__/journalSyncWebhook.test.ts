import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signSyncToken, verifySyncToken } from "../../../server-api/controllers/JournalSyncController";

describe("JournalSync Webhook Security & Token Handling", () => {
  const sampleUserId = "usr_institutional_778899aabb";

  beforeEach(() => {
    vi.stubEnv("JOURNAL_SYNC_SECRET", "test_only_journal_sync_secret");
    vi.stubEnv("ADMIN_SECRET_KEY", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("signs and verifies valid HMAC sync tokens", () => {
    const token = signSyncToken(sampleUserId);
    expect(token).toMatch(/^ifx_st_[A-Za-z0-9_-]+_[a-f0-9]{32}$/);
    expect(verifySyncToken(token)).toBe(sampleUserId);
  });

  it("rejects malformed and forged tokens", () => {
    expect(verifySyncToken("random_string_here")).toBeNull();

    const token = signSyncToken(sampleUserId);
    const tampered = token.slice(0, -4) + "ffff";
    expect(verifySyncToken(tampered)).toBeNull();
    expect(verifySyncToken("")).toBeNull();
    expect(verifySyncToken("ifx_st_onlyonepart")).toBeNull();
  });

  it("guarantees separate tokens for distinct user IDs", () => {
    const token1 = signSyncToken("user_alpha");
    const token2 = signSyncToken("user_beta");

    expect(token1).not.toBe(token2);
    expect(verifySyncToken(token1)).toBe("user_alpha");
    expect(verifySyncToken(token2)).toBe("user_beta");
  });

  it("refuses to sign or verify tokens when no server secret is configured", () => {
    vi.stubEnv("JOURNAL_SYNC_SECRET", "");
    vi.stubEnv("ADMIN_SECRET_KEY", "");

    expect(() => signSyncToken(sampleUserId)).toThrow("JOURNAL_SYNC_SECRET is not configured");
    expect(verifySyncToken("ifx_st_invalid_signature")).toBeNull();
  });
});
