import crypto from "node:crypto";
import type { Request, Response } from "express";
import { describe, expect, it } from "vitest";
import {
  compactPromptText,
  getTokenGovernorReport,
  prepareGovernedCompletion,
  recordGovernedCompletion,
  updateTokenGovernorPolicy,
} from "./aiTokenGovernor";
import { CANONICAL_BOSS_EMAIL, getCrmSession, isBossEmail } from "../utils/crmAccess";
import { SiteControlController } from "../controllers/SiteControlController";

function makeMockRes() {
  let statusCode = 200;
  let body: unknown = null;
  const headers: Record<string, string> = {};
  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(payload: unknown) {
      body = payload;
      return this;
    },
    setHeader(name: string, value: string) {
      headers[name] = value;
      return this;
    },
    getStatus: () => statusCode,
    getBody: () => body,
    getHeaders: () => headers,
  };
  return res as unknown as Response & {
    getStatus: () => number;
    getBody: () => Record<string, unknown>;
    getHeaders: () => Record<string, string>;
  };
}

function makeMockReq(headers: Record<string, string> = {}): Request {
  return {
    headers,
    query: {},
    body: {},
  } as unknown as Request;
}

function signHs256Jwt(payload: Record<string, unknown>, secret: string): string {
  const headerB64 = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", secret)
    .update(`${headerB64}.${payloadB64}`)
    .digest("base64url");
  return `${headerB64}.${payloadB64}.${sig}`;
}

