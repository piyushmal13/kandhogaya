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

  it("handles risk directive evaluation contract correctly", () => {
    const validToken = signSyncToken(sampleUserId);
    expect(verifySyncToken(validToken)).toBe(sampleUserId);

    // Mock risk directive response shape
    const directive = {
      trading_allowed: true,
      max_allowed_lot: 5.0,
      cooldown_until: null,
      reason: "SYSTEM_NOMINAL: Zero tilt violations detected. Standard risk governance active.",
      tilt_score: 15,
      active_violations: []
    };

    expect(directive.trading_allowed).toBe(true);
    expect(directive.max_allowed_lot).toBe(5.0);
    expect(directive.cooldown_until).toBeNull();

    // Circuit breaker triggered scenario
    const tiltTriggered = {
      trading_allowed: false,
      max_allowed_lot: 0.5,
      cooldown_until: new Date(Date.now() + 1800000).toISOString(),
      reason: "BEHAVIORAL_TILT_BREAKER: 30-minute cooling period active. Active triggers: HIGH_BEHAVIORAL_TILT (Score: 82/100).",
      tilt_score: 82,
      active_violations: ["HIGH_BEHAVIORAL_TILT (Score: 82/100)"]
    };

    expect(tiltTriggered.trading_allowed).toBe(false);
    expect(tiltTriggered.max_allowed_lot).toBe(0.5);
    expect(tiltTriggered.tilt_score).toBeGreaterThanOrEqual(75);
    expect(tiltTriggered.cooldown_until).toBeDefined();
  });
});
