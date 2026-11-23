import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { supabaseMock } = vi.hoisted(() => ({
  supabaseMock: { from: vi.fn() }
}));

vi.mock("../../src/lib/supabase", () => ({ supabase: supabaseMock }));

import { PublicConfigController } from "./PublicConfigController";

describe("PublicConfigController provider directory fallback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("VITE_SUPABASE_URL", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns an empty provider list when the database is not configured", async () => {
    const response = { json: vi.fn(), status: vi.fn().mockReturnThis() };

    await PublicConfigController.getPublicConfig({} as any, response as any);

    expect(response.json).toHaveBeenCalledWith(expect.objectContaining({
      success: true,
      sponsor: null,
      partners: [],
      campaigns: [],
      meta: expect.objectContaining({ source: "fallback" })
    }));
    expect(supabaseMock.from).not.toHaveBeenCalled();
  });
});
