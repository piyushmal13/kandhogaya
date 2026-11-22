import { describe, expect, it } from "vitest";
import { createFailClosedProfile } from "./AuthContext";

describe("AuthContext fail-closed profile", () => {
  it("never grants Pro or privileged role when profile discovery fails", () => {
    const profile = createFailClosedProfile("user-123", "trader@example.test");
    expect(profile).toEqual({
      id: "user-123",
      email: "trader@example.test",
      role: "user",
      isPro: false
    });
  });

  it("does not infer privileges when the email is unavailable", () => {
    const profile = createFailClosedProfile("user-456");
    expect(profile.role).toBe("user");
    expect(profile.isPro).toBe(false);
  });
});
