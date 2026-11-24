import { afterEach, describe, expect, it, vi } from "vitest";

const storage = vi.hoisted(() => ({
  get: vi.fn(),
  set: vi.fn(),
  del: vi.fn()
}));

vi.mock("idb-keyval", () => storage);

import { getCachedItem, removeCachedItem, setCachedItem } from "./profileCache";

afterEach(() => {
  vi.clearAllMocks();
});

describe("profileCache", () => {
  it("returns cached values without transforming them", async () => {
    const profile = { id: "user-1", role: "user" };
    storage.get.mockResolvedValue(profile);

    await expect(getCachedItem<typeof profile>("profile_cache")).resolves.toEqual(profile);
    expect(storage.get).toHaveBeenCalledWith("profile_cache");
  });

  it("returns null when a cache entry is missing", async () => {
    storage.get.mockResolvedValue(undefined);

    await expect(getCachedItem("missing")).resolves.toBeNull();
  });

  it("stores and removes cache entries", async () => {
    storage.set.mockResolvedValue(undefined);
    storage.del.mockResolvedValue(undefined);

    await setCachedItem("profile_cache", { id: "user-1" });
    await removeCachedItem("profile_cache");

    expect(storage.set).toHaveBeenCalledWith("profile_cache", { id: "user-1" });
    expect(storage.del).toHaveBeenCalledWith("profile_cache");
  });

  it("degrades safely when IndexedDB operations fail", async () => {
    storage.get.mockRejectedValue(new Error("read failed"));
    storage.set.mockRejectedValue(new Error("write failed"));
    storage.del.mockRejectedValue(new Error("delete failed"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    await expect(getCachedItem("profile_cache")).resolves.toBeNull();
    await expect(setCachedItem("profile_cache", {})).resolves.toBeUndefined();
    await expect(removeCachedItem("profile_cache")).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(3);
    warn.mockRestore();
  });
});