describe("aiTokenGovernor — zero-waste prompt compaction & cache", () => {
  it("compacts excessive whitespace and trims over-budget prompts", () => {
    const noisy = "Line   one\r\n\r\n\r\n\r\nLine\t\ttwo   ";
    expect(compactPromptText(noisy, 200)).toBe("Line one\n\nLine two");

    const huge = "x".repeat(500);
    const trimmed = compactPromptText(huge, 120);
    expect(trimmed.length).toBeLessThanOrEqual(120);
    expect(trimmed.endsWith("[TRIMMED_BUDGET]")).toBe(true);
  });

  it("caps output tokens per agent role and serves repeat prompts at zero LLM tokens", async () => {
    const before = getTokenGovernorReport();

    const uniqueTag = `governor-unit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const p1 = prepareGovernedCompletion({
      systemPrompt: "You are an institutional news desk editor.",
      userPrompt: `Summarize liquidity shift for ${uniqueTag} on EUR/USD`,
      agentRole: "coo_orchestrator",
      maxTokens: 2000,
    });

    expect(p1.role).toBe("coo_orchestrator");
    expect(p1.maxTokens).toBeLessThanOrEqual(220);
    expect(p1.cachedHit).toBeNull();

    recordGovernedCompletion({
      prepared: p1,
      outputText: "EUR/USD bid above 1.0840 on Bund spread tightening.",
      provider: "unit-mock",
    });

    const p2 = prepareGovernedCompletion({
      systemPrompt: "You   are an   institutional news desk editor.",
      userPrompt: `Summarize   liquidity shift for ${uniqueTag} on EUR/USD`,
      agentRole: "coo_orchestrator",
      maxTokens: 2000,
    });

    expect(p2.cachedHit).not.toBeNull();
    expect(p2.cachedHit?.provider).toBe("unit-mock");

    const after = getTokenGovernorReport();
    expect(after.zeroTokenHitsToday).toBeGreaterThanOrEqual(before.zeroTokenHitsToday + 1);
    expect(after.savedTokensToday).toBeGreaterThan(before.savedTokensToday);

    const updated = await updateTokenGovernorPolicy({ dailyBudgetTokens: 260_000 });
    expect(updated.dailyBudgetTokens).toBe(260_000);
    await updateTokenGovernorPolicy({ dailyBudgetTokens: before.dailyBudgetTokens });
  });

  it("never caches zero-retention completions (bypassZeroTokenCache or cacheTtlMs=0)", () => {
    const tag = `zero-ret-${Date.now()}`;
    const p1 = prepareGovernedCompletion({
      systemPrompt: "Strategy translator",
      userPrompt: `Private rule ${tag}`,
      bypassZeroTokenCache: true,
    });
    expect(p1.skipCacheWrite).toBe(true);

    recordGovernedCompletion({
      prepared: p1,
      outputText: '{"rules":"secret"}',
      provider: "unit-mock",
      cacheTtlMs: 0,
    });

    const p2 = prepareGovernedCompletion({
      systemPrompt: "Strategy translator",
      userPrompt: `Private rule ${tag}`,
      bypassZeroTokenCache: false,
    });
    expect(p2.cachedHit).toBeNull();
  });
});

describe("Boss CRM Access Guard & Trustpilot Public Fallback", () => {
  it("recognizes canonical boss email regardless of casing", () => {
    expect(CANONICAL_BOSS_EMAIL).toBe("piyushmal1301@gmail.com");
    expect(isBossEmail("piyushmal1301@gmail.com")).toBe(true);
    expect(isBossEmail("PIYUSHMAL1301@GMAIL.COM")).toBe(true);
    expect(isBossEmail("outsider@example.com")).toBe(false);
  });

  it("reports explicit failureReason for missing/invalid tokens and grants OWNER via HS256 fallback", async () => {
    const resMissing = makeMockRes();
    await getCrmSession(makeMockReq({}), resMissing);
    const bodyMissing = resMissing.getBody() as { data: { authorized: boolean; failureReason: string | null } };
    expect(bodyMissing.data.authorized).toBe(false);
    expect(bodyMissing.data.failureReason).toBe("missing_token");

    const resInvalid = makeMockRes();
    await getCrmSession(makeMockReq({ authorization: "Bearer not-a-valid-jwt" }), resInvalid);
    const bodyInvalid = resInvalid.getBody() as { data: { authorized: boolean; failureReason: string | null } };
    expect(bodyInvalid.data.authorized).toBe(false);
    expect(bodyInvalid.data.failureReason).toBe("token_expired_or_invalid");

    const prevSecret = process.env.SUPABASE_JWT_SECRET;
    try {
      const testSecret = "ifx-unit-test-hs256-secret-32chars!";
      process.env.SUPABASE_JWT_SECRET = testSecret;
      const bossJwt = signHs256Jwt(
        {
          sub: "boss-uuid-001",
          email: "piyushmal1301@gmail.com",
          exp: Math.floor(Date.now() / 1000) + 300,
        },
        testSecret
      );
      const resBoss = makeMockRes();
      await getCrmSession(makeMockReq({ authorization: `Bearer ${bossJwt}` }), resBoss);
      const bodyBoss = resBoss.getBody() as {
        data: {
          authorized: boolean;
          isOwner: boolean;
          role: string;
          permissions: string[];
          failureReason: string | null;
          email: string | null;
        };
      };
      expect(bodyBoss.data.authorized).toBe(true);
      expect(bodyBoss.data.isOwner).toBe(true);
      expect(bodyBoss.data.role).toBe("OWNER");
      expect(bodyBoss.data.permissions).toEqual(["all"]);
      expect(bodyBoss.data.email).toBe("piyushmal1301@gmail.com");
      expect(bodyBoss.data.failureReason).toBeNull();
    } finally {
      if (prevSecret === undefined) {
        delete process.env.SUPABASE_JWT_SECRET;
      } else {
        process.env.SUPABASE_JWT_SECRET = prevSecret;
      }
    }
  });

  it("serves Trustpilot public contract without fabricated 3.6 rating", async () => {
    const res = makeMockRes();
    await SiteControlController.getPublicTrustpilot(makeMockReq(), res);
    expect(res.getStatus()).toBe(200);
    const payload = res.getBody() as {
      success: boolean;
      data: { profile_url: string; evaluate_url: string; display_score: number | null };
    };
    expect(payload.success).toBe(true);
    expect(payload.data.profile_url).toBe("https://www.trustpilot.com/review/ifxtrades.com");
    expect(payload.data.evaluate_url).toBe("https://www.trustpilot.com/evaluate/ifxtrades.com");
    expect(payload.data.display_score).not.toBe(3.6);
  });
});
