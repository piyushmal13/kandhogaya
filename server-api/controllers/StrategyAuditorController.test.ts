import { afterEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";
import { StrategyAuditorController } from "./StrategyAuditorController";
import * as waterfall from "../services/freeAiWaterfall";

function mockRes() {
  const state: { status: number; body: any } = { status: 200, body: null };
  const res = {
    status(code: number) {
      state.status = code;
      return res;
    },
    json(payload: any) {
      state.body = payload;
      return res;
    },
  } as unknown as Response;
  return { res, state };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("StrategyAuditorController honesty and coverage", () => {
  it("never fabricates numerical survival scores or prop-firm safety on static Python scans", async () => {
    vi.spyOn(waterfall, "runFreeAiWaterfall").mockResolvedValue(null);
    const { res, state } = mockRes();
    await StrategyAuditorController.auditStrategy(
      {
        body: {
          code: "def on_bar(px):\n  # execute order without stop\n  order_send('EURUSD', 1.0)\n",
          strategyType: "python",
          targetAccount: "prop_firm",
        },
      } as Request,
      res,
    );

    expect(state.status).toBe(200);
    expect(state.body.scorecard.propFirmSurvivalScore).toBeNull();
    expect(state.body.scorecard.isPropFirmSafe).toBe(false);
    expect(state.body.scorecard.estimatedMaxDrawdown).toMatch(/simulation/i);
    expect(state.body.coverage.truncated).toBe(false);
  });

  it("reports partial coverage when source exceeds 12,000 chars and nulls safety flags even with AI", async () => {
    const spy = vi.spyOn(waterfall, "runFreeAiWaterfall").mockResolvedValue({
      text: JSON.stringify({
        scorecard: {
          propFirmSurvivalScore: 95,
          isPropFirmSafe: true,
          spreadSlippageSensitivity: "LOW",
          newsSpikeExposure: "MINIMAL",
          estimatedMaxDrawdown: "1.2%",
          detectedType: "MQL5",
        },
        vulnerabilities: [],
        institutionalFixes: [],
        executiveSummary: "Mocked AI summary",
      }),
      provider: "MockProvider",
      latencyMs: 10,
    });
    const longCode = `// ${"x".repeat(12_500)}\nint OnInit() { return(INIT_SUCCEEDED); }`;
    const { res, state } = mockRes();
    await StrategyAuditorController.auditStrategy(
      { body: { code: longCode, strategyType: "mql5" } } as Request,
      res,
    );

    expect(spy).toHaveBeenCalledTimes(1);
    expect(state.status).toBe(200);
    expect(state.body.analysisStatus).toBe("PARTIAL_COVERAGE");
    expect(state.body.coverage.truncated).toBe(true);
    expect(state.body.coverage.analyzedChars).toBe(12_000);
    expect(state.body.scorecard.propFirmSurvivalScore).toBeNull();
    expect(state.body.scorecard.isPropFirmSafe).toBeNull();
    expect(state.body.scorecard.estimatedMaxDrawdown).toMatch(/simulation/i);
  });

  it("D-09-07: rejects oversized source payloads (>200,000 chars) with HTTP 413", async () => {
    const { res, state } = mockRes();
    await StrategyAuditorController.auditStrategy(
      { body: { code: "x".repeat(200_005), strategyType: "mql5" } } as Request,
      res,
    );
    expect(state.status).toBe(413);
    expect(state.body.success).toBe(false);
  });
});
