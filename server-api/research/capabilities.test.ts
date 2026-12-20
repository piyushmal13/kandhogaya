import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import type { Request, Response } from "express";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ResearchCapabilitiesResponseSchema } from "../../shared/contracts/research/capabilities";

const mockAuthState = vi.hoisted(() => ({
  usersByToken: new Map<string, { id: string; email: string; app_metadata?: { role?: string } }>([
    ["valid-token", { id: "user-test-1", email: "research@ifxtrades.com", app_metadata: { role: "user" } }],
  ]),
}));

vi.mock("../utils/supabase", () => {
  const getUser = vi.fn(async (token: string) => {
    const user = mockAuthState.usersByToken.get(token) || null;
    return {
      data: { user },
      error: user ? null : new Error("Invalid token"),
    };
  });

  const chainable = {
    select: () => chainable,
    eq: () => chainable,
    maybeSingle: async () => ({ data: null, error: null }),
  };

  return {
    supabaseAdmin: {
      auth: { getUser },
      from: () => chainable,
    },
    createAuthedClient: () => ({
      auth: { getUser },
      from: () => chainable,
    }),
    safeQuery: async () => null,
    supabaseTimedFetch: vi.fn(),
    isSupabaseCircuitOpen: () => false,
  };
});

import app from "../../api/_index";
import { authenticate } from "../middleware/auth";
import {
  evaluateResearchCapabilities,
  ResearchCapabilitiesController,
} from "./capabilities";

