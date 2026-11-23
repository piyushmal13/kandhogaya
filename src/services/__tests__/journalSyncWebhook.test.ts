import { describe, expect, it } from "vitest";
import { signSyncToken, verifySyncToken } from "../../../server-api/controllers/JournalSyncController";

describe("JournalSync Webhook Security & Token Handling", () => {
  const sampleUserId = "usr_institutional_778899aabb";

  it("signs and verifies valid HMAC sync tokens", () => {
    const token = signSyncToken(sampleUserId);
    expect(token).toMatch(/^ifx_st_[A-Za-z0-9_-]+_[a-f0-9]{32}$/);

    const verified = verifySyncToken(token);
    expect(verified).toBe(sampleUserId);
  });

  it("rejects malformed and forged tokens", () => {
    // Missing prefix
    expect(verifySyncToken("random_string_here")).toBeNull();

    // Tampered payload
    const token = signSyncToken(sampleUserId);
    const tampered = token.slice(0, -4) + "ffff";
    expect(verifySyncToken(tampered)).toBeNull();

    // Empty or non-string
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
});
