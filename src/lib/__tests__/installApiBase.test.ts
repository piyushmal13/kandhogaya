import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("installApiBase", () => {
  const originalFetch = window.fetch;

  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    delete (window as unknown as Record<string, unknown>).__ifxApiFetchInstalled;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    window.fetch = originalFetch;
    delete (window as unknown as Record<string, unknown>).__ifxApiFetchInstalled;
  });

  it("resolves /api and /go URLs to VITE_API_BASE_URL while leaving external URLs untouched", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.ifxtrades.com/");
    const mod = await import("../installApiBase");

    expect(mod.getApiBaseUrl()).toBe("https://api.ifxtrades.com");
    expect(mod.resolveApiUrl("/api/health")).toBe("https://api.ifxtrades.com/api/health");
    expect(mod.resolveApiUrl("/api?foo=1")).toBe("https://api.ifxtrades.com/api?foo=1");
    expect(mod.resolveApiUrl("/go/partner-1")).toBe("https://api.ifxtrades.com/go/partner-1");
    expect(mod.resolveApiUrl("https://cdn.example.com/chart.webp")).toBe(
      "https://cdn.example.com/chart.webp"
    );
  });

  it("rewrites relative /api fetches, retries idempotent GET once on 503 cold start, and never retries POST", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.ifxtrades.com");

    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response("starting", { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }))
      .mockResolvedValueOnce(new Response("busy", { status: 503 }));

    window.fetch = mockFetch as unknown as typeof window.fetch;

    const mod = await import("../installApiBase");
    expect(typeof mod.installApiBaseFetch).toBe("function");

    const getPromise = window.fetch("/api/public/site-config");
    await vi.advanceTimersByTimeAsync(2100);
    const getResp = await getPromise;

    expect(getResp.status).toBe(200);
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(mockFetch).toHaveBeenNthCalledWith(
      1,
      "https://api.ifxtrades.com/api/public/site-config",
      undefined
    );

    const postResp = await window.fetch("/api/leads", { method: "POST" });
    expect(postResp.status).toBe(503);
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });
});
