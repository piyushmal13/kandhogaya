import { describe, expect, it } from "vitest";
import {
  applyConversationTurn,
  createInitialConversationState,
} from "./conversationState";

describe("conversationState multi-turn strategy state machine", () => {
  it("preserves confirmed fields across turns and asks only unanswered questions", () => {
    let s = createInitialConversationState();
    s = applyConversationTurn(s, "I want to trade gold on the 15-minute chart when price breaks the high.");
    expect(s.instrument).toBe("XAUUSD");
    expect(s.timeframe).toBe("15m");
    expect(s.phase).toBe("CLARIFYING_RULES");
    expect(s.missingQuestions.length).toBe(1);
    expect(s.missingQuestions[0]).toMatch(/stop-loss/i);

    s = applyConversationTurn(s, "Use stop loss 1.5% and only take trades during London.");
    expect(s.instrument).toBe("XAUUSD");
    expect(s.timeframe).toBe("15m");
    expect(s.stopLossPct).toBe(1.5);
    expect(s.sessionFilter).toBe("LONDON");
    expect(s.phase).toBe("REVISING_STRATEGY");

    s = applyConversationTurn(s, "Actually use the 5-minute chart and change risk to 0.5% and exclude major news.");
    expect(s.timeframe).toBe("5m");
    expect(s.riskPct).toBe(0.5);
    expect(s.excludeHighImpactNews).toBe(true);
    expect(s.instrument).toBe("XAUUSD");
  });
});
