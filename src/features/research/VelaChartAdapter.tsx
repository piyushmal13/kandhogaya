import React, { useEffect, useMemo, useRef, useState } from "react";
import type { Candle } from "../../lib/research/backtest";

function canUseCanvas(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext && c.getContext("2d"));
  } catch {
    return false;
  }
}

/**
 * Feature-gated Vela (@luxalgo/vela@0.11.4, Apache-2.0) adapter.
 * Keeps Vela's built-in attribution mark enabled per NOTICE Section 4(d).
 * Only loaded when `flags.research_vela_chart === true` (default false).
 */
export const VelaChartAdapter: React.FC<{
  candles: readonly Candle[];
  height?: number;
}> = ({ candles, height = 380 }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasSupported = useMemo(() => canUseCanvas(), []);
  const [status, setStatus] = useState<"idle" | "ready" | "error">("idle");

  useEffect(() => {
    if (!canvasSupported || !containerRef.current || candles.length === 0) return;

    let destroyed = false;
    let instance: { destroy?: () => void; resize?: () => void } | null = null;
    const isPearl = document.documentElement.getAttribute("data-theme") === "pearl";

    (async () => {
      try {
        const { Vela } = await import("@luxalgo/vela");
        if (destroyed || !containerRef.current) return;

        // Vela expects epoch milliseconds for bar timestamps
        const bars = candles.map((b) => ({
          time: b.time * 1000,
          open: b.open,
          high: b.high,
          low: b.low,
          close: b.close,
          volume: b.volume ?? 0,
        }));

        const chart = new Vela(containerRef.current, {
          data: bars,
          timeframe: "1h",
          theme: isPearl ? "light" : "dark",
          height,
        });
        instance = chart;
        await chart.ready();
        if (!destroyed) setStatus("ready");
      } catch {
        if (!destroyed) setStatus("error");
      }
    })();

    return () => {
      destroyed = true;
      try {
        instance?.destroy?.();
      } catch {
        // ignore teardown errors
      }
    };
  }, [canvasSupported, candles, height]);

  return (
    <div className="rounded-2xl border border-white/10 bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
      <div className="mb-2 flex items-center justify-between text-[11px] text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
        <span>Vela Engine (@luxalgo/vela@0.11.4 · Apache-2.0)</span>
        <span>{status === "ready" ? `${candles.length} bars rendered` : status}</span>
      </div>
      {canvasSupported ? (
        <div
          ref={containerRef}
          data-testid="research-vela-canvas"
          className="w-full"
          style={{ height }}
        />
      ) : (
        <div
          data-testid="research-vela-fallback"
          className="flex h-28 items-center justify-center rounded-xl border border-dashed border-white/15 text-xs text-[#94A3B8]"
        >
          Vela Chart Adapter ({candles.length} bars ready, requires HTML5 Canvas)
        </div>
      )}
    </div>
  );
};
