import { afterEach, describe, expect, it, vi } from "vitest";
import { getHistoricalCandlesWithMeta } from "../strategyBacktestService";

describe("strategyBacktestService cache provenance integrity (P0)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("never relabels cached SIMULATED fallback candles as DELAYED", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));
    const first = await getHistoricalCandlesWithMeta("EURUSD", "1h", 30);
    expect(first.dataMode).toBe("SIMULATED");

    const second = await getHistoricalCandlesWithMeta("EURUSD", "1h", 30);
    expect(second.dataMode).toBe("SIMULATED");
    expect(second.sourceLabel).toBe("Simulated Deterministic Model");
  });
});
