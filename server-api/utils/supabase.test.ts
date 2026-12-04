import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  isSupabaseCircuitOpen,
  resetSupabaseCircuitForTests,
  safeQuery,
  supabaseTimedFetch,
} from "./supabase";
import { maintenanceGuard, resetMaintenanceCacheForTests } from "../middleware/maintenance";

describe("supabaseTimedFetch & maintenanceGuard resilience", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    resetSupabaseCircuitForTests();
    resetMaintenanceCacheForTests();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("fast-fails placeholder Supabase URLs without opening network sockets", async () => {
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    const res = await supabaseTimedFetch("https://placeholder.supabase.co/rest/v1/leads");
    expect(res.status).toBe(503);
    const body = (await res.json()) as { code: string };
    expect(body.code).toBe("SB_CIRCUIT_OPEN");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("opens circuit breaker on upstream failure and fast-fails subsequent calls", async () => {
    const fetchSpy = vi.fn().mockRejectedValue(new DOMException("timeout", "TimeoutError"));
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    const first = await supabaseTimedFetch("https://demo.supabase.co/rest/v1/feature_flags");
    expect(first.status).toBe(503);
    expect(isSupabaseCircuitOpen()).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Second call must short-circuit in <5ms without calling fetch again
    const t0 = Date.now();
    const second = await supabaseTimedFetch("https://demo.supabase.co/rest/v1/site_settings");
    expect(second.status).toBe(503);
    expect(Date.now() - t0).toBeLessThan(50);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("safeQuery stops retrying immediately when circuit breaker is open", async () => {
    const queryFn = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "Circuit active", code: "SB_CIRCUIT_OPEN" },
    });

    await expect(safeQuery(queryFn, "test.circuit", 3)).rejects.toMatchObject({
      code: "SB_CIRCUIT_OPEN",
    });
    expect(queryFn).toHaveBeenCalledTimes(1);
  });

  it("maintenanceGuard bypasses /api/health immediately and fails open on open circuit", async () => {
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    const nextHealth = vi.fn();
    await maintenanceGuard(
      { path: "/health", originalUrl: "/api/health", headers: {} },
      { status: vi.fn().mockReturnThis(), json: vi.fn() } as any,
      nextHealth
    );
    expect(nextHealth).toHaveBeenCalledTimes(1);
    expect(fetchSpy).not.toHaveBeenCalled();

    // Even if circuit opens, normal route fails open quickly
    const failFetch = vi.fn().mockRejectedValue(new Error("connect ECONNREFUSED"));
    globalThis.fetch = failFetch as unknown as typeof fetch;
    await supabaseTimedFetch("https://demo.supabase.co/rest/v1/feature_flags");

    const nextRoute = vi.fn();
    await maintenanceGuard(
      { path: "/academy/cohort", originalUrl: "/api/academy/cohort", headers: {} },
      { status: vi.fn().mockReturnThis(), json: vi.fn() } as any,
      nextRoute
    );
    expect(nextRoute).toHaveBeenCalledTimes(1);
  });
});
