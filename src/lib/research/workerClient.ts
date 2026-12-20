/**
 * IFX Research Studio — Bounded Parameter Sensitivity & Worker Client (V6 Lane B2)
 * Runs deterministic parameter sweeps and multi-strategy comparisons in a Web Worker
 * when available, with automatic bounded synchronous fallback and stale-job cancellation.
 */
import type { BacktestConfig, BacktestResult, Candle } from "./backtest";
import { runBacktest } from "./backtest";
import { compareAllStrategies, type StrategyComparisonRow } from "./metrics";

export const MAX_SWEEP_COMBINATIONS = 36;

export interface ParameterSweepPoint {
  fastPeriod: number;
  slowPeriod: number;
  netReturnPct: number;
  maxDrawdownPct: number;
  closedTrades: number;
}

export function runParameterSensitivity(
  candles: readonly Candle[],
  fastPeriods: readonly number[],
  slowPeriods: readonly number[],
  base: Omit<BacktestConfig, "fastPeriod" | "slowPeriod">
): ParameterSweepPoint[] {
  const pairs: Array<[number, number]> = [];
  for (const fast of fastPeriods) {
    for (const slow of slowPeriods) {
      if (Number.isInteger(fast) && Number.isInteger(slow) && fast >= 1 && slow > fast) {
        pairs.push([fast, slow]);
      }
    }
  }
  if (pairs.length > MAX_SWEEP_COMBINATIONS) {
    throw new Error(`Parameter sweep exceeds bounded limit of ${MAX_SWEEP_COMBINATIONS} combinations.`);
  }

  const results: ParameterSweepPoint[] = [];
  for (const [fastPeriod, slowPeriod] of pairs) {
    const res: BacktestResult = runBacktest(candles, {
      ...base,
      fastPeriod,
      slowPeriod,
    });
    results.push({
      fastPeriod,
      slowPeriod,
      netReturnPct: res.metrics.netReturnPct,
      maxDrawdownPct: res.metrics.maxDrawdownPct,
      closedTrades: res.metrics.closedTrades,
    });
  }
  return results.sort((a, b) => b.netReturnPct - a.netReturnPct);
}

export interface ResearchJobHandle<T> {
  jobId: string;
  promise: Promise<T>;
  cancel: () => void;
}

let jobSeq = 0;

export function runComparisonJob(
  candles: readonly Candle[],
  fastPeriod: number,
  slowPeriod: number,
  exec: { initialCapital: number; feeBps: number; slippageBps: number }
): ResearchJobHandle<StrategyComparisonRow[]> {
  const jobId = `job-${++jobSeq}`;
  let cancelled = false;

  if (typeof Worker === "undefined") {
    const promise = Promise.resolve().then(() => {
      if (cancelled) throw new Error("Research job cancelled.");
      const rows = compareAllStrategies(candles, fastPeriod, slowPeriod, exec);
      if (cancelled) throw new Error("Research job cancelled.");
      return rows;
    });
    return {
      jobId,
      promise,
      cancel: () => {
        cancelled = true;
      },
    };
  }

  let worker: Worker | null = null;
  let rejectFn: ((err: Error) => void) | null = null;

  const promise = new Promise<StrategyComparisonRow[]>((resolve, reject) => {
    rejectFn = reject;
    try {
      worker = new Worker(new URL("./researchWorker.ts", import.meta.url), {
        type: "module",
      });
      worker.onmessage = (ev: MessageEvent<{ jobId: string; ok: boolean; rows?: StrategyComparisonRow[]; error?: string }>) => {
        if (cancelled || ev.data?.jobId !== jobId) return;
        worker?.terminate();
        worker = null;
        if (ev.data.ok && ev.data.rows) resolve(ev.data.rows);
        else reject(new Error(ev.data?.error || "Worker simulation failed."));
      };
      worker.onerror = (ev) => {
        worker?.terminate();
        worker = null;
        if (!cancelled) reject(new Error(ev.message || "Worker error."));
      };
      worker.postMessage({ type: "compare", jobId, candles, fastPeriod, slowPeriod, exec });
    } catch {
      // Fallback to bounded microtask execution if worker instantiation is blocked
      if (cancelled) {
        reject(new Error("Research job cancelled."));
        return;
      }
      try {
        resolve(compareAllStrategies(candles, fastPeriod, slowPeriod, exec));
      } catch (err) {
        reject(err instanceof Error ? err : new Error("Simulation failed."));
      }
    }
  });

  return {
    jobId,
    promise,
    cancel: () => {
      cancelled = true;
      worker?.terminate();
      worker = null;
      rejectFn?.(new Error("Research job cancelled."));
    },
  };
}
