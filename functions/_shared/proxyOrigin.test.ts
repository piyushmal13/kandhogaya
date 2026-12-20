import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { proxyToApiOrigin } from "./proxyOrigin";
import { onRequest as onSbRequest } from "../sb/[[path]]";

describe("Cloudflare Pages proxyToApiOrigin (/sb/* and safe caching)", () => {
  const originalFetch = globalThis.fetch;
  const originalCaches = (globalThis as { caches?: unknown }).caches;

  let cacheStore: Map<string, Response>;
  let matchMock: ReturnType<typeof vi.fn>;
  let putMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    cacheStore = new Map<string, Response>();
    matchMock = vi.fn(async (req: Request) => cacheStore.get(req.url)?.clone());
    putMock = vi.fn(async (req: Request, res: Response) => {
      cacheStore.set(req.url, res);
    });
    (globalThis as { caches?: unknown }).caches = {
      default: {
        match: matchMock,
        put: putMock,
      },
    };
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (originalCaches === undefined) {
      delete (globalThis as { caches?: unknown }).caches;
    } else {
      (globalThis as { caches?: unknown }).caches = originalCaches;
    }
    vi.restoreAllMocks();
  });

  it("proxies /sb/auth/v1/* to API_ORIGIN and never caches auth responses", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(JSON.stringify({ id: "user-1" }), {
        status: 200,
        headers: {
          "content-type": "application/json",
          "cache-control": "public, s-maxage=60",
        },
      })
    );
    globalThis.fetch = fetchMock;

    const req = new Request("https://www.ifxtrades.com/sb/auth/v1/user?foo=bar", {
      method: "GET",
    });
    const res = await proxyToApiOrigin(req, { API_ORIGIN: "https://api.ifxtrades.com" });

    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "https://api.ifxtrades.com/sb/auth/v1/user?foo=bar"
    );
    expect(matchMock).not.toHaveBeenCalled();
    expect(putMock).not.toHaveBeenCalled();
  });

  it("overrides misleading public Cache-Control on /sb/rest, /api/auth, and credentialed requests while preserving status, redirect, body, and Set-Cookie", async () => {
    const fetchMock = vi.fn<typeof fetch>(async (url) => {
      if (String(url).includes("/api/auth/google/start")) {
        return new Response(null, {
          status: 302,
          headers: {
            location: "https://accounts.google.com/o/oauth2/v2/auth",
            "set-cookie": "ifx_oauth_nonce=abc; Path=/; HttpOnly",
            "cache-control": "public, max-age=3600",
            "cdn-cache-control": "public, max-age=3600",
            "cloudflare-cdn-cache-control": "public, max-age=3600",
            "surrogate-control": "max-age=3600",
            expires: "Wed, 21 Oct 2037 07:28:00 GMT",
          },
        });
      }
      return new Response(JSON.stringify({ rows: [1] }), {
        status: 200,
        headers: {
          "content-type": "application/json",
          "set-cookie": "sb_session=xyz; Path=/; HttpOnly",
          "cache-control": "public, s-maxage=300",
          "cdn-cache-control": "public, s-maxage=300",
          "cloudflare-cdn-cache-control": "public, s-maxage=300",
          "surrogate-control": "max-age=300",
          expires: "Wed, 21 Oct 2037 07:28:00 GMT",
        },
      });
    });
    globalThis.fetch = fetchMock;

    const redirectRes = await proxyToApiOrigin(
      new Request("https://www.ifxtrades.com/api/auth/google/start", { method: "GET" }),
      {}
    );
    expect(redirectRes.status).toBe(302);
    expect(redirectRes.headers.get("location")).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(redirectRes.headers.get("set-cookie")).toBe("ifx_oauth_nonce=abc; Path=/; HttpOnly");
    expect(redirectRes.headers.get("cache-control")).toBe("private, no-store");
    expect(redirectRes.headers.get("cdn-cache-control")).toBeNull();
    expect(redirectRes.headers.get("cloudflare-cdn-cache-control")).toBeNull();
    expect(redirectRes.headers.get("surrogate-control")).toBeNull();
    expect(redirectRes.headers.get("expires")).toBeNull();

    const restRes = await proxyToApiOrigin(
      new Request("https://www.ifxtrades.com/sb/rest/v1/users", { method: "GET" }),
      {}
    );
    expect(restRes.status).toBe(200);
    expect(restRes.headers.get("set-cookie")).toBe("sb_session=xyz; Path=/; HttpOnly");
    expect(restRes.headers.get("cache-control")).toBe("private, no-store");
    expect(restRes.headers.get("cdn-cache-control")).toBeNull();
    expect(restRes.headers.get("cloudflare-cdn-cache-control")).toBeNull();
    expect(restRes.headers.get("surrogate-control")).toBeNull();
    expect(restRes.headers.get("expires")).toBeNull();
    expect(await restRes.json()).toEqual({ rows: [1] });

    const authedRes = await proxyToApiOrigin(
      new Request("https://www.ifxtrades.com/api/news", {
        method: "GET",
        headers: { authorization: "Bearer jwt-token" },
      }),
      {}
    );
    expect(authedRes.status).toBe(200);
    expect(authedRes.headers.get("cache-control")).toBe("private, no-store");
    expect(authedRes.headers.get("cdn-cache-control")).toBeNull();
    expect(authedRes.headers.get("cloudflare-cdn-cache-control")).toBeNull();
    expect(authedRes.headers.get("surrogate-control")).toBeNull();
    expect(authedRes.headers.get("expires")).toBeNull();
    expect(matchMock).not.toHaveBeenCalled();
    expect(putMock).not.toHaveBeenCalled();
  });

  it("bypasses Cache API and forces private, no-store on signed /sb/storage GETs with query tokens", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response("signed-pdf-bytes", {
        status: 200,
        headers: {
          "content-type": "application/pdf",
          "cache-control": "public, max-age=3600",
          "cdn-cache-control": "public, s-maxage=3600",
          "cloudflare-cdn-cache-control": "public, max-age=3600",
          "surrogate-control": "max-age=3600",
          expires: "Wed, 21 Oct 2037 07:28:00 GMT",
        },
      })
    );
    globalThis.fetch = fetchMock;

    const req = new Request(
      "https://www.ifxtrades.com/sb/storage/v1/object/sign/reports/desk.pdf?token=signed-jwt-123",
      { method: "GET" }
    );
    const res = await onSbRequest({
      request: req,
      env: { API_ORIGIN: "https://api.ifxtrades.com" },
    });

    expect(res.status).toBe(200);
    expect(await res.text()).toBe("signed-pdf-bytes");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("cdn-cache-control")).toBeNull();
    expect(res.headers.get("cloudflare-cdn-cache-control")).toBeNull();
    expect(res.headers.get("surrogate-control")).toBeNull();
    expect(res.headers.get("expires")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "https://api.ifxtrades.com/sb/storage/v1/object/sign/reports/desk.pdf?token=signed-jwt-123"
    );
    expect(matchMock).not.toHaveBeenCalled();
    expect(putMock).not.toHaveBeenCalled();
  });

  it("proxies POST through functions/sb/[[path]].ts preserving method, query, headers, body, and response without caching", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(JSON.stringify({ access_token: "tok-123", token_type: "bearer" }), {
        status: 200,
        headers: {
          "content-type": "application/json",
          "x-upstream-id": "auth-node-1",
          "cache-control": "public, s-maxage=60",
        },
      })
    );
    globalThis.fetch = fetchMock;

    const payload = JSON.stringify({ email: "trader@ifxtrades.com", password: "secret" });
    const req = new Request(
      "https://www.ifxtrades.com/sb/auth/v1/token?grant_type=password",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          apikey: "anon-key-123",
          "x-client-info": "supabase-js-web/2.98.0",
          "cf-connecting-ip": "203.0.113.10",
        },
        body: payload,
      }
    );

    const res = await onSbRequest({
      request: req,
      env: { API_ORIGIN: "https://api.ifxtrades.com" },
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [targetUrl, init] = fetchMock.mock.calls[0] ?? [];
    expect(targetUrl).toBe(
      "https://api.ifxtrades.com/sb/auth/v1/token?grant_type=password"
    );
    expect(init?.method).toBe("POST");

    const outboundHeaders = new Headers(init?.headers);
    expect(outboundHeaders.get("content-type")).toBe("application/json");
    expect(outboundHeaders.get("apikey")).toBe("anon-key-123");
    expect(outboundHeaders.get("x-client-info")).toBe("supabase-js-web/2.98.0");
    expect(outboundHeaders.get("x-forwarded-for")).toBe("203.0.113.10");
    expect(outboundHeaders.get("cf-connecting-ip")).toBeNull();

    const forwardedBody = new TextDecoder().decode(init?.body as ArrayBuffer);
    expect(forwardedBody).toBe(payload);

    expect(res.status).toBe(200);
    expect(res.headers.get("x-upstream-id")).toBe("auth-node-1");
    expect(await res.json()).toEqual({ access_token: "tok-123", token_type: "bearer" });
    expect(matchMock).not.toHaveBeenCalled();
    expect(putMock).not.toHaveBeenCalled();
  });

  it("never caches requests carrying cookie or authorization headers", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: {
          "content-type": "application/json",
          "cache-control": "public, s-maxage=120",
        },
      })
    );
    globalThis.fetch = fetchMock;

    const req = new Request("https://www.ifxtrades.com/api/news", {
      method: "GET",
      headers: { cookie: "ifx_session=secret" },
    });
    await proxyToApiOrigin(req, {});

    expect(matchMock).not.toHaveBeenCalled();
    expect(putMock).not.toHaveBeenCalled();
  });

  it("caches public cacheable GET responses and serves HIT on repeat", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(JSON.stringify({ items: [1, 2] }), {
        status: 200,
        headers: {
          "content-type": "application/json",
          "cache-control": "public, s-maxage=120",
          "cdn-cache-control": "public, s-maxage=120",
          "set-cookie": "should-be-stripped=1",
        },
      })
    );
    globalThis.fetch = fetchMock;

    const url = "https://www.ifxtrades.com/api/news?limit=5";
    const first = await proxyToApiOrigin(new Request(url, { method: "GET" }), {});
    expect(first.status).toBe(200);
    expect(first.headers.get("cache-control")).toBe("public, s-maxage=120");
    expect(first.headers.get("cdn-cache-control")).toBe("public, s-maxage=120");
    expect(putMock).toHaveBeenCalledTimes(1);

    const second = await proxyToApiOrigin(new Request(url, { method: "GET" }), {});
    expect(second.status).toBe(200);
    expect(second.headers.get("x-ifx-edge-cache")).toBe("HIT");
    expect(second.headers.get("cache-control")).toBe("public, s-maxage=120");
    expect(second.headers.get("cdn-cache-control")).toBe("public, s-maxage=120");
    expect(second.headers.get("set-cookie")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns 503 JSON when upstream fetch fails", async () => {
    globalThis.fetch = vi.fn<typeof fetch>(async () => {
      throw new Error("connect ETIMEDOUT");
    });

    const res = await proxyToApiOrigin(
      new Request("https://www.ifxtrades.com/sb/auth/v1/token", { method: "POST", body: "{}" }),
      {}
    );
    expect(res.status).toBe(503);
    const body = (await res.json()) as { success: boolean; meta?: { origin_waking?: boolean } };
    expect(body.success).toBe(false);
    expect(body.meta?.origin_waking).toBe(true);
  });
});
