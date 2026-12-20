import type { Request, Response } from "express";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/supabase", () => ({
  supabaseAdmin: {
    auth: {
      admin: {
        generateLink: vi.fn(),
        createUser: vi.fn(),
      },
    },
  },
  supabaseTimedFetch: vi.fn(),
}));

import { GoogleOAuthController } from "./GoogleOAuthController";

function mockRes() {
  const res = {
    statusCode: 200,
    redirectUrl: "" as string,
    cookies: [] as Array<{ name: string; value: string; options: unknown }>,
    clearedCookies: [] as string[],
    body: null as unknown,
    cookie: vi.fn((name: string, value: string, options: unknown) => {
      res.cookies.push({ name, value, options });
      return res;
    }),
    clearCookie: vi.fn((name: string) => {
      res.clearedCookies.push(name);
      return res;
    }),
    redirect: vi.fn((status: number, url: string) => {
      res.statusCode = status;
      res.redirectUrl = url;
      return res;
    }),
    json: vi.fn((payload: unknown) => {
      res.body = payload;
      return res;
    }),
  };
  return res as unknown as Response & typeof res;
}

function mockReq(overrides: Partial<Request> = {}): Request {
  return {
    query: {},
    headers: {},
    protocol: "https",
    get: vi.fn((name: string) => {
      if (name.toLowerCase() === "host") return "api.ifxtrades.com";
      return undefined;
    }),
    ...overrides,
  } as unknown as Request;
}

describe("GoogleOAuthController P0 security hardening", () => {
  const savedEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    process.env.NODE_ENV = "production";
    process.env.GOOGLE_CLIENT_ID = "google-client-id";
    process.env.GOOGLE_CLIENT_SECRET = "google-client-secret";
    process.env.GOOGLE_OAUTH_STATE_SECRET = "persistent-test-state-secret-32-chars";
    delete process.env.JWT_SECRET;
    delete process.env.SUPABASE_JWT_SECRET;
    delete process.env.ADMIN_SECRET_KEY;
  });

  afterEach(() => {
    process.env = { ...savedEnv };
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("fails closed in production when no persistent state secret is configured", () => {
    delete process.env.GOOGLE_OAUTH_STATE_SECRET;

    const cfgRes = mockRes();
    GoogleOAuthController.getConfig(mockReq(), cfgRes);
    expect((cfgRes.body as { data: { enabled: boolean } }).data.enabled).toBe(false);

    const startRes = mockRes();
    GoogleOAuthController.start(
      mockReq({ query: { origin: "https://www.ifxtrades.com", next: "/journal" } }),
      startRes
    );
    expect(startRes.statusCode).toBe(302);
    expect(startRes.redirectUrl).toBe(
      "https://www.ifxtrades.com/login?error=google_oauth_unconfigured"
    );
  });

  it("rejects arbitrary third-party *.pages.dev origins and enforces exact allowed origins", () => {
    const startRes = mockRes();
    GoogleOAuthController.start(
      mockReq({ query: { origin: "https://evil-app.pages.dev", next: "/journal" } }),
      startRes
    );
    expect(startRes.statusCode).toBe(302);
    const redirect = new URL(startRes.redirectUrl);
    const state = redirect.searchParams.get("state") || "";
    const payload = JSON.parse(
      Buffer.from(state.split(".")[0], "base64url").toString("utf8")
    ) as { origin: string };
    expect(payload.origin).toBe("https://www.ifxtrades.com");
  });

  it("rejects callback when ifx_oauth_nonce cookie is missing (prevents login CSRF)", async () => {
    const startRes = mockRes();
    GoogleOAuthController.start(
      mockReq({ query: { origin: "https://www.ifxtrades.com", next: "/journal" } }),
      startRes
    );
    const state = new URL(startRes.redirectUrl).searchParams.get("state") || "";

    const cbRes = mockRes();
    await GoogleOAuthController.callback(
      mockReq({
        query: { state, code: "auth-code-1" },
        headers: {}, // Missing cookie header
      }),
      cbRes
    );
    expect(cbRes.statusCode).toBe(302);
    expect(cbRes.redirectUrl).toBe("https://www.ifxtrades.com/login?error=oauth_nonce_mismatch");
  });

  it("rejects Google userinfo when email_verified is omitted (undefined) or false", async () => {
    const startRes = mockRes();
    GoogleOAuthController.start(
      mockReq({ query: { origin: "https://www.ifxtrades.com", next: "/journal" } }),
      startRes
    );
    const state = new URL(startRes.redirectUrl).searchParams.get("state") || "";
    const nonceCookie = startRes.cookies.find((c) => c.name === "ifx_oauth_nonce")?.value;

    globalThis.fetch = vi.fn(async (url) => {
      if (String(url).includes("oauth2.googleapis.com/token")) {
        return new Response(JSON.stringify({ access_token: "g-tok" }), { status: 200 });
      }
      return new Response(JSON.stringify({ email: "trader@example.com" }), { status: 200 });
    }) as typeof fetch;

    const cbRes = mockRes();
    await GoogleOAuthController.callback(
      mockReq({
        query: { state, code: "auth-code-1" },
        headers: { cookie: `ifx_oauth_nonce=${nonceCookie}` },
      }),
      cbRes
    );
    expect(cbRes.statusCode).toBe(302);
    expect(cbRes.redirectUrl).toBe("https://www.ifxtrades.com/login?error=google_email_unverified");
  });
});
