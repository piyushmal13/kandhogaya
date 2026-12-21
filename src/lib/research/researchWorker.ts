import type { Candle } from "./backtest";
import { compareAllStrategies } from "./metrics";

interface WorkerRequest {
  type: "compare";
  jobId: string;
  candles: Candle[];
  fastPeriod: number;
  slowPeriod: number;
  exec: { initialCapital: number; feeBps: number; slippageBps: number };
}

self.onmessage = (ev: MessageEvent<WorkerRequest>) => {
  const { type, jobId, candles, fastPeriod, slowPeriod, exec } = ev.data;
  if (type !== "compare") return;
  try {
    const rows = compareAllStrategies(candles, fastPeriod, slowPeriod, exec);
    self.postMessage({ jobId, ok: true, rows });
  } catch (err) {
    self.postMessage({
      jobId,
      ok: false,
      error: err instanceof Error ? err.message : "Worker execution failed.",
    });
  }
};