async function startTempServer(handler: http.RequestListener): Promise<{
  origin: string;
  close: () => Promise<void>;
}> {
  const server = http.createServer(handler);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address() as { port: number };
  return {
    origin: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

describe("V6 Research Capabilities (B06/B07)", () => {
  const origStudio = process.env.IFX_RESEARCH_STUDIO_ENABLED;
  const origBacktests = process.env.IFX_RESEARCH_BACKTESTS_ENABLED;

  afterEach(() => {
    if (origStudio === undefined) delete process.env.IFX_RESEARCH_STUDIO_ENABLED;
    else process.env.IFX_RESEARCH_STUDIO_ENABLED = origStudio;

    if (origBacktests === undefined) delete process.env.IFX_RESEARCH_BACKTESTS_ENABLED;
    else process.env.IFX_RESEARCH_BACKTESTS_ENABLED = origBacktests;
  });

  it("fails closed for unauthenticated requests even when server flags are enabled", () => {
    const data = evaluateResearchCapabilities({
      authenticated: false,
      inferredTerritory: "IN",
      serverFlags: { researchStudio: true, researchBacktests: true },
    });

    expect(data.tier).toBe("denied");
    expect(data.authenticated).toBe(false);
    expect(data.rightsState).toBe("default_deny");
    expect(data.quotas).toEqual({
      maxWorkspaces: 0,
      maxStrategies: 0,
      maxBacktestBars: 0,
      maxAlerts: 0,
    });
    expect(data.features.studio).toEqual({
      enabled: false,
      reasonCode: "AUTH_REQUIRED",
    });
    expect(data.features.backtests).toEqual({
      enabled: false,
      reasonCode: "AUTH_REQUIRED",
    });
    expect(data.features.flow).toEqual({
      enabled: false,
      reasonCode: "RIGHTS_UNVERIFIED",
    });
  });

  it("keeps all features disabled when authenticated but server flags are unset", () => {
    const data = evaluateResearchCapabilities({
      authenticated: true,
      inferredTerritory: "GB",
    });

    expect(data.tier).toBe("denied");
    expect(data.authenticated).toBe(true);
    expect(data.features.studio).toEqual({
      enabled: false,
      reasonCode: "FEATURE_FLAG_DISABLED",
    });
    expect(data.quotas.maxWorkspaces).toBe(0);
  });

  it("keeps licensed-data features denied when authenticated with local synthetic studio flags enabled", () => {
    const data = evaluateResearchCapabilities({
      authenticated: true,
      inferredTerritory: "US",
      serverFlags: { researchStudio: true, researchBacktests: true },
    });

    expect(data.tier).toBe("synthetic_local");
    expect(data.features.studio.enabled).toBe(true);
    expect(data.features.backtests.enabled).toBe(true);
    expect(data.features.flow).toEqual({ enabled: false, reasonCode: "RIGHTS_UNVERIFIED" });
    expect(data.features.alerts).toEqual({ enabled: false, reasonCode: "RIGHTS_UNVERIFIED" });
    expect(data.features.copilot).toEqual({ enabled: false, reasonCode: "RIGHTS_UNVERIFIED" });
    expect(data.features.datasets).toEqual({ enabled: false, reasonCode: "RIGHTS_UNVERIFIED" });
    expect(data.quotas.maxAlerts).toBe(0);
    expect(data.quotas.maxStrategies).toBe(5);
    expect(data.quotas.maxBacktestBars).toBe(10000);
  });

  it("fails closed in controller if req.user is missing despite spoofed query/headers", () => {
    process.env.IFX_RESEARCH_STUDIO_ENABLED = "true";
    process.env.IFX_RESEARCH_BACKTESTS_ENABLED = "true";

    const setHeader = vi.fn();
    const json = vi.fn();
    const status = vi.fn(() => ({ json }));

    const req = {
      headers: { "cf-ipcountry": "gb" },
      query: { enableAll: "true", userId: "spoofed-id" },
    } as unknown as Request;
    const res = { setHeader, status } as unknown as Response;

    ResearchCapabilitiesController.getCapabilities(req, res);

    expect(setHeader).toHaveBeenCalledWith("Cache-Control", "private, no-store");
    expect(status).toHaveBeenCalledWith(200);
    const parsed = ResearchCapabilitiesResponseSchema.parse(json.mock.calls[0]?.[0]);
    expect(parsed.data.tier).toBe("denied");
    expect(parsed.data.authenticated).toBe(false);
    expect(parsed.data.features.studio.enabled).toBe(false);
  });

  it("enforces authenticate middleware on api/_index.ts /api/v1/research/capabilities", async () => {
    const srv = await startTempServer(app);
    try {
      // Anonymous -> 401
      const anonRes = await fetch(`${srv.origin}/api/v1/research/capabilities`);
      expect(anonRes.status).toBe(401);

      // Invalid token -> 401
      const badRes = await fetch(`${srv.origin}/api/v1/research/capabilities`, {
        headers: { Authorization: "Bearer invalid-token" },
      });
      expect(badRes.status).toBe(401);

      // Trusted mocked identity with flags OFF -> 200 denied
      delete process.env.IFX_RESEARCH_STUDIO_ENABLED;
      delete process.env.IFX_RESEARCH_BACKTESTS_ENABLED;
      const offRes = await fetch(`${srv.origin}/api/v1/research/capabilities`, {
        headers: { Authorization: "Bearer valid-token", "cf-ipcountry": "DE" },
      });
      expect(offRes.status).toBe(200);
      expect(offRes.headers.get("cache-control")).toBe("private, no-store");
      const offJson = ResearchCapabilitiesResponseSchema.parse(await offRes.json());
      expect(offJson.data.tier).toBe("denied");
      expect(offJson.data.authenticated).toBe(true);
      expect(offJson.data.features.studio.enabled).toBe(false);

      // Trusted mocked identity with flags ON -> 200 synthetic_local, licensed still denied
      process.env.IFX_RESEARCH_STUDIO_ENABLED = "true";
      process.env.IFX_RESEARCH_BACKTESTS_ENABLED = "true";
      const onRes = await fetch(`${srv.origin}/api/v1/research/capabilities`, {
        headers: {
          Authorization: "Bearer valid-token",
          "cf-ipcountry": "US",
          "x-vercel-ip-country": "CH",
        },
      });
      expect(onRes.status).toBe(200);
      expect(onRes.headers.get("cache-control")).toBe("private, no-store");
      const onJson = ResearchCapabilitiesResponseSchema.parse(await onRes.json());
      expect(onJson.data.tier).toBe("synthetic_local");
      expect(onJson.data.territory).toEqual({ inferred: "US", reviewed: false });
      expect(onJson.data.rightsState).toBe("default_deny");
      expect(onJson.data.features.studio.enabled).toBe(true);
      expect(onJson.data.features.flow.enabled).toBe(false);
      expect(onJson.data.features.flow).toEqual({ enabled: false, reasonCode: "RIGHTS_UNVERIFIED" });
      expect(onJson.data.features.alerts).toEqual({ enabled: false, reasonCode: "RIGHTS_UNVERIFIED" });
      expect(onJson.data.features.copilot).toEqual({ enabled: false, reasonCode: "RIGHTS_UNVERIFIED" });
      expect(onJson.data.features.datasets).toEqual({ enabled: false, reasonCode: "RIGHTS_UNVERIFIED" });
      expect(onJson.data.quotas.maxAlerts).toBe(0);
    } finally {
      await srv.close();
    }
  });

  it("registers authenticate on server.ts apiRouter /v1/research/capabilities and enforces auth on router", async () => {
    const serverSrc = fs.readFileSync(path.resolve(process.cwd(), "server.ts"), "utf8");
    expect(serverSrc).toMatch(
      /apiRouter\.get\(\s*"\/v1\/research\/capabilities"\s*,\s*authenticate\s*,\s*ResearchCapabilitiesController\.getCapabilities\s*\)/
    );

    const testApp = express();
    const apiRouter = express.Router();
    apiRouter.get("/v1/research/capabilities", authenticate, ResearchCapabilitiesController.getCapabilities);
    testApp.use("/api", apiRouter);

    const srv = await startTempServer(testApp);
    try {
      const anonRes = await fetch(`${srv.origin}/api/v1/research/capabilities`);
      expect(anonRes.status).toBe(401);

      process.env.IFX_RESEARCH_STUDIO_ENABLED = "true";
      delete process.env.IFX_RESEARCH_BACKTESTS_ENABLED;
      const authRes = await fetch(`${srv.origin}/api/v1/research/capabilities`, {
        headers: { Authorization: "Bearer valid-token" },
      });
      expect(authRes.status).toBe(200);
      const authJson = ResearchCapabilitiesResponseSchema.parse(await authRes.json());
      expect(authJson.data.tier).toBe("synthetic_local");
      expect(authJson.data.features.studio.enabled).toBe(true);
      expect(authJson.data.features.backtests.enabled).toBe(false);
    } finally {
      await srv.close();
    }
  });
});
