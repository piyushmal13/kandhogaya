import { afterEach, describe, expect, it, vi } from "vitest";
import { getAiWaterfallStatus, runFreeAiWaterfall, setRuntimeCustomAiEndpoint } from "../freeAiWaterfall";
import { AdminAiOpsController } from "../../controllers/AdminAiOpsController";

function mockRes() {
  const res: any = { statusCode: 200, data: null };
  res.status = (c: number) => {
    res.statusCode = c;
    return res;
  };
  res.json = (d: any) => {
    res.data = d;
    return res;
  };
  res.setHeader = vi.fn();
  res.send = vi.fn();
  return res;
}

afterEach(() => {
  setRuntimeCustomAiEndpoint(undefined, undefined);
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Zero-Subscription Free AI Waterfall & Admin Ops Security", () => {
  it("reports provider readiness accurately and falls back cleanly when unconfigured", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GOOGLE_AI_KEY", "");
    vi.stubEnv("VITE_GEMINI_API_KEY", "");
    vi.stubEnv("GROQ_API_KEY", "");
    vi.stubEnv("OPENROUTER_API_KEY", "");
    vi.stubEnv("HF_API_TOKEN", "");
    vi.stubEnv("CUSTOM_LLM_ENDPOINT_URL", "");

    const status = getAiWaterfallStatus();
    expect(status.providers.length).toBeGreaterThanOrEqual(5);
    expect(status.providers.every((p) => p.configured === false)).toBe(true);

    const out = await runFreeAiWaterfall({
      systemPrompt: "Test",
      userPrompt: "Hello",
    });
    expect(out).toBeNull();
  });

  it("enforces AGENTS.md compliance gate on NotebookLM / Colab Markdown draft imports", async () => {
    vi.stubEnv("ADMIN_SECRET_KEY", "test_secret_123456");

    const reqBadAuth: any = { headers: {} };
    const resBadAuth = mockRes();
    await AdminAiOpsController.importNotebookLmDraft(reqBadAuth, resBadAuth);
    expect(resBadAuth.statusCode).toBe(401);

    const reqForbidden: any = {
      headers: { "x-admin-key": "test_secret_123456" },
      body: {
        title: "CHIMERA EA Review",
        markdown: "Guaranteed returns on every setup with zero risk forever and instant doubling.",
      },
    };
    const resForbidden = mockRes();
    await AdminAiOpsController.importNotebookLmDraft(reqForbidden, resForbidden);
    expect(resForbidden.statusCode).toBe(400);
    expect(resForbidden.data.error).toContain("Compliance Gate rejected");
  });
});
