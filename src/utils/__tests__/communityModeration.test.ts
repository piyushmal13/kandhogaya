import { describe, expect, it } from "vitest";
import { evaluateCommunityMessage, normalizeCommunityMessage } from "../communityModeration";

const now = new Date("2026-11-23T12:00:00.000Z");
const recent = (message_text: string, minutesAgo = 1, user_id = "user-1") => ({
  user_id,
  message_text,
  created_at: new Date(now.getTime() - minutesAgo * 60_000).toISOString()
});

describe("community anti-spam moderation", () => {
  it("normalizes case, punctuation, and repeated whitespace for duplicate matching", () => {
    expect(normalizeCommunityMessage("  London   open — XAUUSD! ")).toBe("london open xauusd");
  });

  it("blocks an external phishing URL", () => {
    const decision = evaluateCommunityMessage({ messageText: "Review this account https://phishing-example.com/login", now });
    expect(decision).toMatchObject({ allowed: false, code: "external_link" });
  });

  it("blocks Telegram and WhatsApp invite links", () => {
    expect(evaluateCommunityMessage({ messageText: "Join the desk https://t.me/ifxsignals", now }).code).toBe("invite_spam");
    expect(evaluateCommunityMessage({ messageText: "Join group at chat.whatsapp.com/abcdef", now }).code).toBe("invite_spam");
  });

  it("blocks pump-and-dump and guaranteed-return language", () => {
    expect(evaluateCommunityMessage({ messageText: "Join our pump and dump group today", now }).code).toBe("pump_and_dump");
    expect(evaluateCommunityMessage({ messageText: "Guaranteed profits with a risk-free trade", now }).code).toBe("pump_and_dump");
    expect(evaluateCommunityMessage({ messageText: "Double your crypto with our group", now }).code).toBe("pump_and_dump");
  });

  it("rejects banned users and users with an active mute", () => {
    expect(evaluateCommunityMessage({ messageText: "A valid market observation", isBanned: true, now }).code).toBe("banned");
    expect(evaluateCommunityMessage({ messageText: "A valid market observation", mutedUntil: "2026-11-23T12:10:00.000Z", now }).code).toBe("muted");
  });

  it("rejects a repeated message from the same user but not another user", () => {
    const sameUser = evaluateCommunityMessage({ messageText: "London session liquidity is building", userId: "user-1", recentMessages: [recent("London session liquidity is building")], now });
    const otherUser = evaluateCommunityMessage({ messageText: "London session liquidity is building", userId: "user-2", recentMessages: [recent("London session liquidity is building")], now });
    expect(sameUser.code).toBe("duplicate_message");
    expect(otherUser.allowed).toBe(true);
  });

  it("applies the deterministic 15-second rapid-fire cooldown", () => {
    const decision = evaluateCommunityMessage({ messageText: "A fresh market observation", userId: "user-1", recentMessages: [recent("A previous market observation", 0.1)], now });
    expect(decision).toMatchObject({ allowed: false, code: "cooldown" });
    expect(decision.retryAfterMs).toBeGreaterThan(0);
  });

  it("allows ordinary market discussion and validates message length", () => {
    expect(evaluateCommunityMessage({ messageText: "Gold is holding the London open range; waiting for confirmation.", now }).allowed).toBe(true);
    expect(evaluateCommunityMessage({ messageText: "   ", now }).code).toBe("empty_message");
    expect(evaluateCommunityMessage({ messageText: "x".repeat(1001), now }).code).toBe("message_too_long");
  });
});
