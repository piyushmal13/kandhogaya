import { describe, expect, it } from "vitest";
import {
  applyConversationTurn,
  createInitialConversationState,
  parseStudioHandoff,
  toStudioHandoffPayload,
} from "./conversationState";

describe("conversationState multi-turn strategy state machine", () => {
  it("reproduces exact GBPUSD hourly case and preserves all fields on single-field revision", () => {
    let s = createInitialConversationState();
    s = applyConversationTurn(
      s,
      "On GBPUSD hourly, go long when EMA 9 crosses above EMA 21. Use a 1.5% stop. Exit on the opposite cross."
    );
    expect(s.instrument).toBe("GBPUSD");
    expect(s.timeframe).toBe("1h");
    expect(s.fastMa).toEqual({ kind: "ema", period: 9 });
    expect(s.slowMa).toEqual({ kind: "ema", period: 21 });
    expect(s.stopLossPct).toBe(1.5);
    expect(s.exitOnOppositeCross).toBe(true);
    expect(s.missingQuestions).toEqual([]);
    expect(s.phase).toBe("READY_FOR_SIMULATION");

    const handoffRaw = JSON.stringify(toStudioHandoffPayload(s, ["On GBPUSD hourly, go long when EMA 9 crosses above EMA 21. Use a 1.5% stop. Exit on the opposite cross."]));
    const parsed = parseStudioHandoff(handoffRaw);
    expect(parsed?.instrument).toBe("GBPUSD");
    expect(parsed?.timeframe).toBe("1h");
    expect(parsed?.fastMa).toEqual({ kind: "ema", period: 9 });
    expect(parsed?.slowMa).toEqual({ kind: "ema", period: 21 });
    expect(parsed?.stopLossPct).toBe(1.5);
    expect(parsed?.exitOnOppositeCross).toBe(true);

    // Single-field revision leaves every other field untouched!
    s = applyConversationTurn(s, "Change only the fast EMA to 12.");
    expect(s.fastMa).toEqual({ kind: "ema", period: 12 });
    expect(s.slowMa).toEqual({ kind: "ema", period: 21 });
    expect(s.instrument).toBe("GBPUSD");
    expect(s.timeframe).toBe("1h");
    expect(s.stopLossPct).toBe(1.5);
    expect(s.exitOnOppositeCross).toBe(true);
    expect(s.phase).toBe("REVISING_STRATEGY");
  });

  it("does not interpret level comparisons as crossover entries", () => {
    for (const condition of ["EMA 9 above EMA 21", "EMA 9 > EMA 21", "9 EMA above 21 EMA"]) {
      const state = applyConversationTurn(
        createInitialConversationState(),
        `On GBPUSD hourly, go long when ${condition}. Use a 1.5% stop.`
      );
      expect(state.fastMa).toBeNull();
      expect(state.slowMa).toBeNull();
      expect(state.exitOnOppositeCross).toBe(false);
    }
  });

  it("preserves confirmed fields across multi-turn gold clarifications", () => {
    let s = createInitialConversationState();
    s = applyConversationTurn(s, "I want to trade gold on the 15-minute chart when price breaks the high.");
    expect(s.instrument).toBe("XAUUSD");
    expect(s.timeframe).toBe("15m");
    expect(s.phase).toBe("CLARIFYING_RULES");
    expect(s.missingQuestions.length).toBe(1);

    s = applyConversationTurn(s, "Use stop loss 1.5% and only take trades during London.");
    expect(s.instrument).toBe("XAUUSD");
    expect(s.timeframe).toBe("15m");
    expect(s.stopLossPct).toBe(1.5);
    expect(s.sessionFilter).toBe("LONDON");
    expect(s.phase).toBe("REVISING_STRATEGY");
  });
});
