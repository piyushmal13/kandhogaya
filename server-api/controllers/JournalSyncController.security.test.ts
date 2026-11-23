import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/supabase", () => ({
  supabaseAdmin: { auth: { getUser: vi.fn() }, from: vi.fn() },
}));
vi.mock("../config", () => ({
  logger: { error: vi.fn(), warn: vi.fn() },
}));

import { signSyncToken, verifySyncToken } from "./JournalSyncController";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("Journal sync signing secret", () => {
  it("does not issue or accept sync tokens without an explicit server secret", () => {
    vi.stubEnv("JOURNAL_SYNC_SECRET", "");
    vi.stubEnv("ADMIN_SECRET_KEY", "");

    expect(() => signSyncToken("test-user")).toThrow(/JOURNAL_SYNC_SECRET is not configured/i);
    expect(verifySyncToken("ifx_st_dGVzdC11c2Vy_invalidsignature")).toBeNull();
  });

  it("signs and verifies tokens with an explicit server-side secret", () => {
    vi.stubEnv("JOURNAL_SYNC_SECRET", "test-only-journal-signing-secret");

    const token = signSyncToken("test-user-123");
    expect(verifySyncToken(token)).toBe("test-user-123");
  });
});
